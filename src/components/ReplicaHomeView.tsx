import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  ChevronRight,
  ChevronsRight,
  Gift,
  Globe,
  ShieldCheck,
  Star,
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

const HERO_HACKER_IMG_URL = '/assets/aistudio/hero_hacker_gold_blue.jpg';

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
  <svg viewBox="0 0 64 42" fill="none" className="w-10 h-7 xs:w-11 xs:h-8 drop-shadow-[0_2px_8px_rgba(168,85,247,0.75)]" aria-hidden="true">
    <defs>
      <radialGradient id="liveOrb" cx="42%" cy="32%" r="65%">
        <stop offset="0%" stopColor="#c084fc" />
        <stop offset="52%" stopColor="#7c3aed" />
        <stop offset="100%" stopColor="#2e1065" />
      </radialGradient>
      <linearGradient id="liveArc" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#f8fafc" />
        <stop offset="50%" stopColor="#cbd5e1" />
        <stop offset="100%" stopColor="#64748b" />
      </linearGradient>
    </defs>
    <path d="M12.5 34.5C6.5 28 6.5 14 12.5 7.5M51.5 7.5C57.5 14 57.5 28 51.5 34.5" stroke="url(#liveArc)" strokeWidth="2.8" strokeLinecap="round" />
    <path d="M18.2 29.8C14.2 25 14.2 17 18.2 12.2M45.8 12.2C49.8 17 49.8 25 45.8 29.8" stroke="url(#liveArc)" strokeWidth="2.4" strokeLinecap="round" />
    <circle cx="32" cy="21" r="11.5" fill="url(#liveOrb)" stroke="#e9d5ff" strokeWidth="1.4" />
    <path d="M28.2 14.5L39.2 21L28.2 27.5V14.5Z" fill="#FFFFFF" stroke="#f3e8ff" strokeWidth="0.6" strokeLinejoin="round" />
  </svg>
);

const VipCrownLaurelSvg: React.FC = () => (
  <svg viewBox="0 0 72 44" fill="none" className="w-11 h-7 xs:w-12 xs:h-8 drop-shadow-[0_2px_8px_rgba(250,204,21,0.65)]" aria-hidden="true">
    <defs>
      <linearGradient id="vipCLGold" x1="16" y1="6" x2="56" y2="38" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fffbeb" />
        <stop offset="32%" stopColor="#fde047" />
        <stop offset="70%" stopColor="#eab308" />
        <stop offset="100%" stopColor="#92400e" />
      </linearGradient>
    </defs>
    {/* Left & Right Golden Laurel Wreath */}
    <path d="M16 36C9 31 7 22 10 14" stroke="#facc15" strokeWidth="1.4" strokeLinecap="round" />
    <ellipse cx="10.5" cy="18" rx="2.6" ry="1.3" transform="rotate(-35 10.5 18)" fill="#fde047" />
    <ellipse cx="8.2" cy="23.5" rx="2.7" ry="1.3" transform="rotate(-15 8.2 23.5)" fill="#facc15" />
    <ellipse cx="9.2" cy="29.2" rx="2.8" ry="1.3" transform="rotate(15 9.2 29.2)" fill="#eab308" />
    <ellipse cx="12.6" cy="34.2" rx="2.7" ry="1.3" transform="rotate(38 12.6 34.2)" fill="#ca8a04" />
    <ellipse cx="13.8" cy="13.5" rx="2.3" ry="1.1" transform="rotate(-55 13.8 13.5)" fill="#fef08a" />
    <path d="M56 36C63 31 65 22 62 14" stroke="#facc15" strokeWidth="1.4" strokeLinecap="round" />
    <ellipse cx="61.5" cy="18" rx="2.6" ry="1.3" transform="rotate(35 61.5 18)" fill="#fde047" />
    <ellipse cx="63.8" cy="23.5" rx="2.7" ry="1.3" transform="rotate(15 63.8 23.5)" fill="#facc15" />
    <ellipse cx="62.8" cy="29.2" rx="2.8" ry="1.3" transform="rotate(-15 62.8 29.2)" fill="#eab308" />
    <ellipse cx="59.4" cy="34.2" rx="2.7" ry="1.3" transform="rotate(-38 59.4 34.2)" fill="#ca8a04" />
    <ellipse cx="58.2" cy="13.5" rx="2.3" ry="1.1" transform="rotate(55 58.2 13.5)" fill="#fef08a" />
    {/* Royal 3D Gold Crown */}
    <path
      d="M21 31L18 14L27.5 22L36 8.5L44.5 22L54 14L51 31H21Z"
      fill="url(#vipCLGold)"
      stroke="#fffbeb"
      strokeWidth="1.1"
      strokeLinejoin="round"
    />
    <circle cx="18" cy="13.2" r="2" fill="#fffbeb" />
    <circle cx="36" cy="7.2" r="2.4" fill="#fffbeb" />
    <circle cx="54" cy="13.2" r="2" fill="#fffbeb" />
    {/* Ruby Center Gem */}
    <path d="M36 18.5L39 23.5L36 27.5L33 23.5L36 18.5Z" fill="#dc2626" stroke="#fecaca" strokeWidth="0.7" />
    <rect x="21" y="32" width="30" height="4.8" rx="2.4" fill="url(#vipCLGold)" stroke="#fef08a" strokeWidth="0.9" />
  </svg>
);

