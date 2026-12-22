import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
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
  Tag,
  ShoppingCart,
  Settings,
  ChevronDown,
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

const StageEnergyWavesSvg: React.FC = () => (
  <svg
    viewBox="0 0 420 156"
    fill="none"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 w-full h-full"
  >
    <defs>
      <radialGradient id="pmCenterGlow" cx="50%" cy="48%" r="48%">
        <stop offset="0%" stopColor="#A855F7" stopOpacity="0.62" />
        <stop offset="48%" stopColor="#7C3AED" stopOpacity="0.22" />
        <stop offset="100%" stopColor="#06040D" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="pmWaveGold" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#F59E0B" stopOpacity="0" />
        <stop offset="30%" stopColor="#FDE047" stopOpacity="0.92" />
        <stop offset="70%" stopColor="#F59E0B" stopOpacity="0.88" />
        <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="pmWaveViolet" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#6D28D9" stopOpacity="0" />
        <stop offset="40%" stopColor="#C084FC" stopOpacity="0.85" />
        <stop offset="75%" stopColor="#7C3AED" stopOpacity="0.7" />
        <stop offset="100%" stopColor="#581C87" stopOpacity="0" />
      </linearGradient>
    </defs>

    <rect width="420" height="156" fill="url(#pmCenterGlow)" />

    <path
      d="M-10 112 C 58 84, 92 26, 170 42 C 114 60, 88 118, -10 132 Z"
      fill="#6D28D9"
      fillOpacity="0.34"
    />
    <path
      d="M-10 96 C 62 66, 98 16, 180 30"
      stroke="url(#pmWaveViolet)"
      strokeWidth="3"
      strokeLinecap="round"
    />
    <path
      d="M-10 120 C 60 108, 96 84, 175 78"
      stroke="url(#pmWaveGold)"
      strokeWidth="2.4"
      strokeLinecap="round"
    />

    <path
      d="M430 42 C 355 62, 326 122, 248 104 C 306 84, 336 28, 430 18 Z"
      fill="#7C3AED"
      fillOpacity="0.34"
    />
    <path
      d="M430 60 C 352 88, 322 134, 238 112"
      stroke="url(#pmWaveViolet)"
      strokeWidth="3"
      strokeLinecap="round"
    />
    <path
      d="M430 98 C 352 78, 314 106, 236 120"
      stroke="url(#pmWaveGold)"
      strokeWidth="2.4"
      strokeLinecap="round"
    />

    <circle cx="96" cy="54" r="1.8" fill="#FEF08A" />
    <circle cx="322" cy="48" r="1.6" fill="#FEF08A" />
    <circle cx="118" cy="112" r="1.4" fill="#FDE047" />
    <circle cx="308" cy="108" r="1.8" fill="#E9D5FF" />
  </svg>
);

