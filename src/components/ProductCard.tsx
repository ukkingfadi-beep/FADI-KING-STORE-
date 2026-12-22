import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Check, Lock, PlayCircle } from 'lucide-react';
import type { Product, SiteSettings } from '../types';
import { formatPriceDisplay } from '../lib/api';
import { ResolvedImage, ResolvedVideo } from './ResolvedMedia';
import { getPolishedProductView } from '../lib/productPolish';
import {
  getToolIconKind,
  hasValidCustomImageUrl,
  ToolEmblemSvg,
  type ToolIconKind,
} from './ToolIcons';

interface ProductCardProps {
  product: Product;
  settings: SiteSettings;
  isOwned: boolean;
  onSelect: (product: Product) => void;
  index?: number;
}

const REPLICA_FRAME_CYCLE = [
  'fk-rep-card-crimson',
  'fk-rep-card-gold-blue',
  'fk-rep-card-violet',
  'fk-rep-card-cyan',
] as const;

const REPLICA_RIBBON_CYCLE = [
  { cls: 'bg-gradient-to-r from-[#DC2626] via-[#F43F5E] to-[#BE123C] text-white', icon: '🔥', label: 'HOT' },
  { cls: 'bg-gradient-to-r from-[#FEF08A] via-[#FACC15] to-[#EAB308] text-[#1A0F02]', icon: '★', label: 'NEW' },
  { cls: 'bg-gradient-to-r from-[#C026D3] via-[#A855F7] to-[#7C3AED] text-white', icon: '★', label: 'VIP' },
  { cls: 'bg-gradient-to-r from-[#0284C7] via-[#06B6D4] to-[#0E7490] text-white', icon: '⚡', label: 'PRO' },
] as const;

function getCardFrameForTool(kind: ToolIconKind, index: number) {
  switch (kind) {
    case 'ban_report':
      return { frameClass: 'fk-rep-card-crimson', ribbonIdx: 0 };
    case 'vpn_shield':
    case 'sim_lookup':
      return { frameClass: 'fk-rep-card-gold-blue', ribbonIdx: 1 };
    case 'mobile_lock':
    case 'video_download':
      return { frameClass: 'fk-rep-card-violet', ribbonIdx: 2 };
    case 'unban_lock':
    case 'data_recovery':
    case 'network_proxy':
    case 'osint_radar':
      return { frameClass: 'fk-rep-card-cyan', ribbonIdx: 3 };
    default:
      return {
        frameClass: REPLICA_FRAME_CYCLE[index % REPLICA_FRAME_CYCLE.length],
        ribbonIdx: index % REPLICA_RIBBON_CYCLE.length,
      };
  }
}

