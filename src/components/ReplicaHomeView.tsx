import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  CloudDownload,
  Gift,
  Globe,
  Headphones,
  ShieldCheck,
  Star,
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
import fadiThroneMascotCutout from '../assets/images/fadi_throne_mascot_cutout.png';

/* ============================================================================
   ULTRA-SHARP 8K RETINA INLINE SVGs MATCHING THE APPROVED NEON VIP DESIGN
   ============================================================================ */

export const ReplicaGoldCrown: React.FC<{ className?: string }> = ({ className = 'w-10 h-7' }) => (
  <svg viewBox="0 0 64 42" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="rcGold" x1="8" y1="4" x2="56" y2="38" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFFBEB" />
        <stop offset="36%" stopColor="#FDE047" />
        <stop offset="72%" stopColor="#EAB308" />
        <stop offset="100%" stopColor="#92400E" />
      </linearGradient>
    </defs>
    <path d="M32 1V5M26 2.5L28 6M38 2.5L36 6" stroke="#FEF08A" strokeWidth="1.6" strokeLinecap="round" opacity="0.9" />
    <path
      d="M12 31L8 12L21 21L32 8L43 21L56 12L52 31H12Z"
      fill="url(#rcGold)"
      stroke="#FFFBEB"
      strokeWidth="1.3"
      strokeLinejoin="round"
    />
    <circle cx="8" cy="11" r="2.2" fill="#FFFBEB" />
    <circle cx="32" cy="6.5" r="2.8" fill="#FFFBEB" />
    <circle cx="56" cy="11" r="2.2" fill="#FFFBEB" />
    <circle cx="32" cy="23.5" r="2.5" fill="#78350F" opacity="0.58" />
    <circle cx="21" cy="25" r="1.7" fill="#78350F" opacity="0.48" />
    <circle cx="43" cy="25" r="1.7" fill="#78350F" opacity="0.48" />
    <rect x="12" y="32" width="40" height="5.2" rx="2.6" fill="url(#rcGold)" stroke="#FEF08A" strokeWidth="1.1" />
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
    <path d="M5 9L8.5 4H15.5L19 9L12 20L5 9Z" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="1" strokeLinejoin="round" />
    <path d="M5 9H19M8.5 4L10 9L12 20M15.5 4L14 9L12 20" stroke="#0369A1" strokeWidth="0.9" />
  </svg>
);

export const RocketPillSvg: React.FC = () => (
  <span className="w-4 h-4 shrink-0 rounded-full bg-gradient-to-b from-[#FEF08A] to-[#EAB308] flex items-center justify-center shadow-[0_0_8px_rgba(250,204,21,0.5)]">
    <CloudDownload className="w-2.5 h-2.5 text-[#1A0F02] stroke-[2.75]" />
  </span>
);

export const ShieldPillSvg: React.FC = () => (
  <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4 shrink-0" aria-hidden="true">
    <path d="M12 2.5L4.5 5.5V11.5C4.5 16.3 7.7 20 12 21.5C16.3 20 19.5 16.3 19.5 11.5V5.5L12 2.5Z" fill="#22D3EE" stroke="#CFFAFE" strokeWidth="1.1" />
    <path d="M12 4.8L6.8 7V11.4C6.8 15 9.1 17.8 12 19.1V4.8Z" fill="#67E8F9" opacity="0.55" />
  </svg>
);

export const LiveBroadcastSvg: React.FC = () => (
  <svg viewBox="0 0 44 34" fill="none" className="w-9 h-7 drop-shadow-[0_0_10px_rgba(232,121,249,0.75)]" aria-hidden="true">
    <path d="M7.5 26A13.5 13.5 0 0 1 7.5 8M36.5 8A13.5 13.5 0 0 1 36.5 26" stroke="#F0ABFC" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M13 22A8 8 0 0 1 13 12M31 12A8 8 0 0 1 31 22" stroke="#E879F9" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M18.5 11.5L28 17L18.5 22.5V11.5Z" fill="#FFFFFF" stroke="#F5D0FE" strokeWidth="0.6" />
  </svg>
);

