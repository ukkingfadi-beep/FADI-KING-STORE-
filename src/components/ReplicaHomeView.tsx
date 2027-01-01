import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  ChevronRight,
  Crown,
  Gem,
  Gift,
  Globe,
  Headphones,
  Lock,
  Radio,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Wallet,
  Wrench,
  X,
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

const HERO_HACKER_WHITE_URL = '/assets/aistudio/hero_hacker_white.png';
const OFFER_VAULT_IMG_URL = '/assets/aistudio/offer_vault_safe.png';
const OFFER_BOXES_IMG_URL = '/assets/aistudio/offer_vip_boxes.png';

/* ============================================================================
   EXPORTED SHARED SVGs (Used by HeaderAndNav, OfficialChannel & App.tsx)
   ============================================================================ */

export const ReplicaGoldCrown: React.FC<{ className?: string }> = ({ className = 'w-10 h-7' }) => (
  <svg viewBox="0 0 64 42" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="rcCrimson" x1="8" y1="4" x2="56" y2="38" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FF4D6D" />
        <stop offset="48%" stopColor="#E11D2E" />
        <stop offset="100%" stopColor="#9B0619" />
      </linearGradient>
    </defs>
    <path
      d="M12 31L8 12L21 21L32 8L43 21L56 12L52 31H12Z"
      fill="url(#rcCrimson)"
      stroke="#FFFFFF"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    <circle cx="8" cy="11" r="2.2" fill="#EF233C" stroke="#FFFFFF" strokeWidth="0.8" />
    <circle cx="32" cy="6.5" r="2.8" fill="#FF4D6D" stroke="#FFFFFF" strokeWidth="0.8" />
    <circle cx="56" cy="11" r="2.2" fill="#EF233C" stroke="#FFFFFF" strokeWidth="0.8" />
    <circle cx="32" cy="23.5" r="2.2" fill="#FFFFFF" opacity="0.9" />
    <rect x="12" y="32" width="40" height="5" rx="2.5" fill="url(#rcCrimson)" />
  </svg>
);

export const WrenchPillSvg: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5 shrink-0' }) => (
  <Wrench className={className} />
);

export const BlueDiamondSvg: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5 shrink-0' }) => (
  <Gem className={className} />
);

export const RocketPillSvg: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5 shrink-0' }) => (
  <ShieldCheck className={className} />
);

export const ShieldPillSvg: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5 shrink-0' }) => (
  <ShieldCheck className={className} />
);

export const LiveBroadcastSvg: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <Radio className={`${className} text-[#E11D2E] dark:text-[#EF4444]`} />
);

