import React, { useState } from 'react';
import {
  X,
  Lock,
  Wallet,
  CheckCircle2,
  ExternalLink,
  Copy,
  Check,
  Star,
  AlertCircle,
  ShieldCheck,
  ShoppingCart,
} from 'lucide-react';
import type { Product, PurchaseRecord, SiteSettings, UserProfile } from '../types';
import { apiFetch, formatPriceDisplay } from '../lib/api';

interface ProductModalProps {
  product: Product | null;
  settings: SiteSettings;
  user: UserProfile | null;
  token: string | null;
  existingPurchase?: PurchaseRecord;
  onClose: () => void;
  onOpenAuth: () => void;
  onGoToWallet: () => void;
  onGoToPurchases: () => void;
  onPurchaseSuccess: (purchase: PurchaseRecord, newBalance: number) => void;
}

export const ProductModal: React.FC<ProductModalProps> = ({
  product,
  settings,
  user,
  token,
  existingPurchase,
  onClose,
  onOpenAuth,
  onGoToWallet,
  onGoToPurchases,
  onPurchaseSuccess,
}) => {
  const [accessKey, setAccessKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [unlockedPurchase, setUnlockedPurchase] = useState<PurchaseRecord | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  if (!product) return null;

  const activePurchase = unlockedPurchase || existingPurchase || null;
  const hasEnoughBalance = user ? user.wallet_balance >= product.price : false;
  const priceDisplay = formatPriceDisplay(product.price, settings);
  const walletDisplay = user ? formatPriceDisplay(user.wallet_balance, settings) : null;

  const handleBuy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !token) {
      onOpenAuth();
      return;
    }
    setError('');
    setLoading(true);
    try {
      const data = await apiFetch<{ purchase: PurchaseRecord; wallet_balance: number }>(
        `/api/products/${product.id}/buy`,
        {
          method: 'POST',
          token,
          body:
            product.purchase_mode === 'password'
              ? { access_password: accessKey }
              : {},
        }
      );
      setUnlockedPurchase(data.purchase);
      onPurchaseSuccess(data.purchase, data.wallet_balance);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Purchase failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
        onClick={onClose}
      />
      <div className="relative z-10 w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 bg-white/95 backdrop-blur-md px-5 py-4 border-b border-slate-100 flex items-center justify-between z-10">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
              {product.badge}
            </span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="text-xs text-slate-500">
              {product.purchase_mode === 'password' ? 'Key Protected' : 'Direct Wallet Buy'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Product Photo or Video */}
          <div className="aspect-[16/10] w-full rounded-2xl bg-slate-50 overflow-hidden border border-slate-100">
            {product.media_type === 'video' ? (
              <video
                src={product.image_url}
                controls
                playsInline
                className={`w-full h-full ${
                  product.media_size === 'contain' ? 'object-contain' : 'object-cover'
                }`}
              />
            ) : (
              <img
                src={product.image_url}
                alt={product.title}
                referrerPolicy="no-referrer"
                className={`w-full h-full ${
                  product.media_size === 'contain' ? 'object-contain p-2' : 'object-cover'
                }`}
              />
            )}
          </div>

          {/* Title & Dual-Currency Price */}
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display font-bold text-xl text-slate-900">
                {product.title}
              </h2>
              {product.tags && (
                <div className="text-xs font-medium text-blue-600 mt-0.5">
                  {product.tags}
                </div>
              )}
              <div className="flex items-center gap-2 mt-1 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                  <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                  {Number(product.rating || 4.8).toFixed(1)}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{product.sales_count} unlocked</span>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="font-mono font-extrabold text-xl sm:text-2xl text-blue-600 tabular-nums">
                {priceDisplay.primary}
              </div>
              {priceDisplay.secondary && (
                <div className="font-mono text-xs font-semibold text-slate-500 tabular-nums">
                  {priceDisplay.secondary}
                </div>
              )}
            </div>
          </div>

          <p className="text-sm text-slate-600 leading-relaxed">{product.description}</p>

          {product.notice_text && (
            <div className="rounded-2xl bg-blue-50/70 border border-blue-100 p-3.5 text-xs text-blue-900 leading-relaxed">
              <span className="font-semibold block mb-0.5">Delivery & Checkout Notice</span>
              {product.notice_text}
            </div>
          )}

          {/* Content Locking: Download URL is ONLY revealed after purchase */}
          {activePurchase ? (
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-3">
              <div className="flex items-center gap-2 text-emerald-800 font-semibold text-sm">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>Unlocked & Ready in My Purchases</span>
              </div>

              <div className="bg-white rounded-xl border border-emerald-200/80 p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[11px] text-slate-500 block">License / Access Key</span>
                  <code className="font-mono text-xs font-bold text-slate-900 break-all">
                    {activePurchase.license_key}
                  </code>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(activePurchase.license_key)}
                  className="min-h-[36px] px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1 shrink-0"
                >
                  {copiedKey ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedKey ? 'Copied' : 'Copy'}
                </button>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <a
                  href={activePurchase.delivery_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center justify-center gap-2"
                >
                  <ExternalLink className="w-4 h-4" />
                  Open Download / Resource
                </a>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onGoToPurchases();
                  }}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-800 text-sm font-semibold hover:bg-slate-50"
                >
                  My Purchases
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleBuy} className="space-y-3 pt-1">
              <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-600">
                <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span>Download URL & license key unlock immediately after wallet purchase.</span>
              </div>

              {user && walletDisplay && (
                <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
                  <span className="flex items-center gap-1.5 text-slate-600 font-medium">
                    <Wallet className="w-4 h-4 text-blue-600" />
                    Your Wallet Balance
                  </span>
                  <span
                    className={`font-mono font-bold tabular-nums ${
                      hasEnoughBalance ? 'text-slate-900' : 'text-rose-600'
                    }`}
                  >
                    {walletDisplay.primary}
                    {walletDisplay.secondary ? ` (${walletDisplay.secondary})` : ''}
                  </span>
                </div>
              )}

              {product.purchase_mode === 'password' && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-blue-600" />
                    Secret Access Key / Password Required
                  </label>
                  <input
                    type="password"
                    required
                    value={accessKey}
                    onChange={(e) => setAccessKey(e.target.value)}
                    placeholder="Enter secret key provided by Admin..."
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-300 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 outline-none text-sm"
                  />
                </div>
              )}

              {error && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {!user ? (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="w-full min-h-[48px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm shadow-blue-600/20"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Sign In to Buy ({priceDisplay.primary})
                </button>
              ) : !hasEnoughBalance ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onGoToWallet();
                  }}
                  className="w-full min-h-[48px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm flex items-center justify-center gap-2"
                >
                  <Wallet className="w-4 h-4" />
                  Top Up Wallet Balance
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[48px] rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm shadow-blue-600/25 active:scale-[0.99] transition-all"
                >
                  <ShoppingCart className="w-4 h-4" />
                  {loading ? 'Unlocking...' : `Buy Now · ${priceDisplay.primary}`}
                </button>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
