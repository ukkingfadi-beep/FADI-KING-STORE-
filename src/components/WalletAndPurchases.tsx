import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Wallet,
  PlusCircle,
  CheckCircle2,
  Clock,
  XCircle,
  Upload,
  ExternalLink,
  Copy,
  Check,
  PackageCheck,
  LogIn,
  AlertCircle,
  Search,
  Key,
  Receipt,
  Coins,
  ShieldCheck,
  ShieldAlert,
  Loader2,
  Timer,
  Trash2,
  UserCheck,
  Phone,
  FileImage,
} from 'lucide-react';
import type {
  CurrencyMode,
  DepositRequest,
  PurchaseRecord,
  SiteSettings,
  UserProfile,
} from '../types';
import {
  formatMoney,
  formatPkr,
  formatPriceDisplay,
  formatTimeAgo,
  pkrToUsd,
  uploadMediaFile,
  usdToPkrNumber,
} from '../lib/api';
import { auth } from '../lib/firebase';
import { submitDepositRequest } from '../lib/firestoreStore';
import { sendPushNotificationViaServer } from '../lib/fcm';
import {
  DEPOSIT_COOLDOWN_MS,
  DEPOSIT_MAX_FAILED_ATTEMPTS,
  encodeVerifiedProofNote,
  formatCountdownMs,
  getOrCreateClientDeviceId,
  parseDepositMeta,
  sanitizeNumericTid,
  sanitizeSenderMobile,
  sanitizeSenderName,
  validateReceiptFileMeta,
  validateSenderMobile,
  validateSenderName,
  validateStrictTid,
  type ReceiptScanResult,
} from '../lib/paymentRules';
import { HexMedallion } from './LuxuryPrimitives';

interface WalletViewProps {
  user: UserProfile | null;
  settings: SiteSettings;
  depositRequests: DepositRequest[];
  onSelectCurrencyMode: (mode: CurrencyMode) => void;
  onOpenAuth: () => void;
  onDepositSubmitted: (deposit: DepositRequest) => void;
}

const LOCAL_COOLDOWN_KEY_PREFIX = 'fk_deposit_cooldown_v2_';
const VERIFY_SCAN_TIMEOUT_MS = 16_000;

interface SafeJsonReadResult<T> {
  data: T | null;
  rawText: string;
  isMalformed: boolean;
}

async function safeReadJson<T>(res: Response): Promise<SafeJsonReadResult<T>> {
  let rawText = '';
  try {
    rawText = await res.text();
  } catch {
    return { data: null, rawText: '', isMalformed: true };
  }
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { data: null, rawText: '', isMalformed: true };
  }
  try {
    const parsed = JSON.parse(trimmed) as T;
    if (parsed && typeof parsed === 'object') {
      return { data: parsed, rawText: trimmed, isMalformed: false };
    }
    return { data: null, rawText: trimmed, isMalformed: true };
  } catch {
    return { data: null, rawText: trimmed, isMalformed: true };
  }
}

function summarizeNonJsonResponse(res: Response, rawText: string): string {
  if (res.status === 413) {
    return 'Receipt image is too large for the verification scanner. Please upload a smaller JPG or PNG image (under 3 MB).';
  }
  if (res.status === 504) {
    return 'AI receipt scanner timed out before responding.';
  }
  const compact = rawText.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  if (!compact || /^a server e/i.test(compact)) {
    return 'Automated receipt scanner encountered a temporary server error.';
  }
  return `Automated receipt scanner returned an unexpected response (HTTP ${res.status}).`;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const stripped = result.replace(/^data:[^;]+;base64,/, '');
      if (!stripped) {
        reject(new Error('Could not read receipt image data.'));
        return;
      }
      resolve(stripped);
    };
    reader.onerror = () => reject(new Error('Failed to read selected receipt image.'));
    reader.readAsDataURL(file);
  });
}

function readLocalCooldown(uid: string): { expiresAt: number; reason: string } {
  if (!uid) return { expiresAt: 0, reason: '' };
  try {
    const raw = window.localStorage.getItem(`${LOCAL_COOLDOWN_KEY_PREFIX}${uid}`);
    if (!raw) return { expiresAt: 0, reason: '' };
    const parsed = JSON.parse(raw) as { userId?: string; expiresAt?: number; until?: number; reason?: string };
    // Never accept a cached entry belonging to a different user
    if (parsed.userId && parsed.userId !== uid) {
      window.localStorage.removeItem(`${LOCAL_COOLDOWN_KEY_PREFIX}${uid}`);
      return { expiresAt: 0, reason: '' };
    }
    const expiresAt = Number(parsed.expiresAt ?? parsed.until ?? 0);
    if (expiresAt > Date.now()) {
      return { expiresAt, reason: String(parsed.reason || '') };
    }
    window.localStorage.removeItem(`${LOCAL_COOLDOWN_KEY_PREFIX}${uid}`);
    return { expiresAt: 0, reason: '' };
  } catch {
    return { expiresAt: 0, reason: '' };
  }
}

function writeLocalCooldown(uid: string, expiresAt: number, reason: string): void {
  if (!uid) return;
  try {
    if (expiresAt > Date.now()) {
      window.localStorage.setItem(
        `${LOCAL_COOLDOWN_KEY_PREFIX}${uid}`,
        JSON.stringify({ userId: uid, expiresAt, reason })
      );
    } else {
      window.localStorage.removeItem(`${LOCAL_COOLDOWN_KEY_PREFIX}${uid}`);
    }
  } catch {
    // ignore storage errors
  }
}

