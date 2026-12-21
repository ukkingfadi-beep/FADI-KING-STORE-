import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  Gift,
  Headphones,
  ShoppingCart,
  Wallet,
  Zap,
} from 'lucide-react';
import type { Category, Product, PurchaseRecord, SiteSettings } from '../types';
import {
  formatOwnerWhatsAppHref,
  formatPriceDisplay,
  isValidOwnerContactNumber,
} from '../lib/api';
import { getPolishedProductView } from '../lib/productPolish';
import { ProductCard } from './ProductCard';
import { ResolvedImage, ResolvedVideo } from './ResolvedMedia';
import { getToolIconKind, hasValidCustomImageUrl, ToolEmblemSvg } from './ToolIcons';
import vipHeroMascot from '../assets/images/vip_hero_mascot_1797844749686.jpg';

/* ============================================================================
   ULTRA-SHARP 4K RETINA INLINE SVGs MATCHING THE APPROVED VIP DESIGN
   ============================================================================ */

export const ReplicaGoldCrown: React.FC<{ className?: string }> = ({ className = 'w-10 h-7' }) => (
  <svg viewBox="0 0 64 42" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="rcGold" x1="8" y1="4" x2="56" y2="38" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFF7CC" />
        <stop offset="38%" stopColor="#F8D264" />
        <stop offset="72%" stopColor="#D49A24" />
        <stop offset="100%" stopColor="#94620B" />
      </linearGradient>
    </defs>
    <path d="M32 1V5M26 2.5L28 6M38 2.5L36 6" stroke="#FFEFA8" strokeWidth="1.6" strokeLinecap="round" opacity="0.85" />
    <path
      d="M12 31L8 12L21 21L32 8L43 21L56 12L52 31H12Z"
      fill="url(#rcGold)"
      stroke="#FFF4BF"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    <circle cx="8" cy="11" r="2.2" fill="#FFF4BF" />
    <circle cx="32" cy="6.5" r="2.8" fill="#FFF9DC" />
    <circle cx="56" cy="11" r="2.2" fill="#FFF4BF" />
    <circle cx="32" cy="23.5" r="2.4" fill="#7D4F09" opacity="0.55" />
    <circle cx="21" cy="25" r="1.6" fill="#7D4F09" opacity="0.45" />
    <circle cx="43" cy="25" r="1.6" fill="#7D4F09" opacity="0.45" />
    <rect x="12" y="32" width="40" height="5.2" rx="2.6" fill="url(#rcGold)" stroke="#FFF0B0" strokeWidth="1.1" />
  </svg>
);

export const WrenchPillSvg: React.FC = () => (
  <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4 shrink-0" aria-hidden="true">
    <path
      d="M14.7 6.3a4 4 0 0 0-5.4 5.4l-5.6 5.6a1.5 1.5 0 0 0 2.1 2.1l5.6-5.6a4 4 0 0 0 5.4-5.4l-2.3 2.3-2.1-2.1 2.3-2.3Z"
      fill="#FACC15"
      stroke="#FEF08A"
      strokeWidth="0.9"
    />
  </svg>
);

export const BlueDiamondSvg: React.FC = () => (
  <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4 shrink-0" aria-hidden="true">
    <path d="M5 9L8.5 4H15.5L19 9L12 20L5 9Z" fill="#38BDF8" stroke="#BAE6FD" strokeWidth="1" strokeLinejoin="round" />
    <path d="M5 9H19M8.5 4L10 9L12 20M15.5 4L14 9L12 20" stroke="#0284C7" strokeWidth="0.9" />
  </svg>
);

export const RocketPillSvg: React.FC = () => (
  <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4 shrink-0" aria-hidden="true">
    <path d="M12 2C15 5 16.5 9 16.5 13L12 16L7.5 13C7.5 9 9 5 12 2Z" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="0.9" />
    <path d="M12 2C13.6 3.7 14.8 5.8 15.5 8H8.5C9.2 5.8 10.4 3.7 12 2Z" fill="#EF4444" />
    <circle cx="12" cy="10.8" r="1.8" fill="#38BDF8" />
    <path d="M7.5 12L4.5 15.5L7.5 15V12ZM16.5 12L19.5 15.5L16.5 15V12Z" fill="#EF4444" />
    <path d="M10.2 16L12 21L13.8 16H10.2Z" fill="#F97316" />
  </svg>
);

