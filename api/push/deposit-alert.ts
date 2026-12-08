import { sanitizeText } from '../../server/auth';
import { dispatchFcmPush, verifyFirebaseIdToken } from '../../server/fcm';

interface VercelLikeRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: Record<string, unknown>;
}

interface VercelLikeResponse {
  status: (code: number) => VercelLikeResponse;
  json: (data: unknown) => void;
}

export default async function handler(
  req: VercelLikeRequest,
  res: VercelLikeResponse
): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  const rawAuth = req.headers.authorization;
  const authHeader = Array.isArray(rawAuth) ? rawAuth[0] || '' : rawAuth || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const fbUser = bearer ? await verifyFirebaseIdToken(bearer) : null;
  if (!fbUser) {
    res.status(401).json({ error: 'Valid Firebase authentication required.' });
    return;
  }

  const amount = Number(req.body?.amountSubmitted);
  const paymentMethod = sanitizeText(req.body?.paymentMethod, 60);
  const transactionRef = sanitizeText(req.body?.transactionRef, 120);
  const username = sanitizeText(req.body?.username, 40) || fbUser.email.split('@')[0] || 'User';

  if (!Number.isFinite(amount) || amount <= 0 || !paymentMethod || !transactionRef) {
    res.status(400).json({ error: 'Invalid deposit alert payload.' });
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
    res.status(200).json({ ok: true, ...result });
  } catch {
    res.status(200).json({ ok: true, dispatched: 0, mode: 'realtime-firestore' });
  }
}
