import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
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
  Maximize2,
  Minimize2,
  Crown,
  Zap,
  Flame,
} from 'lucide-react';
import type { Product, PurchaseRecord, SiteSettings, UserProfile } from '../types';
import { formatPriceDisplay } from '../lib/api';
import { purchaseProductAtomic } from '../lib/firestoreStore';
import { FullscreenMediaViewer, ResolvedImage, ResolvedVideo } from './ResolvedMedia';

interface ProductModalProps {
  product: Product | null;
  settings: SiteSettings;
  user: UserProfile | null;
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
  const [mediaBoostPx, setMediaBoostPx] = useState(0);
  const [isFullScreenModal, setIsFullScreenModal] = useState(false);
  const [mediaLightboxOpen, setMediaLightboxOpen] = useState(false);

  useEffect(() => {
    setAccessKey('');
    setError('');
    setUnlockedPurchase(null);
    setMediaBoostPx(0);
    setIsFullScreenModal(false);
    setMediaLightboxOpen(false);
  }, [product?.id]);

  if (!product) return null;

  const activePurchase = unlockedPurchase || existingPurchase || null;
  const hasEnoughBalance = user ? user.wallet_balance >= product.price : false;
  const priceDisplay = formatPriceDisplay(product.price, settings, product.price_pkr);
  const walletDisplay = user ? formatPriceDisplay(user.wallet_balance, settings) : null;
  const isExpanded = mediaBoostPx > 0 || isFullScreenModal;