export const ShieldPillSvg: React.FC = () => (
  <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4 shrink-0" aria-hidden="true">
    <path d="M12 2.5L4.5 5.5V11.5C4.5 16.3 7.7 20 12 21.5C16.3 20 19.5 16.3 19.5 11.5V5.5L12 2.5Z" fill="#0EA5E9" stroke="#BAE6FD" strokeWidth="1.1" />
    <path d="M12 4.8L6.8 7V11.4C6.8 15 9.1 17.8 12 19.1V4.8Z" fill="#38BDF8" opacity="0.55" />
  </svg>
);

export const LiveBroadcastSvg: React.FC = () => (
  <svg viewBox="0 0 40 34" fill="none" className="w-8 h-7" aria-hidden="true">
    <path d="M7 25A13 13 0 0 1 7 9M33 9A13 13 0 0 1 33 25" stroke="#C084FC" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M12 21.5A8 8 0 0 1 12 12.5M28 12.5A8 8 0 0 1 28 21.5" stroke="#A855F7" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M16.5 11.5L26 17L16.5 22.5V11.5Z" fill="#D8B4FE" />
  </svg>
);

/* ============================================================================
   REPLICA HOME VIEW — 6-SECOND AUTO-ROTATING REAL PHOTO HERO + FULL ANIMATIONS
   ============================================================================ */

const HERO_ROTATE_INTERVAL_MS = 6000;

interface ReplicaHomeViewProps {
  products: Product[];
  categories: Category[];
  ownedProductMap: Map<string, PurchaseRecord>;
  settings: SiteSettings;
  onSelectProduct: (product: Product) => void;
  onGoToCatalog: (categorySlug?: string) => void;
  onOpenLiveStream: () => void;
  onGoToWallet: () => void;
  onGoToChat: () => void;
}

