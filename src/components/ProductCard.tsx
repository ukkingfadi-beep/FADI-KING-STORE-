import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Lock, PlayCircle, ShoppingCart } from 'lucide-react';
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

  const rawBadge = (product.badge || '').trim();
  const shortBadge =
    rawBadge && rawBadge.length <= 8
      ? rawBadge.toUpperCase()
      : index % 3 === 0
      ? 'VIP'
      : index % 3 === 1
      ? 'NEW'
      : 'TOP';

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
      whileTap={{ scale: 0.96 }}
      onClick={() => onSelect(product)}
      className="group relative h-full min-w-0 rounded-[16px] fk-product-card-clean p-1.5 flex flex-col justify-between cursor-pointer transform-gpu transition-[transform,box-shadow,border-color] duration-150 hover:-translate-y-0.5 [contain:layout_paint]"
    >
      {/* Top-Left Solid Crimson Pill Badge matching screenshot */}
      <span className="absolute top-2 left-2 z-20 px-2 py-[2px] rounded-full bg-[#E11D2E] text-white text-[7px] xs:text-[7.5px] font-black tracking-[0.03em] uppercase leading-none shadow-[0_2px_6px_rgba(225,29,46,0.45)] whitespace-nowrap">
        {shortBadge}
      </span>

      {/* Optional compact key / video indicator top-right */}
      {(product.media_type === 'video' || product.purchase_mode === 'password') && (
        <div className="absolute top-2 right-2 z-20 flex items-center gap-0.5">
          {product.media_type === 'video' && (
            <span className="p-0.5 rounded-full bg-black/75 text-white flex items-center">
              <PlayCircle className="w-2.5 h-2.5" />
            </span>
          )}
          {product.purchase_mode === 'password' && (
            <span
              title="Key Required"
              className="p-0.5 rounded-full bg-black/80 text-amber-300 flex items-center"
            >
              <Lock className="w-2.5 h-2.5" />
            </span>
          )}
        </div>
      )}

      {/* Centered Product Artwork Frame — Uncropped & Full View */}
      <div className="w-full flex-1 flex flex-col items-center">
        <div className="relative w-full h-[78px] xs:h-[86px] rounded-[12px] overflow-hidden bg-[#0e1017] flex items-center justify-center">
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
                <ResolvedImage
                  src={rawImageUrl}
                  alt=""
                  aria-hidden="true"
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center blur-[7px] scale-115 opacity-45"
                />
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
            <div className="w-full h-full p-2.5 flex items-center justify-center bg-slate-100 dark:bg-[#1a1a26]">
              <ToolEmblemSvg kind={iconKind} className="w-full h-full" />
            </div>
          )}
        </div>

        {/* Centered Crisp Title & Subtitle */}
        <div className="w-full text-center mt-1.5 space-y-0.5 px-0.5">
          <h3 className="font-display font-extrabold text-[9.5px] xs:text-[10.5px] leading-[1.15] tracking-[-0.01em] text-[#111115] dark:text-[#F8FAFC] line-clamp-1">
            {polished.title}
          </h3>
          <p className="text-[7px] xs:text-[7.5px] font-medium text-[#64748B] dark:text-[#94A3B8] leading-[1.2] line-clamp-1">
            {polished.subtitle}
          </p>
        </div>
      </div>

      {/* Bottom Row: Crimson Real Price + Tactile BUY NOW Pill Button */}
      <div className="mt-2 flex items-center justify-between gap-1 pt-0.5 min-w-0">
        <span className="font-display font-black text-[9.5px] xs:text-[10.5px] leading-none text-[#E11D2E] dark:text-[#F87171] tabular-nums whitespace-nowrap shrink-0">
          {priceDisplay.primary}
        </span>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelect(product);
          }}
          className={`inline-flex items-center justify-center gap-0.5 px-1.5 py-[4px] rounded-full font-extrabold text-[7px] xs:text-[7.5px] leading-none whitespace-nowrap cursor-pointer transition-transform active:scale-92 shrink-0 ${
            isOwned
              ? 'bg-emerald-600 text-white shadow-[0_2px_6px_rgba(16,185,129,0.35)]'
              : 'fk-buy-soft-btn'
          }`}
        >
          {isOwned ? (
            <>
              <Check className="w-2.5 h-2.5 stroke-[3] shrink-0" />
              <span>Owned</span>
            </>
          ) : (
            <>
              <ShoppingCart className="w-2.5 h-2.5 text-[#E11D2E] dark:text-[#F87171] stroke-[2.3] shrink-0" />
              <span>BUY</span>
            </>
          )}
        </button>
      </div>
    </motion.article>
  );
};

export const ProductCard = React.memo(ProductCardComponent);
