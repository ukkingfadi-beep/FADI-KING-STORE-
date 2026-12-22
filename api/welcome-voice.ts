import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  getOrSynthesizeWelcomeVoice,
  getWelcomeVoicePublicStatus,
} from '../server/welcomeVoiceCore';

type ReqWithExtras = IncomingMessage & {
  query?: Record<string, string | string[] | undefined>;
};

function sendJson(res: ServerResponse, statusCode: number, payload: unknown): void {
  if (res.writableEnded) return;
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function getAction(req: ReqWithExtras): string {
  const raw = req.query?.action;
  if (typeof raw === 'string') return raw.trim().toLowerCase();
  if (Array.isArray(raw) && typeof raw[0] === 'string') return raw[0].trim().toLowerCase();
  try {
    const parsed = new URL(req.url || '/', 'https://fadi-king-store11.vercel.app');
    return (parsed.searchParams.get('action') || '').trim().toLowerCase();
  } catch {
    return '';
  }
}

export default async function handler(req: ReqWithExtras, res: ServerResponse): Promise<void> {
  try {
    if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
      sendJson(res, 405, { ok: false, error: 'Method not allowed.' });
      return;
    }

    if (getAction(req) === 'status') {
      sendJson(res, 200, { ok: true, ...getWelcomeVoicePublicStatus() });
      return;
    }

    const result = await getOrSynthesizeWelcomeVoice();
    if (!result.ok) {
      sendJson(res, result.status, {
        ok: false,
        configured: result.configured,
        errorCode: result.errorCode,
        error: result.error,
      });
      return;
    }

    res.statusCode = 200;
    res.setHeader('Content-Type', result.contentType);
    res.setHeader('Content-Length', String(result.buffer.length));
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=21600');
    res.setHeader('X-Voice-Cache', result.fromCache ? 'HIT' : 'MISS');
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    res.end(result.buffer);
  } catch (err) {
    console.error('[api/welcome-voice] unhandled error:', err);
    sendJson(res, 500, {
      ok: false,
      configured: false,
      error: 'Temporary welcome voice error.',
    });
  }
}
