export function extractGoogleDriveFileId(rawUrl: string): string | null {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{18,80}$/.test(trimmed)) return trimmed;

  const fileMatch = trimmed.match(
    /(?:drive|docs)\.google\.com\/file\/d\/([a-zA-Z0-9_-]{10,80})/i
  );
  if (fileMatch?.[1]) return fileMatch[1];

  const idMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{10,80})/i);
  if (
    idMatch?.[1] &&
    /(?:drive|docs|drive\.usercontent)\.google\.com/i.test(trimmed)
  ) {
    return idMatch[1];
  }

  return null;
}

export function toGoogleDriveProxyUrl(fileId: string): string {
  return `/api/drive-video?id=${encodeURIComponent(fileId)}`;
}

export function toGoogleDriveEmbedUrl(fileId: string): string {
  return `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/preview`;
}

export function toGoogleDriveViewUrl(fileId: string): string {
  return `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view`;
}
