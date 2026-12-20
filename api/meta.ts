import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';

type ReqWithExtras = IncomingMessage & {
  query?: Record<string, string | string[] | undefined>;
};

const DEFAULT_META = {
  siteName: 'FADI KING STORE',
  title: 'Fadi King MD Digital Store — Official Fadi King Store & VIP Toolkit',
  description:
    'Fadi King MD Digital Store (Fadi King Store, Fahad King Store & Mr Fadi King Store) — Official FADI KING MD VIP digital toolkit, pro apps, security utilities, and instant wallet delivery.',
  imageUrl: '/brand-dp.jpg',
  logoUrl: '/brand-dp.jpg',
  updatedAt: '',
};

const ALLOWED_BRAND_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

function sendJson(
  res: ServerResponse,
  statusCode: number,
  payload: unknown,
  cacheControl?: string
): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  if (cacheControl) {
    res.setHeader('Cache-Control', cacheControl);
  }
  res.end(JSON.stringify(payload));
}

function readFirebaseClientConfig(): {
  projectId: string;
  firestoreDatabaseId: string;
  apiKey: string;
} {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {
        projectId?: string;
        firestoreDatabaseId?: string;
        apiKey?: string;
      };
      if (parsed.projectId && parsed.projectId !== 'remixed-project-id') {
        return {
          projectId: String(parsed.projectId).trim(),
          firestoreDatabaseId:
            String(parsed.firestoreDatabaseId || '(default)').trim() || '(default)',
          apiKey: String(parsed.apiKey || '').trim(),
        };
      }
    }
  } catch {
    // Fall back to environment variables
  }
  return {
    projectId: String(process.env.VITE_FIREBASE_PROJECT_ID || '').trim(),
    firestoreDatabaseId:
      String(process.env.VITE_FIREBASE_DATABASE_ID || '(default)').trim() || '(default)',
    apiKey: String(process.env.VITE_FIREBASE_API_KEY || '').trim(),
  };
}

function resolveAction(req: ReqWithExtras): 'meta' | 'refresh' | 'brand-image' {
  const rawQueryAction = req.query?.action;
  const queryAction = (
    Array.isArray(rawQueryAction) ? rawQueryAction[0] : rawQueryAction || ''
  )
    .trim()
    .toLowerCase();
  if (queryAction === 'refresh' || queryAction === 'brand-image' || queryAction === 'meta') {
    return queryAction;
  }

  try {
    const parsed = new URL(req.url || '/', 'https://fadi-king-store11.vercel.app');
    const spAction = (parsed.searchParams.get('action') || '').trim().toLowerCase();
    if (spAction === 'refresh' || spAction === 'brand-image' || spAction === 'meta') {
      return spAction;
    }
    const p = parsed.pathname.toLowerCase();
    if (p.endsWith('/refresh')) return 'refresh';
    if (p.includes('/brand-image')) return 'brand-image';
  } catch {
    // Default to meta
  }
  return 'meta';
}

async function fetchBrandMediaImageById(
  assetId: string
): Promise<{ buffer: Buffer; contentType: string } | null> {
  const cleanId = assetId.trim();
  if (!/^[a-zA-Z0-9_-]{3,80}$/.test(cleanId)) {
    return null;
  }

  const cfg = readFirebaseClientConfig();
  if (!cfg.projectId || !cfg.apiKey) {
    return null;
  }

  const baseDocUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    cfg.projectId
  )}/databases/${encodeURIComponent(
    cfg.firestoreDatabaseId
  )}/documents/media_assets/${encodeURIComponent(cleanId)}`;

  try {
    const metaRes = await fetch(`${baseDocUrl}?key=${encodeURIComponent(cfg.apiKey)}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(4000),
    });
    if (!metaRes.ok) return null;

    const metaJson = (await metaRes.json()) as {
      fields?: {
        kind?: { stringValue?: string };
        mimeType?: { stringValue?: string };
        chunkCount?: { integerValue?: string; doubleValue?: number };
      };
    };
    const kind = String(metaJson.fields?.kind?.stringValue || '').toLowerCase();
    const rawMime = String(metaJson.fields?.mimeType?.stringValue || '').toLowerCase();
    if (kind !== 'image' || !ALLOWED_BRAND_IMAGE_MIMES.has(rawMime)) {
      return null;
    }

    const rawChunkCount = Number(
      metaJson.fields?.chunkCount?.integerValue ?? metaJson.fields?.chunkCount?.doubleValue ?? 1
    );
    const chunkCount = Math.min(
      20,
      Math.max(1, Number.isFinite(rawChunkCount) ? Math.floor(rawChunkCount) : 1)
    );

    // Fetch individual chunk docs via GET (works even when Firestore rules forbid collection list)
    const directChunkResults = await Promise.all(
      Array.from({ length: chunkCount }, async (_, idx) => {
        const chunkRes = await fetch(
          `${baseDocUrl}/chunks/c_${idx}?key=${encodeURIComponent(cfg.apiKey)}`,
          {
            headers: { Accept: 'application/json' },
            signal: AbortSignal.timeout(6000),
          }
        );
        if (!chunkRes.ok) return null;
        const json = (await chunkRes.json()) as {
          fields?: {
            data?: { stringValue?: string };
          };
        };
        const b64 = String(json.fields?.data?.stringValue || '');
        return b64 ? Buffer.from(b64, 'base64') : null;
      })
    );

    let fullBuffer: Buffer | null = null;
    if (directChunkResults.every((b) => b !== null)) {
      fullBuffer = Buffer.concat(directChunkResults as Buffer[]);
    } else {
      const chunksRes = await fetch(
        `${baseDocUrl}/chunks?pageSize=20&key=${encodeURIComponent(cfg.apiKey)}`,
        {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(6000),
        }
      );
      if (!chunksRes.ok) return null;

      const chunksJson = (await chunksRes.json()) as {
        documents?: {
          fields?: {
            index?: { integerValue?: string; doubleValue?: number };
            data?: { stringValue?: string };
          };
        }[];
      };
      const docs = Array.isArray(chunksJson.documents) ? chunksJson.documents : [];
      if (docs.length === 0) return null;

      docs.sort((a, b) => {
        const idxA = Number(a.fields?.index?.integerValue ?? a.fields?.index?.doubleValue ?? 0);
        const idxB = Number(b.fields?.index?.integerValue ?? b.fields?.index?.doubleValue ?? 0);
        return idxA - idxB;
      });

      const buffers = docs.map((d) =>
        Buffer.from(String(d.fields?.data?.stringValue || ''), 'base64')
      );
      fullBuffer = Buffer.concat(buffers);
    }

    if (!fullBuffer || fullBuffer.length === 0) return null;

    return {
      buffer: fullBuffer,
      contentType: rawMime === 'image/jpg' ? 'image/jpeg' : rawMime,
    };
  } catch {
    return null;
  }
}

