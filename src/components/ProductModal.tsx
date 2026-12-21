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
import { getPolishedProductView } from '../lib/productPolish';
import {
  getToolIconKind,
  hasValidCustomImageUrl,
  ToolEmblemSvg,
} from './ToolIcons';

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
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setAccessKey('');
    setError('');
    setUnlockedPurchase(null);
    setMediaBoostPx(0);
    setIsFullScreenModal(false);
    setMediaLightboxOpen(false);
    setImgError(false);
  }, [product?.id]);

  if (!product) return null;

  const polished = getPolishedProductView(product);
  const iconKind = getToolIconKind(product);
  const rawUploadedUrl = (product.image_url || '').trim();
  const hasRealUploadedPhoto = hasValidCustomImageUrl(rawUploadedUrl);
  const displayImageUrl = hasRealUploadedPhoto ? rawUploadedUrl : polished.imageUrl;
  const useSvgEmblemInModal = imgError || !hasValidCustomImageUrl(displayImageUrl);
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
        className={`fixed inset-0 z-[65] flex justify-center ${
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
          className={`relative z-10 w-full overflow-y-auto overscroll-contain ${
            isFullScreenModal
              ? 'h-[100dvh] max-w-none max-h-none rounded-none border-0 fk-canvas'
              : 'sm:max-w-xl rounded-t-3xl sm:rounded-3xl fk-modal-3d max-h-[94dvh]'
          }`}
        >
          {/* Sticky Obsidian-Gold Header matching Home Replica */}
          <div className="sticky top-0 bg-[#05060A]/96 backdrop-blur-md px-4 py-2.5 border-b border-[#F5C542]/45 flex items-center justify-between gap-2 z-20">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#F5C542] via-[#FFE58A] to-[#D69E2E] text-[#1A1102] text-[9.5px] font-black uppercase tracking-wider shrink-0">
                <Crown className="w-3 h-3" />
                {upperBadge}
              </span>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-[#DFD5F2]/80 truncate">
                {product.purchase_mode === 'password' ? 'VIP Key Access' : 'Instant Unlock'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setIsFullScreenModal((prev) => !prev)}
                className={`h-8 px-2.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer ${
                  isFullScreenModal
                    ? 'fk-btn-gold-3d'
                    : 'fk-pill-dark-3d text-slate-700 dark:text-[#F4CE74]'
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
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl fk-pill-dark-3d text-slate-500 dark:text-slate-200 hover:text-amber-300 active:scale-95 cursor-pointer"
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
                className={`relative w-full rounded-2xl overflow-hidden fk-well-3d transition-all duration-200 ${
                  isFullScreenModal || mediaBoostPx > 0 || (product.media_height && product.media_height > 0)
                    ? ''
                    : product.media_type === 'video'
                    ? 'h-[280px] sm:h-[340px]'
                    : 'aspect-[16/9]'
                }`}
              >
                {product.media_type === 'video' && hasRealUploadedPhoto ? (
                  <ResolvedVideo
                    src={displayImageUrl}
                    controls
                    playsInline
                    preload="metadata"
                    className={`w-full h-full ${
                      showUncropped ? 'object-contain' : 'object-cover'
                    }`}
                  />
                ) : (
                  <div className="relative w-full h-full flex items-center justify-center p-4 bg-[radial-gradient(circle_at_center,_rgba(14,165,233,0.28)_0%,_rgba(245,197,66,0.12)_42%,_rgba(5,6,10,0.96)_82%)]">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute w-52 h-52 rounded-full bg-[radial-gradient(circle,_rgba(245,197,66,0.34)_0%,_rgba(56,189,248,0.28)_48%,_transparent_76%)] blur-xl"
                    />
                    <div className="relative z-10 h-[88%] max-w-[82%] aspect-square rounded-full p-[3px] bg-gradient-to-br from-[#FFF4C2] via-[#F5C542] to-[#8C5B0A] shadow-[0_14px_34px_rgba(0,0,0,0.9),0_0_28px_rgba(56,189,248,0.4),0_0_16px_rgba(245,197,66,0.36)]">
                      <div className="relative w-full h-full rounded-full overflow-hidden bg-[#05060A] flex items-center justify-center">
                        {useSvgEmblemInModal ? (
                          <div className="w-full h-full p-4 flex items-center justify-center">
                            <ToolEmblemSvg kind={iconKind} className="w-full h-full" />
                          </div>
                        ) : (
                          <ResolvedImage
                            src={displayImageUrl}
                            alt={polished.title}
                            referrerPolicy="no-referrer"
                            onError={() => setImgError(true)}
                            onClick={() => setMediaLightboxOpen(true)}
                            className="w-full h-full cursor-zoom-in object-cover object-center scale-100 hover:scale-105 transition-transform duration-300"
                          />
                        )}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-white/25"
                        />
                      </div>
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
                    className="h-8 px-2.5 rounded-xl fk-pill-dark-3d text-slate-700 dark:text-slate-200 text-[11px] font-semibold flex items-center gap-1 active:scale-95 cursor-pointer"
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
                  {hasValidCustomImageUrl(displayImageUrl) && !imgError && (
                    <button
                      type="button"
                      onClick={() => setMediaLightboxOpen(true)}
                      className="h-8 px-3 rounded-xl fk-btn-violet-3d text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Maximize2 className="w-3 h-3" />
                      Full View
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Title, Verified Chips & Metallic Gold Price */}
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="font-luxury font-bold text-xl sm:text-2xl fk-gold-text tracking-wide">
                  {polished.title}
                </h2>
                <div className="text-xs font-medium text-purple-600 dark:text-[#C9B7EE] mt-0.5">
                  {polished.deliveryMeta}
                </div>
                <div className="flex items-center gap-2 flex-wrap mt-2">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full fk-pill-gold-badge text-[11px] font-extrabold tabular-nums">
                    <Flame className="w-3 h-3 fill-[#1C1204] text-[#1C1204]" />
                    Only {priceDisplay.primary}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full fk-pill-dark-3d text-[11px] font-semibold text-slate-700 dark:text-[#F5EFE0] tabular-nums">
                    <Star className="w-3 h-3 text-[#F5D078] fill-[#F5D078]" />
                    {Number(product.rating || 4.9).toFixed(1)} Verified · {product.sales_count} unlocked
                  </span>
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="font-mono font-extrabold text-lg sm:text-xl fk-price-pill-3d px-3 py-1 rounded-full tabular-nums">
                  {priceDisplay.primary}
                </div>
                {priceDisplay.secondary && (
                  <div className="font-mono text-xs font-semibold text-slate-500 dark:text-[#CFC6E6]/70 tabular-nums mt-1">
                    {priceDisplay.secondary}
                  </div>
                )}
              </div>
            </div>

            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {polished.description}
            </p>

            {/* Quick Setup & Delivery Guide */}
            <div className="rounded-2xl bg-slate-50/80 dark:bg-[#18102C]/75 border border-slate-200 dark:border-amber-300/22 p-3.5 sm:p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-xs text-slate-800 dark:text-[#F5D078]">
                  Setup &amp; Delivery Guide
                </span>
                <span className="text-[11px] text-slate-500 dark:text-[#CFC6E6]/75">
                  Instant Vault Access
                </span>
              </div>
              <ol className="space-y-1.5 text-xs text-slate-600 dark:text-[#DFD5F2]/88 leading-relaxed">
                {polished.setupSteps.map((step, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="w-4.5 h-4.5 rounded-full bg-purple-600/15 dark:bg-amber-300/15 border border-purple-400/30 dark:border-amber-300/35 text-purple-700 dark:text-[#F8E2A3] text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>

            {/* Unlocked Resource Vault OR Checkout CTA */}
            {activePurchase ? (
              <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-400/45 p-4 space-y-3">
                <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold text-sm">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Unlocked &amp; Ready in My Purchases</span>
                </div>

                <div className="fk-well-3d rounded-xl p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[11px] text-slate-500 dark:text-[#CFC6E6]/75 block">
                      License / Access Key
                    </span>
                    <code className="font-mono text-xs font-bold text-slate-900 dark:text-[#F8E2A3] break-all">
                      {activePurchase.license_key}
                    </code>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(activePurchase.license_key)}
                    className="min-h-[36px] px-3 rounded-lg fk-pill-dark-3d text-slate-700 dark:text-[#F4CE74] text-xs font-semibold flex items-center gap-1 shrink-0 active:scale-95 cursor-pointer"
                  >
                    {copiedKey ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedKey ? 'Copied' : 'Copy'}
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <a
                    href={activePurchase.delivery_url || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl fk-btn-gold-3d text-sm font-extrabold flex items-center justify-center gap-2"
                  >
                    <ExternalLink className="w-4 h-4" />
                    Open Vault Download
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onGoToPurchases();
                    }}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl fk-pill-dark-3d text-slate-800 dark:text-[#F5EFE0] text-sm font-bold cursor-pointer"
                  >
                    My Purchases
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleBuy} className="space-y-3 pt-1">
                <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl fk-well-3d text-xs text-slate-600 dark:text-[#DFD5F2]/85">
                  <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-[#F4CE74] shrink-0" />
                  <span>Download URL &amp; license key unlock immediately after wallet purchase.</span>
                </div>

                {user && walletDisplay && (
                  <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl fk-well-3d text-xs">
                    <span className="flex items-center gap-1.5 text-slate-600 dark:text-[#DFD5F2]/85 font-medium">
                      <Wallet className="w-4 h-4 text-amber-600 dark:text-[#F4CE74]" />
                      Your Wallet Balance
                    </span>
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        hasEnoughBalance ? 'text-slate-900 dark:text-[#F8E2A3]' : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {walletDisplay.primary}
                      {walletDisplay.secondary ? ` (${walletDisplay.secondary})` : ''}
                    </span>
                  </div>
                )}

                {product.purchase_mode === 'password' && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700 dark:text-[#F4CE74] flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-amber-500 dark:text-[#F4CE74]" />
                      Secret Access Key / Password Required
                    </label>
                    <input
                      type="password"
                      required
                      value={accessKey}
                      onChange={(e) => setAccessKey(e.target.value)}
                      placeholder="Enter secret key provided by Admin..."
                      className="w-full h-11 px-3.5 rounded-xl fk-well-3d text-slate-900 dark:text-[#F5EFE0] focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 outline-none text-sm"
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
                    className="fk-btn-gold-chamfer w-full cursor-pointer"
                  >
                    <span className="fk-btn-gold-chamfer-inner min-h-[48px] text-sm font-extrabold uppercase tracking-wider">
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-white/45 blur-[2px] animate-gold-sheen"
                      />
                      <ShieldCheck className="w-4 h-4 relative z-10" />
                      <span className="relative z-10">Sign In · Buy / Open Vault ({priceDisplay.primary})</span>
                    </span>
                  </button>
                ) : !hasEnoughBalance ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onGoToWallet();
                    }}
                    className="w-full min-h-[48px] rounded-xl fk-btn-violet-3d font-extrabold text-sm uppercase tracking-wide flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Wallet className="w-4 h-4" />
                    Top Up Wallet to Buy
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={loading}
                    className="fk-btn-gold-chamfer w-full disabled:opacity-60 cursor-pointer"
                  >
                    <span className="fk-btn-gold-chamfer-inner min-h-[48px] text-sm font-extrabold uppercase tracking-wider">
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-white/45 blur-[2px] animate-gold-sheen"
                      />
                      <span className="relative z-10">
                        {loading ? 'Unlocking Vault...' : `Buy / Open Vault · ${priceDisplay.primary}`}
                      </span>
                      <Zap className="w-4 h-4 fill-[#160E03] relative z-10" />
                    </span>
                  </button>
                )}
              </form>
            )}
          </div>
        </motion.div>
      </div>

      <FullscreenMediaViewer
        open={mediaLightboxOpen}
        src={displayImageUrl}
        type={product.media_type === 'video' && !polished.usesUnifiedEmblem ? 'video' : 'image'}
        title={polished.title}
        onClose={() => setMediaLightboxOpen(false)}
      />
    </>
  );
};
