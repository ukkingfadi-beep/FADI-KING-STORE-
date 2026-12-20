import type { IncomingMessage, ServerResponse } from 'node:http';
import { sanitizeText } from '../server/auth';
import {
  dispatchFcmPush,
  isFcmServerConfigured,
  isVerifiedAdminUser,
  verifyFirebaseIdToken,
} from '../server/fcm';

type ReqWithExtras = IncomingMessage & {
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
};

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

function readJsonBody(req: ReqWithExtras, maxBytes = 64 * 1024): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return Promise.resolve(req.body as Record<string, unknown>);
  }
  if (typeof req.body === 'string') {
    try {
      const parsed = JSON.parse(req.body) as unknown;
      return Promise.resolve(
        parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {}
      );
    } catch {
      return Promise.resolve({});
    }
  }
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk: Buffer) => {
      if (raw.length < maxBytes) raw += chunk.toString('utf8');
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

function extractBearer(req: ReqWithExtras): string {
  const rawAuth = req.headers.authorization;
  const authHeader = Array.isArray(rawAuth) ? rawAuth[0] || '' : rawAuth || '';
  return authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
}

function resolveAction(req: ReqWithExtras): 'status' | 'deposit-alert' | 'broadcast' | '' {
  const rawQueryAction = req.query?.action;
  const queryAction = (
    Array.isArray(rawQueryAction) ? rawQueryAction[0] : rawQueryAction || ''
  )
    .trim()
    .toLowerCase();
  if (queryAction === 'status' || queryAction === 'deposit-alert' || queryAction === 'broadcast') {
    return queryAction;
  }

  try {
    const parsed = new URL(req.url || '/', 'https://fadi-king-store11.vercel.app');
    const spAction = (parsed.searchParams.get('action') || '').trim().toLowerCase();
    if (spAction === 'status' || spAction === 'deposit-alert' || spAction === 'broadcast') {
      return spAction;
    }
    const p = parsed.pathname.toLowerCase();
    if (p.endsWith('/status')) return 'status';
    if (p.endsWith('/deposit-alert')) return 'deposit-alert';
    if (p.endsWith('/broadcast')) return 'broadcast';
  } catch {
    // ignore malformed URL
  }
  return '';
}

function handleStatus(req: ReqWithExtras, res: ServerResponse): void {
  if (req.method && req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }
  sendJson(
    res,
    200,
    {
      fcmServerConfigured: isFcmServerConfigured(),
    },
    'no-store'
  );
}

async function handleDepositAlert(req: ReqWithExtras, res: ServerResponse): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  const bearer = extractBearer(req);
  const fbUser = bearer ? await verifyFirebaseIdToken(bearer) : null;
  if (!fbUser) {
    sendJson(res, 401, { error: 'Valid Firebase authentication required.' });
    return;
  }

  const body = await readJsonBody(req);
  const amount = Number(body.amountSubmitted);
  const paymentMethod = sanitizeText(body.paymentMethod, 60);
  const transactionRef = sanitizeText(body.transactionRef, 120);
  const username = sanitizeText(body.username, 40) || fbUser.email.split('@')[0] || 'User';

  if (!Number.isFinite(amount) || amount <= 0 || !paymentMethod || !transactionRef) {
    sendJson(res, 400, { error: 'Invalid deposit alert payload.' });
    return;
  }

  try {
    const result = await dispatchFcmPush({
      roleFilter: 'admin',
      title: `New Deposit Request: $${amount.toFixed(2)}`,
      body: `@${username} submitted ${paymentMethod} (TID: ${transactionRef}). Tap to verify.`,
      url: '/?tab=admin',
      tag: `deposit-${Date.now()}`,
      type: 'deposit_alert',
      highPriority: true,
    });
    sendJson(res, 200, { ok: true, ...result });
  } catch {
    sendJson(res, 200, { ok: true, dispatched: 0, mode: 'realtime-firestore' });
  }
}

async function handleBroadcast(req: ReqWithExtras, res: ServerResponse): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  const bearer = extractBearer(req);
  const fbUser = bearer ? await verifyFirebaseIdToken(bearer) : null;
  if (!fbUser) {
    sendJson(res, 401, { error: 'Valid Firebase authentication required.' });
    return;
  }

  const adminOk = await isVerifiedAdminUser(fbUser);
  if (!adminOk) {
    sendJson(res, 403, { error: 'Admin role required to send push broadcasts.' });
    return;
  }

  const body = await readJsonBody(req);
  const title = sanitizeText(body.title, 100);
  const msgBody = sanitizeText(body.body, 300);
  const url = typeof body.url === 'string' && body.url.startsWith('/') ? body.url : '/';
  const type = body.type === 'release' ? 'release' : 'broadcast';

  if (!title || !msgBody) {
    sendJson(res, 400, { error: 'Broadcast title and body are required.' });
    return;
  }

  try {
    const result = await dispatchFcmPush({
      title,
      body: msgBody,
      url,
      tag: `broadcast-${Date.now()}`,
      type,
      highPriority: type === 'release',
    });
    sendJson(res, 200, { ok: true, ...result });
  } catch {
    sendJson(res, 200, { ok: true, dispatched: 0, mode: 'realtime-firestore' });
  }
}

export default async function handler(req: ReqWithExtras, res: ServerResponse): Promise<void> {
  const action = resolveAction(req);
  if (action === 'status') {
    handleStatus(req, res);
    return;
  }
  if (action === 'deposit-alert') {
    await handleDepositAlert(req, res);
    return;
  }
  if (action === 'broadcast') {
    await handleBroadcast(req, res);
    return;
  }
  sendJson(res, 404, { error: 'Unknown push action. Use status, deposit-alert, or broadcast.' });
}
