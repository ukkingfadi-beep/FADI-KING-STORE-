import { Readable } from 'node:stream';
import type { IncomingMessage, ServerResponse } from 'node:http';

const DRIVE_ID_REGEX = /^[a-zA-Z0-9_-]{10,80}$/;

function isAllowedGoogleHost(urlStr: string): boolean {
  try {
    const parsed = new URL(urlStr);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'drive.google.com' ||
      host === 'drive.usercontent.google.com' ||
      host === 'docs.google.com' ||
      host.endsWith('.googleusercontent.com')
    );
  } catch {
    return false;
  }
}

async function fetchDriveWithSafeRedirects(
  startUrl: string,
  rangeHeader?: string
): Promise<{
  status: number;
  response?: globalThis.Response;
  errorCode?: 'DRIVE_PRIVATE' | 'INVALID_RESPONSE';
}> {
  let currentUrl = startUrl;
  for (let hop = 0; hop < 5; hop++) {
    if (!isAllowedGoogleHost(currentUrl)) {
      return { status: 403, errorCode: 'DRIVE_PRIVATE' };
    }
    const headers: Record<string, string> = {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    };
    if (rangeHeader) {
      headers.Range = rangeHeader;
    }

    const res = await fetch(currentUrl, {
      method: 'GET',
      headers,
      redirect: 'manual',
    });

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location') || '';
      if (loc.includes('accounts.google.com')) {
        return { status: 403, errorCode: 'DRIVE_PRIVATE' };
      }
      const nextUrl = new URL(loc, currentUrl).toString();
      currentUrl = nextUrl;
      continue;
    }

    return { status: res.status, response: res };
  }

  return { status: 502, errorCode: 'INVALID_RESPONSE' };
}

const MAX_PROXY_CHUNK_BYTES = 3500 * 1024; // 3.5 MiB per HTTP 206 slice for fast start & Vercel compatibility

function normalizeRangeHeader(rawRange: unknown): string {
  if (typeof rawRange !== 'string') {
    return `bytes=0-${MAX_PROXY_CHUNK_BYTES - 1}`;
  }
  const trimmed = rawRange.trim();
  const match = trimmed.match(/^bytes=(\d+)-(\d*)$/);
  if (!match) {
    return `bytes=0-${MAX_PROXY_CHUNK_BYTES - 1}`;
  }
  const start = Number(match[1]);
  const rawEnd = match[2] ? Number(match[2]) : start + MAX_PROXY_CHUNK_BYTES - 1;
  const cappedEnd = Math.min(rawEnd, start + MAX_PROXY_CHUNK_BYTES - 1);
  if (!Number.isFinite(start) || !Number.isFinite(cappedEnd) || cappedEnd < start) {
    return `bytes=0-${MAX_PROXY_CHUNK_BYTES - 1}`;
  }
  return `bytes=${start}-${cappedEnd}`;
}

export async function streamGoogleDriveVideo(
  fileId: string,
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  if (!DRIVE_ID_REGEX.test(fileId)) {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Invalid Google Drive file ID.' }));
    return;
  }

  const rangeHeader = normalizeRangeHeader(req.headers.range);

  try {
    const initialUrl = `https://drive.usercontent.google.com/download?id=${encodeURIComponent(
      fileId
    )}&export=download&confirm=t`;

    let result = await fetchDriveWithSafeRedirects(initialUrl, rangeHeader);

    // Handle Drive virus-scan confirmation HTML if returned on large videos
    if (
      result.response &&
      (result.response.headers.get('content-type') || '').toLowerCase().includes('text/html')
    ) {
      const html = await result.response.text();
      if (html.includes('ServiceLogin') || html.includes('accounts.google.com')) {
        res.statusCode = 403;
        res.setHeader('Content-Type', 'application/json');
        res.end(
          JSON.stringify({
            code: 'DRIVE_PRIVATE',
            error:
              'This Google Drive video is currently Restricted/Private. Change Drive sharing to "Anyone with the link".',
          })
        );
        return;
      }

      const confirmMatch = html.match(/name="confirm"\s+value="([^"]+)"/i);
      const uuidMatch = html.match(/name="uuid"\s+value="([^"]+)"/i);
      if (confirmMatch?.[1]) {
        const confirmUrl = `https://drive.usercontent.google.com/download?id=${encodeURIComponent(
          fileId
        )}&export=download&confirm=${encodeURIComponent(confirmMatch[1])}${
          uuidMatch?.[1] ? `&uuid=${encodeURIComponent(uuidMatch[1])}` : ''
        }`;
        result = await fetchDriveWithSafeRedirects(confirmUrl, rangeHeader);
      }
    }

    if (result.errorCode === 'DRIVE_PRIVATE') {
      res.statusCode = 403;
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify({
          code: 'DRIVE_PRIVATE',
          error:
            'This Google Drive video is currently Restricted/Private. Change Drive sharing to "Anyone with the link".',
        })
      );
      return;
    }

    const upstream = result.response;
    if (!upstream || !upstream.body) {
      res.statusCode = 502;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: 'Unable to load video from Google Drive.' }));
      return;
    }

    const ctype = (upstream.headers.get('content-type') || '').toLowerCase();
    if (ctype.includes('text/html')) {
      res.statusCode = 403;
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify({
          code: 'DRIVE_PRIVATE',
          error:
            'Google Drive blocked direct streaming. Verify sharing is set to "Anyone with the link".',
        })
      );
      return;
    }

    res.statusCode = upstream.status === 206 ? 206 : 200;
    res.setHeader(
      'Content-Type',
      ctype.startsWith('video/') ? ctype : 'video/mp4'
    );
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=3600');

    const contentLen = upstream.headers.get('content-length');
    if (contentLen) res.setHeader('Content-Length', contentLen);

    const contentRange = upstream.headers.get('content-range');
    if (contentRange) res.setHeader('Content-Range', contentRange);

    const nodeStream = Readable.fromWeb(
      upstream.body as Parameters<typeof Readable.fromWeb>[0]
    );
    req.on('close', () => {
      nodeStream.destroy();
    });
    nodeStream.pipe(res);
  } catch {
    if (!res.headersSent) {
      res.statusCode = 502;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: 'Failed to proxy Google Drive video stream.' }));
    }
  }
}
