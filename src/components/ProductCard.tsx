import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  Crown,
  Flame,
  Lock,
  PlayCircle,
  ShoppingCart,
  Star,
  Zap,
} from 'lucide-react';
import type { Product, SiteSettings } from '../types';
import { formatPriceDisplay } from '../lib/api';
import { ResolvedImage, ResolvedVideo } from './ResolvedMedia';
import { getPolishedProductView } from '../lib/productPolish';
import {
  getToolIconKind,
  hasValidCustomImageUrl,
  ToolEmblemSvg,
} from './ToolIcons';

interface ProductCardProps {
  product: Product;
  settings: SiteSettings;
  isOwned: boolean;
  onSelect: (product: Product) => void;
  index?: number;
}

type NeonThemeKey = 'blue' | 'purple' | 'green';

const THEME_CONFIG: Record<
  NeonThemeKey,
  {
    cardClass: string;
    innerFrameClass: string;
    ribbonBg: string;
    ribbonBorder: string;
    ribbonDefaultLabel: string;
    btnClass: string;
    glowColor: string;
  }
> = {
  blue: {
    cardClass: 'fk-neon3-card-blue',
    innerFrameClass: 'border-[#38bdf8]/65 shadow-[inset_0_0_16px_rgba(0,180,255,0.22)]',
    ribbonBg: 'from-[#0284c7] via-[#0ea5e9] to-[#0369a1]',
    ribbonBorder: 'border-[#7dd3fc]/80',
    ribbonDefaultLabel: 'Best Seller',
    btnClass: 'fk-neon3-btn-blue',
    glowColor: 'rgba(14,165,233,0.45)',
  },
  purple: {
    cardClass: 'fk-neon3-card-purple',
    innerFrameClass: 'border-[#c084fc]/65 shadow-[inset_0_0_16px_rgba(168,85,247,0.25)]',
    ribbonBg: 'from-[#9333ea] via-[#a855f7] to-[#6b21a8]',
    ribbonBorder: 'border-[#e9d5ff]/80',
    ribbonDefaultLabel: 'Trending',
    btnClass: 'fk-neon3-btn-purple',
    glowColor: 'rgba(168,85,247,0.48)',
  },
  green: {
    cardClass: 'fk-neon3-card-green',
    innerFrameClass: 'border-[#4ade80]/65 shadow-[inset_0_0_16px_rgba(34,197,94,0.24)]',
    ribbonBg: 'from-[#16a34a] via-[#22c55e] to-[#15803d]',
    ribbonBorder: 'border-[#bbf7d0]/80',
    ribbonDefaultLabel: 'Super Fast',
    btnClass: 'fk-neon3-btn-green',
    glowColor: 'rgba(34,197,94,0.45)',
  },
};

const THEME_CYCLE: NeonThemeKey[] = ['blue', 'purple', 'green'];

const ScallopBadgeSvg: React.FC<{ color?: string }> = ({ color = '#dc2626' }) => (
  <svg viewBox="0 0 40 40" className="absolute inset-0 w-full h-full drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]" aria-hidden="true">
    <path
      d="M20 1.5l3.1 2.7 4.1-.4 1.8 3.7 3.9 1.3.2 4.1 3.1 2.7-1.5 3.9 1.5 3.9-3.1 2.7-.2 4.1-3.9 1.3-1.8 3.7-4.1-.4-3.1 2.7-3.1-2.7-4.1.4-1.8-3.7-3.9-1.3-.2-4.1-3.1-2.7 1.5-3.9-1.5-3.9 3.1-2.7.2-4.1 3.9-1.3 1.8-3.7 4.1.4z"
      fill={color}
      stroke="#fca5a5"
      strokeWidth="0.9"
    />
  </svg>
);

