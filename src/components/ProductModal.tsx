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
  ShoppingCart,
  Maximize2,
  Minimize2,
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

  return (
    <>
      <div
        className={`fixed inset-0 z-50 flex justify-center ${
          isFullScreenModal ? 'items-stretch p-0' : 'items-end sm:items-center p-0 sm:p-4'
        }`}
      >
        {!isFullScreenModal && (
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={onClose}
          />
        )}
        <motion.div
          initial={{ opacity: 0, y: 28, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.22 }}
          className={`relative z-10 w-full bg-white dark:bg-[#0D1424] overflow-y-auto ${
            isFullScreenModal
              ? 'h-[100dvh] max-w-none max-h-none rounded-none border-0'
              : 'sm:max-w-xl rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 max-h-[94dvh]'
          }`}
        >
          <div className="sticky top-0 bg-white/95 dark:bg-[#0D1424]/95 backdrop-blur-md px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 z-20">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 shrink-0">
                {product.badge}
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
              <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {product.purchase_mode === 'password' ? 'Key Protected' : 'Direct Wallet Buy'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setIsFullScreenModal((prev) => !prev)}
                className={`h-9 px-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors active:scale-95 ${
                  isFullScreenModal
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-blue-500'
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
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className={`p-4 sm:p-5 space-y-4 ${isFullScreenModal ? 'max-w-4xl mx-auto pb-12' : ''}`}>
            {/* Product Photo or Video with True Full-Screen & Full-View Support */}
            <div className="space-y-2">
              <div
                style={
                  isFullScreenModal
                    ? { height: '68dvh' }
                    : mediaBoostPx > 0
                    ? {
                        height: `${Math.min(
                          620,
                          (product.media_height && product.media_height > 0
                            ? Math.max(240, product.media_height)
                            : 280) + mediaBoostPx
                        )}px`,
                      }
                    : product.media_height && product.media_height > 0
                    ? { height: `${Math.max(220, product.media_height)}px` }
                    : undefined
                }
                className={`relative w-full rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800 transition-all duration-200 ${
                  product.media_type === 'video'
                    ? 'bg-black'
                    : showUncropped
                    ? 'bg-gradient-to-br from-slate-100 to-slate-200/70 dark:from-slate-900 dark:to-slate-800/80'
                    : 'bg-slate-50 dark:bg-slate-900'
                } ${
                  isFullScreenModal || mediaBoostPx > 0 || (product.media_height && product.media_height > 0)
                    ? ''
                    : product.media_type === 'video'
                    ? 'h-[320px] sm:h-[380px]'
                    : 'aspect-[16/10]'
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
                  <ResolvedImage
                    src={product.image_url}
                    alt={product.title}
                    referrerPolicy="no-referrer"
                    onClick={() => setMediaLightboxOpen(true)}
                    className={`w-full h-full cursor-zoom-in ${
                      showUncropped ? 'object-contain' : 'object-cover'
                    }`}
                  />
                )}
              </div>

              {/* Clean External Controls Row (Never covers video playback controls!) */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {product.media_type === 'video' ? 'Full video frame view' : 'Preview media'}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMediaBoostPx((prev) => (prev >= 240 ? 0 : prev + 120))}
                    className="h-8 px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold flex items-center gap-1 active:scale-95"
                  >
                    {mediaBoostPx >= 240 ? (
                      <>
                        <Minimize2 className="w-3 h-3" />
                        Reset Height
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
                    className="h-8 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold flex items-center gap-1 shadow-xs active:scale-95"
                  >
                    <Maximize2 className="w-3 h-3" />
                    Full Screen
                  </button>
                </div>
              </div>
            </div>

          {/* Title & Dual-Currency Price */}
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white">
                {product.title}
              </h2>
              {product.tags && (
                <div className="text-xs font-medium text-blue-600 dark:text-blue-400 mt-0.5">
                  {product.tags}
                </div>
              )}
              <div className="flex items-center gap-2 mt-1 text-xs text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200">
                  <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                  {Number(product.rating || 4.8).toFixed(1)}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{product.sales_count} unlocked</span>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="font-mono font-extrabold text-xl sm:text-2xl text-blue-600 dark:text-blue-400 tabular-nums">
                {priceDisplay.primary}
              </div>
              {priceDisplay.secondary && (
                <div className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                  {priceDisplay.secondary}
                </div>
              )}
            </div>
          </div>

          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{product.description}</p>

          {product.notice_text && (
            <div className="rounded-2xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/50 p-3.5 text-xs text-blue-900 dark:text-blue-200 leading-relaxed">
              <span className="font-semibold block mb-0.5">Delivery & Checkout Notice</span>
              {product.notice_text}
            </div>
          )}

          {/* Content Locking: Download URL is ONLY revealed after purchase */}
          {activePurchase ? (
            <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-4 space-y-3">
              <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-semibold text-sm">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Unlocked & Ready in My Purchases</span>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-xl border border-emerald-200/80 dark:border-emerald-800/80 p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">License / Access Key</span>
                  <code className="font-mono text-xs font-bold text-slate-900 dark:text-white break-all">
                    {activePurchase.license_key}
                  </code>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(activePurchase.license_key)}
                  className="min-h-[36px] px-3 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1 shrink-0 active:scale-95"
                >
                  {copiedKey ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedKey ? 'Copied' : 'Copy'}
                </button>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <a
                  href={activePurchase.delivery_url || '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center justify-center gap-2 active:scale-95 transition-transform"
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
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-700"
                >
                  My Purchases
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleBuy} className="space-y-3 pt-1">
              <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
                <Lock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                <span>Download URL & license key unlock immediately after wallet purchase.</span>
              </div>

              {user && walletDisplay && (
                <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-xs">
                  <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium">
                    <Wallet className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    Your Wallet Balance
                  </span>
                  <span
                    className={`font-mono font-bold tabular-nums ${
                      hasEnoughBalance ? 'text-slate-900 dark:text-white' : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {walletDisplay.primary}
                    {walletDisplay.secondary ? ` (${walletDisplay.secondary})` : ''}
                  </span>
                </div>
              )}

              {product.purchase_mode === 'password' && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    Secret Access Key / Password Required
                  </label>
                  <input
                    type="password"
                    required
                    value={accessKey}
                    onChange={(e) => setAccessKey(e.target.value)}
                    placeholder="Enter secret key provided by Admin..."
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 outline-none text-sm"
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
                  className="w-full min-h-[48px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm shadow-blue-600/20 active:scale-[0.98] transition-all"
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
                  className="w-full min-h-[48px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
                >
                  <Wallet className="w-4 h-4" />
                  Top Up Wallet Balance
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[48px] rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm shadow-blue-600/25 active:scale-[0.98] transition-all"
                >
                  <ShoppingCart className="w-4 h-4" />
                  {loading ? 'Unlocking...' : `Buy Now · ${priceDisplay.primary}`}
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
