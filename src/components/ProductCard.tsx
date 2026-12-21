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
  'fk-rep-card-cyan',
  'fk-rep-card-violet',
] as const;

const REPLICA_RIBBON_CYCLE = [
  { cls: 'bg-gradient-to-r from-[#DC2626] via-[#EF4444] to-[#B91C1C] text-white', icon: '★' },
  { cls: 'bg-gradient-to-r from-[#F5C542] via-[#FFE58A] to-[#D69E2E] text-[#1A1102]', icon: '★' },
  { cls: 'bg-gradient-to-r from-[#EA580C] via-[#EF4444] to-[#B91C1C] text-white', icon: '🔥' },
  { cls: 'bg-gradient-to-r from-[#9333EA] via-[#A855F7] to-[#6B21A8] text-white', icon: '★' },
] as const;

function getCardFrameForTool(kind: ToolIconKind, index: number) {
  switch (kind) {
    case 'ban_report':
      return { frameClass: 'fk-rep-card-crimson', ribbonIdx: 0 };
    case 'vpn_shield':
    case 'sim_lookup':
      return { frameClass: 'fk-rep-card-gold-blue', ribbonIdx: 1 };
    case 'unban_lock':
    case 'data_recovery':
    case 'network_proxy':
    case 'osint_radar':
      return { frameClass: 'fk-rep-card-cyan', ribbonIdx: 2 };
    case 'mobile_lock':
    case 'video_download':
      return { frameClass: 'fk-rep-card-violet', ribbonIdx: 3 };
    default:
      return {
        frameClass: REPLICA_FRAME_CYCLE[index % REPLICA_FRAME_CYCLE.length],
        ribbonIdx: index % REPLICA_RIBBON_CYCLE.length,
      };
  }
}