export const WalletView: React.FC<WalletViewProps> = ({
  user,
  settings,
  depositRequests,
  onSelectCurrencyMode,
  onOpenAuth,
  onDepositSubmitted,
}) => {
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('EasyPaisa');
  const [txRef, setTxRef] = useState('');
  const [senderName, setSenderName] = useState('');
  const [senderMobile, setSenderMobile] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState('');
  const [scanResult, setScanResult] = useState<ReceiptScanResult | null>(null);
  const [scanning, setScanning] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [cooldownReason, setCooldownReason] = useState('');
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const deviceId = useMemo(() => getOrCreateClientDeviceId(), []);

  // Track latest resolved deposit status for this user so approvals/rejections immediately clear cooldown
  const latestUserDepositSignature = useMemo(() => {
    if (!user) return '';
    const mine = depositRequests.filter((d) => d.user_id === user.id);
    if (mine.length === 0) return '';
    return mine
      .slice(0, 5)
      .map((d) => `${d.id}:${d.status}`)
      .join('|');
  }, [depositRequests, user]);

  // Strictly scope cooldown state per authenticated userId; server expiresAt is authoritative
  useEffect(() => {
    const currentUid = user?.id || '';
    if (!currentUid) {
      setCooldownUntil(0);
      setCooldownReason('');
      setFailedAttempts(0);
      return;
    }

    let cancelled = false;

    // Immediately wipe any previous account's cooldown state from UI memory
    const local = readLocalCooldown(currentUid);
    if (local.expiresAt > Date.now()) {
      setCooldownUntil(local.expiresAt);
      setCooldownReason(local.reason);
    } else {
      setCooldownUntil(0);
      setCooldownReason('');
    }
    setFailedAttempts(0);

    const syncServerCooldown = async () => {
      try {
        const idToken = await auth.currentUser?.getIdToken();
        if (!idToken || cancelled) return;
        const res = await fetch('/api/deposits/cooldown', {
          cache: 'no-store',
          headers: {
            Authorization: `Bearer ${idToken}`,
          },
        });
        if (!res.ok || cancelled) return;
        const { data, isMalformed } = await safeReadJson<{
          userId?: string;
          cooldownUntil?: number;
          expiresAt?: number;
          failedAttempts?: number;
          reason?: string;
        }>(res);
        if (cancelled || isMalformed || !data) return;
        if (data.userId && data.userId !== currentUid) return;

        if (typeof data.failedAttempts === 'number') {
          setFailedAttempts(data.failedAttempts);
        }
        const srvExpiresAt = Number(data.expiresAt ?? data.cooldownUntil ?? 0);
        if (srvExpiresAt > Date.now()) {
          setCooldownUntil(srvExpiresAt);
          setCooldownReason(data.reason || 'Temporary deposit cooldown is active.');
          setNowMs(Date.now());
          writeLocalCooldown(currentUid, srvExpiresAt, data.reason || '');
        } else {
          // Server confirms no active cooldown for this user — clear immediately
          setCooldownUntil(0);
          setCooldownReason('');
          writeLocalCooldown(currentUid, 0, '');
        }
      } catch {
        // Non-blocking fallback
      }
    };

    void syncServerCooldown();
    return () => {
      cancelled = true;
    };
  }, [user?.id, latestUserDepositSignature]);

  // 1-second live countdown ticker while this user's cooldown is active
  const effectiveCooldownUntil = user ? cooldownUntil : 0;
  const cooldownRemainingMs = Math.max(0, effectiveCooldownUntil - nowMs);
  const isCoolingDown = cooldownRemainingMs > 0;

  useEffect(() => {
    if (!user || effectiveCooldownUntil <= Date.now()) return;
    setNowMs(Date.now());
    const timer = window.setInterval(() => {
      const t = Date.now();
      setNowMs(t);
      if (t >= effectiveCooldownUntil) {
        setCooldownUntil(0);
        setFailedAttempts(0);
        setCooldownReason('');
        writeLocalCooldown(user.id, 0, '');
        window.clearInterval(timer);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [effectiveCooldownUntil, user]);

  // Revoke object URL on preview cleanup
  useEffect(() => {
    return () => {
      if (receiptPreviewUrl) {
        URL.revokeObjectURL(receiptPreviewUrl);
      }
    };
  }, [receiptPreviewUrl]);

  if (!user) {
    return (
      <div className="fk-card-gold-3d rounded-3xl p-8 text-center space-y-4">
        <div className="flex justify-center">
          <HexMedallion variant="gold" size="lg">
            <Wallet className="w-7 h-7 text-[#F8E2A3]" />
          </HexMedallion>
        </div>
        <h2 className="font-luxury font-bold text-xl fk-gold-text">
          Sign In to Access Your Wallet
        </h2>
        <p className="text-sm text-slate-600 dark:text-[#DFD5F2]/80 max-w-md mx-auto">
          Top up your balance via EasyPaisa, JazzCash, SadaPay, NayaPay, or bank transfer with automated receipt verification.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl fk-btn-gold-3d text-sm font-extrabold uppercase tracking-wide cursor-pointer"
        >
          <LogIn className="w-4 h-4" />
          Continue with Google Email
        </button>
      </div>
    );
  }

  const isPkrMode = settings.currency_mode !== 'USD';
  const walletDisplay = formatPriceDisplay(user.wallet_balance, settings);
  const parsedAmount = Number(amount);
  const amountPkr = isPkrMode
    ? parsedAmount
    : usdToPkrNumber(parsedAmount, settings.usd_to_pkr_rate);
  const usdEquivalent = isPkrMode
    ? pkrToUsd(parsedAmount, settings.usd_to_pkr_rate)
    : Number.isFinite(parsedAmount)
    ? parsedAmount
    : 0;

  const clearReceiptSelection = () => {
    if (receiptPreviewUrl) URL.revokeObjectURL(receiptPreviewUrl);
    setReceiptFile(null);
    setReceiptPreviewUrl('');
    setScanResult(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setSuccessMsg('');
    setScanResult(null);

    const fileErr = validateReceiptFileMeta(file);
    if (fileErr) {
      clearReceiptSelection();
      setError(fileErr);
      return;
    }

    if (receiptPreviewUrl) URL.revokeObjectURL(receiptPreviewUrl);
    setReceiptFile(file);
    setReceiptPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setScanResult(null);

    if (isCoolingDown) {
      setError(
        `Please wait ${formatCountdownMs(cooldownRemainingMs)} before submitting another deposit request.`
      );
      return;
    }

    const numUsd = isPkrMode
      ? pkrToUsd(parsedAmount, settings.usd_to_pkr_rate)
      : parsedAmount;

    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || numUsd <= 0 || amountPkr < 50) {
      setError(
        `Enter a valid deposit amount (${isPkrMode ? 'minimum Rs 50 PKR' : 'minimum equivalent of Rs 50 PKR'}).`
      );
      return;
    }

    const tidErr = validateStrictTid(txRef);
    if (tidErr) {
      setError(tidErr);
      return;
    }
    const cleanedTid = txRef.trim();

    // Quick local uniqueness check against user's own history
    if (depositRequests.some((d) => d.transaction_ref.trim() === cleanedTid)) {
      setError('This Transaction ID (TID) has already been submitted and cannot be reused.');
      return;
    }

    const nameErr = validateSenderName(senderName);
    if (nameErr) {
      setError(nameErr);
      return;
    }
    const cleanedSenderName = senderName.trim().replace(/\s+/g, ' ');

    const mobileErr = validateSenderMobile(senderMobile);
    if (mobileErr) {
      setError(mobileErr);
      return;
    }
    const cleanedSenderMobile = senderMobile.trim();

    if (!receiptFile) {
      setError('Please upload a clear JPG, JPEG, or PNG payment receipt screenshot (100 KB – 5 MB).');
      return;
    }
    const fileErr = validateReceiptFileMeta(receiptFile);
    if (fileErr) {
      setError(fileErr);
      return;
    }

    setScanning(true);
    setLoading(true);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        throw new Error('Please sign in again to verify your payment receipt.');
      }

      const receiptBase64 = await readFileAsBase64(receiptFile);

      // Step 1: Server-side AI Receipt Scan with safe text-first JSON parsing & timeout fallback
      type VerifyPayload = ReceiptScanResult & {
        error?: string;
        fallbackPendingAllowed?: boolean;
      };

      let verifyData: VerifyPayload | null = null;
      let fallbackToPending = false;
      let fallbackReason = '';

      const controller = new AbortController();
      const timeoutHandle = window.setTimeout(() => controller.abort(), VERIFY_SCAN_TIMEOUT_MS);

      try {
        const verifyRes = await fetch('/api/deposits/verify-receipt', {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
            'X-Device-Id': deviceId,
          },
          body: JSON.stringify({
            tid: cleanedTid,
            amountPkr: Math.round(amountPkr),
            senderName: cleanedSenderName,
            senderMobile: cleanedSenderMobile,
            paymentMethod: method,
            receiptBase64,
            fileName: receiptFile.name,
            fileMime: receiptFile.type,
          }),
        });

        const parsedRes = await safeReadJson<VerifyPayload>(verifyRes);
        verifyData = parsedRes.data;

        if (parsedRes.isMalformed || !verifyData) {
          // Malformed HTML/plain-text response (e.g. Vercel "A server error has occurred")
          if (verifyRes.status === 413) {
            setError(summarizeNonJsonResponse(verifyRes, parsedRes.rawText));
            return;
          }
          if (verifyRes.status === 401) {
            setError('Please sign in again to verify your payment receipt.');
            return;
          }
          fallbackToPending = true;
          fallbackReason = summarizeNonJsonResponse(verifyRes, parsedRes.rawText);
        } else if (!verifyRes.ok || !verifyData.ok) {
          const isScannerOutage =
            verifyRes.status >= 500 || Boolean(verifyData.fallbackPendingAllowed);

          if (isScannerOutage) {
            fallbackToPending = true;
            fallbackReason =
              verifyData.reason ||
              verifyData.error ||
              'Automated receipt scanner is temporarily unavailable.';
          } else {
            setScanResult(verifyData.aiStatus ? verifyData : null);
            if (typeof verifyData.failedAttempts === 'number') {
              setFailedAttempts(verifyData.failedAttempts);
            }
            const nextExpiresAt = Number(verifyData.expiresAt ?? verifyData.cooldownUntil ?? 0);
            if (nextExpiresAt > Date.now()) {
              const reason =
                verifyData.cooldownReason ||
                verifyData.reason ||
                'Too many invalid attempts. Please wait 25 minutes.';
              setCooldownUntil(nextExpiresAt);
              setCooldownReason(reason);
              setNowMs(Date.now());
              writeLocalCooldown(user.id, nextExpiresAt, reason);
            }
            const remainingHint =
              typeof verifyData.attemptsRemaining === 'number' && verifyData.attemptsRemaining > 0
                ? ` (${verifyData.attemptsRemaining} attempt${verifyData.attemptsRemaining === 1 ? '' : 's'} remaining before 25-min cooldown)`
                : '';
            setError(
              (verifyData.reason || verifyData.error || 'Receipt verification failed.') +
                remainingHint
            );
            return;
          }
        }
      } catch (scanErr) {
        fallbackToPending = true;
        fallbackReason =
          scanErr instanceof DOMException && scanErr.name === 'AbortError'
            ? 'AI receipt scanner timed out before responding.'
            : 'Could not reach the automated receipt scanner.';
      } finally {
        window.clearTimeout(timeoutHandle);
      }

      if (!fallbackToPending && verifyData) {
        setScanResult(verifyData);
      }
      setScanning(false);

      // Step 2: Upload receipt image for Admin review (always runs for verified OR fallback Pending)
      const uploaded = await uploadMediaFile(receiptFile, 'deposits');

      // Step 3: Encode Firestore-safe structured proof note (compliant with ^[A-Za-z0-9 +\-]+$ max 400)
      const structuredNote =
        fallbackToPending || !verifyData
          ? encodeVerifiedProofNote({
              senderName: cleanedSenderName,
              senderMobile: cleanedSenderMobile,
              aiStatus: 'UNVERIFIED',
              autoApproveEligible: false,
              dateMatches: false,
              senderMatchStatus: 'NOT_VISIBLE',
              scannedDateIso: '',
              scannedTid: '',
              scannedAmountPkr: 0,
              detectedProvider: method,
            })
          : encodeVerifiedProofNote({
              senderName: cleanedSenderName,
              senderMobile: cleanedSenderMobile,
              aiStatus: verifyData.aiStatus,
              autoApproveEligible: verifyData.autoApproveEligible,
              dateMatches: verifyData.dateMatches,
              senderMatchStatus: verifyData.senderMatchStatus,
              scannedDateIso: verifyData.scannedDateIso,
              scannedTid: verifyData.scannedTid || cleanedTid,
              scannedAmountPkr: verifyData.scannedAmountPkr || Math.round(amountPkr),
              detectedProvider: verifyData.detectedProvider || method,
            });

      const deposit = await submitDepositRequest({
        user,
        amountSubmitted: Number(numUsd.toFixed(4)),
        paymentMethod: method,
        transactionRef: cleanedTid,
        proofNote: structuredNote,
        proofImageUrl: uploaded.url,
      });

      // Step 4: Permanently lock TID globally, attach audit log & trigger server auto-approval if eligible
      let autoApprovedNow = false;
      if (!fallbackToPending && verifyData?.verificationToken) {
        try {
          const lockRes = await fetch('/api/deposits/record-pending', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
              'X-Device-Id': deviceId,
            },
            body: JSON.stringify({
              verificationToken: verifyData.verificationToken,
              tid: cleanedTid,
              depositId: deposit.id,
              amountUsd: Number(numUsd.toFixed(4)),
              paymentMethod: method,
            }),
          });
          if (lockRes.ok) {
            const { data: lockData, isMalformed } = await safeReadJson<{
              cooldownUntil?: number;
              expiresAt?: number;
              reason?: string;
              autoApprovedOnServer?: boolean;
            }>(lockRes);
            if (!isMalformed && lockData) {
              autoApprovedNow = Boolean(lockData.autoApprovedOnServer);
              const srvExpiresAt = Number(lockData.expiresAt ?? lockData.cooldownUntil ?? 0);
              if (srvExpiresAt > Date.now()) {
                setCooldownUntil(srvExpiresAt);
                setCooldownReason(lockData.reason || '');
                setNowMs(Date.now());
                writeLocalCooldown(user.id, srvExpiresAt, lockData.reason || '');
              } else {
                // Valid submission or auto-approval clears any cooldown immediately
                setCooldownUntil(0);
                setCooldownReason('');
                writeLocalCooldown(user.id, 0, '');
              }
            }
          }
        } catch {
          // Do not lock user into a client-side cooldown on transient network errors
        }
      }

      // Step 5: Notify Admin (for audit log or manual review)
      void sendPushNotificationViaServer('/api/push/deposit-alert', {
        amountSubmitted: Number(numUsd.toFixed(4)),
        paymentMethod: method,
        transactionRef: cleanedTid,
        username: user.username,
      });

      onDepositSubmitted(
        autoApprovedNow
          ? {
              ...deposit,
              status: 'approved',
              amount_approved: Number(numUsd.toFixed(4)),
              admin_note: `AUTO-APPROVED: Date, TID, Sender & Amount matched.`,
            }
          : deposit
      );
      setAmount('');
      setTxRef('');
      setSenderName('');
      setSenderMobile('');
      clearReceiptSelection();
      setFailedAttempts(0);

      if (fallbackToPending) {
        setSuccessMsg(
          `Saved as Pending for manual Admin review! (${fallbackReason} Your receipt image, TID, and sender details were uploaded safely.)`
        );
      } else if (autoApprovedNow) {
        setSuccessMsg(
          `Auto-Approved! All checks passed (Today's PKT date, valid unique TID, sender & amount matched). Funds have been credited to your wallet.`
        );
      } else if (verifyData?.autoApproveEligible) {
        setSuccessMsg(
          `All checks passed (${verifyData.detectedProvider || method} · Today's PKT date, unique TID, sender & amount matched). Queued in the Admin Auto-Approval Pipeline — credit triggers automatically.`
        );
      } else {
        const flagList = (verifyData?.mismatchReasons || []).join(' · ');
        setSuccessMsg(
          `Receipt submitted but flagged for Manual Admin Review. Auto-approval blocked because: ${flagList || verifyData?.reason || 'Manual check required.'}`
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to verify and submit deposit request.');
    } finally {
      setScanning(false);
      setLoading(false);
    }
  };

  const attemptsUsedLabel =
    failedAttempts > 0 && !isCoolingDown
      ? `${failedAttempts}/${DEPOSIT_MAX_FAILED_ATTEMPTS} invalid attempts used`
      : '';

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-6"
    >
      {/* Obsidian-Gold Wallet Balance Hero matching Home Replica */}
      <div className="rounded-[18px] fk-rep-hero p-4 space-y-3 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 w-36 h-36 rounded-full bg-sky-500/22 blur-2xl"
        />
        <div className="relative z-10">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="text-xs font-extrabold uppercase tracking-wider text-purple-600 dark:text-[#F4CE74]">
              Available Wallet Balance
            </span>
            <div className="inline-flex items-center rounded-xl fk-well-3d p-1 gap-0.5">
              {(['USD', 'PKR', 'BOTH'] as CurrencyMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onSelectCurrencyMode(mode)}
                  className={`px-2.5 py-0.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                    settings.currency_mode === mode
                      ? 'fk-pill-violet-active'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
          <div className="font-mono font-extrabold text-3xl sm:text-5xl mt-2 tabular-nums fk-gold-text drop-shadow-[0_2px_12px_rgba(226,181,82,0.3)]">
            {walletDisplay.primary}
          </div>
          {walletDisplay.secondary && (
            <div className="font-mono text-sm text-purple-600 dark:text-[#C084FC] mt-0.5 tabular-nums">
              ≈ {walletDisplay.secondary}
            </div>
          )}
          <p className="text-xs text-slate-500 dark:text-[#DFD5F2]/70 mt-1.5">
            Signed in as {user.email}
          </p>
        </div>
        <div className="relative z-10 fk-well-3d rounded-2xl p-4 max-w-sm space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-300">
            <ShieldCheck className="w-3.5 h-3.5" />
            AI Anti-Fraud &amp; Manual Admin Approval
          </div>
          <p className="text-xs text-slate-600 dark:text-[#E5DCF5]/85 leading-relaxed">
            {settings.deposit_instructions}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {/* Top-Up Request Form */}
        <form
          onSubmit={handleSubmit}
          className="fk-rep-card-gold-blue rounded-[18px] p-4 space-y-3.5"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <PlusCircle className="w-5 h-5 text-purple-600 dark:text-[#F4CE74]" />
              <h3 className="font-luxury font-bold text-base sm:text-lg fk-gold-text">
                Add Fund (AI Verified)
              </h3>
            </div>
            <div className="flex items-center gap-1.5">
              {attemptsUsedLabel && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/15 border border-rose-400/40 text-rose-600 dark:text-rose-300 text-[10px] font-mono font-bold">
                  <ShieldAlert className="w-3 h-3" />
                  {attemptsUsedLabel}
                </span>
              )}
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full fk-price-pill-3d text-[10px] font-mono font-bold">
                <Coins className="w-3 h-3" />
                {isPkrMode ? 'PKR Input' : 'USD Input'}
              </span>
            </div>
          </div>

          {/* 25-Minute Cooldown Countdown Banner */}
          {isCoolingDown && (
            <div className="rounded-2xl p-4 bg-gradient-to-br from-rose-950/70 via-[#1f0d2b]/90 to-amber-950/60 border border-rose-400/45 shadow-[0_0_24px_rgba(244,63,94,0.18)] space-y-2">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-rose-200 font-bold text-xs uppercase tracking-wider">
                  <Timer className="w-4 h-4 text-amber-300 animate-pulse" />
                  Cooldown Active
                </div>
                <div className="font-mono font-extrabold text-xl tabular-nums px-3 py-1 rounded-xl bg-black/45 border border-amber-300/40 text-[#F8E2A3]">
                  {formatCountdownMs(cooldownRemainingMs)}
                </div>
              </div>
              <p className="text-xs text-rose-100/85 leading-relaxed">
                {cooldownReason ||
                  'Please wait 25 minutes before submitting another Add Fund request.'}
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-[#DFD5F2] mb-1">
                {isPkrMode ? 'Amount Sent (PKR Rs) *' : 'Amount Sent (USD $) *'}
              </label>
              <input
                type="number"
                step={isPkrMode ? '1' : '0.01'}
                min={isPkrMode ? '50' : '1'}
                required
                disabled={isCoolingDown || loading}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={isPkrMode ? '1000' : '10.00'}
                className="w-full h-11 px-3.5 rounded-xl fk-well-3d text-slate-900 dark:text-[#F5EFE0] focus:border-amber-300/75 focus:ring-2 focus:ring-amber-400/20 outline-none text-sm font-mono disabled:opacity-50"
              />
              {Number.isFinite(parsedAmount) && parsedAmount > 0 && (
                <div className="text-[11px] font-mono text-blue-600 dark:text-purple-300 mt-1">
                  {isPkrMode
                    ? `≈ ${formatMoney(usdEquivalent, settings.currency_symbol)} USD credit`
                    : `≈ ${formatPkr(parsedAmount, settings.usd_to_pkr_rate)} PKR (matched on receipt)`}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-[#DFD5F2] mb-1">
                Payment Method *
              </label>
              <select
                value={method}
                disabled={isCoolingDown || loading}
                onChange={(e) => setMethod(e.target.value)}
                className="w-full h-11 px-3 rounded-xl fk-well-3d focus:border-amber-300/75 outline-none text-sm text-slate-900 dark:text-[#F5EFE0] disabled:opacity-50"
              >
                <option value="EasyPaisa">EasyPaisa</option>
                <option value="JazzCash">JazzCash</option>
                <option value="SadaPay">SadaPay</option>
                <option value="NayaPay">NayaPay</option>
                <option value="HBL">HBL</option>
                <option value="Meezan Bank">Meezan Bank</option>
                <option value="Bank Transfer">Other Pakistani Bank / Raast</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-[#DFD5F2] mb-1">
              Transaction ID (TID) * <span className="text-[10px] font-normal text-slate-400">(10–15 digits)</span>
            </label>
            <input
              type="text"
              inputMode="numeric"
              required
              disabled={isCoolingDown || loading}
              minLength={10}
              maxLength={15}
              value={txRef}
              onChange={(e) => setTxRef(sanitizeNumericTid(e.target.value))}
              placeholder="e.g. 29481029481"
              className="w-full h-11 px-3.5 rounded-xl fk-well-3d text-slate-900 dark:text-[#F5EFE0] focus:border-amber-300/75 focus:ring-2 focus:ring-amber-400/20 outline-none text-sm font-mono tracking-wider disabled:opacity-50"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              Numbers only (10–15 digits). Repeated/dummy TIDs and duplicate submissions are blocked.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-[#DFD5F2] mb-1">
                <UserCheck className="w-3.5 h-3.5 text-amber-500 dark:text-[#F4CE74]" />
                Sender Name *
              </label>
              <input
                type="text"
                required
                disabled={isCoolingDown || loading}
                minLength={3}
                maxLength={60}
                value={senderName}
                onChange={(e) => setSenderName(sanitizeSenderName(e.target.value))}
                placeholder="Ali Khan"
                className="w-full h-11 px-3.5 rounded-xl fk-well-3d text-slate-900 dark:text-[#F5EFE0] focus:border-amber-300/75 outline-none text-sm disabled:opacity-50"
              />
              <p className="text-[10px] text-slate-400 mt-1">Letters only, minimum 3 characters.</p>
            </div>

            <div>
              <label className="flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-[#DFD5F2] mb-1">
                <Phone className="w-3.5 h-3.5 text-amber-500 dark:text-[#F4CE74]" />
                Sender Mobile *
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                disabled={isCoolingDown || loading}
                minLength={11}
                maxLength={11}
                value={senderMobile}
                onChange={(e) => setSenderMobile(sanitizeSenderMobile(e.target.value))}
                placeholder="03001234567"
                className="w-full h-11 px-3.5 rounded-xl fk-well-3d text-slate-900 dark:text-[#F5EFE0] focus:border-amber-300/75 outline-none text-sm font-mono disabled:opacity-50"
              />
              <p className="text-[10px] text-slate-400 mt-1">11 digits starting with 03.</p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-[#DFD5F2] mb-1.5">
              Payment Receipt Image *{' '}
              <span className="text-[10px] font-normal text-slate-400">
                (JPG / JPEG / PNG · 100 KB – 5 MB)
              </span>
            </label>
            <label
              className={`flex items-center justify-center gap-2 h-12 px-4 rounded-xl border border-dashed border-amber-300/45 hover:border-amber-300 fk-well-3d text-xs font-semibold text-slate-600 dark:text-[#E5DCF5] transition-colors ${
                isCoolingDown || loading ? 'opacity-50 pointer-events-none' : 'cursor-pointer'
              }`}
            >
              <Upload className="w-4 h-4 text-amber-600 dark:text-[#F4CE74]" />
              <span>
                {receiptFile
                  ? `${receiptFile.name} (${(receiptFile.size / 1024).toFixed(0)} KB)`
                  : 'Upload Receipt Screenshot (Required)'}
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                disabled={isCoolingDown || loading}
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
            {receiptPreviewUrl && receiptFile && (
              <div className="mt-2.5 flex items-center gap-3 p-2.5 rounded-2xl fk-well-3d">
                <img
                  src={receiptPreviewUrl}
                  alt="Deposit receipt preview"
                  className="h-16 w-16 rounded-xl object-cover border border-amber-300/40 shrink-0"
                />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-[#F5EFE0] truncate">
                    <FileImage className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span className="truncate">{receiptFile.name}</span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-400">
                    {(receiptFile.size / 1024).toFixed(0)} KB · Ready for AI scan
                  </div>
                </div>
                <button
                  type="button"
                  onClick={clearReceiptSelection}
                  disabled={loading}
                  className="p-2 rounded-lg fk-pill-dark-3d text-rose-400 hover:text-rose-300 cursor-pointer disabled:opacity-50"
                  title="Remove receipt"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Live AI 5-Check Verification Matrix */}
          {scanResult && scanResult.ok && (
            <div
              className={`rounded-2xl p-3.5 text-xs space-y-2 border ${
                scanResult.autoApproveEligible
                  ? 'bg-emerald-950/45 border-emerald-400/45'
                  : 'bg-amber-950/45 border-amber-400/45'
              }`}
            >
              <div
                className={`flex items-center justify-between gap-2 flex-wrap font-extrabold uppercase tracking-wide ${
                  scanResult.autoApproveEligible ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  {scanResult.autoApproveEligible
                    ? `All Checks Passed · ${scanResult.detectedProvider}`
                    : `Flagged for Manual Review · ${scanResult.detectedProvider}`}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 font-mono text-[10px]">
                <span
                  className={`px-2 py-1 rounded-lg border ${
                    scanResult.dateMatches
                      ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                      : 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                  }`}
                >
                  {scanResult.dateMatches ? '✓' : '✗'} Date: {scanResult.scannedDateIso || 'Missing'}
                </span>
                <span
                  className={`px-2 py-1 rounded-lg border ${
                    scanResult.tidMatches
                      ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                      : 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                  }`}
                >
                  {scanResult.tidMatches ? '✓' : '✗'} TID Match
                </span>
                <span className="px-2 py-1 rounded-lg border bg-emerald-500/15 border-emerald-400/40 text-emerald-200">
                  ✓ TID Unique
                </span>
                <span
                  className={`px-2 py-1 rounded-lg border ${
                    scanResult.senderMatchStatus === 'MATCHED'
                      ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                      : scanResult.senderMatchStatus === 'MISMATCH'
                      ? 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                      : 'bg-slate-500/20 border-slate-400/35 text-slate-200'
                  }`}
                >
                  {scanResult.senderMatchStatus === 'MATCHED'
                    ? '✓ Sender Match'
                    : scanResult.senderMatchStatus === 'MISMATCH'
                    ? '✗ Sender Mismatch'
                    : '• Sender Not Shown'}
                </span>
                <span
                  className={`px-2 py-1 rounded-lg border col-span-2 sm:col-span-2 ${
                    scanResult.amountMatches
                      ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                      : 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                  }`}
                >
                  {scanResult.amountMatches ? '✓' : '✗'} Amount: Rs{' '}
                  {Math.round(scanResult.scannedAmountPkr || 0).toLocaleString()}
                </span>
              </div>
              {scanResult.mismatchReasons?.length > 0 && (
                <ul className="list-disc list-inside text-[11px] text-amber-100/90 space-y-0.5">
                  {scanResult.mismatchReasons.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-500/45 text-rose-700 dark:text-rose-200 text-xs leading-relaxed">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {successMsg && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-500/45 text-emerald-700 dark:text-emerald-200 text-xs leading-relaxed">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || isCoolingDown}
            className="w-full min-h-[48px] rounded-xl fk-btn-gold-3d disabled:opacity-55 font-extrabold text-sm uppercase tracking-wide cursor-pointer flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {scanning ? 'Scanning Receipt (Date, TID, Sender)...' : 'Submitting to Pipeline...'}
              </>
            ) : isCoolingDown ? (
              <>
                <Timer className="w-4 h-4" />
                Locked ({formatCountdownMs(cooldownRemainingMs)})
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4" />
                Scan &amp; Submit Deposit
              </>
            )}
          </button>

          <p className="text-[11px] text-center text-slate-400 dark:text-[#CFC6E6]/65">
            Auto-approves only when today&apos;s PKT date, unique TID, sender number, and amount all match. Any mismatch goes to manual Admin review.
          </p>
        </form>

        {/* Deposit History */}
        <div className="fk-rep-card-cyan rounded-[18px] p-4 space-y-3">
          <h3 className="font-display font-black text-sm uppercase tracking-wide text-[#111115] dark:text-white">
            Deposit Verification History
          </h3>
          {depositRequests.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              No deposit requests submitted yet.
            </div>
          ) : (
            <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
              {depositRequests.map((dep) => {
                const subDisp = formatPriceDisplay(dep.amount_submitted, settings);
                const meta = parseDepositMeta(dep.proof_note);
                const isAutoApproved =
                  dep.status === 'approved' &&
                  String(dep.admin_note || '').toUpperCase().startsWith('AUTO-APPROVED');
                const isRefunded =
                  dep.status === 'rejected' &&
                  String(dep.admin_note || '').toUpperCase().startsWith('REFUNDED:');
                const statusLabel = isAutoApproved
                  ? 'Auto-Approved'
                  : isRefunded
                  ? 'Refunded'
                  : dep.status.charAt(0).toUpperCase() + dep.status.slice(1);
                return (
                  <div
                    key={dep.id}
                    className="p-3.5 rounded-2xl fk-well-3d space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="font-mono font-bold text-sm text-slate-900 dark:text-[#F8E2A3] tabular-nums">
                        {subDisp.primary}
                        {subDisp.secondary && (
                          <span className="text-xs text-slate-400 ml-1">({subDisp.secondary})</span>
                        )}
                        {dep.status === 'approved' && dep.amount_approved !== null && (
                          <span className="text-emerald-600 dark:text-emerald-400 ml-1.5">
                            (Credited {formatPriceDisplay(dep.amount_approved, settings).primary})
                          </span>
                        )}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold ${
                          dep.status === 'approved'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : dep.status === 'rejected'
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {dep.status === 'approved' && <CheckCircle2 className="w-3.5 h-3.5" />}
                        {dep.status === 'rejected' && <XCircle className="w-3.5 h-3.5" />}
                        {dep.status === 'pending' && <Clock className="w-3.5 h-3.5" />}
                        {statusLabel}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 flex-wrap text-xs text-slate-600 dark:text-slate-300">
                      <span>
                        {dep.payment_method} · <code className="font-mono">{dep.transaction_ref}</code>
                      </span>
                      {meta.aiStatus && (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide border ${
                            meta.aiStatus === 'VERIFIED'
                              ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-700 dark:text-emerald-300'
                              : meta.aiStatus === 'MISMATCH'
                              ? 'bg-rose-500/15 border-rose-400/40 text-rose-700 dark:text-rose-300'
                              : 'bg-amber-500/15 border-amber-400/40 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          <ShieldCheck className="w-3 h-3" />
                          AI {meta.aiStatus}
                        </span>
                      )}
                    </div>
                    {meta.aiStatus ? (
                      <div className="text-[11px] text-slate-500 dark:text-[#CFC6E6]/80 flex flex-wrap gap-x-3 gap-y-0.5 font-mono">
                        {meta.detectedProvider && <span>Bank: {meta.detectedProvider}</span>}
                        {meta.scannedDateIso && (
                          <span className={meta.dateFlag === 'BAD' ? 'text-rose-400' : 'text-emerald-400'}>
                            Date: {meta.scannedDateIso}
                          </span>
                        )}
                        {meta.scannedAmountPkr && (
                          <span>ScanAmt: Rs {Number(meta.scannedAmountPkr).toLocaleString()}</span>
                        )}
                        {meta.senderName && <span>Sender: {meta.senderName}</span>}
                      </div>
                    ) : dep.proof_note ? (
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Note: {dep.proof_note}
                      </div>
                    ) : null}
                    {dep.admin_note && (
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Admin note: {dep.admin_note}
                      </div>
                    )}
                    <div className="text-[11px] text-slate-400">{formatTimeAgo(dep.created_at)}</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
};

interface PurchasesViewProps {
  user: UserProfile | null;
  purchases: PurchaseRecord[];
  settings: SiteSettings;
  onOpenAuth: () => void;
  onBrowseStore: () => void;
}

export const PurchasesView: React.FC<PurchasesViewProps> = ({
  user,
  purchases,
  settings,
  onOpenAuth,
  onBrowseStore,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [modeFilter, setModeFilter] = useState<'all' | 'direct' | 'password'>('all');

  const handleCopy = (id: string, key: string) => {
    navigator.clipboard.writeText(key);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const totalSpentUsd = useMemo(
    () => purchases.reduce((acc, p) => acc + Number(p.price_paid || 0), 0),
    [purchases]
  );

  const filteredPurchases = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return purchases.filter((p) => {
      if (modeFilter !== 'all' && p.purchase_mode !== modeFilter) return false;
      if (q) {
        const hay = `${p.product_title} ${p.license_key} ${p.notice_text}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [purchases, searchTerm, modeFilter]);

  if (!user) {
    return (
      <div className="fk-card-gold-3d rounded-3xl p-8 text-center space-y-4">
        <div className="flex justify-center">
          <HexMedallion variant="violet" size="lg">
            <PackageCheck className="w-7 h-7 text-[#E9D5FF]" />
          </HexMedallion>
        </div>
        <h2 className="font-luxury font-bold text-xl fk-gold-text">
          My Purchases Vault
        </h2>
        <p className="text-sm text-slate-600 dark:text-[#DFD5F2]/80 max-w-md mx-auto">
          Sign in with your Google email to access your unlocked apps, download links, and license keys.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl fk-btn-gold-3d text-sm font-extrabold uppercase tracking-wide cursor-pointer"
        >
          <LogIn className="w-4 h-4" />
          Continue with Google Email
        </button>
      </div>
    );
  }

  const spentDisp = formatPriceDisplay(totalSpentUsd, settings);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-4"
    >
      {/* Obsidian-Gold Purchase Vault Summary Header matching Home Replica */}
      <div className="rounded-[18px] fk-rep-hero p-4 space-y-3 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 w-36 h-36 rounded-full bg-sky-500/22 blur-2xl"
        />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-purple-600 dark:text-[#F4CE74] text-xs font-extrabold uppercase tracking-wider">
              <Receipt className="w-4 h-4" />
              Purchase History &amp; Digital Vault
            </div>
            <h2 className="font-luxury font-bold text-xl sm:text-2xl mt-0.5 fk-gold-text">
              Unlocked Products &amp; License Log
            </h2>
          </div>
          <button
            type="button"
            onClick={onBrowseStore}
            className="px-4 py-2 rounded-xl fk-btn-violet-3d text-xs font-extrabold uppercase tracking-wide cursor-pointer"
          >
            Explore More Tools
          </button>
        </div>

        <div className="relative z-10 grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl fk-well-3d p-3">
            <span className="text-[11px] text-slate-500 dark:text-[#DFD5F2]/75 block">Unlocked Tools</span>
            <span className="font-mono font-extrabold text-lg sm:text-2xl tabular-nums text-slate-900 dark:text-[#F5EFE0]">
              {purchases.length}
            </span>
          </div>
          <div className="rounded-2xl fk-well-3d p-3">
            <span className="text-[11px] text-slate-500 dark:text-[#DFD5F2]/75 block">Total Spent</span>
            <span className="font-mono font-extrabold text-lg sm:text-2xl tabular-nums text-amber-700 dark:text-[#F8E2A3]">
              {spentDisp.primary}
            </span>
          </div>
          <div className="rounded-2xl fk-well-3d p-3">
            <span className="text-[11px] text-slate-500 dark:text-[#DFD5F2]/75 block">Last Activity</span>
            <span className="font-mono font-bold text-xs sm:text-sm text-emerald-600 dark:text-emerald-300 mt-1 block truncate">
              {purchases[0] ? formatTimeAgo(purchases[0].created_at) : 'None yet'}
            </span>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      {purchases.length > 0 && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 dark:text-[#F4CE74]/75 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search purchased product or license key..."
              className="w-full h-10 pl-10 pr-3.5 rounded-xl fk-well-3d text-xs text-slate-900 dark:text-[#F5EFE0] outline-none focus:border-amber-300/75"
            />
          </div>
          <div className="flex items-center gap-1.5">
            {(
              [
                ['all', 'All'],
                ['direct', 'Direct'],
                ['password', 'Key Locked'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setModeFilter(val)}
                className={`h-10 px-3.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  modeFilter === val
                    ? 'fk-pill-violet-active'
                    : 'fk-pill-dark-3d text-slate-700 dark:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {purchases.length === 0 ? (
        <div className="fk-card-3d rounded-3xl p-10 text-center space-y-3">
          <PackageCheck className="w-10 h-10 text-slate-300 dark:text-[#DFAF4F]/60 mx-auto" />
          <p className="text-sm font-semibold text-slate-700 dark:text-[#F5EFE0]">No unlocked items yet</p>
          <p className="text-xs text-slate-500 dark:text-[#CFC6E6]/75">
            Purchase any tool using your wallet balance to reveal its download URL and license key here.
          </p>
          <button
            type="button"
            onClick={onBrowseStore}
            className="px-5 py-2.5 rounded-xl fk-btn-gold-3d text-xs font-extrabold uppercase tracking-wide cursor-pointer"
          >
            Browse Storefront
          </button>
        </div>
      ) : filteredPurchases.length === 0 ? (
        <div className="fk-card-3d rounded-2xl p-8 text-center text-xs text-slate-500 dark:text-[#CFC6E6]/75">
          No purchase records match your search or filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {filteredPurchases.map((pur) => {
            const paid = formatPriceDisplay(pur.price_paid, settings);
            const exactDate = pur.created_at
              ? new Date(pur.created_at).toLocaleString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : '';
            return (
              <div
                key={pur.id}
                className="fk-card-3d fk-card-3d-hover rounded-2xl p-4 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start gap-3.5">
                  <img
                    src={pur.product_image}
                    alt={pur.product_title}
                    referrerPolicy="no-referrer"
                    className="w-20 h-16 rounded-xl object-cover bg-slate-100 dark:bg-[#120C24] border border-amber-300/30 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display font-bold text-sm sm:text-base text-slate-900 dark:text-[#F5EFE0] truncate">
                        {pur.product_title}
                      </h3>
                      <div className="text-right shrink-0">
                        <span className="font-mono text-xs font-bold fk-price-pill-3d px-2 py-0.5 rounded-full tabular-nums block">
                          {paid.primary}
                        </span>
                        {paid.secondary && (
                          <span className="font-mono text-[10px] text-slate-400 tabular-nums block mt-0.5">
                            {paid.secondary}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap text-[11px] text-slate-400 mt-1">
                      <span className="px-2 py-0.5 rounded-full fk-pill-dark-3d text-slate-600 dark:text-[#F4CE74] font-semibold inline-flex items-center gap-1 text-[10px]">
                        {pur.purchase_mode === 'password' && <Key className="w-2.5 h-2.5" />}
                        {pur.purchase_mode === 'password' ? 'Key Unlocked' : 'Direct Buy'}
                      </span>
                      <span>·</span>
                      <span>{exactDate || formatTimeAgo(pur.created_at)}</span>
                    </div>
                    {pur.notice_text && (
                      <p className="text-xs text-slate-600 dark:text-[#CFC6E6]/80 mt-1.5 line-clamp-2">
                        {pur.notice_text}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-amber-300/18">
                  <div className="flex items-center justify-between gap-2 fk-well-3d rounded-xl px-3 py-2">
                    <div className="min-w-0">
                      <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                        License Key
                      </span>
                      <code className="font-mono text-xs font-bold text-slate-900 dark:text-[#F8E2A3] break-all">
                        {pur.license_key}
                      </code>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(pur.id, pur.license_key)}
                      className="px-2.5 py-1.5 rounded-lg fk-pill-dark-3d text-xs font-bold text-slate-700 dark:text-[#F4CE74] flex items-center gap-1 shrink-0 active:scale-95 cursor-pointer"
                    >
                      {copiedId === pur.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedId === pur.id ? 'Copied' : 'Copy'}
                    </button>
                  </div>

                  <a
                    href={pur.delivery_url || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[42px] rounded-xl fk-btn-gold-3d text-xs font-extrabold uppercase tracking-wide flex items-center justify-center gap-2"
                  >
                    <ExternalLink className="w-4 h-4" />
                    {pur.delivery_url ? 'Open Download / Resource Link' : 'Loading Download Link...'}
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
};
