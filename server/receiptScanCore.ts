import crypto from 'node:crypto';

export const RECEIPT_MIN_BYTES = 100 * 1024; // 100 KB
export const RECEIPT_MAX_BYTES = 5 * 1024 * 1024; // 5 MB
export const DEPOSIT_COOLDOWN_MS = 25 * 60 * 1000; // 25 minutes
export const DEPOSIT_MAX_FAILED_ATTEMPTS = 3;

const TID_RE = /^\d{10,15}$/;
const SENDER_NAME_RE = /^[A-Za-z]+(?: [A-Za-z]+)*$/;
const SENDER_MOBILE_RE = /^03\d{9}$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export type SenderMatchStatus = 'MATCHED' | 'MISMATCH' | 'NOT_VISIBLE';

export interface ReceiptVisionOutput {
  isGenuineReceipt: boolean;
  isReadable: boolean;
  detectedProvider: string;
  extractedTid: string;
  extractedAmountPkr: number;
  extractedDateIso: string;
  extractedDateRaw: string;
  extractedSenderRaw: string;
  confidence: 'high' | 'medium' | 'low';
  rejectionReason: string;
}

export interface ReceiptVerificationChecks {
  genuineReceipt: boolean;
  readable: boolean;
  dateTodayPkt: boolean;
  tidValidFormat: boolean;
  tidMatches: boolean;
  tidUnique: boolean;
  senderValidFormat: boolean;
  senderMatchStatus: SenderMatchStatus;
  amountMatches: boolean;
}

export interface ServerReceiptValidationResult {
  ok: boolean;
  autoApproveEligible: boolean;
  flaggedForManualReview: boolean;
  aiStatus: 'VERIFIED' | 'MISMATCH' | 'UNVERIFIED';
  isGenuineReceipt: boolean;
  isReadable: boolean;
  detectedProvider: string;
  scannedTid: string;
  scannedAmountPkr: number;
  scannedDateIso: string;
  scannedDateRaw: string;
  expectedDatePkt: string;
  scannedSenderRaw: string;
  confidence: 'high' | 'medium' | 'low';
  dateMatches: boolean;
  tidMatches: boolean;
  tidUnique: boolean;
  senderMatchStatus: SenderMatchStatus;
  amountMatches: boolean;
  mismatchReasons: string[];
  checks: ReceiptVerificationChecks;
  reason: string;
  verificationToken?: string;
}

export function getTodayPktIso(now = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Karachi',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
  } catch {
    const pktMs = now.getTime() + 5 * 60 * 60 * 1000;
    return new Date(pktMs).toISOString().slice(0, 10);
  }
}

export function isRepeatedOrTrivialTid(tid: string): boolean {
  if (/^(\d)\1+$/.test(tid)) return true;
  if (/^(\d{2})\1{4,}$/.test(tid)) return true;
  const asc = '01234567890123456789';
  const desc = '98765432109876543210';
  if (asc.includes(tid) || desc.includes(tid)) return true;
  return false;
}

export function detectImageMagicMime(buffer: Buffer): 'image/jpeg' | 'image/png' | null {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }
  return null;
}

export function validateReceiptFields(input: {
  tid: string;
  amountPkr: number;
  senderName: string;
  senderMobile: string;
  paymentMethod: string;
}): string | null {
  const tid = input.tid.trim();
  if (!TID_RE.test(tid)) {
    return 'Transaction ID (TID) must be strictly 10 to 15 numeric digits only.';
  }
  if (isRepeatedOrTrivialTid(tid)) {
    return 'Invalid TID. Repeated or sequential dummy digits are rejected.';
  }
  const senderName = input.senderName.trim().replace(/\s+/g, ' ');
  if (senderName.length < 3 || senderName.length > 60 || !SENDER_NAME_RE.test(senderName)) {
    return 'Sender Name must contain English letters only (minimum 3 characters).';
  }
  const senderMobile = input.senderMobile.trim();
  if (!SENDER_MOBILE_RE.test(senderMobile)) {
    return 'Sender Mobile Number must be exactly 11 digits starting with 03.';
  }
  if (!Number.isFinite(input.amountPkr) || input.amountPkr < 50 || input.amountPkr > 10_000_000) {
    return 'Enter a valid payment amount in PKR.';
  }
  if (!input.paymentMethod.trim()) {
    return 'Please select a payment method.';
  }
  return null;
}

function normalizePakistaniMobileDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('923') && digits.length === 12) {
    return `0${digits.slice(2)}`;
  }
  if (digits.startsWith('00923') && digits.length === 14) {
    return `0${digits.slice(4)}`;
  }
  return digits;
}

export function evaluateSenderMatch(
  expectedMobile: string,
  extractedSenderRaw: string
): SenderMatchStatus {
  const expected = normalizePakistaniMobileDigits(expectedMobile);
  const raw = (extractedSenderRaw || '').trim();
  if (!raw || raw.toLowerCase() === 'none' || raw.toLowerCase() === 'n/a') {
    return 'NOT_VISIBLE';
  }

  // Handle full unmasked mobile number (including +92 3xx format)
  const rawDigitsOnly = normalizePakistaniMobileDigits(raw);
  if (/^03\d{9}$/.test(rawDigitsOnly)) {
    return rawDigitsOnly === expected ? 'MATCHED' : 'MISMATCH';
  }

  // Handle masked phone/account numbers like 0300****567, 03XX-XXX4567, ****4567
  const cleanedMask = raw
    .replace(/^\+?92(?=\s*3)/, '0')
    .replace(/[\s\-()]/g, '')
    .toUpperCase();

  if (/[*X]/.test(cleanedMask)) {
    // Convert mask characters into regex wildcards and test against expected 11-digit mobile
    const maskChars = cleanedMask.replace(/[^0-9*X]/g, '');
    if (maskChars.length >= 4 && maskChars.length <= 14) {
      const pattern =
        maskChars.length === expected.length
          ? '^' + maskChars.replace(/[*X]/g, '\\d') + '$'
          : maskChars.replace(/^[*X]+/, '').length >= 3
          ? maskChars.replace(/^[*X]+/, '').replace(/[*X]/g, '\\d') + '$'
          : '';
      if (pattern) {
        try {
          if (new RegExp(pattern).test(expected)) {
            return 'MATCHED';
          }
          return 'MISMATCH';
        } catch {
          return 'NOT_VISIBLE';
        }
      }
    }
    return 'NOT_VISIBLE';
  }

  // If visible digits contain at least 4 trailing digits (e.g., short bank account mask or partial number)
  if (rawDigitsOnly.length >= 4 && rawDigitsOnly.length <= 11) {
    if (expected.endsWith(rawDigitsOnly)) return 'MATCHED';
    // If it looks like a mobile number prefix/full mismatch
    if (rawDigitsOnly.startsWith('03') || rawDigitsOnly.startsWith('3')) {
      return 'MISMATCH';
    }
  }

  // If receipt shows a distinct Pakistani mobile/account string that doesn't match
  if (/\d{7,}/.test(rawDigitsOnly)) {
    return expected.includes(rawDigitsOnly) || rawDigitsOnly.includes(expected)
      ? 'MATCHED'
      : 'MISMATCH';
  }

  return 'NOT_VISIBLE';
}

export class ReceiptScanTimeoutError extends Error {
  constructor(message = 'AI receipt scan timed out.') {
    super(message);
    this.name = 'ReceiptScanTimeoutError';
  }
}

type GeminiClientLike = {
  interactions: {
    create: (params: Record<string, unknown>) => Promise<{ output_text?: string }>;
  };
};

async function getGeminiClient(): Promise<GeminiClientLike | null> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return null;
  const mod = await import('@google/genai');
  const GoogleGenAI = mod.GoogleGenAI;
  if (typeof GoogleGenAI !== 'function') {
    throw new Error('Gemini SDK could not be initialized on this server.');
  }
  return new GoogleGenAI({
    apiKey: key,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  }) as unknown as GeminiClientLike;
}

