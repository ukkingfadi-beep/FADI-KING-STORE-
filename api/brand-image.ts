import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';

const ALLOWED_BRAND_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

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
    const chunkCount = Math.min(20, Math.max(1, Number.isFinite(rawChunkCount) ? Math.floor(rawChunkCount) : 1));

    // Fetch individual chunk docs via GET (works even when Firestore rules forbid collection list)
    const directChunkResults = await Promise.all(
      Array.from({ length: chunkCount }, async (_, idx) => {
        const res = await fetch(
          `${baseDocUrl}/chunks/c_${idx}?key=${encodeURIComponent(cfg.apiKey)}`,
          {
            headers: { Accept: 'application/json' },
            signal: AbortSignal.timeout(6000),
          }
        );
        if (!res.ok) return null;
        const json = (await res.json()) as {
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
      // Fallback to listing chunks if chunk document IDs differ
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

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Method not allowed.' }));
    return;
  }

  let assetId = '';
  try {
    const parsedUrl = new URL(req.url || '/', 'https://fadi-king-store11.vercel.app');
    assetId = (parsedUrl.searchParams.get('id') || '').trim();
  } catch {
    assetId = '';
  }

  if (!/^[a-zA-Z0-9_-]{3,80}$/.test(assetId)) {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Invalid brand image ID.' }));
    return;
  }

  const media = await fetchBrandMediaImageById(assetId);
  if (!media) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Brand image not found.' }));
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