export const ReplicaHomeView: React.FC<ReplicaHomeViewProps> = ({
  products,
  categories,
  ownedProductMap,
  settings,
  onSelectProduct,
  onGoToCatalog,
  onOpenLiveStream,
  onGoToWallet,
  onGoToChat,
}) => {
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);
  const [heroDirection, setHeroDirection] = useState<1 | -1>(1);
  const [failedHeroImgIds, setFailedHeroImgIds] = useState<Record<string, boolean>>({});
  const swipeStartXRef = useRef<number | null>(null);
  const ownerContactReady = isValidOwnerContactNumber(settings.owner_contact_number);

  // Rotate across ALL real live products every 6 seconds
  const heroSlides = useMemo(() => products, [products]);
  const safeHeroIdx = heroSlides.length > 0 ? heroSlideIdx % heroSlides.length : 0;
  const heroProduct = heroSlides[safeHeroIdx] || null;

  useEffect(() => {
    if (heroSlides.length <= 1) return;
    const timer = window.setInterval(() => {
      setHeroDirection(1);
      setHeroSlideIdx((prev) => (prev + 1) % heroSlides.length);
    }, HERO_ROTATE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [heroSlides.length, safeHeroIdx]);

  const goHeroSlide = (nextIdx: number, dir: 1 | -1) => {
    if (heroSlides.length <= 1) return;
    setHeroDirection(dir);
    setHeroSlideIdx((nextIdx + heroSlides.length) % heroSlides.length);
  };

  const handleHeroPointerDown = (e: React.PointerEvent) => {
    swipeStartXRef.current = e.clientX;
  };

  const handleHeroPointerUp = (e: React.PointerEvent) => {
    if (swipeStartXRef.current === null || heroSlides.length <= 1) return;
    const dx = e.clientX - swipeStartXRef.current;
    swipeStartXRef.current = null;
    if (Math.abs(dx) > 36) {
      if (dx < 0) goHeroSlide(safeHeroIdx + 1, 1);
      else goHeroSlide(safeHeroIdx - 1, -1);
    }
  };

  const heroPolished = heroProduct ? getPolishedProductView(heroProduct) : null;
  const heroIconKind = heroProduct ? getToolIconKind(heroProduct) : 'sim_lookup';
  const heroRawImg = (heroProduct?.image_url || '').trim();
  const heroHasRealPhoto = Boolean(
    heroProduct && hasValidCustomImageUrl(heroRawImg) && !failedHeroImgIds[heroProduct.id]
  );

  const heroTitleWords = (heroPolished?.title || 'VIP TOOLKIT').toUpperCase().split(/\s+/);
  const heroFirstWord = heroTitleWords[0] || 'VIP';
  const heroRestWords = heroTitleWords.slice(1).join(' ');
  const heroPriceLabel = heroProduct
    ? `${formatPriceDisplay(heroProduct.price, settings, heroProduct.price_pkr).primary} ONLY`
    : 'VIEW SHOP';

  const heroAccentAura = useMemo(() => {
    switch (heroIconKind) {
      case 'ban_report':
        return 'bg-rose-500/28';
      case 'vpn_shield':
      case 'sim_lookup':
        return 'bg-sky-500/30';
      case 'unban_lock':
      case 'data_recovery':
        return 'bg-amber-400/26';
      case 'mobile_lock':
      case 'video_download':
        return 'bg-purple-500/30';
      default:
        return 'bg-cyan-500/26';
    }
  }, [heroIconKind]);

  const visibleProducts = useMemo(() => {
    if (activeCategory === 'all') return products;
    return products.filter((p) => p.category_slug === activeCategory);
  }, [products, activeCategory]);

  const handleOpenHero = () => {
    if (heroProduct) {
      onSelectProduct(heroProduct);
    } else {
      onGoToCatalog();
    }
  };

  const renderCategoryIcon = (cat: Category) => {
    const slugLow = `${cat.slug} ${cat.name}`.toLowerCase();
    if (slugLow.includes('apk') || slugLow.includes('premium') || slugLow.includes('app')) {
      return <BlueDiamondSvg />;
    }
    if (slugLow.includes('hack') || slugLow.includes('security') || slugLow.includes('script')) {
      return <RocketPillSvg />;
    }
    return <ShieldPillSvg />;
  };

  return (
    <div className="space-y-2.5 pb-2">
      {/* 1. TICKER BAR */}
      <motion.button
        type="button"
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        whileTap={{ scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 320, damping: 24 }}
        onClick={() => onGoToCatalog()}
        className="relative overflow-hidden w-full h-7 rounded-full border border-[#E5B84B]/65 bg-[#080706]/95 px-2.5 flex items-center justify-between gap-1.5 shadow-[inset_0_1px_0_rgba(255,244,200,0.2),0_0_16px_rgba(244,206,116,0.16)] cursor-pointer"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-transparent via-[#F8D264]/18 to-transparent animate-gold-sheen"
        />
        <Zap className="w-3.5 h-3.5 text-[#FACC15] fill-[#FACC15] shrink-0 relative z-10" />
        <span className="text-[9.5px] xs:text-[10.5px] font-extrabold tracking-[0.04em] text-white whitespace-nowrap truncate relative z-10">
          WELCOME TO {(settings.site_name || 'FADI KING STORE').toUpperCase()} • 100% WORKING VIP TOOLS
        </span>
        <Zap className="w-3.5 h-3.5 text-[#FACC15] fill-[#FACC15] shrink-0 relative z-10" />
      </motion.button>

      {/* 2. AUTO-ROTATING 6-SECOND HERO PRODUCT CAROUSEL WITH VIP MASCOT & REAL UPLOADED PHOTOS */}
      <motion.section
        initial={{ opacity: 0, scale: 0.97, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 24 }}
        onPointerDown={handleHeroPointerDown}
        onPointerUp={handleHeroPointerUp}
        className="relative rounded-[18px] overflow-hidden fk-rep-hero px-2 pt-2.5 pb-5 min-h-[198px] flex items-center select-none touch-pan-y"
      >
        {/* Dynamic ambient aura transitioning smoothly with each product */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -right-6 -top-8 w-48 h-48 rounded-full blur-2xl transition-colors duration-700 ${heroAccentAura}`}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-6 -top-4 w-36 h-44 rounded-full bg-amber-400/20 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-2 right-1 w-28 h-2 bg-gradient-to-r from-transparent via-[#F8D264]/80 to-[#FEF08A] -rotate-[22deg] blur-[1px]"
        />

        {/* Crowned VIP Mascot Character on the Left (blends seamlessly on obsidian) */}
        <motion.div
          initial={{ opacity: 0, x: -14 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          aria-hidden="true"
          className="pointer-events-none absolute left-0 bottom-0 top-0 w-[104px] xs:w-[116px] z-[5] overflow-hidden"
        >
          <img
            src={vipHeroMascot}
            alt=""
            className="w-full h-full object-cover object-[50%_18%] mix-blend-lighten scale-110"
          />
          <div className="absolute inset-y-0 right-0 w-9 bg-gradient-to-l from-[#090A10] via-[#090A10]/65 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-5 bg-gradient-to-t from-[#08090F] to-transparent" />
        </motion.div>

        {/* Subtle Left/Right Manual Carousel Arrows */}
        {heroSlides.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous product"
              onClick={(e) => {
                e.stopPropagation();
                goHeroSlide(safeHeroIdx - 1, -1);
              }}
              className="absolute left-1 top-1/2 -translate-y-1/2 z-20 w-6 h-6 rounded-full bg-black/55 border border-[#F5C542]/50 text-[#FFF0B5] flex items-center justify-center opacity-75 hover:opacity-100 active:scale-90 transition-all cursor-pointer backdrop-blur-sm"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label="Next product"
              onClick={(e) => {
                e.stopPropagation();
                goHeroSlide(safeHeroIdx + 1, 1);
              }}
              className="absolute right-1 top-1/2 -translate-y-1/2 z-20 w-6 h-6 rounded-full bg-black/55 border border-[#F5C542]/50 text-[#FFF0B5] flex items-center justify-center opacity-75 hover:opacity-100 active:scale-90 transition-all cursor-pointer backdrop-blur-sm"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </>
        )}

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={heroProduct?.id || 'hero-empty'}
            initial={{ opacity: 0, x: heroDirection * 24, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: heroDirection * -24, scale: 0.96 }}
            transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full flex items-center justify-between gap-1.5 pl-[88px] xs:pl-[98px] pr-1"
          >
            {/* Center Copy & CTA */}
            <div className="flex-1 space-y-1 min-w-0">
              <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-[#FCE69B] via-[#EAB748] to-[#C68A1C] border border-[#FFF4C2]/80 shadow-[0_2px_10px_rgba(234,183,72,0.4)] max-w-full">
                <span className="text-[9px] leading-none shrink-0">💎</span>
                <span className="text-[7.5px] xs:text-[8px] font-black tracking-[0.04em] text-[#1A1002] uppercase whitespace-nowrap truncate">
                  {heroProduct?.badge
                    ? `VIP • ${heroProduct.badge.toUpperCase()}`
                    : 'EXCLUSIVE VIP TOOLKIT'}
                </span>
              </div>

              <h2 className="font-display italic font-black text-[17px] xs:text-[20px] leading-[1.02] tracking-tight drop-shadow-[0_3px_10px_rgba(0,0,0,0.9)] line-clamp-2">
                <span className="bg-gradient-to-b from-[#FFFFFF] via-[#E2E8F0] to-[#94A3B8] bg-clip-text text-transparent">
                  {heroFirstWord}
                </span>
                {heroRestWords && (
                  <>
                    {' '}
                    <span className="bg-gradient-to-b from-[#FFF3A8] via-[#F7C648] to-[#C98A14] bg-clip-text text-transparent">
                      {heroRestWords}
                    </span>
                  </>
                )}
              </h2>

              <p className="italic font-semibold text-[8.5px] xs:text-[9.5px] text-white/95 leading-tight line-clamp-1 drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
                {heroPolished?.subtitle || 'Carrier & Region Lookup • Instant Web Vault'}
              </p>

              <div className="flex items-center gap-1 pt-0.5 flex-wrap">
                {[
                  heroProduct
                    ? `${Number(heroProduct.rating || 4.9).toFixed(1)} Verified`
                    : 'Verified Vault',
                  'Instant',
                  heroProduct && heroProduct.sales_count > 0
                    ? `${heroProduct.sales_count} Unlocked`
                    : '100% Working',
                ].map((label) => (
                  <span
                    key={label}
                    className="inline-flex items-center gap-0.5 text-[7px] xs:text-[7.5px] font-bold text-white whitespace-nowrap"
                  >
                    <span className="w-2.5 h-2.5 rounded-full bg-[#F5C542] text-[#140E02] flex items-center justify-center shrink-0">
                      <Check className="w-1.5 h-1.5 stroke-[4]" />
                    </span>
                    <span>{label}</span>
                  </span>
                ))}
              </div>

              <div className="flex items-center gap-1 pt-1 flex-wrap">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.92 }}
                  onClick={handleOpenHero}
                  className="relative overflow-hidden inline-flex items-center gap-1 px-2 py-1 rounded-full bg-gradient-to-b from-[#FFEFA2] via-[#F4BE3B] to-[#C58A16] border border-[#FFF5C8] text-[#140E02] font-extrabold text-[9px] xs:text-[9.5px] whitespace-nowrap shadow-[0_4px_14px_rgba(244,190,59,0.45)] cursor-pointer"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 w-6 bg-white/45 blur-[1px] animate-gold-sheen"
                  />
                  <ShoppingCart className="w-2.5 h-2.5 fill-[#140E02] shrink-0 relative z-10" />
                  <span className="relative z-10">{heroPriceLabel}</span>
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.92 }}
                  onClick={handleOpenHero}
                  className="inline-flex items-center gap-0.5 px-2 py-1 rounded-full bg-[#09090D]/92 border border-[#F5C542]/80 text-[#FFF0B5] font-extrabold text-[8px] xs:text-[8.5px] tracking-[0.02em] uppercase whitespace-nowrap shadow-[0_0_12px_rgba(245,197,66,0.22)] cursor-pointer"
                >
                  <span>GET ACCESS</span>
                  <ArrowRight className="w-2.5 h-2.5 text-[#F5C542] shrink-0" />
                </motion.button>
              </div>
            </div>

            {/* Right Real Uploaded Product Photo Floating Gold Orb */}
            <motion.button
              type="button"
              onClick={handleOpenHero}
              whileHover={{ scale: 1.06, rotate: 2 }}
              whileTap={{ scale: 0.93 }}
              aria-label={`View ${heroPolished?.title || 'VIP Tool'}`}
              className="relative w-[92px] h-[92px] xs:w-[104px] xs:h-[104px] aspect-square shrink-0 mr-0.5 cursor-pointer animate-hero-float"
            >
              {/* Spinning conic gold-cyan outer ring */}
              <div
                aria-hidden="true"
                className="absolute -inset-[4px] rounded-full bg-[conic-gradient(from_0deg,_#F5C542_0deg,_transparent_110deg,_#38BDF8_195deg,_transparent_290deg,_#F5C542_360deg)] opacity-80 blur-[1px] animate-orb-halo-spin"
              />
              <div className="relative w-full h-full rounded-full p-[2.5px] bg-gradient-to-br from-[#FFF6CC] via-[#F5C542] to-[#9A640A] shadow-[0_0_24px_rgba(56,189,248,0.48),0_12px_24px_rgba(0,0,0,0.92)] overflow-hidden">
                <div className="w-full h-full rounded-full overflow-hidden bg-[#060811] flex items-center justify-center">
                  {heroProduct && heroHasRealPhoto ? (
                    heroProduct.media_type === 'video' ? (
                      <ResolvedVideo
                        src={heroRawImg}
                        muted
                        loop
                        autoPlay
                        playsInline
                        preload="metadata"
                        onError={() =>
                          setFailedHeroImgIds((prev) => ({ ...prev, [heroProduct.id]: true }))
                        }
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ResolvedImage
                        src={heroRawImg}
                        alt={heroPolished?.title || heroProduct.title}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedHeroImgIds((prev) => ({ ...prev, [heroProduct.id]: true }))
                        }
                        className="w-full h-full object-cover object-center"
                      />
                    )
                  ) : (
                    <div className="w-full h-full p-2 flex items-center justify-center">
                      <ToolEmblemSvg kind={heroIconKind} className="w-full h-full" />
                    </div>
                  )}
                </div>
              </div>
              {/* Slide counter mini pill */}
              {heroSlides.length > 1 && (
                <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-[1px] rounded-full bg-[#09090D]/92 border border-[#F5C542]/75 text-[#FFF0B5] text-[7.5px] font-black tabular-nums whitespace-nowrap shadow-[0_2px_8px_rgba(0,0,0,0.8)]">
                  {safeHeroIdx + 1} / {heroSlides.length}
                </span>
              )}
            </motion.button>
          </motion.div>
        </AnimatePresence>

        {/* Bottom 6-Second Animated Progress Indicator Dots */}
        {heroSlides.length > 1 && (
          <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 max-w-[82%] overflow-hidden">
            {heroSlides.slice(0, 12).map((slide, idx) => {
              const active = idx === safeHeroIdx % Math.min(heroSlides.length, 12);
              return (
                <button
                  key={slide.id}
                  type="button"
                  aria-label={`Show ${slide.title}`}
                  onClick={() => goHeroSlide(idx, idx > safeHeroIdx ? 1 : -1)}
                  className={`relative h-[5px] rounded-full overflow-hidden transition-all duration-300 cursor-pointer ${
                    active ? 'w-6 bg-white/25' : 'w-[5px] bg-white/35 hover:bg-white/60'
                  }`}
                >
                  {active && (
                    <span
                      key={`prog_${safeHeroIdx}`}
                      className="absolute inset-0 bg-gradient-to-r from-[#FFF3A8] via-[#F5C542] to-[#38BDF8] animate-hero-progress"
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </motion.section>

      {/* 3. FOUR GLOWING QUICK-ACCESS TILES */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: false, amount: 0.15 }}
        transition={{ type: 'spring', stiffness: 280, damping: 24 }}
        className="grid grid-cols-4 gap-2"
      >
        <motion.button
          type="button"
          whileHover={{ y: -3, scale: 1.03 }}
          whileTap={{ scale: 0.91 }}
          onClick={() => onGoToCatalog('all')}
          className="fk-rep-tile-gold rounded-[14px] py-2.5 px-1 flex flex-col items-center justify-center gap-1 cursor-pointer min-w-0"
        >
          <ReplicaGoldCrown className="w-9 h-6" />
          <span className="text-[8.5px] font-extrabold tracking-[0.02em] text-white uppercase whitespace-nowrap">
            VIP UNLOCK
          </span>
        </motion.button>

        <motion.button
          type="button"
          whileHover={{ y: -3, scale: 1.03 }}
          whileTap={{ scale: 0.91 }}
          onClick={onOpenLiveStream}
          className="fk-rep-tile-purple rounded-[14px] py-2.5 px-1 flex flex-col items-center justify-center gap-1 cursor-pointer min-w-0"
        >
          <LiveBroadcastSvg />
          <span className="text-[8.5px] font-extrabold tracking-[0.02em] text-white uppercase whitespace-nowrap">
            LIVE STREAM
          </span>
        </motion.button>

        <motion.button
          type="button"
          whileHover={{ y: -3, scale: 1.03 }}
          whileTap={{ scale: 0.91 }}
          onClick={onGoToWallet}
          className="fk-rep-tile-cyan rounded-[14px] py-2.5 px-1 flex flex-col items-center justify-center gap-1 cursor-pointer min-w-0"
        >
          <div className="w-8 h-7 flex items-center justify-center">
            <Wallet className="w-7 h-7 text-[#38BDF8] fill-[#0EA5E9] drop-shadow-[0_0_10px_rgba(56,189,248,0.85)]" />
          </div>
          <span className="text-[8.5px] font-extrabold tracking-[0.02em] text-white uppercase whitespace-nowrap">
            FAST WALLET
          </span>
        </motion.button>

        {ownerContactReady ? (
          <motion.a
            whileHover={{ y: -3, scale: 1.03 }}
            whileTap={{ scale: 0.91 }}
            href={formatOwnerWhatsAppHref(settings.owner_contact_number)}
            target="_blank"
            rel="noopener noreferrer"
            className="fk-rep-tile-crimson rounded-[14px] py-2.5 px-1 flex flex-col items-center justify-center gap-1 cursor-pointer min-w-0"
          >
            <div className="w-8 h-7 flex items-center justify-center">
              <Headphones className="w-7 h-7 text-[#FB7185] drop-shadow-[0_0_10px_rgba(244,63,94,0.85)]" />
            </div>
            <span className="text-[8.5px] font-extrabold tracking-[0.02em] text-white uppercase whitespace-nowrap">
              SUPPORT 24/7
            </span>
          </motion.a>
        ) : (
          <motion.button
            type="button"
            whileHover={{ y: -3, scale: 1.03 }}
            whileTap={{ scale: 0.91 }}
            onClick={onGoToChat}
            className="fk-rep-tile-crimson rounded-[14px] py-2.5 px-1 flex flex-col items-center justify-center gap-1 cursor-pointer min-w-0"
          >
            <div className="w-8 h-7 flex items-center justify-center">
              <Headphones className="w-7 h-7 text-[#FB7185] drop-shadow-[0_0_10px_rgba(244,63,94,0.85)]" />
            </div>
            <span className="text-[8.5px] font-extrabold tracking-[0.02em] text-white uppercase whitespace-nowrap">
              SUPPORT 24/7
            </span>
          </motion.button>
        )}
      </motion.section>

      {/* 4. REAL CATEGORY FILTER PILLS WITH SPRING SLIDING HIGHLIGHT */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: false, amount: 0.15 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className="rounded-full bg-[#09090E]/95 border border-[#E5B84B]/42 p-1 flex items-center gap-1 overflow-x-auto no-scrollbar"
      >
        <button
          type="button"
          onClick={() => setActiveCategory('all')}
          className={`relative inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[9.5px] font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
            activeCategory === 'all' ? 'text-[#FFF4C2]' : 'text-white/90 hover:text-white'
          }`}
        >
          {activeCategory === 'all' && (
            <motion.span
              layoutId="homeActiveCatPill"
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="absolute inset-0 rounded-full bg-gradient-to-b from-[#45310A] to-[#1D1405] border border-[#F8D264] shadow-[0_0_12px_rgba(248,210,100,0.4)]"
            />
          )}
          <span className="relative z-10 inline-flex items-center gap-1">
            <WrenchPillSvg />
            <span>All Tools</span>
            <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-white/10 text-[8.5px] tabular-nums">
              {products.length}
            </span>
          </span>
        </button>

        {categories.map((cat) => {
          const isActive = activeCategory === cat.slug;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.slug)}
              className={`relative inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[9.5px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                isActive ? 'text-[#FFF4C2]' : 'text-white/92 hover:text-white'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="homeActiveCatPill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-gradient-to-b from-[#45310A] to-[#1D1405] border border-[#F8D264] shadow-[0_0_12px_rgba(248,210,100,0.4)]"
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-1">
                {renderCategoryIcon(cat)}
                <span>{cat.name}</span>
              </span>
            </button>
          );
        })}
      </motion.section>

      {/* 5. ALL REAL FIRESTORE PRODUCTS WITH REAL PHOTOS & SCROLL ANIMATIONS */}
      <section className="space-y-2">
        <motion.div
          initial={{ opacity: 0, x: -10 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: false, amount: 0.2 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className="flex items-center justify-between px-0.5"
        >
          <h3 className="font-display font-black text-[11px] tracking-[0.06em] uppercase text-[#FFF0B8] flex items-center gap-1.5">
            <ReplicaGoldCrown className="w-4 h-3 shrink-0" />
            <span>
              {activeCategory === 'all'
                ? 'FEATURED VIP TOOLS'
                : (categories.find((c) => c.slug === activeCategory)?.name || activeCategory).toUpperCase()}
            </span>
          </h3>
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={() => onGoToCatalog(activeCategory)}
            className="text-[10px] font-bold text-[#F5C542] hover:text-[#FFF0B5] inline-flex items-center gap-0.5 cursor-pointer"
          >
            <span>View All ({visibleProducts.length})</span>
            <ArrowRight className="w-3 h-3" />
          </motion.button>
        </motion.div>

        <AnimatePresence mode="wait">
          {visibleProducts.length === 0 ? (
            <motion.div
              key={`empty-${activeCategory}`}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="fk-card-gold-3d rounded-2xl p-6 text-center text-xs text-white/75 space-y-2"
            >
              <p>No tools found in this category yet.</p>
              {activeCategory !== 'all' && (
                <button
                  type="button"
                  onClick={() => setActiveCategory('all')}
                  className="px-3 py-1.5 rounded-full bg-gradient-to-b from-[#FFEFA2] via-[#F4BE3B] to-[#C58A16] text-[#140E02] text-[10px] font-black uppercase cursor-pointer"
                >
                  Show All Tools
                </button>
              )}
            </motion.div>
          ) : (
            <motion.div
              key={`grid-${activeCategory}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="grid grid-cols-2 gap-2.5 items-stretch"
            >
              {visibleProducts.map((prod, idx) => (
                <ProductCard
                  key={prod.id}
                  product={prod}
                  settings={settings}
                  isOwned={ownedProductMap.has(prod.id)}
                  onSelect={onSelectProduct}
                  index={idx}
                />
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* 6. EXACT TWO FOOTER STRIPS WITH SCROLL REVEAL */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: false, amount: 0.2 }}
        transition={{ type: 'spring', stiffness: 260, damping: 24 }}
        className="space-y-2 pt-1"
      >
        <motion.button
          type="button"
          whileHover={{ scale: 1.015 }}
          whileTap={{ scale: 0.96 }}
          onClick={onGoToWallet}
          className="w-full py-1.5 px-3 rounded-full bg-[#09080A]/95 border border-[#E5B84B]/55 flex items-center justify-center gap-2 shadow-[0_0_16px_rgba(244,206,116,0.16)] cursor-pointer"
        >
          <Gift className="w-4 h-4 text-[#F8C846] shrink-0" />
          <span className="text-[9.5px] xs:text-[10.5px] font-extrabold text-white tracking-[0.02em] whitespace-nowrap truncate">
            INSTANT DELIVERY • EasyPaisa • JazzCash • USDT
          </span>
          <span className="w-4 h-4 rounded-full bg-[#F5C542] text-[#140E02] flex items-center justify-center shrink-0">
            <Check className="w-2.5 h-2.5 stroke-[3.5]" />
          </span>
        </motion.button>

        <motion.button
          type="button"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.96 }}
          onClick={() => onGoToCatalog('all')}
          className="w-[88%] mx-auto py-1.5 px-3 rounded-full bg-[#090806]/95 border border-[#F5C542]/70 flex items-center justify-center gap-2 shadow-[0_0_18px_rgba(245,197,66,0.28)] cursor-pointer"
        >
          <ReplicaGoldCrown className="w-5 h-3.5 shrink-0" />
          <span className="text-[9.5px] xs:text-[10.5px] font-black text-[#FFF0B8] tracking-[0.03em] uppercase whitespace-nowrap truncate">
            UPGRADE YOUR DIGITAL ARSENAL NOW!
          </span>
          <ChevronsRight className="w-4 h-4 text-[#FACC15] shrink-0" />
        </motion.button>
      </motion.div>
    </div>
  );
};
