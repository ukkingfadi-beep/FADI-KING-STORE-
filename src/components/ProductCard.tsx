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
  'fk-rep-card-violet',
  'fk-rep-card-crimson',
  'fk-rep-card-emerald',
  'fk-rep-card-gold-blue',
] as const;

const REPLICA_STYLE_CYCLE = [
  {
    photoBorder: 'border-[#E879F9]/55 shadow-[0_4px_14px_rgba(0,0,0,0.72),0_0_12px_rgba(217,70,239,0.28)]',
    badgeRim: 'border-[#E879F9]/90',
    subtitleColor: 'text-[#FDE047]',
  },
  {
    photoBorder: 'border-[#FDA4AF]/60 shadow-[0_4px_14px_rgba(0,0,0,0.72),0_0_12px_rgba(255,59,107,0.3)]',
    badgeRim: 'border-[#FF3B6B]/90',
    subtitleColor: 'text-[#FDE047]',
  },
  {
    photoBorder: 'border-[#6EE7B7]/55 shadow-[0_4px_14px_rgba(0,0,0,0.72),0_0_12px_rgba(16,232,158,0.28)]',
    badgeRim: 'border-[#10E89E]/90',
    subtitleColor: 'text-[#FDE047]',
  },
  {
    photoBorder: 'border-[#7DD3FC]/55 shadow-[0_4px_14px_rgba(0,0,0,0.72),0_0_12px_rgba(56,189,248,0.28)]',
    badgeRim: 'border-[#38BDF8]/90',
    subtitleColor: 'text-[#FDE047]',
  },
] as const;

function getCardFrameForTool(kind: ToolIconKind, index: number) {
  switch (kind) {
    case 'mobile_lock':
    case 'video_download':
      return { frameClass: 'fk-rep-card-violet', styleIdx: 0 };
    case 'ban_report':
      return { frameClass: 'fk-rep-card-crimson', styleIdx: 1 };
    case 'vpn_shield':
    case 'sim_lookup':
      return { frameClass: 'fk-rep-card-emerald', styleIdx: 2 };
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

  return (
    <motion.article
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.04 }}
      transition={{
        duration: 0.2,
        ease: [0.16, 1, 0.3, 1],
        delay: Math.min((index % 4) * 0.03, 0.09),
      }}
      whileTap={{ scale: 0.96 }}
      onClick={() => onSelect(product)}
      className={`group relative h-full min-h-[126px] min-w-0 rounded-[16px] ${frameClass} p-1.5 overflow-hidden flex flex-col justify-between cursor-pointer transform-gpu transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 [contain:layout_paint]`}
    >
      {/* Top Row: Large Clear Uncropped Real DP/Product Photo Left + Bold White Title & Gold Subtitle Right */}
      <div className="relative z-10 flex items-center gap-2 flex-1 min-w-0">
        <div
          className={`relative w-[72px] h-[76px] xs:w-[78px] xs:h-[82px] rounded-[11px] shrink-0 overflow-hidden bg-[#060814] border ${styleCfg.photoBorder} flex items-center justify-center transition-transform duration-200 group-hover:scale-[1.03]`}
        >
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
                className="w-full h-full object-contain bg-[#060814]"
              />
            ) : (
              <ResolvedImage
                src={rawImageUrl}
                alt={polished.title}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-contain object-center bg-[#060814]"
              />
            )
          ) : (
            <div className="w-full h-full p-1.5 flex items-center justify-center">
              <ToolEmblemSvg kind={iconKind} className="w-full h-full" />
            </div>
          )}

          {/* Optional compact key / video indicator tucked cleanly on top-left corner */}
          {(product.media_type === 'video' || product.purchase_mode === 'password') && (
            <div className="absolute top-1 left-1 z-10 flex items-center gap-0.5">
              {product.media_type === 'video' && (
                <span className="p-0.5 rounded-full bg-black/80 border border-white/25 text-white flex items-center">
                  <PlayCircle className="w-2.5 h-2.5" />
                </span>
              )}
              {product.purchase_mode === 'password' && (
                <span
                  title="Key Required"
                  className="px-1 py-[1px] rounded-full bg-black/85 border border-[#FACC15]/75 text-[#FEF08A] text-[6.5px] font-black flex items-center gap-0.5"
                >
                  <Lock className="w-2 h-2" />
                  KEY
                </span>
              )}
            </div>
          )}

          {/* Subtle corner emblem badge on bottom-right of real photo matching screenshot */}
          {hasRealPhoto && (
            <div
              aria-hidden="true"
              className={`absolute bottom-1 right-1 w-5 h-5 rounded-full bg-[#070812]/95 border ${styleCfg.badgeRim} p-[2px] shadow-[0_2px_8px_rgba(0,0,0,0.9)] z-10`}
            >
              <ToolEmblemSvg kind={iconKind} className="w-full h-full" />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 pr-0.5 flex flex-col justify-center space-y-1">
          <h3 className="font-display font-black text-[11px] xs:text-[12px] leading-[1.12] tracking-[0.01em] text-white uppercase line-clamp-2 drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
            {polished.title}
          </h3>
          <p className={`text-[8.5px] xs:text-[9px] font-bold ${styleCfg.subtitleColor} leading-[1.2] line-clamp-2 drop-shadow-[0_1px_4px_rgba(0,0,0,0.75)]`}>
            {polished.subtitle}
          </p>
        </div>
      </div>

      {/* Bottom Dark Rounded Strip holding Bold Gold Price + Luminous BUY NOW → Pill */}
      <div className="relative z-10 mt-1.5 rounded-full fk-rep-card-bottom-bar pl-2.5 pr-0.5 py-0.5 flex items-center justify-between gap-1">
        <span className="font-display font-black text-[11px] xs:text-[12px] text-[#FDE047] tabular-nums whitespace-nowrap drop-shadow-[0_0_8px_rgba(250,204,21,0.42)]">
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
