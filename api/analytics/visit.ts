import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

function readJsonBody(req: IncomingMessage & { body?: unknown }): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return Promise.resolve(req.body as Record<string, unknown>);
  }
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk: Buffer) => {
      if (raw.length < 32_768) raw += chunk.toString('utf8');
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
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Method not allowed.' }));
    return;
  }

  const body = await readJsonBody(req);
  const rawVisitorId = typeof body.visitorId === 'string' ? body.visitorId.trim() : '';
  const visitorId = /^[a-zA-Z0-9_-]{4,80}$/.test(rawVisitorId)
    ? rawVisitorId
    : `vis_${crypto.randomBytes(8).toString('hex')}`;

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(
    JSON.stringify({
      ok: true,
      visitorId,
      totalVisitors: 1,
      activeUsers: 1,
    })
  );
}
