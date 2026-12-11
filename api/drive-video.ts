import type { IncomingMessage, ServerResponse } from 'node:http';

const DRIVE_ID_REGEX = /^[a-zA-Z0-9_-]{10,80}$/;
const BLOCK_SIZE = 2 * 1024 * 1024; // 2 MiB per 206 slice — well below Vercel's 4.5 MiB body limit
const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_CACHED_BLOCKS = 10; // ~20 MiB max in-memory cache per warm serverless instance
const UPSTREAM_TIMEOUT_MS = 8500;

interface VideoMeta {
  resolvedUrl: string;
  contentType: string;
  totalBytes: number;
  expiresAt: number;
}

interface CachedBlock {
  buffer: Buffer;
  expiresAt: number;
}

type BlockFetchResult =
  | {
      ok: true;
      block: Buffer;
      meta: VideoMeta;
    }
  | {
      ok: false;
      status: number;
      errorCode?: 'DRIVE_PRIVATE' | 'INVALID_RESPONSE';
    };

const metaCache = new Map<string, VideoMeta>();
const blockCache = new Map<string, CachedBlock>();
const inFlightBlocks = new Map<string, Promise<BlockFetchResult>>();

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

function getValidMeta(fileId: string): VideoMeta | null {
  const meta = metaCache.get(fileId);
  if (!meta) return null;
  if (Date.now() > meta.expiresAt) {
    metaCache.delete(fileId);
    return null;
  }
  return meta;
}

function getValidBlock(key: string): Buffer | null {
  const entry = blockCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    blockCache.delete(key);
    return null;
  }
  blockCache.delete(key);
  blockCache.set(key, entry);
  return entry.buffer;
}