/* Crisp SVG golden laurel wreath wrapping circular card icons on crimson/gold cards */
const GoldLaurelSvg: React.FC = () => (
  <svg
    viewBox="0 0 88 88"
    fill="none"
    aria-hidden="true"
    className="pointer-events-none absolute -inset-2 w-[calc(100%+16px)] h-[calc(100%+16px)] drop-shadow-[0_0_6px_rgba(250,204,21,0.55)]"
  >
    <defs>
      <linearGradient id="laurelGold" x1="12" y1="18" x2="76" y2="76" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFFBEB" />
        <stop offset="48%" stopColor="#FACC15" />
        <stop offset="100%" stopColor="#B45309" />
      </linearGradient>
    </defs>
    {/* Left Branch */}
    <path d="M22 28 C12 42, 14 62, 34 74" stroke="url(#laurelGold)" strokeWidth="2" strokeLinecap="round" />
    <ellipse cx="15" cy="36" rx="4.2" ry="2.2" transform="rotate(-48 15 36)" fill="url(#laurelGold)" />
    <ellipse cx="12.5" cy="46" rx="4.2" ry="2.2" transform="rotate(-24 12.5 46)" fill="url(#laurelGold)" />
    <ellipse cx="14.5" cy="56" rx="4.2" ry="2.2" transform="rotate(6 14.5 56)" fill="url(#laurelGold)" />
    <ellipse cx="20" cy="65" rx="4.2" ry="2.2" transform="rotate(28 20 65)" fill="url(#laurelGold)" />
    <ellipse cx="29" cy="72" rx="4.2" ry="2.2" transform="rotate(42 29 72)" fill="url(#laurelGold)" />
    {/* Right Branch */}
    <path d="M66 28 C76 42, 74 62, 54 74" stroke="url(#laurelGold)" strokeWidth="2" strokeLinecap="round" />
    <ellipse cx="73" cy="36" rx="4.2" ry="2.2" transform="rotate(48 73 36)" fill="url(#laurelGold)" />
    <ellipse cx="75.5" cy="46" rx="4.2" ry="2.2" transform="rotate(24 75.5 46)" fill="url(#laurelGold)" />
    <ellipse cx="73.5" cy="56" rx="4.2" ry="2.2" transform="rotate(-6 73.5 56)" fill="url(#laurelGold)" />
    <ellipse cx="68" cy="65" rx="4.2" ry="2.2" transform="rotate(-28 68 65)" fill="url(#laurelGold)" />
    <ellipse cx="59" cy="72" rx="4.2" ry="2.2" transform="rotate(-42 59 72)" fill="url(#laurelGold)" />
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

  const { frameClass, ribbonIdx } = getCardFrameForTool(iconKind, index);
  const ribbonStyle = REPLICA_RIBBON_CYCLE[ribbonIdx];
  const rawBadge = (product.badge || '').trim().toUpperCase();
  const ribbonText = rawBadge || ribbonStyle.label;
  const showLaurel = ribbonIdx === 0 || ribbonIdx === 2;

  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.04 }}
      transition={{
        duration: 0.22,
        ease: [0.16, 1, 0.3, 1],
        delay: Math.min((index % 4) * 0.03, 0.09),
      }}
      whileTap={{ scale: 0.96 }}
      onClick={() => onSelect(product)}
      className={`group relative h-full min-h-[164px] min-w-0 rounded-[18px] ${frameClass} pt-6 pb-2 px-2 overflow-hidden flex flex-col justify-between cursor-pointer transform-gpu transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 [contain:layout_paint]`}
    >
      {/* Angled Top-Left Pill Ribbon matching 8K neon screenshot */}
      <div
        className={`absolute top-0 left-0 px-2.5 py-[3.5px] rounded-br-[14px] ${ribbonStyle.cls} flex items-center gap-1 shadow-[0_3px_10px_rgba(0,0,0,0.72)] z-20`}
      >
        <span className="text-[9px] leading-none">{ribbonStyle.icon}</span>
        <span className="text-[8.5px] font-black tracking-[0.04em] uppercase whitespace-nowrap max-w-[92px] truncate">
          {ribbonText}
        </span>
      </div>

      {/* Tiny key / video badge on top-right when applicable */}
      {(product.media_type === 'video' || product.purchase_mode === 'password') && (
        <div className="absolute top-1.5 right-1.5 z-20 flex items-center gap-1">
          {product.media_type === 'video' && (
            <span className="p-0.5 rounded-full bg-black/85 border border-fuchsia-400/60 text-fuchsia-200 flex items-center">
              <PlayCircle className="w-2.5 h-2.5" />
            </span>
          )}
          {product.purchase_mode === 'password' && (
            <span
              title="Key Required"
              className="px-1.5 py-0.5 rounded-full bg-black/85 border border-[#FACC15]/70 text-[#FEF08A] text-[7px] font-black flex items-center gap-0.5"
            >
              <Lock className="w-2 h-2" />
              KEY
            </span>
          )}
        </div>
      )}

      {/* Main Content: Real Uploaded Photo / Emblem Left + Crisp Title & Subtitle Right */}
      <div className="relative z-10 flex items-center gap-2.5 flex-1 min-w-0 py-0.5">
        <div className="relative w-[60px] h-[60px] xs:w-[64px] xs:h-[64px] aspect-square shrink-0 transition-transform duration-150 group-hover:scale-105">
          {showLaurel && <GoldLaurelSvg />}
          <div
            className={`relative w-full h-full rounded-full p-[2.2px] shadow-[0_4px_14px_rgba(0,0,0,0.88)] overflow-hidden ${
              showLaurel
                ? 'bg-gradient-to-br from-[#FFFBEB] via-[#FACC15] to-[#B45309]'
                : 'bg-gradient-to-br from-[#67E8F9] via-[#FACC15] to-[#0284C7] shadow-[0_0_16px_rgba(34,211,238,0.45)]'
            }`}
          >
            <div className="w-full h-full rounded-full overflow-hidden bg-[#060914] flex items-center justify-center">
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
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <ResolvedImage
                    src={rawImageUrl}
                    alt={polished.title}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    className="w-full h-full object-cover object-center"
                  />
                )
              ) : (
                <div className="w-full h-full p-0.5 flex items-center justify-center">
                  <ToolEmblemSvg kind={iconKind} className="w-full h-full" />
                </div>
              )}
            </div>
          </div>
          {hasRealPhoto && (
            <div
              aria-hidden="true"
              className="absolute -bottom-0.5 -right-0.5 w-5.5 h-5.5 rounded-full bg-[#060812] border border-[#FACC15]/85 p-[2px] shadow-[0_2px_6px_rgba(0,0,0,0.9)] z-10"
            >
              <ToolEmblemSvg kind={iconKind} className="w-full h-full" />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <h3 className="font-display font-black text-[10.5px] xs:text-[11.5px] leading-[1.08] tracking-[0.01em] text-white uppercase line-clamp-2 drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
            {polished.title}
          </h3>
          <p className="text-[7.5px] xs:text-[8.2px] text-white/85 leading-[1.2] line-clamp-2">
            {polished.subtitle}
          </p>
        </div>
      </div>

      {/* Bottom Sleek Dark Rounded Price + Glowing Molten-Gold BUY NOW → Bar */}
      <div className="relative z-10 mt-2 rounded-full fk-rep-card-price-bar pl-3 pr-0.5 py-0.5 flex items-center justify-between gap-1">
        <span className="font-display font-black text-[11px] xs:text-[12px] text-[#FDE047] tabular-nums whitespace-nowrap drop-shadow-[0_0_8px_rgba(250,204,21,0.4)]">
          {priceDisplay.primary}
        </span>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelect(product);
          }}
          className={`relative inline-flex items-center gap-0.5 px-2.5 py-[5px] rounded-full font-black text-[8px] xs:text-[8.5px] tracking-[0.02em] uppercase whitespace-nowrap cursor-pointer shrink-0 transform-gpu transition-[transform,filter] duration-150 hover:brightness-110 active:scale-92 ${
            isOwned
              ? 'bg-gradient-to-b from-[#6EE7B7] via-[#10B981] to-[#047857] border border-[#D1FAE5] text-[#052E16] shadow-[0_0_12px_rgba(16,185,129,0.55)]'
              : 'fk-rep-buy-gold'
          }`}
        >
          {isOwned ? (
            <>
              <Check className="w-2.5 h-2.5 stroke-[3] shrink-0" />
              <span>VAULT</span>
            </>
          ) : (
            <>
              <span>BUY NOW</span>
              <ArrowRight className="w-2.5 h-2.5 stroke-[3] shrink-0" />
            </>
          )}
        </button>
      </div>
    </motion.article>
  );
};

export const ProductCard = React.memo(ProductCardComponent);