const ChevronWingsSvg: React.FC<{ side: 'left' | 'right' }> = ({ side }) => (
  <svg
    viewBox="0 0 28 36"
    fill="none"
    aria-hidden="true"
    className={`w-5 h-7 shrink-0 ${side === 'right' ? 'scale-x-[-1]' : ''}`}
  >
    <path d="M15 4 L5 18 L15 32 L11 32 L1 18 L11 4 Z" fill="#C084FC" opacity="0.92" />
    <path d="M25 6 L16 18 L25 30 L21 30 L12 18 L21 6 Z" fill="#F472B6" opacity="0.9" />
    <path
      d="M21 10 L14 18 L21 26"
      stroke="#FEF08A"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity="0.85"
    />
  </svg>
);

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
  const [isFullScreenModal, setIsFullScreenModal] = useState(false);
  const [mediaLightboxOpen, setMediaLightboxOpen] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [guideOpen, setGuideOpen] = useState(true);

  useEffect(() => {
    setAccessKey('');
    setError('');
    setUnlockedPurchase(null);
    setIsFullScreenModal(false);
    setMediaLightboxOpen(false);
    setImgError(false);
    setGuideOpen(true);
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
  const upperBadge = (product.badge || 'VIP PRO').toUpperCase();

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

  return (
    <>
      <div
        className={`fixed inset-0 z-[65] flex justify-center ${
          isFullScreenModal ? 'items-stretch p-0' : 'items-center p-2 sm:p-4'
        }`}
      >
        {!isFullScreenModal && (
          <div
            className="fixed inset-0 bg-black/82 backdrop-blur-xs"
            onClick={onClose}
          />
        )}

        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 18, scale: 0.96 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className={`relative z-10 w-full overflow-y-auto overscroll-contain bg-[#06040D] text-white ${
            isFullScreenModal
              ? 'h-[100dvh] max-w-none max-h-none rounded-none border-0'
              : 'max-w-[408px] rounded-[24px] border-[1.5px] border-[#F8D264]/70 shadow-[0_0_46px_rgba(0,0,0,0.96),0_0_20px_rgba(168,85,247,0.28)] max-h-[92dvh]'
          }`}
        >
          {/* Compact Top Status & Action Strip (no duplicate brand logo/name row) */}
          <div className="sticky top-0 z-20 bg-[#06040D]/95 backdrop-blur-md px-2.5 pt-2 pb-1.5 border-b border-[#F8D264]/18">
            <div className="flex items-center justify-between gap-1.5 rounded-full bg-[#0C0916] border border-[#F8D264]/55 px-1.5 py-1 shadow-[0_0_14px_rgba(248,210,100,0.12)]">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-[#FFF099] via-[#F5C542] to-[#E59E16] text-[#1A1102] text-[9.5px] font-black uppercase tracking-wider shrink-0">
                  <Crown className="w-2.5 h-2.5 fill-[#1A1102]" />
                  {upperBadge}
                </span>
                <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-white/95 truncate">
                  <Zap className="w-3 h-3 text-[#FFE066] fill-[#FFE066] shrink-0" />
                  <span className="truncate">
                    {product.purchase_mode === 'password' ? 'VIP Key Access' : 'Instant Unlock'}
                  </span>
                </span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsFullScreenModal((prev) => !prev)}
                  className="h-6 px-2 rounded-full bg-[#130E22] border border-[#F8D264]/50 text-[#FEF08A] text-[9.5px] font-bold inline-flex items-center gap-1 active:scale-95 transition-transform cursor-pointer"
                >
                  {isFullScreenModal ? (
                    <>
                      <Minimize2 className="w-2.5 h-2.5" />
                      Normal
                    </>
                  ) : (
                    <>
                      <Maximize2 className="w-2.5 h-2.5" />
                      Full
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close product modal"
                  className="w-6 h-6 rounded-full bg-[#130E22] border border-[#F8D264]/50 text-white hover:text-[#FFE066] flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>

          <div className={`relative z-10 pb-3.5 ${isFullScreenModal ? 'max-w-lg mx-auto' : ''}`}>
            {/* Compact Glowing Silk-Wave Circular Product Stage */}
            <div className="relative w-full pt-2.5 pb-2 flex flex-col items-center justify-center overflow-hidden">
              <StageEnergyWavesSvg />

              {product.media_type === 'video' && hasRealUploadedPhoto ? (
                <div className="relative z-10 w-[86%] max-h-[160px] aspect-[16/9] rounded-xl overflow-hidden border border-[#F8D264]/75 bg-black shadow-[0_0_22px_rgba(168,85,247,0.4)]">
                  <ResolvedVideo
                    src={displayImageUrl}
                    controls
                    playsInline
                    preload="metadata"
                    className="w-full h-full object-contain"
                  />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => hasValidCustomImageUrl(displayImageUrl) && !imgError && setMediaLightboxOpen(true)}
                  className="relative z-10 w-[104px] h-[104px] sm:w-[116px] sm:h-[116px] rounded-full p-[3px] bg-gradient-to-br from-[#FFF9C4] via-[#F5C542] to-[#A16207] shadow-[0_0_22px_rgba(248,210,100,0.58),0_0_38px_rgba(147,51,234,0.52)] cursor-zoom-in transition-transform duration-200 hover:scale-[1.03] active:scale-[0.98]"
                >
                  <div className="w-full h-full rounded-full p-[2px] bg-[#0B0615]">
                    <div className="w-full h-full rounded-full overflow-hidden bg-gradient-to-b from-[#111827] to-[#020617] flex items-center justify-center">
                      {useSvgEmblemInModal ? (
                        <div className="w-full h-full p-3.5 flex items-center justify-center">
                          <ToolEmblemSvg kind={iconKind} className="w-full h-full" />
                        </div>
                      ) : (
                        <ResolvedImage
                          src={displayImageUrl}
                          alt={polished.title}
                          referrerPolicy="no-referrer"
                          onError={() => setImgError(true)}
                          className="w-full h-full object-cover object-center"
                        />
                      )}
                    </div>
                  </div>
                </button>
              )}

              <button
                type="button"
                onClick={() => hasValidCustomImageUrl(displayImageUrl) && !imgError && setMediaLightboxOpen(true)}
                className="relative z-10 mt-2 px-3 py-0.5 rounded-full bg-gradient-to-r from-[#2E1065]/90 via-[#4C1D95]/90 to-[#2E1065]/90 border border-[#C084FC]/80 text-[9.5px] font-bold text-white shadow-[0_0_12px_rgba(168,85,247,0.45)] active:scale-95 transition-transform cursor-pointer"
              >
                {product.media_type === 'video' ? 'Tap for HD video' : 'Tap image for HD full view'}
              </button>
            </div>

            {/* Compact Full-View Info Stack */}
            <div className="px-3 space-y-2">
              <div className="text-center space-y-0.5">
                <h2 className="font-luxury font-black text-[17px] sm:text-[19px] leading-tight uppercase tracking-wide fk-gold-text">
                  {polished.title}
                </h2>
                <div className="flex items-center justify-center gap-2">
                  <span aria-hidden="true" className="h-px flex-1 max-w-[42px] bg-gradient-to-r from-transparent to-[#F8D264]/70" />
                  <span className="text-[10px] font-semibold text-white/90 whitespace-nowrap">
                    {polished.deliveryMeta}
                  </span>
                  <span aria-hidden="true" className="h-px flex-1 max-w-[42px] bg-gradient-to-l from-transparent to-[#F8D264]/70" />
                </div>
              </div>

              <div className="flex items-center justify-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-gradient-to-r from-[#FFF099] via-[#F5C542] to-[#E59E16] text-[#1A1102] text-[11px] font-black tabular-nums shadow-[0_0_14px_rgba(248,210,100,0.4)]">
                  <Tag className="w-3 h-3 fill-[#1A1102]" />
                  Only {priceDisplay.primary}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#0D0A16] border border-[#F8D264]/55 text-[10.5px] font-bold text-white tabular-nums">
                  <Star className="w-3 h-3 text-[#FFE066] fill-[#FFE066]" />
                  {Number(product.rating || 4.9).toFixed(1)} Verified · {product.sales_count} unlocked
                </span>
              </div>

              <p className="text-[11px] text-white/88 text-center leading-snug line-clamp-3 px-0.5">
                {polished.description}
              </p>

              {/* Compact Collapsible Setup & Delivery Guide */}
              <div className="rounded-xl bg-gradient-to-br from-[#3B1373]/75 via-[#1B0D36]/90 to-[#0E0720]/96 border border-[#C084FC]/55 shadow-[0_0_18px_rgba(147,51,234,0.22)] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setGuideOpen((v) => !v)}
                  className="w-full px-3 py-1.5 flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <Settings className="w-3.5 h-3.5 text-[#FFE066] shrink-0" />
                    <span className="font-extrabold text-[11.5px] text-[#FFE066] truncate">
                      Setup &amp; Delivery Guide
                    </span>
                  </span>
                  <span className="flex items-center gap-1 text-[9px] font-semibold text-white/85 shrink-0">
                    Instant Vault Access
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-[#FEF08A] transition-transform duration-200 ${
                        guideOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </span>
                </button>
                <AnimatePresence initial={false}>
                  {guideOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      className="overflow-hidden"
                    >
                      <ol className="px-3 pb-2 space-y-1 text-[10.5px] text-white/90 leading-tight">
                        {polished.setupSteps.map((step, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span className="w-4 h-4 rounded-full bg-gradient-to-br from-[#FFF099] via-[#F5C542] to-[#D97706] text-[#1A1102] text-[9.5px] font-black flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                              {i + 1}
                            </span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ol>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Unlocked Resource Vault OR Compact Checkout */}
              {activePurchase ? (
                <div className="rounded-xl bg-emerald-950/55 border border-emerald-400/55 p-3 space-y-2">
                  <div className="flex items-center gap-1.5 text-emerald-300 font-bold text-xs">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Unlocked &amp; Ready in My Purchases</span>
                  </div>

                  <div className="rounded-lg bg-[#070A12]/90 border border-[#F8D264]/35 p-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[9.5px] text-white/65 block">License / Access Key</span>
                      <code className="font-mono text-[11px] font-bold text-[#FEF08A] break-all">
                        {activePurchase.license_key}
                      </code>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(activePurchase.license_key)}
                      className="h-7 px-2.5 rounded-lg bg-[#161028] border border-[#F8D264]/50 text-[#FEF08A] text-[10.5px] font-bold flex items-center gap-1 shrink-0 active:scale-95 cursor-pointer"
                    >
                      {copiedKey ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      {copiedKey ? 'Copied' : 'Copy'}
                    </button>
                  </div>

                  <div className="flex gap-2">
                    <a
                      href={activePurchase.delivery_url || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 h-9 px-3 rounded-full bg-gradient-to-r from-[#FFF099] via-[#F5C542] to-[#E59E16] text-[#1A1102] text-xs font-black flex items-center justify-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Open Vault
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onGoToPurchases();
                      }}
                      className="h-9 px-3 rounded-full bg-[#120D22] border border-[#F8D264]/50 text-white text-xs font-bold cursor-pointer"
                    >
                      Purchases
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleBuy} className="space-y-1.5">
                  <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#0B0914] border border-[#F8D264]/42 text-[10px] text-white/90 leading-tight">
                    <Lock className="w-3.5 h-3.5 text-[#FFE066] shrink-0" />
                    <span>Download URL &amp; license key unlock immediately after purchase.</span>
                  </div>

                  {user && walletDisplay && (
                    <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#0B0914] border border-[#F8D264]/42 text-[11px]">
                      <span className="flex items-center gap-1.5 text-white/90 font-semibold">
                        <Wallet className="w-3.5 h-3.5 text-[#FFE066]" />
                        Your Wallet Balance
                      </span>
                      <span
                        className={`font-mono font-black tabular-nums ${
                          hasEnoughBalance ? 'text-[#FFE066]' : 'text-rose-400'
                        }`}
                      >
                        {walletDisplay.primary}
                      </span>
                    </div>
                  )}

                  {product.purchase_mode === 'password' && (
                    <input
                      type="password"
                      required
                      value={accessKey}
                      onChange={(e) => setAccessKey(e.target.value)}
                      placeholder="Enter secret key provided by Admin..."
                      className="w-full h-9 px-3 rounded-lg bg-[#0B0914] border border-[#F8D264]/50 text-white focus:border-[#FFE066] outline-none text-xs"
                    />
                  )}

                  {error && (
                    <div className="flex items-start gap-1.5 p-2 rounded-lg bg-rose-950/75 border border-rose-500/60 text-rose-200 text-[10.5px]">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{error}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-center gap-1 pt-0.5">
                    <ChevronWingsSvg side="left" />
                    {!user ? (
                      <button
                        type="button"
                        onClick={onOpenAuth}
                        className="flex-1 h-[42px] rounded-full bg-gradient-to-b from-[#FFF3A1] via-[#F5C542] to-[#D98A0C] text-[#1A1102] font-black text-[12px] uppercase tracking-wider flex items-center justify-center gap-1.5 border border-[#FFF9C4] shadow-[0_0_20px_rgba(248,210,100,0.5),inset_0_2px_3px_rgba(255,255,255,0.6)] active:scale-[0.98] transition-transform cursor-pointer"
                      >
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Sign In · {priceDisplay.primary}</span>
                        <Zap className="w-3.5 h-3.5 fill-[#1A1102] shrink-0" />
                      </button>
                    ) : !hasEnoughBalance ? (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onGoToWallet();
                        }}
                        className="flex-1 h-[42px] rounded-full bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#6D28D9] text-white font-black text-[12px] uppercase tracking-wider flex items-center justify-center gap-1.5 border border-[#E9D5FF]/70 shadow-[0_0_18px_rgba(168,85,247,0.5)] active:scale-[0.98] transition-transform cursor-pointer"
                      >
                        <Wallet className="w-3.5 h-3.5 shrink-0" />
                        <span>Top Up Wallet to Buy</span>
                      </button>
                    ) : (
                      <button
                        type="submit"
                        disabled={loading}
                        className="flex-1 h-[42px] rounded-full bg-gradient-to-b from-[#FFF3A1] via-[#F5C542] to-[#D98A0C] text-[#1A1102] font-black text-[12px] uppercase tracking-wider flex items-center justify-center gap-1.5 border border-[#FFF9C4] shadow-[0_0_20px_rgba(248,210,100,0.5),inset_0_2px_3px_rgba(255,255,255,0.6)] active:scale-[0.98] transition-transform disabled:opacity-60 cursor-pointer"
                      >
                        <ShoppingCart className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">
                          {loading ? 'Unlocking...' : `Buy / Open Vault · ${priceDisplay.primary}`}
                        </span>
                        <Zap className="w-3.5 h-3.5 fill-[#1A1102] shrink-0" />
                      </button>
                    )}
                    <ChevronWingsSvg side="right" />
                  </div>
                </form>
              )}
            </div>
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