function parseJsonSafe(raw: string): Record<string, unknown> | null {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export function extractRequestIp(
  headers: Record<string, string | string[] | undefined>,
  fallbackIp = ''
): string {
  const xff = headers['x-forwarded-for'];
  const raw = Array.isArray(xff) ? xff[0] : xff || '';
  const first = raw.split(',')[0]?.trim();
  if (first) return first.slice(0, 64);
  const realIp = headers['x-real-ip'];
  const realFirst = (Array.isArray(realIp) ? realIp[0] : realIp || '').trim();
  if (realFirst) return realFirst.slice(0, 64);
  return (fallbackIp || 'unknown').slice(0, 64);
}

const tokenSecret =
  process.env.RECEIPT_TOKEN_SECRET?.trim() ||
  process.env.AUTH_SECRET?.trim() ||
  crypto.randomBytes(32).toString('hex');

export interface VerificationTokenPayload {
  uid: string;
  tid: string;
  amountPkr: number;
  aiStatus: string;
  autoApproveEligible: boolean;
  auditId: string;
  issuedAt: number;
}

export function signVerificationToken(payload: VerificationTokenPayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', tokenSecret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifyVerificationToken(token: string): VerificationTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const body = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!body || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', tokenSecret).update(body).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }
  try {
    const decoded = JSON.parse(
      Buffer.from(body, 'base64url').toString('utf8')
    ) as Partial<VerificationTokenPayload>;
    if (
      typeof decoded.uid !== 'string' ||
      typeof decoded.tid !== 'string' ||
      typeof decoded.amountPkr !== 'number' ||
      typeof decoded.aiStatus !== 'string' ||
      typeof decoded.autoApproveEligible !== 'boolean' ||
      typeof decoded.auditId !== 'string' ||
      typeof decoded.issuedAt !== 'number'
    ) {
      return null;
    }
    return {
      uid: decoded.uid,
      tid: decoded.tid,
      amountPkr: decoded.amountPkr,
      aiStatus: decoded.aiStatus,
      autoApproveEligible: decoded.autoApproveEligible,
      auditId: decoded.auditId,
      issuedAt: decoded.issuedAt,
    };
  } catch {
    return null;
  }
}

