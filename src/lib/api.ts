import type { SiteSettings } from '../types';
import { compressImageToDataUrl, uploadMediaAsset } from './firebase';

export function formatMoney(amount: number, symbol = '$'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${symbol}${safe.toFixed(2)}`;
}

export function formatPkr(usdAmount: number, rateStr?: string): string {
  const rate = Number(rateStr) > 0 ? Number(rateStr) : 278.5;
  const pkr = Math.round((Number.isFinite(usdAmount) ? usdAmount : 0) * rate);
  return `Rs ${pkr.toLocaleString()}`;
}

export function formatPriceDisplay(
  usdAmount: number,
  settings: Pick<SiteSettings, 'currency_symbol' | 'currency_mode' | 'usd_to_pkr_rate'>
): { primary: string; secondary?: string } {
  const usd = formatMoney(usdAmount, settings.currency_symbol || '$');
  const pkr = formatPkr(usdAmount, settings.usd_to_pkr_rate);
  if (settings.currency_mode === 'PKR') {
    return { primary: pkr };
  }
  if (settings.currency_mode === 'USD') {
    return { primary: usd };
  }
  return { primary: usd, secondary: pkr };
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
