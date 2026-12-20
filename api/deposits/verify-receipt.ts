import { verifyFirebaseIdToken } from '../../server/fcm';
import {
  RECEIPT_MAX_BYTES,
  RECEIPT_MIN_BYTES,
  detectImageMagicMime,
  scanReceiptWithGeminiVision,
  signVerificationToken,
  validateReceiptFields,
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

const ALLOWED_EXT_RE = /\.(jpe?g|png)$/i;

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

  const body = req.body || {};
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
    res.status(400).json({ ok: false, aiStatus: 'UNVERIFIED', reason: fieldError });
    return;
  }

  if (
    !ALLOWED_EXT_RE.test(fileName) ||
    !['image/jpeg', 'image/jpg', 'image/png'].includes(fileMime)
  ) {
    res.status(400).json({
      ok: false,
      aiStatus: 'UNVERIFIED',
      reason: 'Only JPG, JPEG, and PNG payment receipt images are accepted.',
    });
    return;
  }

  const strippedBase64 = rawBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
  if (!strippedBase64) {
    res.status(400).json({
      ok: false,
      aiStatus: 'UNVERIFIED',
      reason: 'Payment receipt image is required.',
    });
    return;
  }

  const buffer = Buffer.from(strippedBase64, 'base64');
  if (buffer.length < RECEIPT_MIN_BYTES) {
    res.status(400).json({
      ok: false,
      aiStatus: 'UNVERIFIED',
      reason: `Receipt image is too small (${Math.round(buffer.length / 1024)} KB). Minimum allowed size is 100 KB.`,
    });
    return;
  }
  if (buffer.length > RECEIPT_MAX_BYTES) {
    res.status(400).json({
      ok: false,
      aiStatus: 'UNVERIFIED',
      reason: `Receipt image is too large (${(buffer.length / (1024 * 1024)).toFixed(1)} MB). Maximum allowed size is 5 MB.`,
    });
    return;
  }

  const magicMime = detectImageMagicMime(buffer);
  if (!magicMime) {
    res.status(400).json({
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
    });

    if (!scanResult.ok) {
      res.status(400).json(scanResult);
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

    res.status(200).json({
      ...scanResult,
      auditId,
      verificationToken,
    });
  } catch (err) {
    console.error('[api/deposits/verify-receipt] AI scan error:', err);
    res.status(503).json({
      ok: false,
      aiStatus: 'UNVERIFIED',
      reason: 'Automated receipt scanner is temporarily unavailable. Please try again in a moment.',
    });
  }
}