/* ============================================================================
   HOME STOREFRONT — EXACT PEARL-WHITE & CRIMSON SCREENSHOT + FULL DARK MODE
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
  const [searchQuery, setSearchQuery] = useState<string>('');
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
  const heroBigAccentWord =
    heroTitleWords.length > 1 ? heroTitleWords[heroTitleWords.length - 1] : '';
  const heroPriceLabel = heroProduct
    ? formatPriceDisplay(heroProduct.price, settings, heroProduct.price_pkr).primary
    : null;

  const visibleProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (activeCategory !== 'all' && p.category_slug !== activeCategory) return false;
      if (!q) return true;
      return `${p.title} ${p.description || ''} ${p.category_slug || ''} ${p.badge || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [products, activeCategory, searchQuery]);

  const handleOpenHero = () => {
    if (heroProduct) {
      onSelectProduct(heroProduct);
    } else {
      onGoToCatalog();
    }
  };

  return (
    <div className="space-y-2.5 pb-2">
      {/* 1. ANNOUNCEMENT TICKER PILL */}
      <motion.button
        type="button"
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        whileTap={{ scale: 0.98 }}
        onClick={() => onGoToCatalog()}
        className="w-full h-9 rounded-full fk-rep-ticker px-3 flex items-center justify-between gap-2 cursor-pointer"
      >
        <Zap className="w-4 h-4 text-[#E11D2E] fill-[#E11D2E] shrink-0" />
        <span className="inline-flex items-center gap-1.5 text-[9.5px] xs:text-[10px] font-extrabold tracking-[0.02em] text-[#111115] dark:text-[#F8FAFC] whitespace-nowrap truncate">
          <span>WELCOME TO {(settings.site_name || 'FADI KING STORE').toUpperCase()}</span>
          <span className="text-slate-300 dark:text-slate-600">|</span>
          <Gift className="w-3.5 h-3.5 text-[#E11D2E] shrink-0" />
          <span>100% WORKING VIP TOOL</span>
        </span>
        <ChevronRight className="w-4 h-4 text-[#111115] dark:text-slate-300 stroke-[2.5] shrink-0" />
      </motion.button>

      {/* 2. SEARCH BAR + FILTER BUTTON */}
      <div className="flex items-center gap-2">
        <div className="flex-1 h-10 rounded-full fk-search-pill px-3.5 flex items-center gap-2 min-w-0">
          <Search className="w-4 h-4 text-slate-600 dark:text-slate-400 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search your favorite VIP tools..."
            aria-label="Search VIP tools"
            className="w-full bg-transparent text-[12px] text-[#111115] dark:text-[#F8FAFC] placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none min-w-0"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="text-slate-400 hover:text-[#E11D2E] shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => onGoToCatalog(activeCategory)}
          aria-label="Filter catalog"
          className="w-10 h-10 rounded-full fk-neo-icon-btn flex items-center justify-center shrink-0 active:scale-92 transition-transform cursor-pointer"
        >
          <SlidersHorizontal className="w-4 h-4 stroke-[2.2]" />
        </button>
      </div>

      {/* 3. HERO BANNER — WHITE-HOODIE RED-X HACKER CHARACTER + PRODUCT FRAME + PRICE */}
      <div className="space-y-2">
        <motion.section
          initial={{ opacity: 0, scale: 0.98, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 24 }}
          onPointerDown={handleHeroPointerDown}
          onPointerUp={handleHeroPointerUp}
          className="relative rounded-[22px] overflow-hidden fk-rep-hero px-3 pt-3 pb-2.5 min-h-[212px] flex items-center select-none touch-pan-y"
        >
          {/* Exact White-Hoodie Red-X Hacker Character with Laptop & FADI KING Mug */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            aria-hidden="true"
            className="pointer-events-none absolute left-[35%] xs:left-[37%] bottom-0 w-[166px] xs:w-[180px] h-[196px] xs:h-[206px] z-[2] flex items-end justify-center"
          >
            {/* Smooth studio rim glow behind character so white hoodie & FADI KING mug stand out cleanly in Dark Mode */}
            <div className="hidden dark:block absolute inset-x-0 bottom-0 top-4 rounded-full bg-[radial-gradient(ellipse_at_55%_62%,rgba(239,68,68,0.26)_0%,rgba(255,255,255,0.1)_44%,transparent_72%)] blur-lg" />
            <img
              src={HERO_HACKER_WHITE_URL}
              alt=""
              decoding="async"
              className="relative z-[1] w-full h-full object-contain object-bottom drop-shadow-[0_6px_14px_rgba(15,23,42,0.18)] dark:drop-shadow-[0_8px_18px_rgba(0,0,0,0.85)]"
            />
          </motion.div>

          {/* Subtle bottom fade only on very left edge so title stays readable without slicing the FADI KING mug */}
          <div
            aria-hidden="true"
            className="pointer-events-none hidden dark:block absolute inset-y-0 left-0 w-[34%] z-[1] bg-gradient-to-r from-[#14141e]/90 to-transparent"
          />

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={heroProduct?.id || 'hero-empty'}
              initial={{ opacity: 0, x: heroDirection * 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: heroDirection * -20 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-full flex items-center justify-between gap-2"
            >
              {/* Left Column: Crimson VIP Pill, Italic Title, 3 Crimson Stats, Crimson CTA */}
              <div className="w-[49%] xs:w-[48%] flex flex-col items-start text-left space-y-1 min-w-0 dark:[text-shadow:0_2px_10px_rgba(8,8,14,0.92)]">
                <span className="inline-flex items-center px-2.5 py-[3px] rounded-full bg-[#E11D2E] text-white text-[8px] font-black tracking-[0.04em] uppercase shadow-[0_2px_8px_rgba(225,29,46,0.38)]">
                  {heroProduct?.badge ? `VIP • ${heroProduct.badge.toUpperCase()}` : 'VIP • NEW'}
                </span>

                <h2 className="font-display italic font-black leading-[0.98] tracking-tight pt-0.5 line-clamp-2">
                  <span className="block text-[14.5px] xs:text-[16.5px] text-[#111115] dark:text-[#F8FAFC] uppercase drop-shadow-[0_1px_2px_rgba(255,255,255,0.65)] dark:drop-shadow-none">
                    {heroTopLine}
                  </span>
                  {heroBigAccentWord && (
                    <span className="block text-[23px] xs:text-[26px] text-[#E11D2E] dark:text-[#EF4444] uppercase">
                      {heroBigAccentWord}
                    </span>
                  )}
                </h2>

                <p className="font-semibold text-[8.5px] xs:text-[9px] text-[#374151] dark:text-slate-200 leading-tight line-clamp-1 max-w-[136px]">
                  {heroPolished?.subtitle || 'Safe • Fast • Working'}
                </p>

                {/* 3 Inline Crimson Micro-Stats */}
                <div className="flex items-center gap-2 pt-0.5">
                  <div className="flex flex-col items-center text-center leading-none gap-0.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#E11D2E] dark:text-[#EF4444]" />
                    <span className="text-[6.8px] font-extrabold text-[#111115] dark:text-slate-100 leading-[1.05]">
                      100%<br />Working
                    </span>
                  </div>
                  <span className="h-5 w-[1px] bg-slate-300/80 dark:bg-white/15" />
                  <div className="flex flex-col items-center text-center leading-none gap-0.5">
                    <Star className="w-3.5 h-3.5 text-[#E11D2E] dark:text-[#EF4444] fill-[#E11D2E] dark:fill-[#EF4444]" />
                    <span className="text-[6.8px] font-extrabold text-[#111115] dark:text-slate-100 leading-[1.05]">
                      {heroProduct ? Number(heroProduct.rating || 4.9).toFixed(1) : '4.9'}
                      <br />Rated
                    </span>
                  </div>
                  <span className="h-5 w-[1px] bg-slate-300/80 dark:bg-white/15" />
                  <div className="flex flex-col items-center text-center leading-none gap-0.5">
                    <Globe className="w-3.5 h-3.5 text-[#E11D2E] dark:text-[#EF4444]" />
                    <span className="text-[6.8px] font-extrabold text-[#111115] dark:text-slate-100 leading-[1.05]">
                      {heroProduct && heroProduct.sales_count > 0
                        ? `${heroProduct.sales_count}\nSold`
                        : 'Global'}
                    </span>
                  </div>
                </div>

                {/* Crimson GET ACCESS → Pill Button */}
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.94 }}
                  onClick={handleOpenHero}
                  className="mt-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full fk-crimson-btn font-black text-[9.5px] xs:text-[10px] tracking-[0.03em] uppercase whitespace-nowrap cursor-pointer"
                >
                  <span>{heroProduct ? 'GET ACCESS' : 'VIEW SHOP'}</span>
                  <ArrowRight className="w-3 h-3 stroke-[3]" />
                </motion.button>
              </div>

              {/* Right Column: Elevated Rounded App Frame + Diagonal VIP Corner + Price Pill */}
              <motion.button
                type="button"
                onClick={handleOpenHero}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.95 }}
                aria-label={`View ${heroPolished?.title || 'VIP Tool'}`}
                className="relative flex flex-col items-center shrink-0 gap-2 cursor-pointer"
              >
                <div className="relative w-[92px] h-[92px] xs:w-[100px] xs:h-[100px] rounded-[20px] fk-soft-card p-1.5 overflow-hidden">
                  {/* Corner Crimson VIP Ribbon */}
                  <span
                    aria-hidden="true"
                    className="absolute top-[7px] -right-[16px] z-20 rotate-45 bg-[#E11D2E] text-white text-[6.5px] font-black px-4 py-[2px] tracking-wider uppercase shadow-sm"
                  >
                    VIP
                  </span>
                  <div className="relative w-full h-full rounded-[14px] overflow-hidden bg-[#0c0e14] flex items-center justify-center">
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
                  <span className="px-4 py-1 rounded-full fk-soft-card text-[#E11D2E] dark:text-[#F87171] font-display font-black text-[12px] tabular-nums whitespace-nowrap">
                    {heroPriceLabel}
                  </span>
                )}
              </motion.button>
            </motion.div>
          </AnimatePresence>
        </motion.section>

        {/* Pagination Dots Below Hero (Active = Crimson Dot) */}
        {heroSlides.length > 1 && (
          <div className="flex items-center justify-center gap-1.5">
            {heroSlides.slice(0, 6).map((slide, idx) => {
              const active = idx === safeHeroIdx % Math.min(heroSlides.length, 6);
              return (
                <button
                  key={slide.id}
                  type="button"
                  aria-label={`Show ${slide.title}`}
                  onClick={() => goHeroSlide(idx, idx > safeHeroIdx ? 1 : -1)}
                  className={`h-[6px] rounded-full transition-all duration-200 cursor-pointer ${
                    active
                      ? 'w-[7px] bg-[#E11D2E] dark:bg-[#EF4444]'
                      : 'w-[6px] bg-slate-300 dark:bg-slate-600 hover:bg-slate-400'
                  }`}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* 4. 4-TILE CLEAN QUICK-ACTION GRID WITH CRIMSON ICONS */}
      <section className="grid grid-cols-4 gap-2">
        {[
          {
            label: 'VIP UNLOCK',
            sub: 'Get Premium Access',
            icon: Crown,
            onClick: () => onGoToCatalog('all'),
          },
          {
            label: 'LIVE STREAM',
            sub: 'Watch Live Now',
            icon: Radio,
            onClick: onOpenLiveStream,
          },
          {
            label: 'FAST WALLET',
            sub: 'Quick & Secure',
            icon: Wallet,
            onClick: onGoToWallet,
          },
        ].map((tile) => {
          const Icon = tile.icon;
          return (
            <motion.button
              key={tile.label}
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.94 }}
              onClick={tile.onClick}
              className="rounded-[16px] fk-soft-card py-2.5 px-1 flex flex-col items-center justify-between gap-1 text-center cursor-pointer min-w-0"
            >
              <Icon className="w-6 h-6 text-[#E11D2E] dark:text-[#EF4444] stroke-[2]" />
              <div className="space-y-0.5 min-w-0 w-full">
                <span className="block text-[7.8px] xs:text-[8.5px] font-black text-[#111115] dark:text-[#F8FAFC] uppercase leading-tight whitespace-nowrap truncate">
                  {tile.label}
                </span>
                <span className="block text-[6px] xs:text-[6.5px] font-medium text-[#64748B] dark:text-[#94A3B8] leading-tight whitespace-nowrap truncate">
                  {tile.sub}
                </span>
              </div>
              <span className="w-5 h-5 rounded-full fk-buy-soft-btn text-[#E11D2E] dark:text-[#EF4444] flex items-center justify-center mt-0.5">
                <ArrowRight className="w-3 h-3 stroke-[2.6]" />
              </span>
            </motion.button>
          );
        })}

        {ownerContactReady ? (
          <motion.a
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.94 }}
            href={formatOwnerWhatsAppHref(settings.owner_contact_number)}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-[16px] fk-soft-card py-2.5 px-1 flex flex-col items-center justify-between gap-1 text-center cursor-pointer min-w-0"
          >
            <Headphones className="w-6 h-6 text-[#E11D2E] dark:text-[#EF4444] stroke-[2]" />
            <div className="space-y-0.5 min-w-0 w-full">
              <span className="block text-[7.5px] xs:text-[8.2px] font-black text-[#111115] dark:text-[#F8FAFC] uppercase leading-tight whitespace-nowrap truncate">
                SUPPORT 24/7
              </span>
              <span className="block text-[6px] xs:text-[6.5px] font-medium text-[#64748B] dark:text-[#94A3B8] leading-tight whitespace-nowrap truncate">
                We&apos;re Online
              </span>
            </div>
            <span className="w-5 h-5 rounded-full fk-buy-soft-btn text-[#E11D2E] dark:text-[#EF4444] flex items-center justify-center mt-0.5">
              <ArrowRight className="w-3 h-3 stroke-[2.6]" />
            </span>
          </motion.a>
        ) : (
          <motion.button
            type="button"
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.94 }}
            onClick={onGoToChat}
            className="rounded-[16px] fk-soft-card py-2.5 px-1 flex flex-col items-center justify-between gap-1 text-center cursor-pointer min-w-0"
          >
            <Headphones className="w-6 h-6 text-[#E11D2E] dark:text-[#EF4444] stroke-[2]" />
            <div className="space-y-0.5 min-w-0 w-full">
              <span className="block text-[7.5px] xs:text-[8.2px] font-black text-[#111115] dark:text-[#F8FAFC] uppercase leading-tight whitespace-nowrap truncate">
                SUPPORT 24/7
              </span>
              <span className="block text-[6px] xs:text-[6.5px] font-medium text-[#64748B] dark:text-[#94A3B8] leading-tight whitespace-nowrap truncate">
                We&apos;re Online
              </span>
            </div>
            <span className="w-5 h-5 rounded-full fk-buy-soft-btn text-[#E11D2E] dark:text-[#EF4444] flex items-center justify-center mt-0.5">
              <ArrowRight className="w-3 h-3 stroke-[2.6]" />
            </span>
          </motion.button>
        )}
      </section>

      {/* 5. CATEGORY FILTER BAR (ACTIVE = SOLID CRIMSON PILL + WHITE COUNT) */}
      <section className="fk-rep-filter-bar rounded-full px-1.5 py-1 flex items-center gap-1">
        <div
          ref={filterScrollRef}
          className="flex-1 flex items-center overflow-x-auto no-scrollbar gap-1"
        >
          <button
            type="button"
            onClick={() => setActiveCategory('all')}
            className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              activeCategory === 'all'
                ? 'fk-crimson-btn text-white'
                : 'text-[#18181B] dark:text-slate-200 hover:text-[#E11D2E]'
            }`}
          >
            <span>All Tools</span>
            <span
              className={`min-w-[18px] h-[18px] px-1 rounded-full text-[8.5px] font-black flex items-center justify-center tabular-nums ${
                activeCategory === 'all'
                  ? 'bg-white text-[#E11D2E]'
                  : 'bg-slate-200 dark:bg-white/15 text-slate-800 dark:text-white'
              }`}
            >
              {products.length}
            </span>
          </button>

          {categories.map((cat) => {
            const isActive = activeCategory === cat.slug;
            const slugLow = `${cat.slug} ${cat.name}`.toLowerCase();
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.slug)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  isActive
                    ? 'fk-crimson-btn text-white'
                    : 'text-[#18181B] dark:text-slate-200 hover:text-[#E11D2E]'
                }`}
              >
                {slugLow.includes('apk') || slugLow.includes('premium') ? (
                  <Gem className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{cat.name}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleScrollFiltersRight}
          aria-label="More categories"
          className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-[#18181B] dark:text-slate-200 hover:text-[#E11D2E] cursor-pointer"
        >
          <ChevronRight className="w-4 h-4 stroke-[2.6]" />
        </button>
      </section>

      {/* 6. FEATURED VIP TOOLS HEADER + 3-COLUMN CLEAN PRODUCT GRID */}
      <section className="space-y-2.5 pt-0.5">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <h3 className="font-display font-black text-[12px] xs:text-[13px] tracking-[0.03em] uppercase text-[#111115] dark:text-[#F8FAFC] flex items-center gap-1.5">
            <Star className="w-4 h-4 text-[#E11D2E] dark:text-[#EF4444] fill-[#E11D2E] dark:fill-[#EF4444] shrink-0" />
            <span className="whitespace-nowrap">
              {activeCategory === 'all'
                ? 'FEATURED VIP TOOLS'
                : (categories.find((c) => c.slug === activeCategory)?.name || activeCategory).toUpperCase()}
            </span>
          </h3>

          <button
            type="button"
            onClick={() => onGoToCatalog(activeCategory)}
            className="text-[#E11D2E] dark:text-[#F87171] hover:opacity-80 text-[10.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>View All</span>
            <ArrowRight className="w-3.5 h-3.5 stroke-[2.6]" />
          </button>
        </div>

        <AnimatePresence mode="wait">
          {visibleProducts.length === 0 ? (
            <motion.div
              key={`empty-${activeCategory}-${searchQuery}`}
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              className="fk-soft-card rounded-2xl p-6 text-center text-xs text-slate-600 dark:text-slate-300 space-y-2"
            >
              <p>No tools match your search right now.</p>
              {(activeCategory !== 'all' || searchQuery) && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveCategory('all');
                    setSearchQuery('');
                  }}
                  className="px-3.5 py-1.5 rounded-full fk-crimson-btn text-[10px] font-black uppercase cursor-pointer"
                >
                  Show All Tools
                </button>
              )}
            </motion.div>
          ) : (
            <motion.div
              key={`grid-${activeCategory}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-3 gap-2 items-stretch"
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

      {/* 7. EXCLUSIVE VIP ACCESS BANNER CARD (Admin Editable, Seamless Light & Dark) */}
      {settings.promo_banner_enabled !== false && (
        <section className="relative overflow-hidden rounded-[20px] fk-soft-card px-3 py-3.5 flex items-center justify-between gap-2.5">
          {/* Soft ambient glows behind assets (no clunky rounded boxes) */}
          <div
            aria-hidden="true"
            className="pointer-events-none hidden dark:block absolute -left-4 inset-y-0 w-28 bg-[radial-gradient(circle_at_center,rgba(239,68,68,0.16)_0%,rgba(255,255,255,0.06)_48%,transparent_76%)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none hidden dark:block absolute -right-4 inset-y-0 w-36 bg-[radial-gradient(circle_at_center,rgba(239,68,68,0.18)_0%,rgba(255,255,255,0.07)_50%,transparent_78%)]"
          />

          <div className="relative z-10 shrink-0 w-[64px] xs:w-[72px] h-[68px] flex items-center justify-center">
            <ResolvedImage
              src={(settings.promo_banner_left_img || '').trim() || OFFER_VAULT_IMG_URL}
              alt={settings.promo_banner_title || 'Secure VIP Vault'}
              className="w-full h-full object-contain drop-shadow-[0_6px_12px_rgba(15,23,42,0.18)] dark:drop-shadow-[0_8px_16px_rgba(0,0,0,0.85)]"
            />
          </div>

          <div className="relative z-10 flex-1 min-w-0 space-y-1 text-left">
            <span className="block text-[7.5px] font-extrabold tracking-[0.06em] uppercase text-[#E11D2E] dark:text-[#F87171]">
              {settings.promo_banner_eyebrow || 'EXCLUSIVE ACCESS'}
            </span>
            <h4 className="font-display font-black text-[13.5px] xs:text-[15px] leading-[1.06] text-[#111115] dark:text-white uppercase">
              {settings.promo_banner_title || 'VIP TOOL BUNDLE'}
            </h4>
            <p className="text-[8.5px] text-[#475569] dark:text-slate-300 leading-tight line-clamp-2">
              {settings.promo_banner_subtitle || 'Instant Delivery On VIP Tools'}
            </p>
            <button
              type="button"
              onClick={() => onGoToCatalog(settings.promo_banner_category || 'all')}
              className="mt-1 inline-flex items-center gap-1 px-3 py-1.5 rounded-full fk-crimson-btn text-[8.5px] font-black uppercase tracking-[0.03em] cursor-pointer"
            >
              <span>{settings.promo_banner_cta || 'ORDER NOW'}</span>
              <ArrowRight className="w-3 h-3 stroke-[2.8]" />
            </button>
          </div>

          <div className="relative z-10 shrink-0 w-[90px] xs:w-[104px] h-[68px] flex items-center justify-center">
            <ResolvedImage
              src={(settings.promo_banner_right_img || '').trim() || OFFER_BOXES_IMG_URL}
              alt={settings.promo_banner_title || 'VIP Tools and Premium Access Boxes'}
              className="w-full h-full object-contain drop-shadow-[0_8px_14px_rgba(15,23,42,0.2)] dark:drop-shadow-[0_8px_18px_rgba(0,0,0,0.85)]"
            />
          </div>
        </section>
      )}

      {/* 8. 4-COLUMN TRUST FEATURE STRIP */}
      <section className="grid grid-cols-4 gap-1.5 pt-0.5">
        {[
          { icon: ShieldCheck, title: '100% Working', sub: 'Tested & Trusted' },
          { icon: Zap, title: 'Instant Access', sub: 'No Wait Time' },
          { icon: Lock, title: 'Secure Payment', sub: '100% Protected' },
          { icon: Headphones, title: '24/7 Support', sub: 'Always Online' },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="rounded-[12px] fk-soft-card px-1.5 py-2 flex flex-col items-center text-center gap-0.5 min-w-0"
            >
              <Icon className="w-4 h-4 text-[#E11D2E] dark:text-[#EF4444] shrink-0" />
              <span className="block w-full text-[7px] xs:text-[7.5px] font-black text-[#111115] dark:text-white leading-tight truncate">
                {item.title}
              </span>
              <span className="block w-full text-[5.8px] xs:text-[6.2px] font-medium text-[#64748B] dark:text-slate-300 leading-tight truncate">
                {item.sub}
              </span>
            </div>
          );
        })}
      </section>
    </div>
  );
};