  const handleBuy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth();
      return;
    }
    setError('');
    setLoading(true);
    try {
      const data = await purchaseProductAtomic({
        user,
        product,
        accessPassword: product.purchase_mode === 'password' ? accessKey : undefined,
      });
      setUnlockedPurchase(data.purchase);
      onPurchaseSuccess(data.purchase, data.newBalance);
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

  const showUncropped =
    isExpanded || product.media_type === 'video' || product.media_size === 'contain';
  const upperBadge = (product.badge || 'VIP PRO').toUpperCase();

  return (
    <>
      <div
        className={`fixed inset-0 z-50 flex justify-center ${
          isFullScreenModal ? 'items-stretch p-0' : 'items-end sm:items-center p-0 sm:p-4'
        }`}
      >
        {!isFullScreenModal && (
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={onClose}
          />
        )}
        <motion.div
          initial={{ opacity: 0, y: 28, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 24, scale: 0.97 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className={`relative z-10 w-full bg-white dark:bg-gradient-to-b dark:from-[#17142B] dark:via-[#110F22] dark:to-[#0A0916] overflow-y-auto ${
            isFullScreenModal
              ? 'h-[100dvh] max-w-none max-h-none rounded-none border-0'
              : 'sm:max-w-xl rounded-t-3xl sm:rounded-3xl shadow-[0_24px_60px_-12px_rgba(168,85,247,0.45)] border border-slate-200 dark:border-amber-300/30 max-h-[94dvh]'
          }`}
        >
          {/* Sticky Cosmic Top Header */}
          <div className="sticky top-0 bg-white/95 dark:bg-[#131024]/95 backdrop-blur-md px-4 sm:px-5 py-3 border-b border-slate-100 dark:border-amber-300/20 flex items-center justify-between gap-2 z-20">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/15 dark:bg-[#221A2B] border border-amber-400/50 text-[10px] font-extrabold uppercase tracking-wider text-amber-800 dark:text-[#F7DC94] shrink-0">
                <Crown className="w-3 h-3 text-amber-500 dark:text-amber-300" />
                {upperBadge}
              </span>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-300 truncate">
                {product.purchase_mode === 'password' ? 'VIP Key Access' : 'Instant Unlock'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setIsFullScreenModal((prev) => !prev)}
                className={`h-8 px-2.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 border transition-colors active:scale-95 ${
                  isFullScreenModal
                    ? 'bg-gradient-to-r from-[#FFE08A] to-[#C89B42] text-slate-950 border-amber-300'
                    : 'bg-slate-100 dark:bg-[#1B1833] text-slate-700 dark:text-amber-200 border-slate-200 dark:border-amber-300/30 hover:border-amber-400'
                }`}
              >
                {isFullScreenModal ? (
                  <>
                    <Minimize2 className="w-3.5 h-3.5" />
                    Normal
                  </>
                ) : (
                  <>
                    <Maximize2 className="w-3.5 h-3.5" />
                    Full Screen
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 active:scale-95"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className={`p-4 sm:p-5 space-y-4 ${isFullScreenModal ? 'max-w-4xl mx-auto pb-12' : ''}`}>
            {/* Framed Cosmic Media Preview */}
            <div className="space-y-2">
              <div
                style={
                  isFullScreenModal
                    ? { height: '65dvh' }
                    : mediaBoostPx > 0
                    ? {
                        height: `${Math.min(
                          580,
                          (product.media_height && product.media_height > 0
                            ? Math.max(220, product.media_height)
                            : 240) + mediaBoostPx
                        )}px`,
                      }
                    : product.media_height && product.media_height > 0
                    ? { height: `${Math.max(200, product.media_height)}px` }
                    : undefined
                }
                className={`relative w-full rounded-2xl overflow-hidden border border-slate-200/80 dark:border-amber-300/30 bg-slate-50 dark:bg-[radial-gradient(circle_at_center,_rgba(168,85,247,0.28),_#0E0D1D_74%)] transition-all duration-200 ${
                  isFullScreenModal || mediaBoostPx > 0 || (product.media_height && product.media_height > 0)
                    ? ''
                    : product.media_type === 'video'
                    ? 'h-[280px] sm:h-[340px]'
                    : 'aspect-[16/9]'
                }`}
              >
                {product.media_type === 'video' ? (
                  <ResolvedVideo
                    src={product.image_url}
                    controls
                    playsInline
                    preload="metadata"
                    className={`w-full h-full ${
                      showUncropped ? 'object-contain' : 'object-cover'
                    }`}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-3">
                    <div className="relative w-full h-full rounded-xl overflow-hidden shadow-[0_12px_30px_rgba(0,0,0,0.55)] ring-1 ring-white/15">
                      <ResolvedImage
                        src={product.image_url}
                        alt={product.title}
                        referrerPolicy="no-referrer"
                        onClick={() => setMediaLightboxOpen(true)}
                        className={`w-full h-full cursor-zoom-in dark:brightness-[0.95] ${
                          showUncropped ? 'object-contain bg-white/95 p-2' : 'object-cover'
                        }`}
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,_transparent_50%,_rgba(14,13,29,0.55)_100%)]"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Clean Preview Controls */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {product.media_type === 'video' ? 'Full video preview' : 'Tap image for HD full view'}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMediaBoostPx((prev) => (prev >= 240 ? 0 : prev + 120))}
                    className="h-8 px-2.5 rounded-xl bg-slate-100 dark:bg-[#191630] hover:bg-slate-200 dark:hover:bg-[#231E42] text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/15 text-[11px] font-semibold flex items-center gap-1 active:scale-95"
                  >
                    {mediaBoostPx >= 240 ? (
                      <>
                        <Minimize2 className="w-3 h-3" />
                        Reset Size
                      </>
                    ) : (
                      <>
                        <Maximize2 className="w-3 h-3" />
                        + Taller View
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMediaLightboxOpen(true)}
                    className="h-8 px-3 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:brightness-110 text-white text-[11px] font-bold flex items-center gap-1 shadow-xs active:scale-95 border border-amber-300/35"
                  >
                    <Maximize2 className="w-3 h-3" />
                    Full View
                  </button>
                </div>
              </div>
            </div>

            {/* Title, Verified Chips & Brushed Gold Price */}
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="font-display font-extrabold text-xl sm:text-2xl text-slate-900 dark:text-white uppercase tracking-tight">
                  {product.title}
                </h2>
                {product.tags && (
                  <div className="text-xs font-semibold text-purple-600 dark:text-purple-300 mt-0.5">
                    {product.tags}
                  </div>
                )}
                <div className="flex items-center gap-2 flex-wrap mt-2">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 dark:bg-[#241B25] border border-amber-300/45 text-[11px] font-extrabold text-amber-800 dark:text-[#F7DC94] tabular-nums">
                    <Flame className="w-3 h-3 text-amber-500 fill-amber-500" />
                    ONLY {priceDisplay.primary}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-white/10 border border-slate-200 dark:border-white/15 text-[11px] font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                    <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                    {Number(product.rating || 4.9).toFixed(1)} Verified · {product.sales_count} unlocked
                  </span>
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="font-mono font-extrabold text-xl sm:text-2xl text-slate-900 dark:text-[#F5D078] tabular-nums">
                  {priceDisplay.primary}
                </div>
                {priceDisplay.secondary && (
                  <div className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                    {priceDisplay.secondary}
                  </div>
                )}
              </div>
            </div>

            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {product.description}
            </p>

            {product.notice_text && (
              <div className="rounded-2xl bg-purple-50/70 dark:bg-purple-950/35 border border-purple-200 dark:border-amber-300/30 p-3.5 text-xs text-purple-900 dark:text-amber-100/90 leading-relaxed">
                <span className="font-bold uppercase tracking-wider text-[10px] text-amber-700 dark:text-amber-300 block mb-0.5">
                  VIP Delivery Notice
                </span>
                {product.notice_text}
              </div>
            )}

            {/* Unlocked Resource Vault OR Checkout CTA */}
            {activePurchase ? (
              <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-400/40 p-4 space-y-3">
                <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold text-sm">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Unlocked &amp; Ready in My Purchases</span>
                </div>

                <div className="bg-white dark:bg-[#0D0C1D] rounded-xl border border-emerald-200/80 dark:border-emerald-400/30 p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                      License / Access Key
                    </span>
                    <code className="font-mono text-xs font-bold text-slate-900 dark:text-[#F5D078] break-all">
                      {activePurchase.license_key}
                    </code>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(activePurchase.license_key)}
                    className="min-h-[36px] px-3 rounded-lg bg-slate-100 dark:bg-[#191630] hover:bg-slate-200 dark:hover:bg-[#231E42] text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1 shrink-0 active:scale-95"
                  >
                    {copiedKey ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedKey ? 'Copied' : 'Copy'}
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <a
                    href={activePurchase.delivery_url || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#FFE08A] via-[#E5B84B] to-[#C28E2B] hover:brightness-105 text-slate-950 text-sm font-extrabold flex items-center justify-center gap-2 active:scale-95 transition-transform shadow-md shadow-amber-400/20"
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
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white dark:bg-[#191630] border border-slate-200 dark:border-white/15 text-slate-800 dark:text-slate-100 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-white/10"
                  >
                    My Purchases
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleBuy} className="space-y-3 pt-1">
                <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#121024] border border-slate-200/80 dark:border-white/10 text-xs text-slate-600 dark:text-slate-300">
                  <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300 shrink-0" />
                  <span>Download URL &amp; license key unlock immediately after wallet purchase.</span>
                </div>

                {user && walletDisplay && (
                  <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#121024] border border-slate-200/80 dark:border-white/10 text-xs">
                    <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium">
                      <Wallet className="w-4 h-4 text-amber-600 dark:text-amber-300" />
                      Your Wallet Balance
                    </span>
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        hasEnoughBalance ? 'text-slate-900 dark:text-[#F5D078]' : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {walletDisplay.primary}
                      {walletDisplay.secondary ? ` (${walletDisplay.secondary})` : ''}
                    </span>
                  </div>
                )}

                {product.purchase_mode === 'password' && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700 dark:text-amber-200 flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-amber-500 dark:text-amber-300" />
                      Secret Access Key / Password Required
                    </label>
                    <input
                      type="password"
                      required
                      value={accessKey}
                      onChange={(e) => setAccessKey(e.target.value)}
                      placeholder="Enter secret key provided by Admin..."
                      className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-amber-300/30 bg-white dark:bg-[#121024] text-slate-900 dark:text-white focus:border-amber-500 focus:ring-2 focus:ring-amber-400/20 outline-none text-sm"
                    />
                  </div>
                )}

                {error && (
                  <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                {!user ? (
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="relative overflow-hidden w-full min-h-[48px] rounded-xl bg-gradient-to-r from-[#FFE08A] via-[#E5B84B] to-[#C28E2B] hover:brightness-105 text-slate-950 font-extrabold text-sm uppercase tracking-wide flex items-center justify-center gap-2 shadow-[0_8px_22px_rgba(245,196,94,0.34)] active:scale-[0.98] transition-all"
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-white/45 blur-[2px] animate-gold-sheen"
                    />
                    <ShieldCheck className="w-4 h-4 relative z-10" />
                    <span className="relative z-10">Sign In to Unlock ({priceDisplay.primary})</span>
                  </button>
                ) : !hasEnoughBalance ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onGoToWallet();
                    }}
                    className="w-full min-h-[48px] rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 hover:brightness-110 text-white font-extrabold text-sm uppercase tracking-wide flex items-center justify-center gap-2 shadow-lg shadow-blue-600/30 active:scale-[0.98] transition-all"
                  >
                    <Wallet className="w-4 h-4" />
                    Top Up Fast Wallet
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={loading}
                    className="relative overflow-hidden w-full min-h-[48px] rounded-xl bg-gradient-to-r from-[#FFE08A] via-[#E5B84B] to-[#C28E2B] hover:brightness-105 disabled:opacity-60 text-slate-950 font-extrabold text-sm uppercase tracking-wide flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(245,196,94,0.38)] active:scale-[0.98] transition-all"
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-white/45 blur-[2px] animate-gold-sheen"
                    />
                    <span className="relative z-10">
                      {loading ? 'Unlocking...' : `GET ACCESS NOW · ${priceDisplay.primary}`}
                    </span>
                    <Zap className="w-4 h-4 fill-slate-950 relative z-10" />
                  </button>
                )}
              </form>
            )}
          </div>
        </motion.div>
      </div>

      <FullscreenMediaViewer
        open={mediaLightboxOpen}
        src={product.image_url}
        type={product.media_type === 'video' ? 'video' : 'image'}
        title={product.title}
        onClose={() => setMediaLightboxOpen(false)}
      />
    </>
  );
};
