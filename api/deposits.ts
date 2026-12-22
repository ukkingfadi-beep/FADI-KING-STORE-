import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  autoApproveDepositInFirestoreServer,
  isFcmServerConfigured,
  verifyFirebaseIdToken,
} from '../server/fcm';
import {
  DEPOSIT_MAX_FAILED_ATTEMPTS,
  RECEIPT_MAX_BYTES,
  RECEIPT_MIN_BYTES,
  ReceiptScanTimeoutError,
  detectImageMagicMime,
  getTodayPktIso,
  scanReceiptWithGeminiVision,
  signVerificationToken,
  validateReceiptFields,
  verifyVerificationToken,
} from '../server/receiptScanCore';

type ReqWithExtras = IncomingMessage & {
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
};

const ALLOWED_EXT_RE = /\.(jpe?g|png)$/i;
const MAX_DEPOSIT_BODY_BYTES = 8 * 1024 * 1024;

function sendJson(
  res: ServerResponse,
  statusCode: number,
  payload: unknown,
  cacheControl?: string
): void {
  if (res.writableEnded) return;
  try {
    if (!res.headersSent) {
      res.statusCode = statusCode;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      if (cacheControl) {
        res.setHeader('Cache-Control', cacheControl);
      }
    }
    res.end(JSON.stringify(payload));
  } catch (err) {
    console.error('[api/deposits] failed to serialize JSON response:', err);
    if (!res.writableEnded) {
      res.end('{"ok":false,"error":"Internal server error."}');
    }
  }
}

type ReadBodyResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; status: number; error: string };

function readJsonBody(
  req: ReqWithExtras,
  maxBytes = MAX_DEPOSIT_BODY_BYTES
): Promise<ReadBodyResult> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return Promise.resolve({ ok: true, data: req.body as Record<string, unknown> });
  }
  if (typeof req.body === 'string' || Buffer.isBuffer(req.body)) {
    const raw = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : req.body;
    if (Buffer.byteLength(raw, 'utf8') > maxBytes) {
      return Promise.resolve({
        ok: false,
        status: 413,
        error: 'Request payload is too large. Please upload a smaller receipt image (under 3 MB).',
      });
    }
    try {
      const parsed = raw ? (JSON.parse(raw) as unknown) : {};
      return Promise.resolve({
        ok: true,
        data: parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {},
      });
    } catch {
      return Promise.resolve({ ok: false, status: 400, error: 'Malformed JSON request body.' });
    }
  }
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let total = 0;
    let overflowed = false;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > maxBytes) {
        overflowed = true;
        chunks.length = 0;
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (overflowed) {
        resolve({
          ok: false,
          status: 413,
          error: 'Request payload is too large. Please upload a smaller receipt image (under 3 MB).',
        });
        return;
      }
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        const parsed = raw ? (JSON.parse(raw) as unknown) : {};
        resolve({
          ok: true,
          data: parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {},
        });
      } catch {
        resolve({ ok: false, status: 400, error: 'Malformed JSON request body.' });
      }
    });
    req.on('error', () => {
      resolve({ ok: false, status: 400, error: 'Could not read request body.' });
    });
  });
}

function extractBearer(req: ReqWithExtras): string {
  const rawAuth = req.headers.authorization;
  const authHeader = Array.isArray(rawAuth) ? rawAuth[0] || '' : rawAuth || '';
  return authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
}

function resolveAction(req: ReqWithExtras): 'cooldown' | 'verify-receipt' | 'record-pending' | '' {
  const rawQueryAction = req.query?.action;
  const queryAction = (
    Array.isArray(rawQueryAction) ? rawQueryAction[0] : rawQueryAction || ''
  )
    .trim()
    .toLowerCase();
  if (
    queryAction === 'cooldown' ||
    queryAction === 'verify-receipt' ||
    queryAction === 'record-pending'
  ) {
    return queryAction;
  }

  try {
    const parsed = new URL(req.url || '/', 'https://fadi-king-store11.vercel.app');
    const spAction = (parsed.searchParams.get('action') || '').trim().toLowerCase();
    if (
      spAction === 'cooldown' ||
      spAction === 'verify-receipt' ||
      spAction === 'record-pending'
    ) {
      return spAction;
    }
    const p = parsed.pathname.toLowerCase();
    if (p.endsWith('/cooldown')) return 'cooldown';
    if (p.endsWith('/verify-receipt')) return 'verify-receipt';
    if (p.endsWith('/record-pending')) return 'record-pending';
  } catch {
    // ignore malformed URL
  }
  return '';
}

