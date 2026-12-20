export const DEPOSIT_COOLDOWN_MS = 25 * 60 * 1000; // 25 minutes (within 20-30 min window)
export const DEPOSIT_MAX_FAILED_ATTEMPTS = 3;
export const RECEIPT_MIN_BYTES = 100 * 1024; // 100 KB
export const RECEIPT_MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_RECEIPT_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png']);
export const ALLOWED_RECEIPT_EXT_RE = /\.(jpe?g|png)$/i;

export const TID_REGEX = /^\d{10,15}$/;
export const SENDER_NAME_REGEX = /^[A-Za-z]+(?: [A-Za-z]+)*$/;
export const SENDER_MOBILE_REGEX = /^03\d{9}$/;

export type ReceiptAiStatus = 'VERIFIED' | 'MISMATCH' | 'UNVERIFIED';
export type SenderMatchStatus = 'MATCHED' | 'MISMATCH' | 'NOT_VISIBLE';
export type DepositAuditDecision =
  | 'AUTO_APPROVED'
  | 'AUTO_ELIGIBLE_QUEUED'
  | 'FLAGGED_MANUAL'
  | 'BLOCKED_DUPLICATE'
  | 'BLOCKED_INVALID'
  | 'ADMIN_APPROVED'
  | 'ADMIN_REJECTED'
  | 'ADMIN_REFUNDED';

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

export interface ReceiptScanResult {
  ok: boolean;
  autoApproveEligible: boolean;
  flaggedForManualReview?: boolean;
  aiStatus: ReceiptAiStatus;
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
  tidUnique?: boolean;
  senderMatchStatus: SenderMatchStatus;
  amountMatches: boolean;
  mismatchReasons: string[];
  checks?: ReceiptVerificationChecks;
  reason: string;
  verificationToken?: string;
  auditId?: string;
  autoApproveEnabled?: boolean;
  autoApprovedOnServer?: boolean;
  failedAttempts?: number;
  attemptsRemaining?: number;
  cooldownUntil?: number;
  expiresAt?: number;
  cooldownReason?: string;
}

export interface ParsedDepositMeta {
  aiStatus: ReceiptAiStatus | '';
  autoFlag: 'AUTO' | 'FLAG' | '';
  dateFlag: 'OK' | 'BAD' | '';
  senderFlag: 'OK' | 'BAD' | 'NA' | '';
  senderName: string;
  senderMobile: string;
  scannedTid: string;
  scannedAmountPkr: string;
  scannedDateIso: string;
  detectedProvider: string;
  rawNote: string;
}

export interface DepositAuditLogEntry {
  id: string;
  deposit_id: string;
  user_id: string;
  username: string;
  user_email: string;
  tid: string;
  amount_pkr: number;
  amount_usd: number;
  payment_method: string;
  detected_provider: string;
  scanned_date_iso: string;
  expected_date_pkt: string;
  scanned_tid: string;
  scanned_amount_pkr: number;
  scanned_sender_raw: string;
  sender_mobile: string;
  sender_name: string;
  date_match: number;
  tid_match: number;
  tid_unique: number;
  sender_match_status: string;
  amount_match: number;
  ai_status: string;
  decision: DepositAuditDecision;
  reason: string;
  actor_email: string;
  created_at: string;
}

export function sanitizeNumericTid(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 15);
}

export function sanitizeSenderName(raw: string): string {
  return raw.replace(/[^A-Za-z ]/g, '').replace(/\s{2,}/g, ' ').slice(0, 60);
}

export function sanitizeSenderMobile(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 11);
}

export function isRepeatedOrTrivialTid(tid: string): boolean {
  if (/^(\d)\1+$/.test(tid)) return true; // e.g. 0000000000, 1111111111
  if (/^(\d{2})\1{4,}$/.test(tid)) return true;
  const asc = '01234567890123456789';
  const desc = '98765432109876543210';
  if (asc.includes(tid) || desc.includes(tid)) return true;
  return false;
}

export function validateStrictTid(rawTid: string): string | null {
  const tid = rawTid.trim();
  if (!TID_REGEX.test(tid)) {
    return 'Transaction ID (TID) must be strictly 10 to 15 numeric digits only (no letters, spaces, or symbols).';
  }
  if (isRepeatedOrTrivialTid(tid)) {
    return 'Invalid TID detected. Repeated or sequential dummy digits (like 0000000000 or 1111111111) are not allowed.';
  }
  return null;
}

export function validateSenderName(rawName: string): string | null {
  const name = rawName.trim().replace(/\s+/g, ' ');
  if (name.length < 3) {
    return 'Sender Name is required and must be at least 3 English letters.';
  }
  if (name.length > 60 || !SENDER_NAME_REGEX.test(name)) {
    return 'Sender Name must contain English letters and spaces only (no numbers or symbols).';
  }
  return null;
}

export function validateSenderMobile(rawMobile: string): string | null {
  const mobile = rawMobile.trim();
  if (!SENDER_MOBILE_REGEX.test(mobile)) {
    return 'Sender Mobile Number must be exactly 11 digits starting with 03 (e.g., 03001234567).';
  }
  return null;
}

export function validateReceiptFileMeta(file: {
  name: string;
  type: string;
  size: number;
}): string | null {
  const rawType = (file.type || '').toLowerCase();
  const hasValidMime = ALLOWED_RECEIPT_MIMES.has(rawType);
  const hasValidExt = ALLOWED_RECEIPT_EXT_RE.test(file.name || '');

  if (!hasValidMime || !hasValidExt) {
    return 'Only JPG, JPEG, and PNG payment receipt images are accepted.';
  }
  if (file.size < RECEIPT_MIN_BYTES) {
    return `Receipt image is too small (${Math.round(file.size / 1024)} KB). Minimum size is 100 KB for clear verification.`;
  }
  if (file.size > RECEIPT_MAX_BYTES) {
    return `Receipt image is too large (${(file.size / (1024 * 1024)).toFixed(1)} MB). Maximum allowed size is 5 MB.`;
  }
  return null;
}

