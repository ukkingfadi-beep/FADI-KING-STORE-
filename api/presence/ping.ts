import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

const presenceSessions = new Map<string, number>();
const HTTP_PRESENCE_TTL_MS = 60_000;

function readJsonBody(req: IncomingMessage & { body?: unknown }): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return Promise.resolve(req.body as Record<string, unknown>);
  }
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk: Buffer) => {
      if (raw.length < 16_384) raw += chunk.toString('utf8');
    });
    req.on('end', () => {
      try {
        resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

export default async function handler(
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse
): Promise<void> {
  if (req.method !== 'POST' && req.method !== 'GET') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Method not allowed.' }));
    return;
  }

  const now = Date.now();
  const cutoff = now - HTTP_PRESENCE_TTL_MS;
  for (const [sid, ts] of presenceSessions.entries()) {
    if (ts < cutoff) presenceSessions.delete(sid);
  }

  const body = req.method === 'POST' ? await readJsonBody(req) : {};
  const rawSid = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
  const sid = /^[a-zA-Z0-9_-]{4,80}$/.test(rawSid)
    ? rawSid
    : `anon_${crypto.randomBytes(6).toString('hex')}`;

  presenceSessions.set(sid, now);
  const count = Math.max(presenceSessions.size, 1);

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify({ sessionId: sid, count }));
}
