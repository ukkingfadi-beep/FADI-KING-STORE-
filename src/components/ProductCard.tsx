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
  {
    cls: 'bg-gradient-to-r from-[#E11D48] via-[#FF3355] to-[#BE123C] text-white',
    waveColor: '#FB7185',
    badgeRim: 'border-[#FB7185]/75',
    photoRim: 'from-[#FDA4AF]/75 via-[#F43F5E]/40 to-white/25',
    icon: '🔥',
    label: 'VIP',
  },
  {
    cls: 'bg-gradient-to-r from-[#FEF08A] via-[#FACC15] to-[#EAB308] text-[#140D02]',
    waveColor: '#38BDF8',
    badgeRim: 'border-[#38BDF8]/80',
    photoRim: 'from-[#BAE6FD]/80 via-[#38BDF8]/45 to-white/25',
    icon: '★',
    label: 'NEW',
  },
  {
    cls: 'bg-gradient-to-r from-[#C026D3] via-[#A855F7] to-[#7C3AED] text-white',
    waveColor: '#E879F9',
    badgeRim: 'border-[#E879F9]/80',
    photoRim: 'from-[#F5D0FE]/80 via-[#C084FC]/45 to-white/25',
    icon: '★',
    label: 'PRO',
  },
  {
    cls: 'bg-gradient-to-r from-[#FB923C] via-[#FACC15] to-[#EA580C] text-[#180E02]',
    waveColor: '#FDE047',
    badgeRim: 'border-[#FDE047]/80',
    photoRim: 'from-[#FEF08A]/80 via-[#F59E0B]/45 to-white/25',
    icon: '⚡',
    label: 'HOT',
  },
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