async function handleBrandImage(req: ReqWithExtras, res: ServerResponse): Promise<void> {
  if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  let assetId = '';
  const rawQueryId = req.query?.id;
  if (typeof rawQueryId === 'string') {
    assetId = rawQueryId.trim();
  } else if (Array.isArray(rawQueryId) && typeof rawQueryId[0] === 'string') {
    assetId = rawQueryId[0].trim();
  } else {
    try {
      const parsedUrl = new URL(req.url || '/', 'https://fadi-king-store11.vercel.app');
      assetId = (parsedUrl.searchParams.get('id') || '').trim();
    } catch {
      assetId = '';
    }
  }

  if (!/^[a-zA-Z0-9_-]{3,80}$/.test(assetId)) {
    sendJson(res, 400, { error: 'Invalid brand image ID.' });
    return;
  }

  const media = await fetchBrandMediaImageById(assetId);
  if (!media) {
    sendJson(res, 404, { error: 'Brand image not found.' });
    return;
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', media.contentType);
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.setHeader('Content-Length', String(media.buffer.length));
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  res.end(media.buffer);
}

function handleRefresh(req: ReqWithExtras, res: ServerResponse): void {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }
  sendJson(res, 200, { ok: true });
}

async function handleMeta(req: ReqWithExtras, res: ServerResponse): Promise<void> {
  if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  let resolved = { ...DEFAULT_META };
  const cfg = readFirebaseClientConfig();
  if (cfg.projectId && cfg.apiKey) {
    const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      cfg.projectId
    )}/databases/${encodeURIComponent(
      cfg.firestoreDatabaseId
    )}/documents/settings/store?key=${encodeURIComponent(cfg.apiKey)}`;
    try {
      const response = await fetch(endpoint, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(2500),
      });
      if (response.ok) {
        const docJson = (await response.json()) as {
          fields?: Record<string, { stringValue?: string }>;
          updateTime?: string;
        };
        const fields = docJson.fields;
        if (fields) {
          resolved = {
            siteName: fields.siteName?.stringValue?.trim() || DEFAULT_META.siteName,
            title: fields.linkPreviewTitle?.stringValue?.trim() || DEFAULT_META.title,
            description:
              fields.linkPreviewDescription?.stringValue?.trim() || DEFAULT_META.description,
            imageUrl: fields.linkPreviewImageUrl?.stringValue?.trim() || DEFAULT_META.imageUrl,
            logoUrl: fields.storeLogoUrl?.stringValue?.trim() || DEFAULT_META.logoUrl,
            updatedAt: docJson.updateTime || '',
          };
        }
      }
    } catch {
      // Fall back to default
    }
  }

  sendJson(res, 200, resolved, 'no-store');
}

export default async function handler(req: ReqWithExtras, res: ServerResponse): Promise<void> {
  const action = resolveAction(req);
  if (action === 'brand-image') {
    await handleBrandImage(req, res);
    return;
  }
  if (action === 'refresh') {
    handleRefresh(req, res);
    return;
  }
  await handleMeta(req, res);
}