export async function scanReceiptWithGeminiVision(params: {
  imageBase64: string;
  mimeType: 'image/jpeg' | 'image/png';
  expectedTid: string;
  expectedAmountPkr: number;
  expectedSenderMobile: string;
  paymentMethod: string;
  expectedDatePkt?: string;
  timeoutMs?: number;
}): Promise<ServerReceiptValidationResult> {
  const ai = await getGeminiClient();
  if (!ai) {
    throw new Error(
      'Receipt scanner service is temporarily unavailable. Please ensure the server AI key is configured.'
    );
  }

  const expectedDatePkt = params.expectedDatePkt || getTodayPktIso();
  const timeoutMs =
    typeof params.timeoutMs === 'number' && params.timeoutMs > 1000 ? params.timeoutMs : 18000;

  const prompt = [
    'You are a strict anti-fraud payment receipt auditor for a Pakistani digital store (FADI KING STORE).',
    'Carefully inspect the attached image and decide whether it is a genuine, clear, unedited payment confirmation receipt from a Pakistani bank or mobile wallet (such as EasyPaisa, JazzCash, SadaPay, NayaPay, HBL, Meezan Bank, UBL, MCB, Allied Bank, Bank Alfalah, Faysal Bank, Raast, 1Link, or similar).',
    'Rules:',
    '1. Reject (isGenuineReceipt=false) memes, selfies, portraits, wallpapers, cartoons, random phone screenshots, WhatsApp/chat text-only screenshots, blank images, or obvious fake/edited templates.',
    '2. Reject (isReadable=false) heavily blurred, cropped, dark, glare-obscured, or unreadable receipts where the Transaction ID/Reference/TID, Date, or Amount cannot be read reliably.',
    '3. Extract digits only for extractedTid (look for labels like TID, Trx ID, Transaction ID, Reference No, Ref ID, STAN, RRN). Leave empty string if not visible.',
    '4. Extract the exact transfer amount paid as a plain number in PKR for extractedAmountPkr (use the primary sent/transferred amount, ignore fees if separate). Return 0 if not visible.',
    '5. Extract the TRANSACTION DATE from the receipt! Normalize it to strict ISO format YYYY-MM-DD in extractedDateIso (leave empty string if date is not visible or unreadable). Copy the original date text verbatim into extractedDateRaw.',
    '6. Extract ANY visible SENDER/FROM mobile number or account number (NOT the receiver/beneficiary!) into extractedSenderRaw (keep masks like 0300****567 if masked). Leave empty string if no sender number is visible on the receipt.',
    `7. Context for comparison (do NOT fabricate values from context—ONLY read what is actually visible in the image): claimed paymentMethod="${params.paymentMethod}", TID="${params.expectedTid}", AmountPKR=${params.expectedAmountPkr}, SenderMobile="${params.expectedSenderMobile}", TodayPKT="${expectedDatePkt}".`,
    '8. Keep rejectionReason short and clear in English (empty string if genuine and readable).',
    'Return strictly valid JSON matching the schema.',
  ].join('\n');

  let timer: ReturnType<typeof setTimeout> | undefined;
  const interaction = await Promise.race([
    ai.interactions.create({
      model: 'gemini-helium',
      store: false,
      input: [
        {
          type: 'image',
          mime_type: params.mimeType,
          data: params.imageBase64,
        },
        {
          type: 'text',
          text: prompt,
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            isGenuineReceipt: { type: 'boolean' },
            isReadable: { type: 'boolean' },
            detectedProvider: { type: 'string' },
            extractedTid: { type: 'string' },
            extractedAmountPkr: { type: 'number' },
            extractedDateIso: { type: 'string' },
            extractedDateRaw: { type: 'string' },
            extractedSenderRaw: { type: 'string' },
            confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
            rejectionReason: { type: 'string' },
          },
          required: [
            'isGenuineReceipt',
            'isReadable',
            'detectedProvider',
            'extractedTid',
            'extractedAmountPkr',
            'extractedDateIso',
            'extractedDateRaw',
            'extractedSenderRaw',
            'confidence',
            'rejectionReason',
          ],
        },
      },
    }),
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        reject(new ReceiptScanTimeoutError('AI receipt scan timed out before completing.'));
      }, timeoutMs);
    }),
  ]).finally(() => {
    if (timer) clearTimeout(timer);
  });

  const rawText = interaction.output_text || '';
  const parsed = parseJsonSafe(rawText) as Partial<ReceiptVisionOutput> | null;
  if (!parsed) {
    return {
      ok: false,
      autoApproveEligible: false,
      flaggedForManualReview: false,
      aiStatus: 'UNVERIFIED',
      isGenuineReceipt: false,
      isReadable: false,
      detectedProvider: 'Unknown',
      scannedTid: '',
      scannedAmountPkr: 0,
      scannedDateIso: '',
      scannedDateRaw: '',
      expectedDatePkt,
      scannedSenderRaw: '',
      confidence: 'low',
      dateMatches: false,
      tidMatches: false,
      tidUnique: true,
      senderMatchStatus: 'NOT_VISIBLE',
      amountMatches: false,
      mismatchReasons: ['Could not read receipt data clearly.'],
      checks: {
        genuineReceipt: false,
        readable: false,
        dateTodayPkt: false,
        tidValidFormat: true,
        tidMatches: false,
        tidUnique: true,
        senderValidFormat: true,
        senderMatchStatus: 'NOT_VISIBLE',
        amountMatches: false,
      },
      reason: 'Could not read receipt data clearly. Please upload a clearer JPG or PNG payment receipt.',
    };
  }

  const isGenuineReceipt = Boolean(parsed.isGenuineReceipt);
  const isReadable = Boolean(parsed.isReadable);
  const detectedProvider =
    String(parsed.detectedProvider || 'Unknown').trim().slice(0, 40) || 'Unknown';
  const scannedTid = String(parsed.extractedTid || '').replace(/\D/g, '').slice(0, 20);
  const rawAmt = Number(parsed.extractedAmountPkr ?? 0);
  const scannedAmountPkr = Number.isFinite(rawAmt) && rawAmt > 0 ? rawAmt : 0;
  const rawDateIso = String(parsed.extractedDateIso || '').trim().slice(0, 16);
  const scannedDateIso = ISO_DATE_RE.test(rawDateIso) ? rawDateIso : '';
  const scannedDateRaw = String(parsed.extractedDateRaw || '').trim().slice(0, 48);
  const scannedSenderRaw = String(parsed.extractedSenderRaw || '').trim().slice(0, 48);
  const confidence: 'high' | 'medium' | 'low' =
    parsed.confidence === 'high' || parsed.confidence === 'medium' ? parsed.confidence : 'low';
  const rejectionReason = String(parsed.rejectionReason || '').trim().slice(0, 200);

  // Hard reject non-receipt images (memes, selfies, wallpapers, fake templates)
  if (!isGenuineReceipt) {
    const msg =
      rejectionReason ||
      'Uploaded image is not a valid Pakistani bank or wallet payment receipt (EasyPaisa, JazzCash, SadaPay, NayaPay, HBL, Meezan, etc.).';
    return {
      ok: false,
      autoApproveEligible: false,
      flaggedForManualReview: false,
      aiStatus: 'MISMATCH',
      isGenuineReceipt: false,
      isReadable,
      detectedProvider,
      scannedTid,
      scannedAmountPkr,
      scannedDateIso,
      scannedDateRaw,
      expectedDatePkt,
      scannedSenderRaw,
      confidence,
      dateMatches: false,
      tidMatches: false,
      tidUnique: true,
      senderMatchStatus: 'NOT_VISIBLE',
      amountMatches: false,
      mismatchReasons: [msg],
      checks: {
        genuineReceipt: false,
        readable: isReadable,
        dateTodayPkt: false,
        tidValidFormat: true,
        tidMatches: false,
        tidUnique: true,
        senderValidFormat: true,
        senderMatchStatus: 'NOT_VISIBLE',
        amountMatches: false,
      },
      reason: msg,
    };
  }

  // Evaluate ALL checks independently so Admin sees exact mismatch reasons!
  const expectedDigits = params.expectedTid.replace(/\D/g, '');
  const tidMatches = Boolean(scannedTid && expectedDigits && scannedTid === expectedDigits);
  const amountMatches = Boolean(
    scannedAmountPkr > 0 &&
      Math.abs(Math.round(scannedAmountPkr) - Math.round(params.expectedAmountPkr)) <= 1
  );
  const dateMatches = Boolean(scannedDateIso && scannedDateIso === expectedDatePkt);
  const senderMatchStatus = evaluateSenderMatch(params.expectedSenderMobile, scannedSenderRaw);

  const mismatchReasons: string[] = [];
  if (!isReadable) {
    mismatchReasons.push(
      rejectionReason || 'Receipt is blurred or partially unreadable; manual Admin check required.'
    );
  }
  if (!dateMatches) {
    if (!scannedDateIso) {
      mismatchReasons.push(
        `Date not clearly visible on receipt (must match today ${expectedDatePkt} PKT).`
      );
    } else if (scannedDateIso < expectedDatePkt) {
      mismatchReasons.push(
        `Old receipt date: shows ${scannedDateIso}, expected today ${expectedDatePkt} (PKT).`
      );
    } else {
      mismatchReasons.push(
        `Future receipt date: shows ${scannedDateIso}, expected today ${expectedDatePkt} (PKT).`
      );
    }
  }
  if (!tidMatches) {
    mismatchReasons.push(
      scannedTid
        ? `TID mismatch: receipt shows "${scannedTid}", entered "${expectedDigits}".`
        : 'Transaction ID (TID) could not be read from the receipt.'
    );
  }
  if (!amountMatches) {
    mismatchReasons.push(
      scannedAmountPkr > 0
        ? `Amount mismatch: receipt shows Rs ${Math.round(scannedAmountPkr).toLocaleString()}, entered Rs ${Math.round(params.expectedAmountPkr).toLocaleString()}.`
        : 'Payment amount could not be verified on the receipt.'
    );
  }
  if (senderMatchStatus === 'MISMATCH') {
    mismatchReasons.push(
      `Sender number mismatch: receipt shows "${scannedSenderRaw}", entered "${params.expectedSenderMobile}".`
    );
  }

  const allPassed =
    isGenuineReceipt &&
    isReadable &&
    dateMatches &&
    tidMatches &&
    amountMatches &&
    senderMatchStatus !== 'MISMATCH' &&
    confidence !== 'low';

  const aiStatus: 'VERIFIED' | 'MISMATCH' | 'UNVERIFIED' = allPassed
    ? 'VERIFIED'
    : !isReadable
    ? 'UNVERIFIED'
    : 'MISMATCH';

  const summaryReason = allPassed
    ? `All checks passed (${detectedProvider} · Date ${expectedDatePkt} PKT · TID, Sender & Amount matched). Eligible for Auto-Approval.`
    : `Auto-approval blocked & flagged for manual Admin review: ${mismatchReasons.join(' | ')}`;

  return {
    ok: true, // Genuine receipt — accepted into pipeline (either Auto-Approved OR Flagged for Manual Admin Review)
    autoApproveEligible: allPassed,
    flaggedForManualReview: !allPassed,
    aiStatus,
    isGenuineReceipt: true,
    isReadable,
    detectedProvider,
    scannedTid,
    scannedAmountPkr,
    scannedDateIso,
    scannedDateRaw,
    expectedDatePkt,
    scannedSenderRaw,
    confidence,
    dateMatches,
    tidMatches,
    tidUnique: true,
    senderMatchStatus,
    amountMatches,
    mismatchReasons,
    checks: {
      genuineReceipt: true,
      readable: isReadable,
      dateTodayPkt: dateMatches,
      tidValidFormat: true,
      tidMatches,
      tidUnique: true,
      senderValidFormat: true,
      senderMatchStatus,
      amountMatches,
    },
    reason: summaryReason,
  };
}
