import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  ChevronRight,
  ChevronsRight,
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

const HERO_HACKER_VIDEO_URL = '/assets/aistudio/hero_hacker_pro.mp4';
const HERO_HACKER_POSTER_URL = '/assets/aistudio/hero_hacker_poster.jpg';

/* ============================================================================
   ULTRA-SHARP RETINA INLINE SVGs MATCHING THE HIGH-COLOR VIP SCREENSHOT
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

/* Gold Spy / Incognito Hat Icon matching "Hacking app" in screenshot */
export const RocketPillSvg: React.FC = () => (
  <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4 shrink-0" aria-hidden="true">
    <path d="M5 12L7.5 5.5C8 4.6 9.1 4.2 10.1 4.6L12 5.4L13.9 4.6C14.9 4.2 16 4.6 16.5 5.5L19 12H5Z" fill="#FACC15" stroke="#FEF08A" strokeWidth="0.8" strokeLinejoin="round" />
    <path d="M2.5 12.5H21.5" stroke="#FDE047" strokeWidth="2.1" strokeLinecap="round" />
    <circle cx="8.5" cy="17.2" r="2.7" stroke="#FACC15" strokeWidth="1.8" fill="#180E02" />
    <circle cx="15.5" cy="17.2" r="2.7" stroke="#FACC15" strokeWidth="1.8" fill="#180E02" />
    <path d="M11.2 17.2H12.8" stroke="#FACC15" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const ShieldPillSvg: React.FC = () => (
  <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4 shrink-0" aria-hidden="true">
    <path d="M12 2.5L4.5 5.5V11.5C4.5 16.3 7.7 20 12 21.5C16.3 20 19.5 16.3 19.5 11.5V5.5L12 2.5Z" fill="#22D3EE" stroke="#CFFAFE" strokeWidth="1.1" />
    <path d="M12 4.8L6.8 7V11.4C6.8 15 9.1 17.8 12 19.1V4.8Z" fill="#67E8F9" opacity="0.55" />
  </svg>
);

export const LiveBroadcastSvg: React.FC = () => (
  <svg viewBox="0 0 44 34" fill="none" className="w-9 h-7 drop-shadow-[0_0_10px_rgba(232,121,249,0.78)]" aria-hidden="true">
    <path d="M7.5 26A13.5 13.5 0 0 1 7.5 8M36.5 8A13.5 13.5 0 0 1 36.5 26" stroke="#F0ABFC" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M13 22A8 8 0 0 1 13 12M31 12A8 8 0 0 1 31 22" stroke="#E879F9" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M18.5 11.5L28 17L18.5 22.5V11.5Z" fill="#FFFFFF" stroke="#F5D0FE" strokeWidth="0.6" />
  </svg>
);

/* ============================================================================
   HIGH-COLOR VIP HOME VIEW — GOLDEN RING HERO + 6S AUTO-ROTATING REAL PHOTOS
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
      {/* 1. WARM GOLD-BORDERED ANNOUNCEMENT TICKER BAR */}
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
          className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-transparent via-amber-300/22 to-transparent animate-gold-sheen"
        />
        <Zap className="w-4 h-4 text-[#FACC15] fill-[#FACC15] drop-shadow-[0_0_6px_rgba(250,204,21,0.85)] shrink-0 relative z-10" />
        <span className="inline-flex items-center gap-1.5 text-[9px] xs:text-[9.8px] font-extrabold tracking-[0.04em] text-white whitespace-nowrap truncate relative z-10">
          <span>WELCOME TO {(settings.site_name || 'FADI KING STORE').toUpperCase()}</span>
          <span className="text-white/35">|</span>
          <Gift className="w-3.5 h-3.5 text-[#38BDF8] fill-[#0EA5E9] shrink-0 drop-shadow-[0_0_6px_rgba(56,189,248,0.85)]" />
          <span className="text-white/35">|</span>
          <span>100% WORKING VIP TOOLS</span>
        </span>
        <ChevronRight className="w-4 h-4 text-[#FACC15] stroke-[3] shrink-0 relative z-10" />
      </motion.button>

      {/* 2. HIGH-COLOR HERO BANNER + SEPARATE DOT PAGINATION BELOW */}
      <div className="space-y-2">
        <motion.section
          initial={{ opacity: 0, scale: 0.97, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 24 }}
          onPointerDown={handleHeroPointerDown}
          onPointerUp={handleHeroPointerUp}
          className="relative rounded-[20px] overflow-hidden fk-rep-hero px-2 pt-3 pb-3 min-h-[214px] flex items-center select-none touch-pan-y"
        >
          {/* Calm Falling Emerald/Cyan Matrix Code Streams across Hacker Backdrop */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden z-[2]">
            <span className="absolute left-[28%] -top-4 text-[7px] font-mono leading-[1.4] text-[#00F5A0]/32 whitespace-pre select-none animate-cyber-matrix-1">
              {'01\n10\nFK\n11\n00\n01\n10\n11\n01'}
            </span>
            <span className="absolute left-[54%] -top-6 text-[6.5px] font-mono leading-[1.45] text-[#22D3EE]/28 whitespace-pre select-none animate-cyber-matrix-2">
              {'10\n01\n00\n11\n10\n01\n11\n00\n10'}
            </span>
            <span className="absolute left-[75%] -top-4 text-[6.5px] font-mono leading-[1.45] text-[#10B981]/26 whitespace-pre select-none animate-cyber-matrix-3">
              {'01\n11\n10\n01\n00\n10\n11\n01\n00'}
            </span>
            {/* Slow Sweeping Horizontal Cyber Laser Scanline */}
            <div className="absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#00F5A0]/65 to-transparent shadow-[0_0_10px_rgba(0,245,160,0.75)] animate-cyber-scanline" />
          </div>

          {/* Sleek Dark Emerald & Cyber Cyan Bottom-Right Circuit Silk Accent */}
          <svg
            viewBox="0 0 220 90"
            fill="none"
            aria-hidden="true"
            className="pointer-events-none absolute right-0 bottom-0 w-[180px] h-[74px] opacity-75 z-[1]"
          >
            <path d="M24 90 C 90 52, 152 72, 224 18 L224 90 Z" fill="url(#heroHackerCyan)" />
            <defs>
              <linearGradient id="heroHackerCyan" x1="60" y1="88" x2="220" y2="28" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#02080a" stopOpacity="0.08" />
                <stop offset="52%" stopColor="#0891b2" stopOpacity="0.42" />
                <stop offset="100%" stopColor="#00f5a0" stopOpacity="0.52" />
              </linearGradient>
            </defs>
          </svg>

          {/* Smooth Slowed-Down Pro FK Hacker Video Seamlessly Masked into Left Side */}
          <motion.div
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            aria-hidden="true"
            className="pointer-events-none absolute left-0 inset-y-0 w-[170px] xs:w-[186px] z-[4] overflow-hidden"
          >
            <video
              src={HERO_HACKER_VIDEO_URL}
              poster={HERO_HACKER_POSTER_URL}
              autoPlay
              loop
              muted
              playsInline
              preload="auto"
              className="w-full h-full object-cover object-center fk-hacker-mask opacity-95"
            />
            {/* Soft top/bottom vignette blending video naturally into dark obsidian rim */}
            <div className="absolute inset-0 bg-gradient-to-b from-[#02080a]/35 via-transparent to-[#02080a]/55" />
            {/* Subtle Cyber CRT Scan Overlay */}
            <div className="absolute inset-0 bg-[repeating-linear-gradient(0deg,rgba(0,245,160,0.03)_0px,rgba(0,245,160,0.03)_1px,transparent_1px,transparent_3px)]" />
            {/* Calm Pulsing HUD Corner Brackets */}
            <span className="absolute top-2 left-2 w-3.5 h-3.5 border-t-2 border-l-2 border-[#00F5A0] rounded-tl-[4px] animate-cyber-hud-pulse" />
            <span className="absolute bottom-2 left-2 w-3.5 h-3.5 border-b-2 border-l-2 border-[#22D3EE] rounded-bl-[4px] animate-cyber-hud-pulse" />
            <span className="absolute top-2 right-10 w-3 h-3 border-t-[1.5px] border-r-[1.5px] border-[#22D3EE]/75 rounded-tr-[3px] animate-cyber-hud-pulse" />
            <span className="absolute bottom-2 right-10 w-3 h-3 border-b-[1.5px] border-r-[1.5px] border-[#00F5A0]/75 rounded-br-[3px] animate-cyber-hud-pulse" />
          </motion.div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={heroProduct?.id || 'hero-empty'}
              initial={{ opacity: 0, x: heroDirection * 24, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: heroDirection * -24, scale: 0.96 }}
              transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-full flex items-center justify-between gap-1.5 pl-[130px] xs:pl-[142px] pr-0.5"
            >
              {/* Center Copy, 3 Micro-Pillars & Glowing Gold GET ACCESS Button */}
              <div className="flex-1 flex flex-col items-center text-center space-y-1 min-w-0">
                <div className="inline-flex items-center gap-1 px-2.5 py-[3px] rounded-full bg-gradient-to-r from-[#022C22]/95 via-[#064E3B]/95 to-[#083344]/95 border border-[#00F5A0]/80 shadow-[0_0_12px_rgba(0,245,160,0.42)] max-w-full">
                  <span className="text-[7.5px] xs:text-[8px] font-black tracking-[0.07em] text-[#A7F3D0] uppercase whitespace-nowrap truncate">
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
                    <span className="block text-[22px] xs:text-[26px] bg-gradient-to-b from-[#ECFEFF] via-[#00F5A0] to-[#0891B2] bg-clip-text text-transparent uppercase">
                      {heroBigGoldWord}
                    </span>
                  )}
                </h2>

                <p className="font-semibold text-[8.5px] xs:text-[9px] text-cyan-100/90 leading-tight line-clamp-1 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
                  {heroPolished?.subtitle || 'Fast • Secure • Unlimited'}
                </p>

                {/* 3 Vertical Cyber Icon Micro-Pillars */}
                <div className="grid grid-cols-3 gap-1 w-full pt-0.5">
                  <div className="flex flex-col items-center gap-0.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#00F5A0] drop-shadow-[0_0_6px_rgba(0,245,160,0.75)]" />
                    <span className="text-[6.4px] xs:text-[7px] font-bold text-white/95 leading-[1.05]">
                      100% Working
                    </span>
                  </div>
                  <div className="flex flex-col items-center gap-0.5 border-x border-emerald-300/20 px-0.5">
                    <Zap className="w-3.5 h-3.5 text-[#22D3EE] fill-[#22D3EE] drop-shadow-[0_0_6px_rgba(34,211,238,0.75)]" />
                    <span className="text-[6.4px] xs:text-[7px] font-bold text-white/95 leading-[1.05]">
                      {heroProduct ? `${Number(heroProduct.rating || 4.9).toFixed(1)} Rated` : 'No Logs'}
                    </span>
                  </div>
                  <div className="flex flex-col items-center gap-0.5">
                    <Globe className="w-3.5 h-3.5 text-[#00F5A0] drop-shadow-[0_0_6px_rgba(0,245,160,0.75)]" />
                    <span className="text-[6.4px] xs:text-[7px] font-bold text-white/95 leading-[1.05]">
                      {heroProduct && heroProduct.sales_count > 0
                        ? `${heroProduct.sales_count} Sold`
                        : 'Global'}
                    </span>
                  </div>
                </div>

                {/* Sleek Cyber Emerald-Cyan GET ACCESS → Pill CTA */}
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.92 }}
                  onClick={handleOpenHero}
                  className="relative overflow-hidden mt-1 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-full fk-hero-hacker-btn font-black text-[9.5px] xs:text-[10px] tracking-[0.04em] uppercase whitespace-nowrap cursor-pointer"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 w-6 bg-white/45 blur-[1px] animate-gold-sheen"
                  />
                  <span className="relative z-10">
                    {heroProduct ? 'GET ACCESS' : 'VIEW SHOP'}
                  </span>
                  <ArrowRight className="w-3 h-3 stroke-[3] relative z-10 shrink-0" />
                </motion.button>
              </div>

              {/* Right Crisp Cyber Emerald-Cyan Rounded-Square Real Uploaded Product Photo Frame */}
              <motion.button
                type="button"
                onClick={handleOpenHero}
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.94 }}
                aria-label={`View ${heroPolished?.title || 'VIP Tool'}`}
                className="relative flex flex-col items-center shrink-0 mr-0.5 cursor-pointer animate-hero-float gap-1.5"
              >
                <div className="w-[78px] h-[82px] xs:w-[86px] xs:h-[90px] rounded-[12px] p-[2px] bg-gradient-to-br from-[#A7F3D0] via-[#00F5A0] to-[#22D3EE] shadow-[0_0_20px_rgba(0,245,160,0.42),0_8px_18px_rgba(0,0,0,0.92)] overflow-hidden">
                  <div className="w-full h-full rounded-[10px] overflow-hidden bg-[#050814] flex items-center justify-center">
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
                          className="w-full h-full object-contain bg-[#050814]"
                        />
                      ) : (
                        <ResolvedImage
                          src={heroRawImg}
                          alt={heroPolished?.title || heroProduct.title}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedHeroImgIds((prev) => ({ ...prev, [heroProduct.id]: true }))
                          }
                          className="w-full h-full object-contain object-center bg-[#050814]"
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
                  <span className="px-2.5 py-[2px] rounded-full bg-[#020c0e]/95 border border-[#00F5A0]/75 text-[#6EE7B7] text-[9px] font-black tabular-nums whitespace-nowrap shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
                    {heroPriceLabel}
                  </span>
                )}
              </motion.button>
            </motion.div>
          </AnimatePresence>
        </motion.section>

        {/* Clean Separate Pagination Dots Below Hero Banner */}
        {heroSlides.length > 1 && (
          <div className="flex items-center justify-center gap-1.5">
            {heroSlides.slice(0, 8).map((slide, idx) => {
              const active = idx === safeHeroIdx % Math.min(heroSlides.length, 8);
              return (
                <button
                  key={slide.id}
                  type="button"
                  aria-label={`Show ${slide.title}`}
                  onClick={() => goHeroSlide(idx, idx > safeHeroIdx ? 1 : -1)}
                  className={`relative h-[6px] rounded-full overflow-hidden transition-all duration-300 cursor-pointer ${
                    active ? 'w-6 bg-white/20' : 'w-[6px] bg-white/30 hover:bg-white/60'
                  }`}
                >
                  {active && (
                    <span
                      key={`prog_${safeHeroIdx}`}
                      className="absolute inset-0 bg-gradient-to-r from-[#A7F3D0] via-[#00F5A0] to-[#22D3EE] animate-hero-progress"
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. FOUR HIGH-COLOR QUICK-ACTION TILES WITH SUBTITLES & CORNER ARROWS */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.1 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="grid grid-cols-4 gap-1.5"
      >
        <motion.button
          type="button"
          whileHover={{ y: -2, scale: 1.03 }}
          whileTap={{ scale: 0.92 }}
          onClick={() => onGoToCatalog('all')}
          className="relative fk-rep-tile-gold rounded-[16px] pt-2.5 pb-4 px-1 flex flex-col items-center justify-center gap-1 cursor-pointer min-w-0 text-center overflow-hidden"
        >
          <ReplicaGoldCrown className="w-9 h-6 drop-shadow-[0_0_8px_rgba(253,224,71,0.75)]" />
          <span className="text-[8.5px] font-black tracking-[0.02em] text-white uppercase whitespace-nowrap leading-none">
            VIP UNLOCK
          </span>
          <span className="text-[6px] font-semibold text-amber-100/85 leading-tight line-clamp-1">
            Get Premium Access
          </span>
          <span
            aria-hidden="true"
            className="absolute bottom-1 right-1 w-3.5 h-3.5 rounded-full bg-gradient-to-b from-[#FEF08A] to-[#EAB308] text-[#1A0F02] flex items-center justify-center shadow-[0_0_8px_rgba(250,204,21,0.85)]"
          >
            <ArrowRight className="w-2.5 h-2.5 stroke-[3.2]" />
          </span>
        </motion.button>

        <motion.button
          type="button"
          whileHover={{ y: -2, scale: 1.03 }}
          whileTap={{ scale: 0.92 }}
          onClick={onOpenLiveStream}
          className="relative fk-rep-tile-purple rounded-[16px] pt-2.5 pb-4 px-1 flex flex-col items-center justify-center gap-1 cursor-pointer min-w-0 text-center overflow-hidden"
        >
          <LiveBroadcastSvg />
          <span className="text-[8.5px] font-black tracking-[0.02em] text-white uppercase whitespace-nowrap leading-none">
            LIVE STREAM
          </span>
          <span className="text-[6px] font-semibold text-fuchsia-100/85 leading-tight line-clamp-1">
            Watch Live Now
          </span>
          <span
            aria-hidden="true"
            className="absolute bottom-1 right-1 w-3.5 h-3.5 rounded-full bg-gradient-to-b from-[#F5D0FE] to-[#C026D3] text-white flex items-center justify-center shadow-[0_0_8px_rgba(217,70,239,0.85)]"
          >
            <ArrowRight className="w-2.5 h-2.5 stroke-[3.2]" />
          </span>
        </motion.button>

        <motion.button
          type="button"
          whileHover={{ y: -2, scale: 1.03 }}
          whileTap={{ scale: 0.92 }}
          onClick={onGoToWallet}
          className="relative fk-rep-tile-emerald rounded-[16px] pt-2.5 pb-4 px-1 flex flex-col items-center justify-center gap-1 cursor-pointer min-w-0 text-center overflow-hidden"
        >
          <div className="w-9 h-7 flex items-center justify-center">
            <Wallet className="w-7 h-7 text-[#4ADE80] fill-[#10B981] drop-shadow-[0_0_10px_rgba(52,211,153,0.85)]" />
          </div>
          <span className="text-[8.5px] font-black tracking-[0.02em] text-white uppercase whitespace-nowrap leading-none">
            FAST WALLET
          </span>
          <span className="text-[6px] font-semibold text-emerald-100/85 leading-tight line-clamp-1">
            Quick &amp; Secure
          </span>
          <span
            aria-hidden="true"
            className="absolute bottom-1 right-1 w-3.5 h-3.5 rounded-full bg-gradient-to-b from-[#86EFAC] to-[#059669] text-[#052E16] flex items-center justify-center shadow-[0_0_8px_rgba(52,211,153,0.85)]"
          >
            <ArrowRight className="w-2.5 h-2.5 stroke-[3.2]" />
          </span>
        </motion.button>

        {ownerContactReady ? (
          <motion.a
            whileHover={{ y: -2, scale: 1.03 }}
            whileTap={{ scale: 0.92 }}
            href={formatOwnerWhatsAppHref(settings.owner_contact_number)}
            target="_blank"
            rel="noopener noreferrer"
            className="relative fk-rep-tile-crimson rounded-[16px] pt-2.5 pb-4 px-1 flex flex-col items-center justify-center gap-1 cursor-pointer min-w-0 text-center overflow-hidden"
          >
            <div className="w-9 h-7 flex items-center justify-center">
              <Headphones className="w-7 h-7 text-[#FDA4AF] drop-shadow-[0_0_10px_rgba(244,63,142,0.85)]" />
            </div>
            <span className="text-[8px] font-black tracking-[0.01em] text-white uppercase whitespace-nowrap leading-none">
              SUPPORT 24/7
            </span>
            <span className="text-[6px] font-semibold text-rose-100/85 leading-tight line-clamp-1">
              We&apos;re Online
            </span>
            <span
              aria-hidden="true"
              className="absolute bottom-1 right-1 w-3.5 h-3.5 rounded-full bg-gradient-to-b from-[#F9A8D4] to-[#DB2777] text-white flex items-center justify-center shadow-[0_0_8px_rgba(244,63,142,0.85)]"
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
            className="relative fk-rep-tile-crimson rounded-[16px] pt-2.5 pb-4 px-1 flex flex-col items-center justify-center gap-1 cursor-pointer min-w-0 text-center overflow-hidden"
          >
            <div className="w-9 h-7 flex items-center justify-center">
              <Headphones className="w-7 h-7 text-[#FDA4AF] drop-shadow-[0_0_10px_rgba(244,63,142,0.85)]" />
            </div>
            <span className="text-[8px] font-black tracking-[0.01em] text-white uppercase whitespace-nowrap leading-none">
              SUPPORT 24/7
            </span>
            <span className="text-[6px] font-semibold text-rose-100/85 leading-tight line-clamp-1">
              We&apos;re Online
            </span>
            <span
              aria-hidden="true"
              className="absolute bottom-1 right-1 w-3.5 h-3.5 rounded-full bg-gradient-to-b from-[#F9A8D4] to-[#DB2777] text-white flex items-center justify-center shadow-[0_0_8px_rgba(244,63,142,0.85)]"
            >
              <ArrowRight className="w-2.5 h-2.5 stroke-[3.2]" />
            </span>
          </motion.button>
        )}
      </motion.section>

      {/* 4. SLEEK DIVIDER CATEGORY FILTER BAR (REAL COUNTS ONLY) */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.1 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="fk-rep-filter-bar rounded-full pl-1.5 pr-1.5 py-1 flex items-center gap-1"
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
                    className="absolute inset-x-1 inset-y-0 rounded-full bg-amber-500/20 border border-amber-400/55 shadow-[0_0_12px_rgba(250,204,21,0.38)]"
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
          className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-[#C084FC] hover:text-white active:scale-90 transition-all cursor-pointer"
        >
          <ChevronRight className="w-4 h-4 stroke-[3]" />
        </button>
      </motion.section>

      {/* 5. CLEAN GOLD-STAR SECTION HEADER + HIGH-COLOR 2-COLUMN PRODUCT GRID */}
      <section className="space-y-2.5 pt-0.5">
        <motion.div
          initial={{ opacity: 0, x: -8 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, amount: 0.1 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className="flex items-center justify-between gap-2 px-0.5"
        >
          <h3 className="font-display font-black text-[12px] xs:text-[13px] tracking-[0.04em] uppercase text-white flex items-center gap-1.5">
            <Star className="w-4.5 h-4.5 text-[#FACC15] fill-[#FACC15] drop-shadow-[0_0_8px_rgba(250,204,21,0.85)] shrink-0" />
            <span className="whitespace-nowrap">
              {activeCategory === 'all'
                ? 'FEATURED VIP TOOLS'
                : (categories.find((c) => c.slug === activeCategory)?.name || activeCategory).toUpperCase()}
            </span>
          </h3>

          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={() => onGoToCatalog(activeCategory)}
            className="text-[#FDE047] hover:text-[#FFFBEB] text-[10.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>View All</span>
            <ArrowRight className="w-3.5 h-3.5 stroke-[2.8]" />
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