const LuxuryWalletSvg: React.FC = () => (
  <svg viewBox="0 0 64 44" fill="none" className="w-10 h-7 xs:w-11 xs:h-8 drop-shadow-[0_3px_8px_rgba(0,0,0,0.85)]" aria-hidden="true">
    <defs>
      <linearGradient id="lwLeather" x1="12" y1="12" x2="50" y2="38" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#334155" />
        <stop offset="38%" stopColor="#111827" />
        <stop offset="100%" stopColor="#030712" />
      </linearGradient>
      <linearGradient id="lwGold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#fef9c3" />
        <stop offset="50%" stopColor="#facc15" />
        <stop offset="100%" stopColor="#b45309" />
      </linearGradient>
    </defs>
    {/* Peeking Gold Coins */}
    <circle cx="34" cy="13.5" r="7" fill="url(#lwGold)" stroke="#fffbeb" strokeWidth="0.9" />
    <circle cx="43.5" cy="12" r="7.5" fill="url(#lwGold)" stroke="#fffbeb" strokeWidth="0.9" />
    <text x="43.5" y="14.5" textAnchor="middle" fill="#78350f" fontSize="6.5" fontWeight="900">$</text>
    {/* Main Leather Body */}
    <rect x="11" y="13.5" width="38" height="25.5" rx="4.5" fill="url(#lwLeather)" stroke="#fde047" strokeWidth="1.2" />
    {/* Subtle Gold Stitching */}
    <rect x="13.5" y="16" width="33" height="20.5" rx="3" stroke="#facc15" strokeWidth="0.7" strokeDasharray="2.2 1.8" opacity="0.65" />
    {/* Clasp Flap */}
    <path d="M36 22H52C53.6 22 54.8 23.2 54.8 24.8V28.2C54.8 29.8 53.6 31 52 31H36C33.5 31 31.5 29 31.5 26.5C31.5 24 33.5 22 36 22Z" fill="#0f172a" stroke="#facc15" strokeWidth="1.1" />
    <circle cx="37.2" cy="26.5" r="2.8" fill="url(#lwGold)" stroke="#fffbeb" strokeWidth="0.6" />
  </svg>
);

