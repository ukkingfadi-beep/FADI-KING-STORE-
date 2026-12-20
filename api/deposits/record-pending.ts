import {
  autoApproveDepositInFirestoreServer,
  isFcmServerConfigured,
  verifyFirebaseIdToken,
} from '../../server/fcm';
import {
  getTodayPktIso,
  verifyVerificationToken,
} from '../../server/receiptScanCore';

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
    res.status(401).json({ error: 'Please sign in with your Google email first.' });
    return;
  }
  const verificationToken = String(req.body?.verificationToken ?? '').trim();
  const tid = String(req.body?.tid ?? '').trim();
  const depositId = String(req.body?.depositId ?? '').trim();
  const amountUsd = Number(req.body?.amountUsd ?? 0);
  const paymentMethod = String(req.body?.paymentMethod ?? '').trim();
  const payload = verifyVerificationToken(verificationToken);
  if (
    !payload ||
    payload.uid !== fbUser.uid ||
    payload.tid !== tid ||
    Date.now() - payload.issuedAt > 10 * 60 * 1000
  ) {
    res.status(403).json({ error: 'Invalid or expired receipt verification token.' });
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
  }

  res.status(200).json({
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