const ProductCardComponent: React.FC<ProductCardProps> = ({
  product,
  settings,
  isOwned,
  onSelect,
  index = 0,
}) => {
  const [imgError, setImgError] = useState(false);
  const rawImageUrl = (product.image_url || '').trim();

  useEffect(() => {
    setImgError(false);
  }, [rawImageUrl]);

  const polished = getPolishedProductView(product);
  const priceDisplay = formatPriceDisplay(product.price, settings, product.price_pkr);
  const iconKind = getToolIconKind(product);
  const hasRealPhoto = hasValidCustomImageUrl(rawImageUrl) && !imgError;

  const themeKey = THEME_CYCLE[index % THEME_CYCLE.length];
  const theme = THEME_CONFIG[themeKey];

  const badgeText = (product.badge || '').trim();
  const ribbonLabel =
    badgeText && badgeText.length <= 11 ? badgeText : theme.ribbonDefaultLabel;

  const ratingVal = Number(product.rating || 0);
  const hasShortBadge = badgeText && badgeText.length <= 4;

  const renderRibbonIcon = () => {
    if (themeKey === 'blue') {
      return <Crown className="w-2.5 h-2.5 xs:w-3 xs:h-3 text-[#fde047] fill-[#facc15] shrink-0" />;
    }
    if (themeKey === 'purple') {
      return <Flame className="w-2.5 h-2.5 xs:w-3 xs:h-3 text-[#fb923c] fill-[#f97316] shrink-0" />;
    }
    return <Zap className="w-2.5 h-2.5 xs:w-3 xs:h-3 text-[#fde047] fill-[#facc15] shrink-0" />;
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.04 }}
      transition={{
        duration: 0.22,
        ease: [0.16, 1, 0.3, 1],
        delay: Math.min((index % 3) * 0.04, 0.1),
      }}
      whileTap={{ scale: 0.95 }}
      onClick={() => onSelect(product)}
      className={`group relative h-full min-w-0 rounded-[18px] ${theme.cardClass} p-[3px] flex flex-col cursor-pointer transform-gpu transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 [contain:layout_paint]`}
    >
      {/* Inner Double-Border Neon Glass Frame */}
      <div
        className={`relative flex-1 rounded-[15px] border ${theme.innerFrameClass} bg-black/20 overflow-hidden flex flex-col justify-between pt-6 pb-2 px-1.5`}
      >
        {/* Soft Diagonal Energy Streak behind Artwork */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-6 top-2 h-24 rotate-[-16deg] opacity-30 blur-md"
          style={{
            background: `linear-gradient(90deg, transparent 0%, ${theme.glowColor} 50%, transparent 100%)`,
          }}
        />

        {/* Slanted Glossy Top-Left Ribbon Tab matching screenshot */}
        <div
          className={`absolute top-0 left-0 z-20 inline-flex items-center gap-1 pl-2 pr-3 py-[3px] rounded-br-[12px] bg-gradient-to-r ${theme.ribbonBg} border-b border-r ${theme.ribbonBorder} shadow-[0_3px_10px_rgba(0,0,0,0.65)] max-w-[92%]`}
        >
          {renderRibbonIcon()}
          <span className="text-[7.2px] xs:text-[8px] font-black tracking-[0.01em] text-white whitespace-nowrap truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
            {ribbonLabel}
          </span>
        </div>

        {/* Optional compact key / video indicator tucked neatly on top-right */}
        {(product.media_type === 'video' || product.purchase_mode === 'password') && (
          <div className="absolute top-1.5 right-1.5 z-20 flex items-center gap-0.5">
            {product.media_type === 'video' && (
              <span className="p-0.5 rounded-full bg-black/80 border border-white/30 text-white flex items-center">
                <PlayCircle className="w-2.5 h-2.5" />
              </span>
            )}
            {product.purchase_mode === 'password' && (
              <span
                title="Key Required"
                className="p-0.5 rounded-full bg-black/85 border border-[#FACC15]/80 text-[#FEF08A] flex items-center"
              >
                <Lock className="w-2.5 h-2.5" />
              </span>
            )}
          </div>
        )}

        {/* Center Real Product Photo Stage — Full View & Uncropped */}
        <div className="relative z-10 w-full flex-1 flex flex-col items-center">
          <div className="relative w-full h-[76px] xs:h-[86px] rounded-[11px] overflow-hidden bg-[#040714]/70 border border-white/12 flex items-center justify-center">
            {hasRealPhoto ? (
              product.media_type === 'video' ? (
                <ResolvedVideo
                  src={rawImageUrl}
                  muted
                  loop
                  autoPlay
                  playsInline
                  preload="metadata"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.06]"
                />
              ) : (
                <>
                  {/* Subtle blurred fill so every uploaded aspect ratio looks full-bleed */}
                  <ResolvedImage
                    src={rawImageUrl}
                    alt=""
                    aria-hidden="true"
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center blur-[7px] scale-115 opacity-45"
                  />
                  {/* Crisp uncropped real photo foreground */}
                  <ResolvedImage
                    src={rawImageUrl}
                    alt={polished.title}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    className="relative z-[1] w-full h-full object-contain object-center transition-transform duration-300 group-hover:scale-[1.06]"
                  />
                </>
              )
            ) : (
              <div className="w-full h-full p-2 flex items-center justify-center">
                <ToolEmblemSvg kind={iconKind} className="w-full h-full" />
              </div>
            )}
          </div>

          {/* Centered Bold White Title & Crisp Subtitle */}
          <div className="w-full text-center mt-1.5 space-y-0.5 px-0.5">
            <h3 className="font-display font-black text-[10px] xs:text-[11px] leading-[1.12] tracking-[-0.01em] text-white line-clamp-2 drop-shadow-[0_2px_6px_rgba(0,0,0,0.92)]">
              {polished.title}
            </h3>
            <p className="text-[7px] xs:text-[7.5px] font-medium text-white/85 leading-[1.18] line-clamp-2">
              {polished.subtitle}
            </p>
          </div>
        </div>

        {/* Bottom Price Strip + Real Red Scalloped Badge + Matching Glowing Buy Now Pill */}
        <div className="relative z-10 mt-2 space-y-1.5">
          <div className="relative flex items-center justify-between gap-1 rounded-[9px] bg-black/48 border border-white/10 px-1.5 py-1 min-h-[28px]">
            <span className="font-display font-black text-[11px] xs:text-[12.5px] leading-none text-[#FDE047] tabular-nums whitespace-nowrap drop-shadow-[0_0_8px_rgba(250,204,21,0.45)]">
              {priceDisplay.primary}
            </span>

            {/* Red Scalloped Badge showing real badge or real rating (never fake discounts) */}
            {(hasShortBadge || ratingVal > 0) && (
              <div className="relative w-[27px] h-[27px] shrink-0 flex items-center justify-center">
                <ScallopBadgeSvg color="#dc2626" />
                <span className="relative z-10 text-[6.5px] font-black text-white leading-[1] text-center uppercase flex flex-col items-center">
                  {hasShortBadge ? (
                    badgeText
                  ) : (
                    <>
                      <Star className="w-2 h-2 fill-[#fde047] text-[#fde047]" />
                      <span>{ratingVal.toFixed(1)}</span>
                    </>
                  )}
                </span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(product);
            }}
            className={`relative w-full inline-flex items-center justify-center gap-1 py-[6px] px-1 rounded-full font-black text-[8px] xs:text-[9px] leading-none tracking-[0.01em] text-white whitespace-nowrap cursor-pointer transform-gpu transition-[transform,filter] duration-150 hover:brightness-110 active:scale-92 ${
              isOwned ? 'fk-neon3-btn-owned' : theme.btnClass
            }`}
          >
            {isOwned ? (
              <>
                <Check className="w-2.5 h-2.5 stroke-[3] shrink-0" />
                <span>In Vault</span>
              </>
            ) : (
              <>
                <ShoppingCart className="w-2.5 h-2.5 xs:w-3 xs:h-3 stroke-[2.5] shrink-0" />
                <span>Buy Now</span>
                <ArrowRight className="w-2.5 h-2.5 stroke-[3] shrink-0" />
              </>
            )}
          </button>
        </div>
      </div>
    </motion.article>
  );
};

export const ProductCard = React.memo(ProductCardComponent);