function cleanNoteToken(val: string, maxLen = 60): string {
  return val
    .replace(/[^A-Za-z0-9 +\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/**
 * Encodes structured AI verification, date, sender, and auto-approval pipeline flags
 * using ONLY characters permitted by Firestore proofNote rule: ^[A-Za-z0-9 +\-]+$ (max 400 chars).
 */
export function encodeVerifiedProofNote(params: {
  senderName: string;
  senderMobile: string;
  aiStatus: ReceiptAiStatus;
  autoApproveEligible?: boolean;
  dateMatches?: boolean;
  senderMatchStatus?: SenderMatchStatus;
  scannedDateIso?: string;
  scannedTid: string;
  scannedAmountPkr: number;
  detectedProvider: string;
}): string {
  const sName = cleanNoteToken(params.senderName, 36) || 'Unknown';
  const sMob = cleanNoteToken(params.senderMobile, 15) || 'Unknown';
  const bank = cleanNoteToken(params.detectedProvider, 24) || 'Unknown';
  const tid = cleanNoteToken(params.scannedTid, 20) || 'NONE';
  const dateTok = cleanNoteToken(params.scannedDateIso || 'NONE', 12) || 'NONE';
  const amt =
    Number.isFinite(params.scannedAmountPkr) && params.scannedAmountPkr > 0
      ? String(Math.round(params.scannedAmountPkr))
      : '0';
  const pipeFlag = params.autoApproveEligible ? 'AUTO' : 'FLAG';
  const dateFlag = params.dateMatches ? 'OK' : 'BAD';
  const sndFlag =
    params.senderMatchStatus === 'MATCHED'
      ? 'OK'
      : params.senderMatchStatus === 'MISMATCH'
      ? 'BAD'
      : 'NA';

  const parts = [
    `AI ${params.aiStatus}`,
    `Pipe ${pipeFlag}`,
    `Date ${dateTok} ${dateFlag}`,
    `Snd ${sndFlag}`,
    `Bank ${bank}`,
    `ScanTID ${tid}`,
    `ScanAmt ${amt}`,
    `Sender ${sName}`,
    `Mobile ${sMob}`,
  ];
  return parts.join(' - ').slice(0, 395);
}

export function parseDepositMeta(proofNote?: string): ParsedDepositMeta {
  const raw = (proofNote || '').trim();
  const empty: ParsedDepositMeta = {
    aiStatus: '',
    autoFlag: '',
    dateFlag: '',
    senderFlag: '',
    senderName: '',
    senderMobile: '',
    scannedTid: '',
    scannedAmountPkr: '',
    scannedDateIso: '',
    detectedProvider: '',
    rawNote: raw,
  };
  if (!raw || !raw.includes('AI ') || !raw.includes('ScanTID ')) {
    return empty;
  }

  const aiMatch = raw.match(/\bAI (VERIFIED|MISMATCH|UNVERIFIED)\b/);
  const pipeMatch = raw.match(/\bPipe (AUTO|FLAG)\b/);
  const dateMatch = raw.match(/\bDate ([0-9\-]+|NONE) (OK|BAD)\b/);
  const sndMatch = raw.match(/\bSnd (OK|BAD|NA)\b/);
  const bankMatch = raw.match(/\bBank ([A-Za-z0-9 ]+?)(?= - |$)/);
  const tidMatch = raw.match(/\bScanTID ([A-Za-z0-9]+)\b/);
  const amtMatch = raw.match(/\bScanAmt (\d+)\b/);
  const senderMatch = raw.match(/\bSender ([A-Za-z ]+?)(?= - |$)/);
  const mobileMatch = raw.match(/\bMobile (\d{11})\b/);

  return {
    aiStatus: (aiMatch?.[1] as ReceiptAiStatus) || '',
    autoFlag: (pipeMatch?.[1] as 'AUTO' | 'FLAG') || '',
    scannedDateIso: dateMatch?.[1] === 'NONE' ? '' : dateMatch?.[1] || '',
    dateFlag: (dateMatch?.[2] as 'OK' | 'BAD') || '',
    senderFlag: (sndMatch?.[1] as 'OK' | 'BAD' | 'NA') || '',
    detectedProvider: bankMatch?.[1]?.trim() || '',
    scannedTid: tidMatch?.[1] === 'NONE' ? '' : tidMatch?.[1]?.trim() || '',
    scannedAmountPkr: amtMatch?.[1] && amtMatch[1] !== '0' ? amtMatch[1] : '',
    senderName: senderMatch?.[1]?.trim() || '',
    senderMobile: mobileMatch?.[1]?.trim() || '',
    rawNote: raw,
  };
}

export function getOrCreateClientDeviceId(): string {
  const KEY = 'fk_payment_device_id_v1';
  try {
    if (typeof window === 'undefined') return 'server';
    const existing = window.localStorage.getItem(KEY);
    if (existing && /^[a-zA-Z0-9_-]{12,64}$/.test(existing)) return existing;
    const generated =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID().replace(/-/g, '')
        : `dev_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
    window.localStorage.setItem(KEY, generated);
    return generated;
  } catch {
    return `dev_${Date.now().toString(36)}`;
  }
}

export function formatCountdownMs(remainingMs: number): string {
  const clamped = Math.max(0, Math.ceil(remainingMs / 1000));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