const LuxuryHeadsetSvg: React.FC = () => (
  <svg viewBox="0 0 64 44" fill="none" className="w-10 h-7 xs:w-11 xs:h-8 drop-shadow-[0_3px_8px_rgba(0,0,0,0.85)]" aria-hidden="true">
    <defs>
      <linearGradient id="hsMetal" x1="12" y1="6" x2="52" y2="34" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#f8fafc" />
        <stop offset="48%" stopColor="#94a3b8" />
        <stop offset="100%" stopColor="#334155" />
      </linearGradient>
      <radialGradient id="hsRed" cx="38%" cy="32%" r="65%">
        <stop offset="0%" stopColor="#f87171" />
        <stop offset="52%" stopColor="#dc2626" />
        <stop offset="100%" stopColor="#7f1d1d" />
      </radialGradient>
    </defs>
    {/* Headband */}
    <path d="M16 25V20C16 11.2 23.2 4.5 32 4.5C40.8 4.5 48 11.2 48 20V25" stroke="url(#hsMetal)" strokeWidth="4.2" strokeLinecap="round" />
    {/* Ear Cups */}
    <rect x="11.5" y="18.5" width="7" height="14" rx="3.2" fill="url(#hsMetal)" stroke="#e2e8f0" strokeWidth="0.8" />
    <rect x="45.5" y="18.5" width="7" height="14" rx="3.2" fill="url(#hsMetal)" stroke="#e2e8f0" strokeWidth="0.8" />
    {/* Mic Boom */}
    <path d="M48 31C46.5 36.5 40 38.5 33 38" stroke="#cbd5e1" strokeWidth="2.1" strokeLinecap="round" />
    <rect x="27.5" y="36" width="6.5" height="3.8" rx="1.9" fill="#1e293b" stroke="#cbd5e1" strokeWidth="0.7" />
    {/* Red 24/7 Medallion */}
    <circle cx="32" cy="22.5" r="9.8" fill="url(#hsRed)" stroke="#fca5a5" strokeWidth="1" />
    <text x="32" y="25.2" textAnchor="middle" fill="#ffffff" fontSize="7.8" fontWeight="900" fontFamily="sans-serif" letterSpacing="-0.3">24/7</text>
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

      {/* 2. OBSIDIAN, GOLD & ELECTRIC-BLUE HERO BANNER + GOLD DOT PAGINATION */}
      <div className="space-y-2">
        <motion.section
          initial={{ opacity: 0, scale: 0.97, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 24 }}
          onPointerDown={handleHeroPointerDown}
          onPointerUp={handleHeroPointerUp}
          className="relative rounded-[20px] overflow-hidden fk-rep-hero px-2 pt-3 pb-3 min-h-[208px] flex items-center select-none touch-pan-y"
        >
          {/* Subtle Electric Blue/Gold Right Edge Highlight Accent */}
          <svg
            viewBox="0 0 180 120"
            fill="none"
            aria-hidden="true"
            className="pointer-events-none absolute right-0 inset-y-0 w-[138px] h-full opacity-55 z-[1]"
          >
            <path d="M90 0 C 138 24, 152 68, 180 86 L180 0 Z" fill="url(#heroGoldBlueTop)" />
            <path d="M36 120 C 98 98, 146 108, 184 74 L184 120 Z" fill="url(#heroGoldBlueBot)" />
            <defs>
              <linearGradient id="heroGoldBlueTop" x1="100" y1="0" x2="180" y2="90" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.12" />
                <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.34" />
              </linearGradient>
              <linearGradient id="heroGoldBlueBot" x1="40" y1="120" x2="180" y2="75" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#EAB308" stopOpacity="0.06" />
                <stop offset="62%" stopColor="#0EA5E9" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#FDE047" stopOpacity="0.34" />
              </linearGradient>
            </defs>
          </svg>

          {/* Exact Hooded Hacker with Blue Shield-Padlock Laptop Seamlessly Masked on Left */}
          <motion.div
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            aria-hidden="true"
            className="pointer-events-none absolute left-0 inset-y-0 w-[184px] xs:w-[202px] z-[3] overflow-hidden"
          >
            <img
              src={HERO_HACKER_IMG_URL}
              alt=""
              decoding="async"
              className="w-full h-full object-cover object-[38%_center] fk-hacker-mask"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#04050e]/18 via-transparent to-[#04050e]/36" />
          </motion.div>

          {/* Crisp Gold-Rimmed FADI KING Pill Badge Anchored Bottom-Left */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-2 bottom-2 z-[12] inline-flex items-center gap-1 px-2 py-[3px] rounded-full bg-[#07060a]/92 border border-[#F5C542]/80 shadow-[0_0_12px_rgba(250,204,21,0.35),0_4px_10px_rgba(0,0,0,0.85)]"
          >
            <ReplicaGoldCrown className="w-3.5 h-2.5 shrink-0" />
            <span className="font-display font-black text-[8px] xs:text-[8.5px] tracking-[0.06em] uppercase leading-none whitespace-nowrap">
              <span className="text-white">FADI</span>{' '}
              <span className="bg-gradient-to-b from-[#FFF3A1] to-[#D97706] bg-clip-text text-transparent">
                KING
              </span>
            </span>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={heroProduct?.id || 'hero-empty'}
              initial={{ opacity: 0, x: heroDirection * 24, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: heroDirection * -24, scale: 0.96 }}
              transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-full flex items-center justify-between gap-1.5 pl-[130px] xs:pl-[142px] pr-0.5"
            >
              {/* Center Copy, 3 Gold/Blue Stat Pillars & Gold-to-Purple Rim GET ACCESS CTA */}
              <div className="flex-1 flex flex-col items-center text-center space-y-1 min-w-0">
                <div className="inline-flex items-center gap-1 px-2.5 py-[3px] rounded-full bg-[#0c0a08]/92 border border-[#F5C542]/85 shadow-[0_0_12px_rgba(250,204,21,0.32)] max-w-full">
                  <ReplicaGoldCrown className="w-3 h-2.5 shrink-0" />
                  <span className="text-[7.5px] xs:text-[8px] font-black tracking-[0.07em] text-[#FEF9C3] uppercase whitespace-nowrap truncate">
                    {heroProduct?.badge
                      ? `VIP • ${heroProduct.badge.toUpperCase()}`
                      : 'VIP • VIP'}
                  </span>
                </div>

                <h2 className="font-display italic font-black leading-[0.96] tracking-tight drop-shadow-[0_3px_12px_rgba(0,0,0,0.95)] line-clamp-2">
                  <span className="block text-[13.5px] xs:text-[15.5px] bg-gradient-to-b from-[#FFFFFF] via-[#E2E8F0] to-[#94A3B8] bg-clip-text text-transparent uppercase">
                    {heroTopLine}
                  </span>
                  {heroBigGoldWord && (
                    <span className="block text-[21.5px] xs:text-[25.5px] bg-gradient-to-b from-[#93C5FD] via-[#3B82F6] to-[#1D4ED8] bg-clip-text text-transparent uppercase drop-shadow-[0_2px_10px_rgba(59,130,246,0.55)]">
                      {heroBigGoldWord}
                    </span>
                  )}
                </h2>

                <p className="font-semibold text-[7.8px] xs:text-[8.6px] text-slate-200/95 leading-tight line-clamp-1 drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
                  {heroPolished?.subtitle || 'Fast • Secure • Unlimited'}
                </p>

                {/* 3 Vertical Gold / Blue / Gold Stat Pillars matching screenshot */}
                <div className="grid grid-cols-3 gap-1 w-full pt-0.5">
                  <div className="flex flex-col items-center gap-0.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#FACC15] fill-[#FACC15]/20 drop-shadow-[0_0_6px_rgba(250,204,21,0.55)]" />
                    <span className="text-[6.2px] xs:text-[6.7px] font-bold text-white/95 leading-[1.08] uppercase">
                      100% Working
                    </span>
                  </div>
                  <div className="flex flex-col items-center gap-0.5 border-x border-white/20 px-0.5">
                    <Zap className="w-3.5 h-3.5 text-[#38BDF8] fill-[#38BDF8] drop-shadow-[0_0_6px_rgba(56,189,248,0.7)]" />
                    <span className="text-[6.2px] xs:text-[6.7px] font-bold text-white/95 leading-[1.08] uppercase">
                      {heroProduct ? `${Number(heroProduct.rating || 4.9).toFixed(1)} Rated` : '4.9 Rated'}
                    </span>
                  </div>
                  <div className="flex flex-col items-center gap-0.5">
                    <Globe className="w-3.5 h-3.5 text-[#F5C542] drop-shadow-[0_0_6px_rgba(245,197,66,0.55)]" />
                    <span className="text-[6.2px] xs:text-[6.7px] font-bold text-white/95 leading-[1.08] uppercase">
                      {heroProduct && heroProduct.sales_count > 0
                        ? `${heroProduct.sales_count} Sold`
                        : 'Global'}
                    </span>
                  </div>
                </div>

                {/* Dark Obsidian GET ACCESS → Pill with Gold-to-Purple Glowing Border */}
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.92 }}
                  onClick={handleOpenHero}
                  className="relative overflow-hidden mt-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-[5px] rounded-full fk-hero-hacker-btn font-black text-[9.5px] xs:text-[10px] tracking-[0.04em] uppercase whitespace-nowrap cursor-pointer"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 w-6 bg-white/25 blur-[1px] animate-gold-sheen"
                  />
                  <span className="relative z-10 text-white">
                    {heroProduct ? 'GET ACCESS' : 'VIEW SHOP'}
                  </span>
                  <ArrowRight className="w-3 h-3 stroke-[3] text-[#FDE047] relative z-10 shrink-0" />
                </motion.button>
              </div>

              {/* Right Rounded-Square Product Frame with Cyan-Blue & Gold Rim + Gold Price Pill */}
              <motion.button
                type="button"
                onClick={handleOpenHero}
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.94 }}
                aria-label={`View ${heroPolished?.title || 'VIP Tool'}`}
                className="relative flex flex-col items-center shrink-0 mr-0.5 cursor-pointer animate-hero-float gap-1.5"
              >
                <div className="w-[74px] h-[74px] xs:w-[82px] xs:h-[82px] rounded-[14px] p-[2px] bg-gradient-to-br from-[#FDE047] via-[#38BDF8] to-[#1D4ED8] shadow-[0_0_18px_rgba(56,189,248,0.52),0_0_12px_rgba(250,204,21,0.32),0_8px_18px_rgba(0,0,0,0.92)] overflow-hidden">
                  <div className="relative w-full h-full rounded-[12px] overflow-hidden bg-[#04060e] flex items-center justify-center">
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
                          className="w-full h-full object-cover object-center"
                        />
                      ) : (
                        <>
                          <ResolvedImage
                            src={heroRawImg}
                            alt=""
                            aria-hidden="true"
                            referrerPolicy="no-referrer"
                            className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center blur-[6px] scale-110 opacity-45"
                          />
                          <ResolvedImage
                            src={heroRawImg}
                            alt={heroPolished?.title || heroProduct.title}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedHeroImgIds((prev) => ({ ...prev, [heroProduct.id]: true }))
                            }
                            className="relative z-[1] w-full h-full object-contain object-center"
                          />
                        </>
                      )
                    ) : (
                      <div className="w-full h-full p-2 flex items-center justify-center">
                        <ToolEmblemSvg kind={heroIconKind} className="w-full h-full" />
                      </div>
                    )}
                  </div>
                </div>
                {heroPriceLabel && (
                  <span className="px-3 py-[3px] rounded-full bg-[#090806]/95 border border-[#F5C542]/80 text-[#FDE047] text-[10px] font-black tabular-nums whitespace-nowrap shadow-[0_0_12px_rgba(245,197,66,0.32),0_2px_10px_rgba(0,0,0,0.92)]">
                    {heroPriceLabel}
                  </span>
                )}
              </motion.button>
            </motion.div>
          </AnimatePresence>
        </motion.section>

        {/* Clean Separate Pagination Dots Below Hero Banner (Active = Molten Gold Pill) */}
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
                    active ? 'w-6 bg-white/15' : 'w-[6px] bg-white/28 hover:bg-white/55'
                  }`}
                >
                  {active && (
                    <span
                      key={`prog_${safeHeroIdx}`}
                      className="absolute inset-0 bg-gradient-to-r from-[#FDE047] via-[#F5C542] to-[#B45309] animate-hero-progress"
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. LUXURY VIP BLACK & GOLD 4-TILE QUICK-ACTION TRAY MATCHING SCREENSHOT */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.1 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="relative fk-vip-tray rounded-[18px] px-1.5 pt-3 pb-2"
      >
        {/* Top Centered Gold Crown & Metallic Hairline Bars */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-[10px] inset-x-0 flex items-center justify-center gap-1.5 z-20"
        >
          <span className="h-[1.5px] flex-1 max-w-[92px] bg-gradient-to-r from-transparent via-[#facc15] to-[#fef08a] rounded-full opacity-90" />
          <ReplicaGoldCrown className="w-7 h-5 drop-shadow-[0_0_10px_rgba(250,204,21,0.85)]" />
          <span className="h-[1.5px] flex-1 max-w-[92px] bg-gradient-to-l from-transparent via-[#facc15] to-[#fef08a] rounded-full opacity-90" />
        </div>

        <div className="grid grid-cols-4 gap-1.5 relative z-10">
          {/* Tile 1: VIP UNLOCK */}
          <motion.button
            type="button"
            whileHover={{ y: -2, scale: 1.03 }}
            whileTap={{ scale: 0.93 }}
            onClick={() => onGoToCatalog('all')}
            className="relative fk-vip-tile-gold rounded-[14px] pt-2 pb-1.5 px-0.5 flex flex-col items-center justify-between gap-0.5 cursor-pointer min-w-0 text-center overflow-hidden"
          >
            <svg viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-7 opacity-95">
              <path d="M0 10 C 30 28, 70 28, 100 10 L100 32 L0 32 Z" fill="url(#swooshGold)" />
              <defs>
                <linearGradient id="swooshGold" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#fde047" stopOpacity="0.88" />
                  <stop offset="50%" stopColor="#ca8a04" stopOpacity="0.65" />
                  <stop offset="100%" stopColor="#facc15" stopOpacity="0.92" />
                </linearGradient>
              </defs>
            </svg>
            <div className="relative z-10 flex items-center justify-center">
              <VipCrownLaurelSvg />
            </div>
            <div className="relative z-10 space-y-[1px] min-w-0 w-full">
              <span className="block text-[7.8px] xs:text-[8.6px] font-black tracking-[0.01em] uppercase whitespace-nowrap leading-none bg-gradient-to-b from-[#fffbeb] via-[#fde047] to-[#eab308] bg-clip-text text-transparent">
                VIP UNLOCK
              </span>
              <span className="block text-[5.6px] xs:text-[6px] font-semibold text-white/92 leading-tight whitespace-nowrap truncate">
                Get Premium Access
              </span>
            </div>
            <span
              aria-hidden="true"
              className="relative z-10 mt-1 w-5 h-5 rounded-full bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#b45309] border border-[#fffbeb] text-[#1a0f02] flex items-center justify-center shadow-[0_0_10px_rgba(250,204,21,0.75)]"
            >
              <ChevronRight className="w-3.5 h-3.5 stroke-[3.2]" />
            </span>
          </motion.button>

          {/* Tile 2: LIVE STREAM */}
          <motion.button
            type="button"
            whileHover={{ y: -2, scale: 1.03 }}
            whileTap={{ scale: 0.93 }}
            onClick={onOpenLiveStream}
            className="relative fk-vip-tile-purple rounded-[14px] pt-2 pb-1.5 px-0.5 flex flex-col items-center justify-between gap-0.5 cursor-pointer min-w-0 text-center overflow-hidden"
          >
            <svg viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-7 opacity-95">
              <path d="M0 10 C 30 28, 70 28, 100 10 L100 32 L0 32 Z" fill="url(#swooshPurple)" />
              <defs>
                <linearGradient id="swooshPurple" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#c084fc" stopOpacity="0.88" />
                  <stop offset="50%" stopColor="#6b21a8" stopOpacity="0.68" />
                  <stop offset="100%" stopColor="#a855f7" stopOpacity="0.9" />
                </linearGradient>
              </defs>
            </svg>
            <div className="relative z-10 flex items-center justify-center">
              <LiveBroadcastSvg />
            </div>
            <div className="relative z-10 space-y-[1px] min-w-0 w-full">
              <span className="block text-[7.8px] xs:text-[8.6px] font-black tracking-[0.01em] text-white uppercase whitespace-nowrap leading-none">
                LIVE STREAM
              </span>
              <span className="block text-[5.6px] xs:text-[6px] font-semibold text-white/90 leading-tight whitespace-nowrap truncate">
                Watch <span className="text-[#e879f9] font-extrabold">Live</span> Now
              </span>
            </div>
            <span
              aria-hidden="true"
              className="relative z-10 mt-1 w-5 h-5 rounded-full bg-[#120722] border-[1.5px] border-[#c084fc] text-white flex items-center justify-center shadow-[0_0_10px_rgba(192,132,252,0.75)]"
            >
              <ChevronRight className="w-3.5 h-3.5 stroke-[3.2]" />
            </span>
          </motion.button>

          {/* Tile 3: FAST WALLET */}
          <motion.button
            type="button"
            whileHover={{ y: -2, scale: 1.03 }}
            whileTap={{ scale: 0.93 }}
            onClick={onGoToWallet}
            className="relative fk-vip-tile-emerald rounded-[14px] pt-2 pb-1.5 px-0.5 flex flex-col items-center justify-between gap-0.5 cursor-pointer min-w-0 text-center overflow-hidden"
          >
            <svg viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-7 opacity-95">
              <path d="M0 10 C 30 28, 70 28, 100 10 L100 32 L0 32 Z" fill="url(#swooshGreen)" />
              <defs>
                <linearGradient id="swooshGreen" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#84cc16" stopOpacity="0.88" />
                  <stop offset="50%" stopColor="#15803d" stopOpacity="0.68" />
                  <stop offset="100%" stopColor="#22c55e" stopOpacity="0.9" />
                </linearGradient>
              </defs>
            </svg>
            <div className="relative z-10 flex items-center justify-center">
              <LuxuryWalletSvg />
            </div>
            <div className="relative z-10 space-y-[1px] min-w-0 w-full">
              <span className="block text-[7.8px] xs:text-[8.6px] font-black tracking-[0.01em] text-white uppercase whitespace-nowrap leading-none">
                FAST WALLET
              </span>
              <span className="block text-[5.6px] xs:text-[6px] font-semibold text-white/90 leading-tight whitespace-nowrap truncate">
                Quick &amp; <span className="text-[#4ade80] font-extrabold">Secure</span>
              </span>
            </div>
            <span
              aria-hidden="true"
              className="relative z-10 mt-1 w-5 h-5 rounded-full bg-[#05180c] border-[1.5px] border-[#86efac] text-white flex items-center justify-center shadow-[0_0_10px_rgba(74,222,128,0.7)]"
            >
              <ChevronRight className="w-3.5 h-3.5 stroke-[3.2]" />
            </span>
          </motion.button>

          {/* Tile 4: SUPPORT 24/7 */}
          {ownerContactReady ? (
            <motion.a
              whileHover={{ y: -2, scale: 1.03 }}
              whileTap={{ scale: 0.93 }}
              href={formatOwnerWhatsAppHref(settings.owner_contact_number)}
              target="_blank"
              rel="noopener noreferrer"
              className="relative fk-vip-tile-crimson rounded-[14px] pt-2 pb-1.5 px-0.5 flex flex-col items-center justify-between gap-0.5 cursor-pointer min-w-0 text-center overflow-hidden"
            >
              <svg viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-7 opacity-95">
                <path d="M0 10 C 30 28, 70 28, 100 10 L100 32 L0 32 Z" fill="url(#swooshRed)" />
                <defs>
                  <linearGradient id="swooshRed" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#ef4444" stopOpacity="0.9" />
                    <stop offset="50%" stopColor="#991b1b" stopOpacity="0.7" />
                    <stop offset="100%" stopColor="#dc2626" stopOpacity="0.92" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="relative z-10 flex items-center justify-center">
                <LuxuryHeadsetSvg />
              </div>
              <div className="relative z-10 space-y-[1px] min-w-0 w-full">
                <span className="block text-[7.4px] xs:text-[8.2px] font-black tracking-[0.01em] text-white uppercase whitespace-nowrap leading-none">
                  SUPPORT 24/7
                </span>
                <span className="block text-[5.6px] xs:text-[6px] font-semibold text-white/90 leading-tight whitespace-nowrap truncate">
                  We&apos;re <span className="text-[#fde047] font-extrabold">Online</span>
                </span>
              </div>
              <span
                aria-hidden="true"
                className="relative z-10 mt-1 w-5 h-5 rounded-full bg-[#1c0507] border-[1.5px] border-[#fca5a5] text-white flex items-center justify-center shadow-[0_0_10px_rgba(239,68,68,0.72)]"
              >
                <ChevronRight className="w-3.5 h-3.5 stroke-[3.2]" />
              </span>
            </motion.a>
          ) : (
            <motion.button
              type="button"
              whileHover={{ y: -2, scale: 1.03 }}
              whileTap={{ scale: 0.93 }}
              onClick={onGoToChat}
              className="relative fk-vip-tile-crimson rounded-[14px] pt-2 pb-1.5 px-0.5 flex flex-col items-center justify-between gap-0.5 cursor-pointer min-w-0 text-center overflow-hidden"
            >
              <svg viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-7 opacity-95">
                <path d="M0 10 C 30 28, 70 28, 100 10 L100 32 L0 32 Z" fill="url(#swooshRed2)" />
                <defs>
                  <linearGradient id="swooshRed2" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#ef4444" stopOpacity="0.9" />
                    <stop offset="50%" stopColor="#991b1b" stopOpacity="0.7" />
                    <stop offset="100%" stopColor="#dc2626" stopOpacity="0.92" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="relative z-10 flex items-center justify-center">
                <LuxuryHeadsetSvg />
              </div>
              <div className="relative z-10 space-y-[1px] min-w-0 w-full">
                <span className="block text-[7.4px] xs:text-[8.2px] font-black tracking-[0.01em] text-white uppercase whitespace-nowrap leading-none">
                  SUPPORT 24/7
                </span>
                <span className="block text-[5.6px] xs:text-[6px] font-semibold text-white/90 leading-tight whitespace-nowrap truncate">
                  We&apos;re <span className="text-[#fde047] font-extrabold">Online</span>
                </span>
              </div>
              <span
                aria-hidden="true"
                className="relative z-10 mt-1 w-5 h-5 rounded-full bg-[#1c0507] border-[1.5px] border-[#fca5a5] text-white flex items-center justify-center shadow-[0_0_10px_rgba(239,68,68,0.72)]"
              >
                <ChevronRight className="w-3.5 h-3.5 stroke-[3.2]" />
              </span>
            </motion.button>
          )}
        </div>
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
              className="grid grid-cols-3 gap-1.5 items-stretch"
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