function setCachedBlock(key: string, buffer: Buffer): void {
  if (blockCache.has(key)) {
    blockCache.delete(key);
  } else if (blockCache.size >= MAX_CACHED_BLOCKS) {
    const oldestKey = blockCache.keys().next().value;
    if (oldestKey) blockCache.delete(oldestKey);
  }
  blockCache.set(key, {
    buffer,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
}

async function fetchDriveWithSafeRedirects(
  startUrl: string,
  rangeHeader: string
): Promise<{
  status: number;
  finalUrl: string;
  response?: globalThis.Response;
  errorCode?: 'DRIVE_PRIVATE' | 'INVALID_RESPONSE';
}> {
  let currentUrl = startUrl;
  for (let hop = 0; hop < 5; hop++) {
    if (!isAllowedGoogleHost(currentUrl)) {
      return { status: 403, finalUrl: currentUrl, errorCode: 'DRIVE_PRIVATE' };
    }

    const res = await fetch(currentUrl, {
      method: 'GET',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Range: rangeHeader,
      },
      redirect: 'manual',
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location') || '';
      if (!loc || loc.includes('accounts.google.com')) {
        return { status: 403, finalUrl: currentUrl, errorCode: 'DRIVE_PRIVATE' };
      }
      currentUrl = new URL(loc, currentUrl).toString();
      continue;
    }

    return { status: res.status, finalUrl: currentUrl, response: res };
  }

  return { status: 502, finalUrl: currentUrl, errorCode: 'INVALID_RESPONSE' };
}

function parseTotalFromContentRange(contentRange: string | null): number {
  if (!contentRange) return 0;
  const match = contentRange.match(/\/(\d+)$/);
  return match?.[1] ? Number(match[1]) : 0;
}

async function resolveAndFetchBlock(
  fileId: string,
  blockIndex: number
): Promise<BlockFetchResult> {
  const cachedKey = `${fileId}:${blockIndex}`;
  const cached = getValidBlock(cachedKey);
  const existingMeta = getValidMeta(fileId);
  if (cached && existingMeta) {
    return { ok: true, block: cached, meta: existingMeta };
  }

  const running = inFlightBlocks.get(cachedKey);
  if (running) return running;

  const task = (async (): Promise<BlockFetchResult> => {
    const blockStart = blockIndex * BLOCK_SIZE;
    const blockEnd = blockStart + BLOCK_SIZE - 1;
    const rangeHeader = `bytes=${blockStart}-${blockEnd}`;
    const defaultStartUrl = `https://drive.usercontent.google.com/download?id=${encodeURIComponent(
      fileId
    )}&export=download&confirm=t`;

    try {
      const cachedMeta = getValidMeta(fileId);
      let startUrl = cachedMeta?.resolvedUrl || defaultStartUrl;
      let result = await fetchDriveWithSafeRedirects(startUrl, rangeHeader);

      if (
        cachedMeta &&
        (result.status >= 400 ||
          (result.response?.headers.get('content-type') || '')
            .toLowerCase()
            .includes('text/html'))
      ) {
        metaCache.delete(fileId);
        startUrl = defaultStartUrl;
        result = await fetchDriveWithSafeRedirects(startUrl, rangeHeader);
      }

      if (
        result.response &&
        (result.response.headers.get('content-type') || '')
          .toLowerCase()
          .includes('text/html')
      ) {
        const html = await result.response.text();
        if (
          html.includes('ServiceLogin') ||
          html.includes('accounts.google.com')
        ) {
          return { ok: false, status: 403, errorCode: 'DRIVE_PRIVATE' };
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

      if (result.errorCode) {
        return {
          ok: false,
          status: result.status,
          errorCode: result.errorCode,
        };
      }

      const upstream = result.response;
      if (!upstream) {
        return { ok: false, status: 502, errorCode: 'INVALID_RESPONSE' };
      }

      const ctype = (upstream.headers.get('content-type') || '').toLowerCase();
      if (ctype.includes('text/html')) {
        return { ok: false, status: 403, errorCode: 'DRIVE_PRIVATE' };
      }

      if (upstream.status >= 400) {
        return {
          ok: false,
          status: upstream.status,
          errorCode: 'INVALID_RESPONSE',
        };
      }

      const arrayBuf = await upstream.arrayBuffer();
      const buffer = Buffer.from(arrayBuf);
      if (buffer.length === 0) {
        return { ok: false, status: 502, errorCode: 'INVALID_RESPONSE' };
      }

      const totalFromRange = parseTotalFromContentRange(
        upstream.headers.get('content-range')
      );
      const upstreamLen = Number(upstream.headers.get('content-length') || 0);
      const totalBytes =
        totalFromRange ||
        getValidMeta(fileId)?.totalBytes ||
        (upstream.status === 200 ? upstreamLen : blockStart + buffer.length);

      const meta: VideoMeta = {
        resolvedUrl: result.finalUrl,
        contentType: ctype.startsWith('video/') ? ctype : 'video/mp4',
        totalBytes,
        expiresAt: Date.now() + CACHE_TTL_MS,
      };
      metaCache.set(fileId, meta);
      setCachedBlock(cachedKey, buffer);

      return { ok: true, block: buffer, meta };
    } catch {
      return { ok: false, status: 502, errorCode: 'INVALID_RESPONSE' };
    } finally {
      inFlightBlocks.delete(cachedKey);
    }
  })();

  inFlightBlocks.set(cachedKey, task);
  return task;
}

function parseRangeHeader(rawRange: unknown): { start: number; end?: number } {
  if (typeof rawRange !== 'string') {
    return { start: 0 };
  }
  const match = rawRange.trim().match(/^bytes=(\d+)-(\d*)$/);
  if (!match) {
    return { start: 0 };
  }
  const start = Number(match[1]);
  if (!Number.isFinite(start) || start < 0) {
    return { start: 0 };
  }
  if (match[2]) {
    const end = Number(match[2]);
    if (Number.isFinite(end) && end >= start) {
      return { start, end };
    }
  }
  return { start };
}

function setCorsHeaders(res: ServerResponse): void {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Range');
  res.setHeader(
    'Access-Control-Expose-Headers',
    'Accept-Ranges, Content-Range, Content-Length, Content-Type'
  );
}

export default async function handler(
  req: IncomingMessage & {
    query?: Record<string, string | string[] | undefined>;
  },
  res: ServerResponse
): Promise<void> {
  setCorsHeaders(res);

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Method not allowed.' }));
    return;
  }

  let fileId = '';
  if (typeof req.query?.id === 'string') {
    fileId = req.query.id.trim();
  } else if (Array.isArray(req.query?.id) && typeof req.query.id[0] === 'string') {
    fileId = req.query.id[0].trim();
  } else if (req.url) {
    try {
      const parsed = new URL(req.url, 'http://localhost');
      fileId = (parsed.searchParams.get('id') || '').trim();
    } catch {
      fileId = '';
    }
  }

  if (!DRIVE_ID_REGEX.test(fileId)) {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Invalid Google Drive file ID.' }));
    return;
  }

  const { start, end: requestedEnd } = parseRangeHeader(req.headers.range);

  if (req.method === 'HEAD') {
    const existingMeta = getValidMeta(fileId);
    if (existingMeta) {
      res.statusCode = 200;
      res.setHeader('Content-Type', existingMeta.contentType);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Content-Length', String(existingMeta.totalBytes));
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.end();
      return;
    }
  }

  const blockIndex = Math.floor(start / BLOCK_SIZE);
  const blockStart = blockIndex * BLOCK_SIZE;
  const blockResult = await resolveAndFetchBlock(fileId, blockIndex);

  if (!blockResult.ok) {
    if (blockResult.errorCode === 'DRIVE_PRIVATE') {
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

    res.statusCode = blockResult.status || 502;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Unable to load video from Google Drive.' }));
    return;
  }

  const { block, meta } = blockResult;

  if (start >= meta.totalBytes) {
    res.statusCode = 416;
    res.setHeader('Content-Range', `bytes */${meta.totalBytes}`);
    res.end();
    return;
  }

  const maxBlockEnd = blockStart + block.length - 1;
  const clampedEnd = Math.min(
    requestedEnd !== undefined ? requestedEnd : maxBlockEnd,
    maxBlockEnd,
    meta.totalBytes - 1
  );

  const localStart = start - blockStart;
  const localEnd = clampedEnd - blockStart;
  const slice = block.subarray(localStart, localEnd + 1);

  res.statusCode = 206;
  res.setHeader('Content-Type', meta.contentType);
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.setHeader(
    'Content-Range',
    `bytes ${start}-${clampedEnd}/${meta.totalBytes}`
  );
  res.setHeader('Content-Length', String(slice.length));

  if (req.method === 'HEAD') {
    res.end();
    return;
  }

  res.end(slice);
}
