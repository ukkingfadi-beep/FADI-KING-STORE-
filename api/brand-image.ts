import type { IncomingMessage, ServerResponse } from 'node:http';
import { fetchBrandMediaImageById } from '../server/ogMeta';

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
