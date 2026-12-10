import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { fetchLiveOgMeta, injectDynamicOgIntoHtml } from '../server/ogMeta';

function readBuiltHtml(): string {
  const candidates = [
    path.resolve(process.cwd(), 'dist', 'index.html'),
    path.resolve(process.cwd(), 'index.html'),
  ];
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        return fs.readFileSync(candidate, 'utf8');
      }
    } catch {
      // Try next candidate
    }
  }
  return '';
}

function resolveRequestOrigin(req: IncomingMessage): string | undefined {
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').trim();
  const proto = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
  if (!host) return undefined;
  return `${proto === 'http' ? 'http' : 'https'}://${host}`;
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Method not allowed.' }));
    return;
  }

  const baseHtml = readBuiltHtml();
  if (!baseHtml) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Storefront HTML template unavailable.');
    return;
  }

  const meta = await fetchLiveOgMeta(true);
  const origin = resolveRequestOrigin(req);
  const html = injectDynamicOgIntoHtml(baseHtml, meta, origin);

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  res.end(html);
}
