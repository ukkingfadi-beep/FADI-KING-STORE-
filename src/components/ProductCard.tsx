import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Lock, Star, Shield, PlayCircle, Check } from 'lucide-react';
import type { Product, SiteSettings } from '../types';
import { formatPriceDisplay } from '../lib/api';
import { ResolvedImage, ResolvedVideo } from './ResolvedMedia';

interface ProductCardProps {
  product: Product;
  settings: SiteSettings;
  isOwned: boolean;
  onSelect: (product: Product) => void;
  index?: number;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  settings,
  isOwned,
  onSelect,
  index = 0,
}) => {
  const [imgError, setImgError] = useState(false);

  const upperBadge = (product.badge || 'NEW').toUpperCase();
  const isVipRibbon =
    upperBadge.includes('VIP') ||
    upperBadge === 'BESTSELLER' ||
    upperBadge === 'PRO' ||
    upperBadge === 'TRENDING';

  const ribbonLabel = isVipRibbon ? 'VIP' : `★ ${upperBadge.slice(0, 6)}`;
  const priceDisplay = formatPriceDisplay(product.price, settings, product.price_pkr);

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 18, scale: 0.96 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{
        duration: 0.32,
        delay: Math.min(index * 0.04, 0.24),
        ease: [0.16, 1, 0.3, 1],
      }}
      whileHover={{ y: -4 }}
      whileTap={{ scale: 0.97 }}
      onClick={() => onSelect(product)}
      className="min-w-0 group relative fk-card-3d fk-card-3d-hover rounded-[22px] p-2.5 sm:p-3 transition-all duration-200 cursor-pointer flex flex-col justify-between overflow-hidden"
    >
      {/* Top metallic specular rim line */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-[#FCE8AD]/65 to-transparent opacity-60 group-hover:opacity-100 transition-opacity duration-300"
      />

      {/* 3D Diagonal Folded Gold Corner Ribbon (VIP / ★ NEW) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[13px] -left-[30px] w-[108px] py-[3px] -rotate-45 fk-ribbon-gold text-[9px] font-extrabold tracking-[0.09em] text-center uppercase z-20"
      >
        {ribbonLabel}
      </div>

      {/* Subtle corner media / key indicators */}
      {(product.media_type === 'video' || product.purchase_mode === 'password') && (
        <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1">
          {product.media_type === 'video' && (
            <span className="p-1 rounded-full bg-black/75 border border-purple-300/45 text-purple-200 flex items-center shadow-md">
              <PlayCircle className="w-3 h-3" />
            </span>
          )}
          {product.purchase_mode === 'password' && (
            <span
              title="Access Key Required"
              className="px-1.5 py-0.5 rounded-full bg-black/80 border border-amber-300/55 text-[#F8DF9D] text-[8.5px] font-extrabold flex items-center gap-0.5 shadow-md"
            >
              <Lock className="w-2.5 h-2.5" />
              KEY
            </span>
          )}
        </div>
      )}

      <div className="min-w-0">
        {/* Radial-lit Floating 3D Circular Medallion Showcase Stage */}
        <div
          style={
            product.media_height && product.media_height > 0
              ? { height: `${Math.min(240, Math.max(124, product.media_height))}px` }
              : undefined
          }
          className={`relative w-full rounded-2xl overflow-hidden mb-2.5 flex items-center justify-center bg-[radial-gradient(circle_at_center,_rgba(168,85,247,0.28)_0%,_rgba(88,28,135,0.16)_42%,_transparent_76%)] ${
            product.media_height && product.media_height > 0 ? '' : 'aspect-[4/3]'
          }`}
        >
          {/* Ambient violet-gold halo behind floating emblem */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute w-[74%] h-[74%] rounded-full bg-[radial-gradient(circle,_rgba(245,204,110,0.34)_0%,_rgba(168,85,247,0.32)_46%,_transparent_74%)] blur-lg opacity-85 group-hover:opacity-100 transition-opacity duration-300"
          />

          {!imgError && product.image_url ? (
            product.media_type === 'video' ? (
              <ResolvedVideo
                src={product.image_url}
                muted
                loop
                autoPlay
                playsInline
                preload="metadata"
                onError={() => setImgError(true)}
                className={`relative z-10 w-full h-full rounded-2xl ${
                  product.media_size === 'contain' ? 'object-contain p-2' : 'object-cover'
                } group-hover:scale-[1.06] transition-transform duration-300`}
              />
            ) : (
              <div className="relative z-10 h-[84%] aspect-square max-w-[82%] flex items-center justify-center">
                <div className="w-full h-full rounded-full p-[2.5px] bg-gradient-to-br from-[#FFF3CA] via-[#D8A43F] to-[#6E4911] shadow-[0_12px_28px_rgba(0,0,0,0.78),0_0_24px_rgba(168,85,247,0.42),0_0_12px_rgba(245,204,110,0.28)] group-hover:scale-[1.05] transition-transform duration-300">
                  <div className="relative w-full h-full rounded-full overflow-hidden bg-[#130C24]">
                    <ResolvedImage
                      src={product.image_url}
                      alt={product.title}
                      referrerPolicy="no-referrer"
                      onError={() => setImgError(true)}
                      className="w-full h-full object-cover scale-[1.08] group-hover:scale-[1.14] transition-transform duration-300"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-white/25"
                    />
                  </div>
                </div>
              </div>
            )
          ) : (
            <div className="relative z-10 h-[78%] aspect-square rounded-full p-[2px] bg-gradient-to-br from-[#FFF3CA] via-[#D8A43F] to-[#6E4911] shadow-[0_10px_24px_rgba(0,0,0,0.68)]">
              <div className="w-full h-full rounded-full bg-gradient-to-br from-[#2B1B4A] to-[#100B1E] flex flex-col items-center justify-center p-2 text-center">
                <Shield className="w-7 h-7 text-[#F4CE74] mb-0.5" />
                <span className="text-[9px] font-bold text-amber-100 line-clamp-1">
                  {product.title}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Bold Uppercase Title */}
        <h3 className="font-display font-extrabold text-[12px] sm:text-[13.5px] text-slate-900 dark:text-[#F8F3E6] leading-snug line-clamp-1 uppercase tracking-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
          {product.title}
        </h3>

        {/* Clean 1-Line Subtitle */}
        <p className="text-[10.5px] sm:text-[11px] text-slate-500 dark:text-[#B9AED0] mt-0.5 line-clamp-1">
          {product.notice_text || product.description}
        </p>
      </div>

      {/* Bottom Row: Embossed Gold Price Pill + Chamfered Gold-Framed 3D BUY NOW Plate */}
      <div className="flex items-center justify-between gap-1.5 mt-2.5 pt-2.5 border-t border-slate-200/70 dark:border-amber-300/18">
        <span className="inline-flex items-center px-2.5 py-1 rounded-full fk-price-pill-3d font-mono font-extrabold text-[11px] sm:text-[12.5px] tabular-nums leading-none whitespace-nowrap shrink-0">
          {priceDisplay.primary}
        </span>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelect(product);
          }}
          className={`fk-btn-buy-3d shrink-0 ${isOwned ? 'fk-btn-buy-3d-owned' : ''}`}
        >
          <span className="fk-btn-buy-3d-inner px-2.5 sm:px-3.5 py-1.5 text-[9.5px] sm:text-[10.5px] font-extrabold tracking-[0.06em] uppercase whitespace-nowrap">
            {isOwned ? (
              <>
                <Check className="w-3 h-3" />
                <span>OWNED</span>
              </>
            ) : (
              <span>BUY NOW</span>
            )}
          </span>
        </button>
      </div>

      {/* Hidden accessible rating hint for SR */}
      <span className="sr-only">
        <Star /> Rated {Number(product.rating || 4.9).toFixed(1)}
      </span>
    </motion.article>
  );
};