async function handleCooldown(req: ReqWithExtras, res: ServerResponse): Promise<void> {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }
  const bearer = extractBearer(req);
  const fbUser = bearer ? await verifyFirebaseIdToken(bearer) : null;
  if (!fbUser) {
    sendJson(res, 401, { error: 'Please sign in with your Google email first.' });
    return;
  }
  sendJson(
    res,
    200,
    {
      userId: fbUser.uid,
      cooldownUntil: 0,
      expiresAt: 0,
      failedAttempts: 0,
      attemptsRemaining: DEPOSIT_MAX_FAILED_ATTEMPTS,
      reason: '',
      serverNow: Date.now(),
    },
    'no-store'
  );
}

async function handleVerifyReceipt(req: ReqWithExtras, res: ServerResponse): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  const bearer = extractBearer(req);
  const fbUser = bearer ? await verifyFirebaseIdToken(bearer) : null;
  if (!fbUser) {
    sendJson(res, 401, { error: 'Please sign in with your Google email first.' });
    return;
  }

  const bodyResult = await readJsonBody(req);
  if (!bodyResult.ok) {
    sendJson(res, bodyResult.status, {
      ok: false,
      aiStatus: 'UNVERIFIED',
      fallbackPendingAllowed: bodyResult.status >= 500,
      error: bodyResult.error,
      reason: bodyResult.error,
    });
    return;
  }
  const body = bodyResult.data;
  const tid = String(body.tid ?? '').trim();
  const amountPkr = Number(body.amountPkr);
  const senderName = String(body.senderName ?? '').trim();
  const senderMobile = String(body.senderMobile ?? '').trim();
  const paymentMethod = String(body.paymentMethod ?? '').trim();
  const fileName = String(body.fileName ?? '').trim();
  const fileMime = String(body.fileMime ?? '').trim().toLowerCase();
  const rawBase64 = String(body.receiptBase64 ?? '').trim();

  const fieldError = validateReceiptFields({
    tid,
    amountPkr,
    senderName,
    senderMobile,
    paymentMethod,
  });
  if (fieldError) {
    sendJson(res, 400, { ok: false, aiStatus: 'UNVERIFIED', reason: fieldError });
    return;
  }

  if (
    !ALLOWED_EXT_RE.test(fileName) ||
    !['image/jpeg', 'image/jpg', 'image/png'].includes(fileMime)
  ) {
    sendJson(res, 400, {
      ok: false,
      aiStatus: 'UNVERIFIED',
      reason: 'Only JPG, JPEG, and PNG payment receipt images are accepted.',
    });
    return;
  }

  const strippedBase64 = rawBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
  if (!strippedBase64) {
    sendJson(res, 400, {
      ok: false,
      aiStatus: 'UNVERIFIED',
      reason: 'Payment receipt image is required.',
    });
    return;
  }

  let buffer: Buffer;
  try {
    buffer = Buffer.from(strippedBase64, 'base64');
  } catch {
    sendJson(res, 400, {
      ok: false,
      aiStatus: 'UNVERIFIED',
      reason: 'Could not decode uploaded receipt image. Please upload a valid JPG or PNG file.',
    });
    return;
  }
  if (buffer.length < RECEIPT_MIN_BYTES) {
    sendJson(res, 400, {
      ok: false,
      aiStatus: 'UNVERIFIED',
      reason: `Receipt image is too small (${Math.round(buffer.length / 1024)} KB). Minimum allowed size is 100 KB.`,
    });
    return;
  }
  if (buffer.length > RECEIPT_MAX_BYTES) {
    sendJson(res, 400, {
      ok: false,
      aiStatus: 'UNVERIFIED',
      reason: `Receipt image is too large (${(buffer.length / (1024 * 1024)).toFixed(1)} MB). Maximum allowed size is 5 MB.`,
    });
    return;
  }

  const magicMime = detectImageMagicMime(buffer);
  if (!magicMime) {
    sendJson(res, 400, {
      ok: false,
      aiStatus: 'UNVERIFIED',
      reason: 'Invalid image file signature. Upload a real JPG or PNG receipt screenshot.',
    });
    return;
  }

  try {
    const scanResult = await scanReceiptWithGeminiVision({
      imageBase64: strippedBase64,
      mimeType: magicMime,
      expectedTid: tid,
      expectedAmountPkr: amountPkr,
      expectedSenderMobile: senderMobile,
      paymentMethod,
      timeoutMs: process.env.VERCEL ? 8000 : 15000,
    });

    if (!scanResult.ok) {
      sendJson(res, 400, scanResult);
      return;
    }

    const auditId = `aud_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const verificationToken = signVerificationToken({
      uid: fbUser.uid,
      tid,
      amountPkr: Math.round(amountPkr),
      aiStatus: scanResult.aiStatus,
      autoApproveEligible: scanResult.autoApproveEligible,
      auditId,
      issuedAt: Date.now(),
    });

    sendJson(res, 200, {
      ...scanResult,
      auditId,
      verificationToken,
    });
  } catch (err) {
    const isTimeout = err instanceof ReceiptScanTimeoutError;
    console.error('[api/deposits?action=verify-receipt] AI scan error:', err);
    sendJson(res, isTimeout ? 504 : 503, {
      ok: false,
      aiStatus: 'UNVERIFIED',
      fallbackPendingAllowed: true,
      error: isTimeout
        ? 'AI receipt scanner timed out.'
        : 'Automated receipt scanner is temporarily unavailable.',
      reason: isTimeout
        ? 'AI receipt scanner timed out. Your receipt can still be saved as Pending for manual Admin review.'
        : 'Automated receipt scanner is temporarily unavailable. Your receipt can still be saved as Pending for manual Admin review.',
    });
  }
}

async function handleRecordPending(req: ReqWithExtras, res: ServerResponse): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }
  const bearer = extractBearer(req);
  const fbUser = bearer ? await verifyFirebaseIdToken(bearer) : null;
  if (!fbUser) {
    sendJson(res, 401, { error: 'Please sign in with your Google email first.' });
    return;
  }

  const bodyResult = await readJsonBody(req, 64 * 1024);
  if (!bodyResult.ok) {
    sendJson(res, bodyResult.status, { error: bodyResult.error });
    return;
  }
  const body = bodyResult.data;
  const verificationToken = String(body.verificationToken ?? '').trim();
  const tid = String(body.tid ?? '').trim();
  const depositId = String(body.depositId ?? '').trim();
  const amountUsd = Number(body.amountUsd ?? 0);
  const paymentMethod = String(body.paymentMethod ?? '').trim();
  const payload = verifyVerificationToken(verificationToken);
  if (
    !payload ||
    payload.uid !== fbUser.uid ||
    payload.tid !== tid ||
    Date.now() - payload.issuedAt > 10 * 60 * 1000
  ) {
    sendJson(res, 403, { error: 'Invalid or expired receipt verification token.' });
    return;
  }

  let autoApprovedOnServer = false;
  if (
    payload.autoApproveEligible &&
    isFcmServerConfigured() &&
    /^[A-Za-z0-9_-]{4,120}$/.test(depositId) &&
    Number.isFinite(amountUsd) &&
    amountUsd > 0
  ) {
    try {
      const autoRes = await autoApproveDepositInFirestoreServer({
        depositId,
        userId: fbUser.uid,
        amountApprovedUsd: amountUsd,
        paymentMethod: paymentMethod || 'Verified Receipt',
        tid,
        adminNote: `AUTO-APPROVED: Date, TID, Sender & Amount matched (PKT ${getTodayPktIso()}).`,
      });
      if (autoRes.applied) {
        autoApprovedOnServer = true;
      }
    } catch (err) {
      console.error('[api/deposits?action=record-pending] auto-approve error:', err);
    }
  }

  sendJson(res, 200, {
    ok: true,
    cooldownUntil: 0,
    expiresAt: 0,
    autoApprovedOnServer,
    autoApproveEligible: Boolean(payload.autoApproveEligible),
    reason: autoApprovedOnServer
      ? 'All checks passed! Your deposit was Auto-Approved and credited to your wallet.'
      : 'Deposit submitted to the verification pipeline.',
  });
}

export default async function handler(req: ReqWithExtras, res: ServerResponse): Promise<void> {
  try {
    const action = resolveAction(req);
    if (action === 'cooldown') {
      await handleCooldown(req, res);
      return;
    }
    if (action === 'verify-receipt') {
      await handleVerifyReceipt(req, res);
      return;
    }
    if (action === 'record-pending') {
      await handleRecordPending(req, res);
      return;
    }
    sendJson(res, 404, {
      ok: false,
      error: 'Unknown deposits action. Use cooldown, verify-receipt, or record-pending.',
    });
  } catch (err) {
    console.error('[api/deposits] unhandled handler error:', err);
    sendJson(res, 500, {
      ok: false,
      aiStatus: 'UNVERIFIED',
      fallbackPendingAllowed: true,
      error: 'Receipt verification service encountered a temporary server error.',
      reason:
        'Automated receipt scanner encountered a temporary error. Your receipt can still be submitted as Pending for manual Admin review.',
    });
  }
}