export const ProductCard: React.FC<ProductCardProps> = ({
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
  const ribbonText =
    rawBadge ||
    (ribbonIdx === 0
      ? 'BEST SELLER'
      : ribbonIdx === 1
      ? 'VIP NEW'
      : ribbonIdx === 2
      ? 'HOT'
      : 'POPULAR');

  return (
    <motion.article
      initial={{ opacity: 0, y: 18, scale: 0.96 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: false, amount: 0.08 }}
      transition={{
        type: 'spring',
        stiffness: 280,
        damping: 24,
        delay: Math.min((index % 4) * 0.04, 0.14),
      }}
      whileHover={{ y: -3, scale: 1.015 }}
      whileTap={{ scale: 0.94 }}
      onClick={() => onSelect(product)}
      className={`group relative h-full min-h-[146px] min-w-0 rounded-[16px] ${frameClass} pt-5 pb-2 px-2 overflow-hidden flex flex-col justify-between cursor-pointer transition-shadow duration-200 hover:shadow-[0_14px_30px_-8px_rgba(245,197,66,0.34)]`}
    >
      {/* Angled Top-Left Tab Ribbon matching approved VIP design */}
      <div
        className={`absolute top-0 left-0 px-2.5 py-[3px] rounded-br-[12px] ${ribbonStyle.cls} flex items-center gap-1 shadow-[0_2px_8px_rgba(0,0,0,0.65)] z-20`}
      >
        <span className="text-[8.5px] leading-none">{ribbonStyle.icon}</span>
        <span className="text-[8px] font-black tracking-[0.04em] uppercase whitespace-nowrap max-w-[96px] truncate">
          {ribbonText}
        </span>
      </div>

      {/* Subtle hover shimmer sweep across card surface */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/[0.06] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"
      />

      {/* Tiny key / video badge on top-right when applicable */}
      {(product.media_type === 'video' || product.purchase_mode === 'password') && (
        <div className="absolute top-1.5 right-1.5 z-20 flex items-center gap-1">
          {product.media_type === 'video' && (
            <span className="p-0.5 rounded-full bg-black/80 border border-purple-400/50 text-purple-200 flex items-center">
              <PlayCircle className="w-2.5 h-2.5" />
            </span>
          )}
          {product.purchase_mode === 'password' && (
            <span
              title="Key Required"
              className="px-1 py-0.5 rounded-full bg-black/85 border border-[#F5C542]/60 text-[#FFF0B5] text-[7px] font-black flex items-center gap-0.5"
            >
              <Lock className="w-2 h-2" />
              KEY
            </span>
          )}
        </div>
      )}

      {/* Horizontal Content: Fixed Square/Circular Photo Left + Bold Title/Subtitle Right */}
      <div className="relative z-10 flex items-center gap-2 flex-1 min-w-0">
        {hasRealPhoto ? (
          <motion.div
            whileHover={{ scale: 1.06, rotate: 2 }}
            transition={{ type: 'spring', stiffness: 360, damping: 20 }}
            className="relative w-[62px] h-[62px] xs:w-[66px] xs:h-[66px] aspect-square shrink-0"
          >
            <div className="w-full h-full rounded-full p-[2px] bg-gradient-to-br from-[#FFF4C2] via-[#F5C542] to-[#8C5B0A] shadow-[0_0_16px_rgba(56,189,248,0.35),0_6px_14px_rgba(0,0,0,0.85)] overflow-hidden">
              {product.media_type === 'video' ? (
                <ResolvedVideo
                  src={rawImageUrl}
                  muted
                  loop
                  autoPlay
                  playsInline
                  preload="metadata"
                  onError={() => setImgError(true)}
                  className="w-full h-full rounded-full object-cover"
                />
              ) : (
                <ResolvedImage
                  src={rawImageUrl}
                  alt={polished.title}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full rounded-full object-cover object-center bg-[#06070B]"
                />
              )}
            </div>
            {/* Matching category SVG mini badge */}
            <div
              aria-hidden="true"
              className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-[#060810] border border-[#F5C542]/80 p-[2px] shadow-[0_2px_8px_rgba(0,0,0,0.9)]"
            >
              <ToolEmblemSvg kind={iconKind} className="w-full h-full" />
            </div>
          </motion.div>
        ) : (
          <motion.div
            whileHover={{ scale: 1.06, rotate: -2 }}
            transition={{ type: 'spring', stiffness: 360, damping: 20 }}
            className="w-[62px] h-[62px] xs:w-[66px] xs:h-[66px] aspect-square shrink-0 rounded-full p-[2px] bg-gradient-to-br from-[#FFF4C2]/80 via-[#F5C542]/55 to-[#0EA5E9]/45 shadow-[0_0_18px_rgba(56,189,248,0.3),0_6px_14px_rgba(0,0,0,0.85)]"
          >
            <div className="w-full h-full rounded-full bg-[#060811]/95 flex items-center justify-center p-0.5 overflow-hidden">
              <ToolEmblemSvg kind={iconKind} className="w-full h-full" />
            </div>
          </motion.div>
        )}

        <div className="min-w-0 flex-1 space-y-1">
          <h3 className="font-display font-black text-[10.5px] xs:text-[11.5px] leading-[1.08] tracking-[0.01em] text-white uppercase line-clamp-2">
            {polished.title}
          </h3>
          <p className="text-[7.5px] xs:text-[8.5px] text-white/80 leading-[1.2] line-clamp-2">
            {polished.subtitle}
          </p>
        </div>
      </div>

      {/* Bottom Row: Real Bold Gold Price + Shimmering Molten Gold BUY NOW → Pill */}
      <div className="relative z-10 flex items-center justify-end gap-1.5 pt-1.5">
        <span className="font-display font-black text-[11.5px] xs:text-[12.5px] text-[#F7CA48] tabular-nums whitespace-nowrap">
          {priceDisplay.primary}
        </span>

        <motion.button
          type="button"
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.91 }}
          onClick={(e) => {
            e.stopPropagation();
            onSelect(product);
          }}
          className={`relative overflow-hidden inline-flex items-center gap-0.5 px-2.5 py-1 rounded-full font-black text-[8px] xs:text-[8.5px] tracking-[0.02em] uppercase whitespace-nowrap cursor-pointer shrink-0 ${
            isOwned
              ? 'bg-gradient-to-b from-[#6EE7B7] via-[#10B981] to-[#047857] border border-[#D1FAE5] text-[#052E16] shadow-[0_3px_10px_rgba(16,185,129,0.4)]'
              : 'bg-gradient-to-b from-[#FFEFA2] via-[#F4BE3B] to-[#CA8F18] border border-[#FFF5C8] text-[#140E02] shadow-[0_3px_10px_rgba(244,190,59,0.38)]'
          }`}
        >
          {!isOwned && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 w-6 bg-white/45 blur-[1px] animate-gold-sheen"
            />
          )}
          {isOwned ? (
            <>
              <Check className="w-2.5 h-2.5 stroke-[3] shrink-0 relative z-10" />
              <span className="relative z-10">VAULT</span>
            </>
          ) : (
            <>
              <span className="relative z-10">BUY NOW</span>
              <ArrowRight className="w-2.5 h-2.5 stroke-[3] shrink-0 relative z-10" />
            </>
          )}
        </motion.button>
      </div>
    </motion.article>
  );
};
