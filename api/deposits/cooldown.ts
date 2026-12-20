import { verifyFirebaseIdToken } from '../../server/fcm';
import { DEPOSIT_MAX_FAILED_ATTEMPTS } from '../../server/receiptScanCore';

interface VercelLikeRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
}

interface VercelLikeResponse {
  status: (code: number) => VercelLikeResponse;
  setHeader?: (name: string, value: string) => void;
  json: (data: unknown) => void;
}

export default async function handler(
  req: VercelLikeRequest,
  res: VercelLikeResponse
): Promise<void> {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }
  const rawAuth = req.headers.authorization;
  const authHeader = Array.isArray(rawAuth) ? rawAuth[0] || '' : rawAuth || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const fbUser = bearer ? await verifyFirebaseIdToken(bearer) : null;
  if (!fbUser) {
    res.status(401).json({ error: 'Please sign in with your Google email first.' });
    return;
  }
  res.setHeader?.('Cache-Control', 'no-store');
  res.status(200).json({
    userId: fbUser.uid,
    cooldownUntil: 0,
    expiresAt: 0,
    failedAttempts: 0,
    attemptsRemaining: DEPOSIT_MAX_FAILED_ATTEMPTS,
    reason: '',
    serverNow: Date.now(),
  });
}
