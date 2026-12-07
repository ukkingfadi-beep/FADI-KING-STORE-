import type { SiteSettings } from '../types';

export async function apiFetch<T>(
  url: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string | null;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const res = await fetch(url, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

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

export function fileToCompressedDataUrl(file: File, maxDim = 900): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Could not process image.'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read media file.'));
    reader.readAsDataURL(blob);
  });
}

export async function uploadMediaFile(
  fileOrBlob: File | Blob,
  token: string
): Promise<{ url: string; kind: 'image' | 'video' | 'audio' }> {
  const dataUrl = await blobToDataUrl(fileOrBlob);
  return apiFetch<{ url: string; kind: 'image' | 'video' | 'audio' }>('/api/upload', {
    method: 'POST',
    token,
    body: { dataUrl },
  });
}