const SilkWaveStreakSvg: React.FC<{ color: string; flip?: boolean }> = ({ color, flip }) => (
  <svg
    viewBox="0 0 220 150"
    fill="none"
    preserveAspectRatio="none"
    aria-hidden="true"
    className={`pointer-events-none absolute inset-0 w-full h-full opacity-55 ${
      flip ? '-scale-x-100' : ''
    }`}
  >
    <path
      d="M-12 96 C 48 64, 96 118, 178 134 C 202 138, 224 130, 236 122"
      stroke={color}
      strokeOpacity="0.45"
      strokeWidth="2.5"
      strokeLinecap="round"
    />
    <path
      d="M-16 112 C 42 78, 118 126, 234 92"
      stroke={color}
      strokeOpacity="0.22"
      strokeWidth="12"
      strokeLinecap="round"
    />
    <path
      d="M90 -8 C 138 36, 178 24, 234 52"
      stroke={color}
      strokeOpacity="0.24"
      strokeWidth="1.8"
      strokeLinecap="round"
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

  const { frameClass, ribbonIdx } = getCardFrameForTool(iconKind, index);
  const styleCfg = REPLICA_RIBBON_CYCLE[ribbonIdx];
  const rawBadge = (product.badge || '').trim().toUpperCase();
  const ribbonText = rawBadge || styleCfg.label;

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
      className={`group relative h-full min-h-[158px] min-w-0 rounded-[18px] ${frameClass} pt-7 pb-2.5 px-2.5 overflow-hidden flex flex-col justify-between cursor-pointer transform-gpu transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 [contain:layout_paint]`}
    >
      {/* Flowing Neon Silk Ribbon Highlight (zero blur filter cost!) */}
      <SilkWaveStreakSvg color={styleCfg.waveColor} flip={ribbonIdx % 2 === 1} />

      {/* Top-Left Smooth Curved Tab Ribbon (matching VIP / NEW tab) */}
      <div
        className={`absolute top-0 left-0 px-3 py-[4px] rounded-tl-[16px] rounded-br-[18px] ${styleCfg.cls} flex items-center gap-1 shadow-[0_3px_12px_rgba(0,0,0,0.65)] z-20`}
      >
        <span className="text-[9.5px] leading-none">{styleCfg.icon}</span>
        <span className="text-[9px] font-black tracking-[0.04em] uppercase whitespace-nowrap max-w-[92px] truncate">
          {ribbonText}
        </span>
      </div>

      {/* Tiny key / video badge on top-right when applicable */}
      {(product.media_type === 'video' || product.purchase_mode === 'password') && (
        <div className="absolute top-1.5 right-1.5 z-20 flex items-center gap-1">
          {product.media_type === 'video' && (
            <span className="p-0.5 rounded-full bg-black/75 border border-white/25 text-white flex items-center">
              <PlayCircle className="w-2.5 h-2.5" />
            </span>
          )}
          {product.purchase_mode === 'password' && (
            <span
              title="Key Required"
              className="px-1.5 py-0.5 rounded-full bg-black/80 border border-[#FACC15]/70 text-[#FEF08A] text-[7px] font-black flex items-center gap-0.5"
            >
              <Lock className="w-2 h-2" />
              KEY
            </span>
          )}
        </div>
      )}

      {/* Middle Row: Crisp Floating Rounded-Square Real Photo Left + Bold White Title & Subtitle Right */}
      <div className="relative z-10 flex items-center gap-2.5 flex-1 min-w-0 py-0.5">
        <div className="relative w-[56px] h-[56px] xs:w-[62px] xs:h-[62px] shrink-0 transition-transform duration-200 group-hover:scale-105">
          {hasRealPhoto ? (
            <div
              className={`w-full h-full rounded-[13px] p-[1.5px] bg-gradient-to-br ${styleCfg.photoRim} shadow-[0_8px_18px_rgba(0,0,0,0.72)] transition-transform duration-200 -rotate-[4deg] group-hover:rotate-0`}
            >
              <div className="w-full h-full rounded-[11.5px] overflow-hidden bg-[#060914] flex items-center justify-center">
                {product.media_type === 'video' ? (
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
                )}
              </div>
            </div>
          ) : (
            <div className="w-full h-full flex items-center justify-center drop-shadow-[0_8px_16px_rgba(0,0,0,0.82)]">
              <ToolEmblemSvg kind={iconKind} className="w-full h-full" />
            </div>
          )}

          {/* Crisp corner icon badge when displaying a real uploaded photo */}
          {hasRealPhoto && (
            <div
              aria-hidden="true"
              className={`absolute -bottom-1 -right-1 w-5.5 h-5.5 rounded-full bg-[#070812] border ${styleCfg.badgeRim} p-[2px] shadow-[0_3px_10px_rgba(0,0,0,0.9)] z-10`}
            >
              <ToolEmblemSvg kind={iconKind} className="w-full h-full" />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <h3 className="font-display font-black text-[10.5px] xs:text-[11.5px] leading-[1.12] tracking-[0.01em] text-white uppercase line-clamp-2 drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]">
            {polished.title}
          </h3>
          <p className="text-[7.5px] xs:text-[8.3px] text-white/85 leading-[1.24] line-clamp-2">
            {polished.subtitle}
          </p>
        </div>
      </div>

      {/* Bottom Row: Separated Translucent Price Pill Left + Glowing Golden BUY NOW → Pill Right */}
      <div className="relative z-10 mt-2.5 flex items-center justify-between gap-1.5">
        <span className="fk-rep-card-price-pill px-2.5 py-[4px] rounded-full font-display font-black text-[11px] xs:text-[12.5px] leading-none text-[#FDE047] tabular-nums whitespace-nowrap drop-shadow-[0_1px_6px_rgba(0,0,0,0.85)]">
          {priceDisplay.primary}
        </span>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelect(product);
          }}
          className={`relative inline-flex items-center gap-0.5 px-2.5 py-[5.5px] rounded-full font-black text-[8px] xs:text-[8.5px] leading-none tracking-[0.02em] uppercase whitespace-nowrap cursor-pointer shrink-0 transform-gpu transition-[transform,filter] duration-150 hover:brightness-110 active:scale-92 ${
            isOwned
              ? 'bg-gradient-to-b from-[#6EE7B7] via-[#10B981] to-[#047857] border border-[#D1FAE5] text-[#052E16] shadow-[0_0_14px_rgba(16,185,129,0.62)]'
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
