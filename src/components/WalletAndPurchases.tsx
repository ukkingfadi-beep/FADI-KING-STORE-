import React, { useState } from 'react';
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
} from 'lucide-react';
import type {
  DepositRequest,
  PurchaseRecord,
  SiteSettings,
  UserProfile,
} from '../types';
import {
  apiFetch,
  fileToCompressedDataUrl,
  formatPriceDisplay,
  formatTimeAgo,
} from '../lib/api';

interface WalletViewProps {
  user: UserProfile | null;
  token: string | null;
  settings: SiteSettings;
  depositRequests: DepositRequest[];
  onOpenAuth: () => void;
  onDepositSubmitted: (deposit: DepositRequest) => void;
}

export const WalletView: React.FC<WalletViewProps> = ({
  user,
  token,
  settings,
  depositRequests,
  onOpenAuth,
  onDepositSubmitted,
}) => {
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('EasyPaisa');
  const [txRef, setTxRef] = useState('');
  const [note, setNote] = useState('');
  const [proofImage, setProofImage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  if (!user || !token) {
    return (
      <div className="bg-white/95 rounded-3xl border border-slate-200 p-8 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
          <Wallet className="w-7 h-7" />
        </div>
        <h2 className="font-display font-bold text-xl text-slate-900">
          Sign In to Access Your Wallet
        </h2>
        <p className="text-sm text-slate-500 max-w-md mx-auto">
          Top up your balance via EasyPaisa, JazzCash, or USDT and unlock tools instantly.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
        >
          <LogIn className="w-4 h-4" />
          Continue with Email
        </button>
      </div>
    );
  }

  const walletDisplay = formatPriceDisplay(user.wallet_balance, settings);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToCompressedDataUrl(file, 700);
      setProofImage(dataUrl);
    } catch {
      setError('Could not read receipt screenshot.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);
    try {
      const res = await apiFetch<{ deposit: DepositRequest }>('/api/deposits', {
        method: 'POST',
        token,
        body: {
          amount_submitted: Number(amount),
          payment_method: method,
          transaction_ref: txRef,
          proof_note: note,
          proof_image: proofImage,
        },
      });
      onDepositSubmitted(res.deposit);
      setAmount('');
      setTxRef('');
      setNote('');
      setProofImage('');
      setSuccessMsg('Top-up request submitted. Admin will verify and credit your wallet shortly.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit deposit request.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Wallet Balance Hero */}
      <div className="rounded-3xl bg-[#0B1324] text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-blue-400">
            Available Wallet Balance
          </span>
          <div className="font-mono font-extrabold text-3xl sm:text-5xl mt-1 tabular-nums">
            {walletDisplay.primary}
          </div>
          {walletDisplay.secondary && (
            <div className="font-mono text-sm text-blue-300 mt-0.5 tabular-nums">
              ≈ {walletDisplay.secondary}
            </div>
          )}
          <p className="text-xs text-slate-400 mt-1.5">
            Signed in as {user.email}
          </p>
        </div>
        <div className="bg-white/10 border border-white/15 rounded-2xl p-4 max-w-sm text-xs text-slate-200 leading-relaxed">
          {settings.deposit_instructions}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top-Up Request Form */}
        <form
          onSubmit={handleSubmit}
          className="bg-white/95 rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-4 shadow-xs"
        >
          <div className="flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-blue-600" />
            <h3 className="font-display font-bold text-lg text-slate-900">
              Submit Deposit Request
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Amount Sent (USD Equivalent)
              </label>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="25.00"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-300 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 outline-none text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Payment Method
              </label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 focus:border-blue-600 outline-none text-sm bg-white"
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
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Transaction ID / TID / Hash
            </label>
            <input
              type="text"
              required
              value={txRef}
              onChange={(e) => setTxRef(e.target.value)}
              placeholder="TID 394810294 or TRC20 hash"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-300 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 outline-none text-sm font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Sender Number / Note (Optional)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Sender account name or phone number"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-300 focus:border-blue-600 outline-none text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Payment Screenshot Proof (Optional)
            </label>
            <label className="flex items-center justify-center gap-2 h-12 px-4 rounded-xl border border-dashed border-slate-300 hover:border-blue-500 bg-slate-50 cursor-pointer text-xs font-semibold text-slate-600">
              <Upload className="w-4 h-4 text-blue-600" />
              <span>{proofImage ? 'Screenshot Attached (Click to Replace)' : 'Upload Receipt Image'}</span>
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
                className="mt-2 h-24 rounded-xl object-cover border border-slate-200"
              />
            )}
          </div>

          {error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {successMsg && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[48px] rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold text-sm shadow-sm shadow-blue-600/20"
          >
            {loading ? 'Submitting Request...' : 'Submit Deposit Request'}
          </button>
        </form>

        {/* Deposit History */}
        <div className="bg-white/95 rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-4 shadow-xs">
          <h3 className="font-display font-bold text-lg text-slate-900">
            Deposit Verification History
          </h3>
          {depositRequests.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              No deposit requests submitted yet.
            </div>
          ) : (
            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
              {depositRequests.map((dep) => {
                const subDisp = formatPriceDisplay(dep.amount_submitted, settings);
                return (
                  <div
                    key={dep.id}
                    className="p-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/50 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-sm text-slate-900 tabular-nums">
                        {subDisp.primary}
                        {dep.status === 'approved' && dep.amount_approved !== null && (
                          <span className="text-emerald-600 ml-1.5">
                            (Credited {formatPriceDisplay(dep.amount_approved, settings).primary})
                          </span>
                        )}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold ${
                          dep.status === 'approved'
                            ? 'text-emerald-700'
                            : dep.status === 'rejected'
                            ? 'text-rose-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {dep.status === 'approved' && <CheckCircle2 className="w-3.5 h-3.5" />}
                        {dep.status === 'rejected' && <XCircle className="w-3.5 h-3.5" />}
                        {dep.status === 'pending' && <Clock className="w-3.5 h-3.5" />}
                        {dep.status.charAt(0).toUpperCase() + dep.status.slice(1)}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600">
                      {dep.payment_method} · <code className="font-mono">{dep.transaction_ref}</code>
                    </div>
                    {dep.admin_note && (
                      <div className="text-xs text-slate-500">Admin note: {dep.admin_note}</div>
                    )}
                    <div className="text-[11px] text-slate-400">{formatTimeAgo(dep.created_at)}</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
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

  const handleCopy = (id: string, key: string) => {
    navigator.clipboard.writeText(key);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  if (!user) {
    return (
      <div className="bg-white/95 rounded-3xl border border-slate-200 p-8 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
          <PackageCheck className="w-7 h-7" />
        </div>
        <h2 className="font-display font-bold text-xl text-slate-900">
          My Purchases Vault
        </h2>
        <p className="text-sm text-slate-500 max-w-md mx-auto">
          Sign in with your email to access your unlocked apps, download links, and license keys.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
        >
          <LogIn className="w-4 h-4" />
          Continue with Email
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display font-bold text-xl text-slate-900">
            My Purchases Vault
          </h2>
          <p className="text-xs text-slate-500">
            Unlocked digital tools, download URLs, and license keys
          </p>
        </div>
        <span className="text-xs font-mono font-bold text-blue-600 tabular-nums">
          {purchases.length} {purchases.length === 1 ? 'item' : 'items'}
        </span>
      </div>

      {purchases.length === 0 ? (
        <div className="bg-white/95 rounded-3xl border border-slate-200 p-10 text-center space-y-3">
          <PackageCheck className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm font-semibold text-slate-700">No unlocked items yet</p>
          <p className="text-xs text-slate-500">
            Purchase any tool using your wallet balance to reveal its download URL here.
          </p>
          <button
            type="button"
            onClick={onBrowseStore}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
          >
            Browse Storefront
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {purchases.map((pur) => {
            const paid = formatPriceDisplay(pur.price_paid, settings);
            return (
              <div
                key={pur.id}
                className="bg-white/95 rounded-2xl border border-slate-200/80 p-4 shadow-xs flex flex-col justify-between gap-4"
              >
                <div className="flex items-start gap-3.5">
                  <img
                    src={pur.product_image}
                    alt={pur.product_title}
                    referrerPolicy="no-referrer"
                    className="w-20 h-16 rounded-xl object-cover bg-slate-100 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display font-bold text-sm sm:text-base text-slate-900 truncate">
                        {pur.product_title}
                      </h3>
                      <span className="font-mono text-xs font-bold text-slate-700 tabular-nums shrink-0">
                        {paid.primary}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Unlocked {formatTimeAgo(pur.created_at)}
                    </div>
                    {pur.notice_text && (
                      <p className="text-xs text-slate-600 mt-1.5 line-clamp-2">
                        {pur.notice_text}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-2.5 pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between gap-2 bg-slate-50 rounded-xl px-3 py-2 border border-slate-200/70">
                    <div className="min-w-0">
                      <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                        License Key
                      </span>
                      <code className="font-mono text-xs font-semibold text-slate-900 break-all">
                        {pur.license_key}
                      </code>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(pur.id, pur.license_key)}
                      className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 flex items-center gap-1 shrink-0"
                    >
                      {copiedId === pur.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedId === pur.id ? 'Copied' : 'Copy'}
                    </button>
                  </div>

                  <a
                    href={pur.delivery_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[42px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-2"
                  >
                    <ExternalLink className="w-4 h-4" />
                    Open Download / Resource Link
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
