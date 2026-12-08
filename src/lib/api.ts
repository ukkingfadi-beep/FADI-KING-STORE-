import type { SiteSettings } from '../types';
import { compressImageToDataUrl, uploadMediaAsset } from './firebase';

export function getUsdToPkrRate(rateStr?: string): number {
  const parsed = Number(rateStr);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 278.5;
}

export function pkrToUsd(pkrAmount: number, rateStr?: string): number {
  const rate = getUsdToPkrRate(rateStr);
  if (!Number.isFinite(pkrAmount) || pkrAmount <= 0) return 0;
  return Number((pkrAmount / rate).toFixed(4));
}

export function usdToPkrNumber(usdAmount: number, rateStr?: string): number {
  const rate = getUsdToPkrRate(rateStr);
  if (!Number.isFinite(usdAmount) || usdAmount <= 0) return 0;
  return Math.round(usdAmount * rate);
}

export function formatMoney(amount: number, symbol = '$'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${symbol}${safe.toFixed(2)}`;
}

export function formatPkr(
  usdAmount: number,
  rateStr?: string,
  exactPkr?: number | null
): string {
  if (exactPkr !== undefined && exactPkr !== null && Number.isFinite(exactPkr)) {
    return `Rs ${Math.round(exactPkr).toLocaleString()}`;
  }
  const rate = getUsdToPkrRate(rateStr);
  const pkr = Math.round((Number.isFinite(usdAmount) ? usdAmount : 0) * rate);
  return `Rs ${pkr.toLocaleString()}`;
}

export function formatPriceDisplay(
  usdAmount: number,
  settings: Pick<SiteSettings, 'currency_symbol' | 'currency_mode' | 'usd_to_pkr_rate'>,
  exactPkr?: number | null
): { primary: string; secondary?: string } {
  const usd = formatMoney(usdAmount, settings.currency_symbol || '$');
  const pkr = formatPkr(usdAmount, settings.usd_to_pkr_rate, exactPkr);
  if (settings.currency_mode === 'PKR') {
    return { primary: pkr };
  }
  if (settings.currency_mode === 'USD') {
    return { primary: usd };
  }
  return { primary: pkr, secondary: usd };
}

export function sanitizeDepositTidInput(raw: string): string {
  return raw.replace(/[^A-Za-z0-9-]/g, '').slice(0, 120);
}

export function isValidDepositTid(val: string): boolean {
  const trimmed = val.trim();
  return trimmed.length >= 3 && trimmed.length <= 120 && /^[A-Za-z0-9-]+$/.test(trimmed);
}

export function sanitizeDepositNoteInput(raw: string): string {
  return raw.replace(/[^A-Za-z0-9 +\-]/g, '').slice(0, 400);
}

export function isValidDepositNote(val: string): boolean {
  const trimmed = val.trim();
  if (!trimmed) return true;
  return trimmed.length <= 400 && /^[A-Za-z0-9 +\-]+$/.test(trimmed);
}

export function isValidOwnerContactNumber(raw?: string): boolean {
  const cleaned = (raw || '').trim();
  if (!cleaned) return false;
  if (!/^[+\d\s\-()]+$/.test(cleaned)) return false;
  const digits = cleaned.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 16;
}

export function formatOwnerWhatsAppHref(raw?: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  return digits ? `https://wa.me/${digits}` : '#';
}

export function formatTimeAgo(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export async function fileToCompressedDataUrl(file: File, maxDim = 700): Promise<string> {
  return compressImageToDataUrl(file, maxDim, 0.78);
}

export async function uploadMediaFile(
  fileOrBlob: File | Blob,
  folder = 'media',
  options?: {
    preferredKind?: 'image' | 'video' | 'audio';
    onProgress?: (status: string) => void;
  }
): Promise<{ url: string; kind: 'image' | 'video' | 'audio' }> {
  return uploadMediaAsset(fileOrBlob, folder, options);
}
