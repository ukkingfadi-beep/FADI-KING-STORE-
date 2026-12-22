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
  'fk-rep-card-emerald',
  'fk-rep-card-violet',
  'fk-rep-card-gold-blue',
] as const;

const REPLICA_STYLE_CYCLE = [
  {
    ribbonCls: 'bg-gradient-to-r from-[#E11D48] via-[#FF2A5F] to-[#BE123C] text-white',
    wavePrimary: '#FF3B6B',
    waveFill: 'rgba(255, 59, 107, 0.42)',
    photoRing: 'from-[#FFE4E6] via-[#FACC15] to-[#FF3B6B]',
    badgeRim: 'border-[#FF3B6B]/85',
    icon: '🔥',
    label: 'HOT',
  },
  {
    ribbonCls: 'bg-gradient-to-r from-[#059669] via-[#10E89E] to-[#0D9488] text-white',
    wavePrimary: '#10E89E',
    waveFill: 'rgba(16, 232, 158, 0.4)',
    photoRing: 'from-[#FEF08A] via-[#10E89E] to-[#0284C7]',
    badgeRim: 'border-[#10E89E]/85',
    icon: '★',
    label: 'NEW',
  },
  {
    ribbonCls: 'bg-gradient-to-r from-[#9333EA] via-[#D946EF] to-[#7C3AED] text-white',
    wavePrimary: '#E879F9',
    waveFill: 'rgba(232, 121, 249, 0.36)',
    photoRing: 'from-[#FAE8FF] via-[#FACC15] to-[#C026D3]',
    badgeRim: 'border-[#E879F9]/85',
    icon: '★',
    label: 'VIP',
  },
  {
    ribbonCls: 'bg-gradient-to-r from-[#0284C7] via-[#38BDF8] to-[#1D4ED8] text-white',
    wavePrimary: '#38BDF8',
    waveFill: 'rgba(56, 189, 248, 0.36)',
    photoRing: 'from-[#E0F2FE] via-[#FACC15] to-[#0284C7]',
    badgeRim: 'border-[#38BDF8]/85',
    icon: '⚡',
    label: 'PRO',
  },
] as const;

function getCardFrameForTool(kind: ToolIconKind, index: number) {
  switch (kind) {
    case 'ban_report':
      return { frameClass: 'fk-rep-card-crimson', styleIdx: 0 };
    case 'vpn_shield':
    case 'sim_lookup':
      return { frameClass: 'fk-rep-card-emerald', styleIdx: 1 };
    case 'mobile_lock':
    case 'video_download':
      return { frameClass: 'fk-rep-card-violet', styleIdx: 2 };
    case 'unban_lock':
    case 'data_recovery':
    case 'network_proxy':
    case 'osint_radar':
      return { frameClass: 'fk-rep-card-gold-blue', styleIdx: 3 };
    default:
      return {
        frameClass: REPLICA_FRAME_CYCLE[index % REPLICA_FRAME_CYCLE.length],
        styleIdx: index % REPLICA_STYLE_CYCLE.length,
      };
  }
}

/* Crisp sweeping diagonal top-right glossy silk wave matching screenshot HOT & NEW cards */
const TopRightSilkWaveSvg: React.FC<{ fillColor: string; strokeColor: string }> = ({
  fillColor,
  strokeColor,
}) => (
  <svg
    viewBox="0 0 220 90"
    fill="none"
    preserveAspectRatio="none"
    aria-hidden="true"
    className="pointer-events-none absolute top-0 inset-x-0 w-full h-[68px]"
  >
    <path
      d="M0 0 H220 V56 C168 24, 118 46, 0 18 Z"
      fill={fillColor}
    />
    <path
      d="M12 18 C116 42, 166 20, 222 50"
      stroke={strokeColor}
      strokeOpacity="0.6"
      strokeWidth="1.4"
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

  const { frameClass, styleIdx } = getCardFrameForTool(iconKind, index);
  const styleCfg = REPLICA_STYLE_CYCLE[styleIdx];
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
      className={`group relative h-full min-h-[164px] min-w-0 rounded-[18px] ${frameClass} pt-7 pb-2 px-2 overflow-hidden flex flex-col justify-between cursor-pointer transform-gpu transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 [contain:layout_paint]`}
    >
      {/* Sweeping Glossy Top-Right Diagonal Wave */}
      <TopRightSilkWaveSvg fillColor={styleCfg.waveFill} strokeColor={styleCfg.wavePrimary} />

      {/* Smooth Curved Top-Left HOT / NEW Ribbon Tab */}
      <div
        className={`absolute top-0 left-0 px-3 py-[4px] rounded-tl-[16px] rounded-br-[18px] ${styleCfg.ribbonCls} flex items-center gap-1 shadow-[0_3px_12px_rgba(0,0,0,0.68)] z-20`}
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

      {/* Main Content: Large Crisp Circular Real Photo Left + Bold White Title & Subtitle Right */}
      <div className="relative z-10 flex items-center gap-2 flex-1 min-w-0 py-0.5">
        <div className="relative w-[62px] h-[62px] xs:w-[66px] xs:h-[66px] aspect-square shrink-0 transition-transform duration-200 group-hover:scale-105">
          <div
            className={`w-full h-full rounded-full p-[2px] bg-gradient-to-br ${styleCfg.photoRing} shadow-[0_6px_16px_rgba(0,0,0,0.82)] overflow-hidden`}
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
              className={`absolute -bottom-0.5 -right-0.5 w-5.5 h-5.5 rounded-full bg-[#070812] border ${styleCfg.badgeRim} p-[2px] shadow-[0_3px_10px_rgba(0,0,0,0.9)] z-10`}
            >
              <ToolEmblemSvg kind={iconKind} className="w-full h-full" />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <h3 className="font-display font-black text-[10.5px] xs:text-[11.5px] leading-[1.1] tracking-[0.01em] text-white uppercase line-clamp-2 drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)]">
            {polished.title}
          </h3>
          <p className="text-[7.5px] xs:text-[8.2px] text-white/85 leading-[1.22] line-clamp-2">
            {polished.subtitle}
          </p>
        </div>
      </div>

      {/* Sleek Dark Rounded Bottom Strip holding Bold Gold Price + Glowing BUY NOW → Pill */}
      <div className="relative z-10 mt-2 rounded-full fk-rep-card-bottom-bar pl-3 pr-0.5 py-0.5 flex items-center justify-between gap-1">
        <span className="font-display font-black text-[11px] xs:text-[12px] text-[#FDE047] tabular-nums whitespace-nowrap drop-shadow-[0_0_8px_rgba(250,204,21,0.4)]">
          {priceDisplay.primary}
        </span>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelect(product);
          }}
          className={`relative inline-flex items-center gap-0.5 px-2.5 py-[5px] rounded-full font-black text-[8px] xs:text-[8.5px] leading-none tracking-[0.02em] uppercase whitespace-nowrap cursor-pointer shrink-0 transform-gpu transition-[transform,filter] duration-150 hover:brightness-110 active:scale-92 ${
            isOwned
              ? 'bg-gradient-to-b from-[#6EE7B7] via-[#10B981] to-[#047857] border border-[#D1FAE5] text-[#052E16] shadow-[0_0_14px_rgba(16,185,129,0.6)]'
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