/* ============================================================================
   REPLICA HOME VIEW — 8K NEON VIP + SEATED THRONE MASCOT + 6S REAL CAROUSEL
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
  const filterScrollRef = useRef<HTMLDivElement | null>(null);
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

  const handleScrollFiltersRight = () => {
    const el = filterScrollRef.current;
    if (!el) {
      onGoToCatalog(activeCategory);
      return;
    }
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 6 || el.scrollLeft >= maxScroll - 8) {
      onGoToCatalog(activeCategory);
    } else {
      el.scrollBy({ left: 160, behavior: 'smooth' });
    }
  };

  const heroPolished = heroProduct ? getPolishedProductView(heroProduct) : null;
  const heroIconKind = heroProduct ? getToolIconKind(heroProduct) : 'vpn_shield';
  const heroRawImg = (heroProduct?.image_url || '').trim();
  const heroHasRealPhoto = Boolean(
    heroProduct && hasValidCustomImageUrl(heroRawImg) && !failedHeroImgIds[heroProduct.id]
  );

  const heroTitleWords = (heroPolished?.title || 'VIP TOOLKIT').toUpperCase().split(/\s+/);
  const heroTopLine =
    heroTitleWords.length > 1
      ? heroTitleWords.slice(0, heroTitleWords.length - 1).join(' ')
      : heroTitleWords[0] || 'VIP';
  const heroBigGoldWord =
    heroTitleWords.length > 1
      ? heroTitleWords[heroTitleWords.length - 1]
      : '';
  const heroPriceLabel = heroProduct
    ? formatPriceDisplay(heroProduct.price, settings, heroProduct.price_pkr).primary
    : null;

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
      {/* 1. NEON CYAN/GOLD ANNOUNCEMENT TICKER BAR */}
      <motion.button
        type="button"
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        whileTap={{ scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 320, damping: 24 }}
        onClick={() => onGoToCatalog()}
        className="relative overflow-hidden w-full h-8 rounded-full fk-rep-ticker px-3 flex items-center justify-between gap-1.5 cursor-pointer"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-transparent via-cyan-300/20 to-transparent animate-gold-sheen"
        />
        <Zap className="w-4 h-4 text-[#FACC15] fill-[#FACC15] drop-shadow-[0_0_6px_rgba(250,204,21,0.85)] shrink-0 relative z-10" />
        <span className="inline-flex items-center gap-1.5 text-[9px] xs:text-[10px] font-extrabold tracking-[0.04em] text-white whitespace-nowrap truncate relative z-10">
          <span>WELCOME TO {(settings.site_name || 'FADI KING STORE').toUpperCase()}</span>
          <span className="text-white/35">|</span>
          <Gift className="w-3.5 h-3.5 text-[#38BDF8] fill-[#0EA5E9] shrink-0 drop-shadow-[0_0_6px_rgba(56,189,248,0.85)]" />
          <span className="text-white/35">|</span>
          <span>100% WORKING VIP TOOLS</span>
        </span>
        <Zap className="w-4 h-4 text-[#FACC15] fill-[#FACC15] drop-shadow-[0_0_6px_rgba(250,204,21,0.85)] shrink-0 relative z-10" />
      </motion.button>

      {/* 2. 8K NEON HERO BANNER — THRONE MASCOT + 6S AUTO-ROTATING REAL PRODUCTS */}
      <motion.section
        initial={{ opacity: 0, scale: 0.97, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 24 }}
        onPointerDown={handleHeroPointerDown}
        onPointerUp={handleHeroPointerUp}
        className="relative rounded-[20px] overflow-hidden fk-rep-hero px-2 pt-2.5 pb-6 min-h-[222px] flex items-center select-none touch-pan-y"
      >
        {/* Cosmic Earth horizon arc glow at bottom-right (lightweight SVG, zero GPU blur cost) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 240 100"
          fill="none"
          className="pointer-events-none absolute -right-4 -bottom-4 w-[210px] h-[92px] opacity-85"
        >
          <defs>
            <radialGradient id="earthArcGlow" cx="65%" cy="110%" r="85%">
              <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.45" />
              <stop offset="45%" stopColor="#0EA5E9" stopOpacity="0.52" />
              <stop offset="72%" stopColor="#22D3EE" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#030308" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="earthRimLine" x1="0" y1="88" x2="240" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0" />
              <stop offset="48%" stopColor="#7DD3FC" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#FDE047" stopOpacity="0.7" />
            </linearGradient>
          </defs>
          <ellipse cx="165" cy="118" rx="145" ry="62" fill="url(#earthArcGlow)" />
          <path d="M22 92 Q 125 32, 240 58" stroke="url(#earthRimLine)" strokeWidth="2.2" />
        </svg>

        {/* Purple & Gold Throne Aura Behind Mascot */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-4 top-0 bottom-0 w-[160px] bg-[radial-gradient(ellipse_at_45%_42%,rgba(192,132,252,0.46)_0%,rgba(250,204,21,0.16)_46%,transparent_76%)]"
        />

        {/* Seated-on-Golden-Throne VIP King Mascot (100% pure transparent alpha cutout!) */}
        <motion.div
          initial={{ opacity: 0, x: -12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          aria-hidden="true"
          className="pointer-events-none absolute -left-2 bottom-0 top-1 w-[136px] xs:w-[146px] z-[5] flex items-end justify-start"
        >
          <img
            src={fadiThroneMascotCutout}
            alt=""
            decoding="async"
            className="w-full h-full object-contain object-bottom bg-transparent border-0"
          />
        </motion.div>

        {/* Left & Right Carousel Arrows */}
        {heroSlides.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous product"
              onClick={(e) => {
                e.stopPropagation();
                goHeroSlide(safeHeroIdx - 1, -1);
              }}
              className="absolute left-1.5 bottom-4 z-20 w-7 h-7 rounded-full bg-[#090714]/85 border border-white/45 text-white flex items-center justify-center hover:border-[#FDE047] active:scale-90 transition-all cursor-pointer shadow-[0_2px_10px_rgba(0,0,0,0.85)]"
            >
              <ChevronLeft className="w-4 h-4 stroke-[2.5]" />
            </button>
            <button
              type="button"
              aria-label="Next product"
              onClick={(e) => {
                e.stopPropagation();
                goHeroSlide(safeHeroIdx + 1, 1);
              }}
              className="absolute right-1.5 bottom-4 z-20 w-7 h-7 rounded-full bg-[#090714]/85 border border-white/45 text-white flex items-center justify-center hover:border-[#22D3EE] active:scale-90 transition-all cursor-pointer shadow-[0_2px_10px_rgba(0,0,0,0.85)]"
            >
              <ChevronRight className="w-4 h-4 stroke-[2.5]" />
            </button>
          </>
        )}

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={heroProduct?.id || 'hero-empty'}
            initial={{ opacity: 0, x: heroDirection * 24, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: heroDirection * -24, scale: 0.96 }}
            transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full flex items-center justify-between gap-1.5 pl-[118px] xs:pl-[128px] pr-0.5"
          >
            {/* Center Copy, 3 Micro-Pillars & Glowing Gold GET ACCESS Button */}
            <div className="flex-1 flex flex-col items-center text-center space-y-1 min-w-0">
              <div className="inline-flex items-center gap-1 px-2 py-[3px] rounded-full bg-gradient-to-b from-[#332205]/95 to-[#140D02]/95 border border-[#FACC15]/85 shadow-[0_0_12px_rgba(250,204,21,0.45)] max-w-full">
                <ReplicaGoldCrown className="w-4 h-2.5 shrink-0" />
                <span className="text-[7.5px] xs:text-[8px] font-black tracking-[0.06em] text-[#FEF08A] uppercase whitespace-nowrap truncate">
                  {heroProduct?.badge
                    ? `VIP • ${heroProduct.badge.toUpperCase()}`
                    : 'VIP • PREMIUM'}
                </span>
              </div>

              <h2 className="font-display italic font-black leading-[0.98] tracking-tight drop-shadow-[0_3px_12px_rgba(0,0,0,0.95)] line-clamp-2">
                <span className="block text-[12px] xs:text-[13.5px] text-white uppercase">
                  {heroTopLine}
                </span>
                {heroBigGoldWord && (
                  <span className="block text-[21px] xs:text-[25px] bg-gradient-to-b from-[#FFFBEB] via-[#FDE047] to-[#D97706] bg-clip-text text-transparent uppercase">
                    {heroBigGoldWord}
                  </span>
                )}
              </h2>

              <p className="italic font-semibold text-[8.5px] xs:text-[9px] text-[#E2E8F0] leading-tight line-clamp-1 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
                {heroPolished?.subtitle || 'Fast • Secure • Unlimited'}
              </p>

              {/* 3 Vertical Icon Micro-Pillars */}
              <div className="grid grid-cols-3 gap-1 w-full pt-0.5">
                <div className="flex flex-col items-center gap-0.5">
                  <Zap className="w-3.5 h-3.5 text-[#FACC15] fill-[#FACC15] drop-shadow-[0_0_6px_rgba(250,204,21,0.75)]" />
                  <span className="text-[6.5px] xs:text-[7px] font-bold text-white/95 leading-[1.05]">
                    100% Working
                  </span>
                </div>
                <div className="flex flex-col items-center gap-0.5 border-x border-white/15 px-0.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#FACC15] drop-shadow-[0_0_6px_rgba(250,204,21,0.75)]" />
                  <span className="text-[6.5px] xs:text-[7px] font-bold text-white/95 leading-[1.05]">
                    {heroProduct ? `${Number(heroProduct.rating || 4.9).toFixed(1)} Verified` : 'Verified'}
                  </span>
                </div>
                <div className="flex flex-col items-center gap-0.5">
                  <Globe className="w-3.5 h-3.5 text-[#FACC15] drop-shadow-[0_0_6px_rgba(250,204,21,0.75)]" />
                  <span className="text-[6.5px] xs:text-[7px] font-bold text-white/95 leading-[1.05]">
                    {heroProduct && heroProduct.sales_count > 0
                      ? `${heroProduct.sales_count} Unlocked`
                      : 'Instant Access'}
                  </span>
                </div>
              </div>

              {/* Glowing Molten Gold GET ACCESS → CTA */}
              <motion.button
                type="button"
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.92 }}
                onClick={handleOpenHero}
                className="relative overflow-hidden mt-1 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-full fk-rep-buy-gold font-black text-[9.5px] xs:text-[10.5px] tracking-[0.03em] uppercase whitespace-nowrap cursor-pointer"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 w-6 bg-white/55 blur-[1px] animate-gold-sheen"
                />
                <span className="relative z-10">
                  {heroPriceLabel ? `GET ACCESS` : 'VIEW SHOP'}
                </span>
                <ArrowRight className="w-3 h-3 stroke-[3] relative z-10 shrink-0" />
              </motion.button>
            </div>

            {/* Right Electric-Cyan & Gold Shield/Orb Real Uploaded Product Photo */}
            <motion.button
              type="button"
              onClick={handleOpenHero}
              whileHover={{ scale: 1.06, rotate: 2 }}
              whileTap={{ scale: 0.93 }}
              aria-label={`View ${heroPolished?.title || 'VIP Tool'}`}
              className="relative w-[86px] h-[86px] xs:w-[96px] xs:h-[96px] aspect-square shrink-0 mr-0.5 cursor-pointer animate-hero-float"
            >
              <div
                aria-hidden="true"
                className="absolute -inset-[3.5px] rounded-full bg-[conic-gradient(from_0deg,_#22D3EE_0deg,_#38BDF8_90deg,_transparent_160deg,_#FDE047_240deg,_#22D3EE_360deg)] opacity-95 animate-orb-halo-spin transform-gpu"
              />
              <div className="relative w-full h-full rounded-full p-[2.5px] bg-gradient-to-br from-[#67E8F9] via-[#FACC15] to-[#0284C7] shadow-[0_0_24px_rgba(34,211,238,0.68),0_10px_22px_rgba(0,0,0,0.92)] overflow-hidden">
                <div className="w-full h-full rounded-full overflow-hidden bg-[#040B1A] flex items-center justify-center">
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
                    <div className="w-full h-full p-1.5 flex items-center justify-center">
                      <ToolEmblemSvg kind={heroIconKind} className="w-full h-full" />
                    </div>
                  )}
                </div>
              </div>
              {heroPriceLabel && (
                <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-2 py-[1.5px] rounded-full bg-[#060918]/95 border border-[#FACC15]/85 text-[#FEF08A] text-[7.5px] font-black tabular-nums whitespace-nowrap shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
                  {heroPriceLabel}
                </span>
              )}
            </motion.button>
          </motion.div>
        </AnimatePresence>

        {/* Bottom Dot Pagination Bar (6-second progress fill on active pill!) */}
        {heroSlides.length > 1 && (
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 max-w-[72%] overflow-hidden">
            {heroSlides.slice(0, 8).map((slide, idx) => {
              const active = idx === safeHeroIdx % Math.min(heroSlides.length, 8);
              return (
                <button
                  key={slide.id}
                  type="button"
                  aria-label={`Show ${slide.title}`}
                  onClick={() => goHeroSlide(idx, idx > safeHeroIdx ? 1 : -1)}
                  className={`relative h-[6px] rounded-full overflow-hidden transition-all duration-300 cursor-pointer ${
                    active ? 'w-6 bg-white/20' : 'w-[6px] bg-[#A855F7]/55 hover:bg-[#E879F9]'
                  }`}
                >
                  {active && (
                    <span
                      key={`prog_${safeHeroIdx}`}
                      className="absolute inset-0 bg-gradient-to-r from-[#FFFBEB] via-[#FACC15] to-[#F59E0B] animate-hero-progress"
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </motion.section>

      {/* 3. FOUR ULTRA-VIVID 8K NEON QUICK-ACTION TILES WITH SUBTITLES & CORNER ARROWS */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.1 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="grid grid-cols-4 gap-1.5"
      >
        {/* Gold: VIP UNLOCK */}
        <motion.button
          type="button"
          whileHover={{ y: -2, scale: 1.03 }}
          whileTap={{ scale: 0.92 }}
          onClick={() => onGoToCatalog('all')}
          className="relative fk-rep-tile-gold rounded-[16px] pt-2.5 pb-3 px-1 flex flex-col items-center justify-center gap-1 cursor-pointer min-w-0 text-center"
        >
          <ReplicaGoldCrown className="w-9 h-6 drop-shadow-[0_0_8px_rgba(253,224,71,0.75)]" />
          <span className="text-[8.5px] font-black tracking-[0.02em] text-white uppercase whitespace-nowrap leading-none">
            VIP UNLOCK
          </span>
          <span className="text-[6.2px] font-semibold text-amber-100/85 leading-tight line-clamp-1">
            Get Premium Access
          </span>
          <span
            aria-hidden="true"
            className="absolute -bottom-1 right-1 w-4 h-4 rounded-full bg-gradient-to-b from-[#FEF08A] to-[#EAB308] text-[#1A0F02] flex items-center justify-center shadow-[0_0_8px_rgba(250,204,21,0.85)]"
          >
            <ArrowRight className="w-2.5 h-2.5 stroke-[3.2]" />
          </span>
        </motion.button>

        {/* Electric Purple/Magenta: LIVE STREAM */}
        <motion.button
          type="button"
          whileHover={{ y: -2, scale: 1.03 }}
          whileTap={{ scale: 0.92 }}
          onClick={onOpenLiveStream}
          className="relative fk-rep-tile-purple rounded-[16px] pt-2.5 pb-3 px-1 flex flex-col items-center justify-center gap-1 cursor-pointer min-w-0 text-center"
        >
          <LiveBroadcastSvg />
          <span className="text-[8.5px] font-black tracking-[0.02em] text-white uppercase whitespace-nowrap leading-none">
            LIVE STREAM
          </span>
          <span className="text-[6.2px] font-semibold text-fuchsia-100/85 leading-tight line-clamp-1">
            Watch Live Now
          </span>
          <span
            aria-hidden="true"
            className="absolute -bottom-1 right-1 w-4 h-4 rounded-full bg-gradient-to-b from-[#F5D0FE] to-[#C026D3] text-white flex items-center justify-center shadow-[0_0_8px_rgba(217,70,239,0.85)]"
          >
            <ArrowRight className="w-2.5 h-2.5 stroke-[3.2]" />
          </span>
        </motion.button>

        {/* Emerald Green: FAST WALLET */}
        <motion.button
          type="button"
          whileHover={{ y: -2, scale: 1.03 }}
          whileTap={{ scale: 0.92 }}
          onClick={onGoToWallet}
          className="relative fk-rep-tile-emerald rounded-[16px] pt-2.5 pb-3 px-1 flex flex-col items-center justify-center gap-1 cursor-pointer min-w-0 text-center"
        >
          <div className="w-9 h-7 flex items-center justify-center">
            <Wallet className="w-7 h-7 text-[#4ADE80] fill-[#10B981] drop-shadow-[0_0_10px_rgba(52,211,153,0.85)]" />
          </div>
          <span className="text-[8.5px] font-black tracking-[0.02em] text-white uppercase whitespace-nowrap leading-none">
            FAST WALLET
          </span>
          <span className="text-[6.2px] font-semibold text-emerald-100/85 leading-tight line-clamp-1">
            Quick &amp; Secure
          </span>
          <span
            aria-hidden="true"
            className="absolute -bottom-1 right-1 w-4 h-4 rounded-full bg-gradient-to-b from-[#86EFAC] to-[#059669] text-[#052E16] flex items-center justify-center shadow-[0_0_8px_rgba(52,211,153,0.85)]"
          >
            <ArrowRight className="w-2.5 h-2.5 stroke-[3.2]" />
          </span>
        </motion.button>

        {/* Hot Crimson/Pink: SUPPORT 24/7 */}
        {ownerContactReady ? (
          <motion.a
            whileHover={{ y: -2, scale: 1.03 }}
            whileTap={{ scale: 0.92 }}
            href={formatOwnerWhatsAppHref(settings.owner_contact_number)}
            target="_blank"
            rel="noopener noreferrer"
            className="relative fk-rep-tile-crimson rounded-[16px] pt-2.5 pb-3 px-1 flex flex-col items-center justify-center gap-1 cursor-pointer min-w-0 text-center"
          >
            <div className="w-9 h-7 flex items-center justify-center">
              <Headphones className="w-7 h-7 text-[#FDA4AF] drop-shadow-[0_0_10px_rgba(251,113,133,0.85)]" />
            </div>
            <span className="text-[8.2px] font-black tracking-[0.01em] text-white uppercase whitespace-nowrap leading-none">
              SUPPORT 24/7
            </span>
            <span className="text-[6.2px] font-semibold text-rose-100/85 leading-tight line-clamp-1">
              We&apos;re Online
            </span>
            <span
              aria-hidden="true"
              className="absolute -bottom-1 right-1 w-4 h-4 rounded-full bg-gradient-to-b from-[#FDA4AF] to-[#E11D48] text-white flex items-center justify-center shadow-[0_0_8px_rgba(244,63,94,0.85)]"
            >
              <ArrowRight className="w-2.5 h-2.5 stroke-[3.2]" />
            </span>
          </motion.a>
        ) : (
          <motion.button
            type="button"
            whileHover={{ y: -2, scale: 1.03 }}
            whileTap={{ scale: 0.92 }}
            onClick={onGoToChat}
            className="relative fk-rep-tile-crimson rounded-[16px] pt-2.5 pb-3 px-1 flex flex-col items-center justify-center gap-1 cursor-pointer min-w-0 text-center"
          >
            <div className="w-9 h-7 flex items-center justify-center">
              <Headphones className="w-7 h-7 text-[#FDA4AF] drop-shadow-[0_0_10px_rgba(251,113,133,0.85)]" />
            </div>
            <span className="text-[8.2px] font-black tracking-[0.01em] text-white uppercase whitespace-nowrap leading-none">
              SUPPORT 24/7
            </span>
            <span className="text-[6.2px] font-semibold text-rose-100/85 leading-tight line-clamp-1">
              We&apos;re Online
            </span>
            <span
              aria-hidden="true"
              className="absolute -bottom-1 right-1 w-4 h-4 rounded-full bg-gradient-to-b from-[#FDA4AF] to-[#E11D48] text-white flex items-center justify-center shadow-[0_0_8px_rgba(244,63,94,0.85)]"
            >
              <ArrowRight className="w-2.5 h-2.5 stroke-[3.2]" />
            </span>
          </motion.button>
        )}
      </motion.section>

      {/* 4. CYAN-VIOLET DIVIDER CATEGORY FILTER BAR (REAL COUNTS ONLY) */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.1 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="fk-rep-filter-bar rounded-full pl-1.5 pr-1 py-1 flex items-center gap-1"
      >
        <div
          ref={filterScrollRef}
          className="flex-1 flex items-center overflow-x-auto no-scrollbar divide-x divide-white/20"
        >
          <button
            type="button"
            onClick={() => setActiveCategory('all')}
            className={`relative inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[9.5px] font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              activeCategory === 'all' ? 'text-[#FEF08A]' : 'text-white/90 hover:text-white'
            }`}
          >
            {activeCategory === 'all' && (
              <motion.span
                layoutId="homeActiveCatPill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-full bg-purple-600/25 border border-purple-400/55 shadow-[0_0_12px_rgba(168,85,247,0.38)]"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              <WrenchPillSvg />
              <span>All Tools</span>
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-gradient-to-b from-[#C084FC] to-[#7C3AED] text-white text-[8.5px] font-black flex items-center justify-center tabular-nums shadow-[0_0_8px_rgba(168,85,247,0.75)]">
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
                className={`relative inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[9.5px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  isActive ? 'text-[#FEF08A]' : 'text-white/92 hover:text-white'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="homeActiveCatPill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-x-1 inset-y-0 rounded-full bg-cyan-500/20 border border-cyan-400/55 shadow-[0_0_12px_rgba(56,189,248,0.42)]"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1.5">
                  {renderCategoryIcon(cat)}
                  <span>{cat.name}</span>
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleScrollFiltersRight}
          aria-label="More categories"
          className="w-7 h-7 rounded-full bg-[#0F0A22] border border-fuchsia-400/65 text-[#E879F9] flex items-center justify-center shrink-0 hover:bg-purple-900/50 active:scale-90 transition-all cursor-pointer shadow-[0_0_10px_rgba(217,70,239,0.45)]"
        >
          <ChevronRight className="w-4 h-4 stroke-[2.8]" />
        </button>
      </motion.section>

      {/* 5. CHAMFERED NEON-VIOLET SECTION BANNER + ALL REAL PRODUCTS GRID */}
      <section className="space-y-2.5">
        <motion.div
          initial={{ opacity: 0, x: -8 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, amount: 0.1 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className="flex items-center justify-between gap-2"
        >
          <div className="fk-rep-section-banner">
            <h3 className="fk-rep-section-banner-inner font-display font-black text-[11px] tracking-[0.05em] uppercase text-white">
              <Star className="w-3.5 h-3.5 text-[#FACC15] fill-[#FACC15] drop-shadow-[0_0_6px_rgba(250,204,21,0.85)] shrink-0" />
              <span className="whitespace-nowrap">
                {activeCategory === 'all'
                  ? 'FEATURED VIP TOOLS'
                  : (categories.find((c) => c.slug === activeCategory)?.name || activeCategory).toUpperCase()}
              </span>
            </h3>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={() => onGoToCatalog(activeCategory)}
            className="px-3 py-1 rounded-full bg-[#0B0912]/92 border border-[#FACC15]/80 text-[#FEF08A] text-[9.5px] font-extrabold inline-flex items-center gap-1 shadow-[0_0_12px_rgba(250,204,21,0.3)] hover:bg-[#1C1606] cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>View All</span>
            <ArrowRight className="w-3 h-3 stroke-[2.8]" />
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
                  className="px-3 py-1.5 rounded-full fk-rep-buy-gold text-[10px] font-black uppercase cursor-pointer"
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

      {/* 6. FOOTER ACTION STRIPS */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="space-y-2 pt-1"
      >
        <motion.button
          type="button"
          whileHover={{ scale: 1.015 }}
          whileTap={{ scale: 0.96 }}
          onClick={onGoToWallet}
          className="w-full py-1.5 px-3 rounded-full fk-rep-ticker flex items-center justify-center gap-2 cursor-pointer"
        >
          <Gift className="w-4 h-4 text-[#F8C846] shrink-0" />
          <span className="text-[9.5px] xs:text-[10px] font-extrabold text-white tracking-[0.02em] whitespace-nowrap truncate">
            INSTANT DELIVERY • EasyPaisa • JazzCash • USDT
          </span>
          <span className="w-4 h-4 rounded-full bg-[#FACC15] text-[#140E02] flex items-center justify-center shrink-0">
            <Check className="w-2.5 h-2.5 stroke-[3.5]" />
          </span>
        </motion.button>

        <motion.button
          type="button"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.96 }}
          onClick={() => onGoToCatalog('all')}
          className="w-[88%] mx-auto py-1.5 px-3 rounded-full bg-[#090814]/95 border border-[#FACC15]/80 flex items-center justify-center gap-2 shadow-[0_0_18px_rgba(250,204,21,0.3)] cursor-pointer"
        >
          <ReplicaGoldCrown className="w-5 h-3.5 shrink-0" />
          <span className="text-[9.5px] xs:text-[10px] font-black text-[#FEF08A] tracking-[0.03em] uppercase whitespace-nowrap truncate">
            UPGRADE YOUR DIGITAL ARSENAL NOW!
          </span>
          <ChevronsRight className="w-4 h-4 text-[#FACC15] shrink-0" />
        </motion.button>
      </motion.div>
    </div>
  );
};
