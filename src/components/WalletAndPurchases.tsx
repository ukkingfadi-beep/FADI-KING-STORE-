import React, { useMemo, useState } from 'react';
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
  isValidDepositNote,
  isValidDepositTid,
  pkrToUsd,
  sanitizeDepositNoteInput,
  sanitizeDepositTidInput,
  uploadMediaFile,
} from '../lib/api';
import { submitDepositRequest } from '../lib/firestoreStore';
import { sendPushNotificationViaServer } from '../lib/fcm';
import { HexMedallion } from './LuxuryPrimitives';

interface WalletViewProps {
  user: UserProfile | null;
  settings: SiteSettings;
  depositRequests: DepositRequest[];
  onSelectCurrencyMode: (mode: CurrencyMode) => void;
  onOpenAuth: () => void;
  onDepositSubmitted: (deposit: DepositRequest) => void;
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
  const [note, setNote] = useState('');
  const [proofImage, setProofImage] = useState('');
  const [uploadingProof, setUploadingProof] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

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
          Top up your balance via EasyPaisa, JazzCash, or USDT and unlock tools instantly.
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
  const usdEquivalent = isPkrMode
    ? pkrToUsd(parsedAmount, settings.usd_to_pkr_rate)
    : Number.isFinite(parsedAmount)
    ? parsedAmount
    : 0;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploadingProof(true);
    try {
      const uploaded = await uploadMediaFile(file, 'deposits');
      setProofImage(uploaded.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not attach receipt screenshot.');
    } finally {
      setUploadingProof(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const numUsd = isPkrMode
      ? pkrToUsd(parsedAmount, settings.usd_to_pkr_rate)
      : parsedAmount;

    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || numUsd <= 0) {
      setError(`Enter a valid deposit amount in ${isPkrMode ? 'PKR' : 'USD'}.`);
      return;
    }

    const cleanedTid = txRef.trim();
    if (!isValidDepositTid(cleanedTid)) {
      setError(
        'Transaction ID / TID / Hash must contain at least 3 English letters or numbers only (A-Z, 0-9, or -).'
      );
      return;
    }

    const cleanedNote = note.trim();
    if (!isValidDepositNote(cleanedNote)) {
      setError(
        'Sender Number / Note must strictly contain English letters, numbers, spaces, +, or - only.'
      );
      return;
    }

    setLoading(true);
    try {
      const deposit = await submitDepositRequest({
        user,
        amountSubmitted: Number(numUsd.toFixed(4)),
        paymentMethod: method,
        transactionRef: cleanedTid,
        proofNote: cleanedNote,
        proofImageUrl: proofImage,
      });
      void sendPushNotificationViaServer('/api/push/deposit-alert', {
        amountSubmitted: Number(numUsd.toFixed(4)),
        paymentMethod: method,
        transactionRef: cleanedTid,
        username: user.username,
      });
      onDepositSubmitted(deposit);
      setAmount('');
      setTxRef('');
      setNote('');
      setProofImage('');
      setSuccessMsg('Top-up request submitted. Admin has been alerted and will verify shortly.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit deposit request.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-6"
    >
      {/* Double-Gold Wallet Balance Hero */}
      <div className="rounded-3xl fk-card-gold-3d p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 w-52 h-52 rounded-full bg-purple-600/22 blur-3xl"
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
        <div className="relative z-10 fk-well-3d rounded-2xl p-4 max-w-sm text-xs text-slate-600 dark:text-[#E5DCF5]/85 leading-relaxed">
          {settings.deposit_instructions}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top-Up Request Form */}
        <form
          onSubmit={handleSubmit}
          className="fk-card-3d rounded-3xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <PlusCircle className="w-5 h-5 text-purple-600 dark:text-[#F4CE74]" />
              <h3 className="font-luxury font-bold text-base sm:text-lg fk-gold-text">
                Submit Deposit Request
              </h3>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full fk-price-pill-3d text-[10px] font-mono font-bold">
              <Coins className="w-3 h-3" />
              {isPkrMode ? 'PKR Input' : 'USD Input'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-[#DFD5F2] mb-1">
                {isPkrMode ? 'Amount Sent (PKR Rs)' : 'Amount Sent (USD $)'}
              </label>
              <input
                type="number"
                step={isPkrMode ? '1' : '0.01'}
                min={isPkrMode ? '100' : '1'}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={isPkrMode ? '5000' : '25.00'}
                className="w-full h-11 px-3.5 rounded-xl fk-well-3d text-slate-900 dark:text-[#F5EFE0] focus:border-amber-300/75 focus:ring-2 focus:ring-amber-400/20 outline-none text-sm font-mono"
              />
              {Number.isFinite(parsedAmount) && parsedAmount > 0 && (
                <div className="text-[11px] font-mono text-blue-600 dark:text-blue-400 mt-1">
                  {isPkrMode
                    ? `≈ ${formatMoney(usdEquivalent, settings.currency_symbol)} USD credit`
                    : `≈ ${formatPkr(parsedAmount, settings.usd_to_pkr_rate)} PKR`}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-[#DFD5F2] mb-1">
                Payment Method
              </label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className="w-full h-11 px-3 rounded-xl fk-well-3d focus:border-amber-300/75 outline-none text-sm text-slate-900 dark:text-[#F5EFE0]"
              >
                <option value="EasyPaisa">EasyPaisa</option>
                <option value="JazzCash">JazzCash</option>
                <option value="USDT (TRC20)">USDT (TRC20)</option>
                <option value="Binance Pay">Binance Pay</option>
                <option value="Bank Transfer">Bank Transfer / SadaPay / NayaPay</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-[#DFD5F2] mb-1">
              Transaction ID / TID / Hash
            </label>
            <input
              type="text"
              required
              pattern="[A-Za-z0-9\-]{3,120}"
              value={txRef}
              onChange={(e) => setTxRef(sanitizeDepositTidInput(e.target.value))}
              placeholder="394810294 or TRC20Hash123"
              className="w-full h-11 px-3.5 rounded-xl fk-well-3d text-slate-900 dark:text-[#F5EFE0] focus:border-amber-300/75 focus:ring-2 focus:ring-amber-400/20 outline-none text-sm font-mono"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              English letters (A-Z) and numbers (0-9) only. Spaces and special symbols are blocked.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-[#DFD5F2] mb-1">
              Sender Number / Note (Optional)
            </label>
            <input
              type="text"
              pattern="[A-Za-z0-9 +\-]*"
              value={note}
              onChange={(e) => setNote(sanitizeDepositNoteInput(e.target.value))}
              placeholder="03001234567 or Ali Khan"
              className="w-full h-11 px-3.5 rounded-xl fk-well-3d text-slate-900 dark:text-[#F5EFE0] focus:border-amber-300/75 outline-none text-sm"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              Numeric or English characters only (e.g., phone number or English sender name).
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-[#DFD5F2] mb-1.5">
              Payment Screenshot Proof (Optional)
            </label>
            <label className="flex items-center justify-center gap-2 h-12 px-4 rounded-xl border border-dashed border-amber-300/45 hover:border-amber-300 fk-well-3d cursor-pointer text-xs font-semibold text-slate-600 dark:text-[#E5DCF5]">
              <Upload className="w-4 h-4 text-amber-600 dark:text-[#F4CE74]" />
              <span>
                {uploadingProof
                  ? 'Uploading screenshot...'
                  : proofImage
                  ? 'Screenshot Attached (Click to Replace)'
                  : 'Upload Receipt Image'}
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
            {proofImage && (
              <img
                src={proofImage}
                alt="Deposit proof preview"
                className="mt-2 h-24 rounded-xl object-cover border border-amber-300/40"
              />
            )}
          </div>

          {error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {successMsg && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || uploadingProof}
            className="w-full min-h-[48px] rounded-xl fk-btn-gold-3d disabled:opacity-60 font-extrabold text-sm uppercase tracking-wide cursor-pointer"
          >
            {loading ? 'Submitting Request...' : 'Submit Deposit Request'}
          </button>
        </form>

        {/* Deposit History */}
        <div className="fk-card-3d rounded-3xl p-5 sm:p-6 space-y-4">
          <h3 className="font-luxury font-bold text-base sm:text-lg fk-gold-text">
            Deposit Verification History
          </h3>
          {depositRequests.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              No deposit requests submitted yet.
            </div>
          ) : (
            <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
              {depositRequests.map((dep) => {
                const subDisp = formatPriceDisplay(dep.amount_submitted, settings);
                return (
                  <div
                    key={dep.id}
                    className="p-3.5 rounded-2xl fk-well-3d space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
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
                        {dep.status.charAt(0).toUpperCase() + dep.status.slice(1)}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300">
                      {dep.payment_method} · <code className="font-mono">{dep.transaction_ref}</code>
                    </div>
                    {dep.proof_note && (
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Note: {dep.proof_note}
                      </div>
                    )}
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
      {/* Double-Gold Purchase Vault Summary Header */}
      <div className="rounded-3xl fk-card-gold-3d p-5 sm:p-6 space-y-4 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 w-52 h-52 rounded-full bg-purple-600/22 blur-3xl"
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
