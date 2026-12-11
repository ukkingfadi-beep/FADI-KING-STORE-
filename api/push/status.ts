import type { IncomingMessage, ServerResponse } from 'node:http';

function isFcmServerConfigured(): boolean {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (!raw) return false;
  try {
    const parsed = JSON.parse(raw) as { client_email?: string; private_key?: string };
    return Boolean(parsed.client_email && parsed.private_key);
  } catch {
    return false;
  }
}

export default function handler(req: IncomingMessage, res: ServerResponse): void {
  if (req.method && req.method !== 'GET') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Method not allowed.' }));
    return;
  }
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(
    JSON.stringify({
      fcmServerConfigured: isFcmServerConfigured(),
    })
  );
}
