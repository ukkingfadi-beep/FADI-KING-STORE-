import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Lock, Star, Shield, PlayCircle, Check, Crown } from 'lucide-react';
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
  const showVipRibbon =
    upperBadge.includes('VIP') ||
    upperBadge === 'BESTSELLER' ||
    upperBadge === 'PRO' ||
    upperBadge === 'TRENDING';

  const priceDisplay = formatPriceDisplay(product.price, settings, product.price_pkr);
  const ratingText = Number(product.rating || 4.9).toFixed(1);

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 18, scale: 0.96 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{
        duration: 0.32,
        delay: Math.min(index * 0.045, 0.28),
        ease: [0.16, 1, 0.3, 1],
      }}
      whileHover={{ y: -4 }}
      whileTap={{ scale: 0.97 }}
      onClick={() => onSelect(product)}
      className="min-w-0 group relative bg-white dark:bg-gradient-to-b dark:from-[#16152B] dark:to-[#0D0D1C] rounded-2xl border border-slate-200/80 dark:border-white/12 hover:border-amber-500/60 dark:hover:border-amber-300/50 p-2 sm:p-2.5 shadow-xs hover:shadow-[0_14px_32px_-12px_rgba(168,85,247,0.34)] transition-all duration-200 cursor-pointer flex flex-col justify-between overflow-hidden"
    >
      {/* Subtle Top Gold/Violet Specular Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"
      />

      <div className="min-w-0">
        {/* Framed Cosmic Studio Showcase Box (Soft Vignette Blends Bright App Icons Smoothly) */}
        <div
          style={
            product.media_height && product.media_height > 0
              ? { height: `${Math.min(260, Math.max(105, product.media_height))}px` }
              : undefined
          }
          className={`relative w-full rounded-xl overflow-hidden mb-2 border border-slate-100 dark:border-amber-300/15 bg-slate-50 dark:bg-[radial-gradient(circle_at_center,_rgba(168,85,247,0.24),_#0E0D1D_76%)] ${
            product.media_height && product.media_height > 0 ? '' : 'aspect-[16/10]'
          }`}
        >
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
                className={`w-full h-full ${
                  product.media_size === 'contain' ? 'object-contain p-1.5' : 'object-cover'
                } group-hover:scale-[1.05] transition-transform duration-300`}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center p-2">
                <div className="relative w-full h-full rounded-lg overflow-hidden shadow-[0_6px_18px_rgba(0,0,0,0.45)] ring-1 ring-white/10">
                  <ResolvedImage
                    src={product.image_url}
                    alt={product.title}
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    className={`w-full h-full dark:brightness-[0.94] dark:contrast-[1.04] ${
                      product.media_size === 'contain' ? 'object-contain p-1.5 bg-white/95' : 'object-cover'
                    } group-hover:scale-[1.05] transition-transform duration-300`}
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,_transparent_48%,_rgba(14,13,29,0.55)_100%)]"
                  />
                </div>
              </div>
            )
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-slate-100 to-amber-50 dark:from-[#121127] dark:to-[#1B1633] flex flex-col items-center justify-center p-2 text-center">
              <Shield className="w-7 h-7 text-amber-600/70 dark:text-amber-300/75 mb-1" />
              <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 line-clamp-1">
                {product.title}
              </span>
            </div>
          )}

          {/* Diagonal Gold VIP Corner Ribbon */}
          {showVipRibbon && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-2 -left-6 w-20 py-0.5 -rotate-45 bg-gradient-to-r from-[#F4D388] via-[#E5B84B] to-[#C28E2B] text-slate-950 text-[8.5px] font-extrabold tracking-wider text-center uppercase shadow-md"
            >
              VIP
            </div>
          )}

          {/* Top-Right Compact Gold/Dark Badge */}
          <div className="absolute top-1.5 right-1.5 flex items-center gap-1">
            {product.media_type === 'video' && (
              <span className="px-1.5 py-0.5 rounded-full bg-black/75 border border-white/15 text-white text-[9px] font-semibold flex items-center">
                <PlayCircle className="w-2.5 h-2.5 text-purple-300" />
              </span>
            )}
            {product.purchase_mode === 'password' && (
              <span
                title="Access Key Required"
                className="px-1.5 py-0.5 rounded-full bg-black/80 border border-amber-300/40 text-amber-200 text-[8.5px] font-bold flex items-center gap-0.5"
              >
                <Lock className="w-2.5 h-2.5" />
                KEY
              </span>
            )}
            <span className="px-1.5 py-0.5 rounded-full bg-[#1C1726]/92 border border-amber-300/50 text-[#F7DC94] text-[8.5px] font-extrabold tracking-wide uppercase flex items-center gap-1 shadow-sm backdrop-blur-xs">
              {upperBadge.includes('VIP') ? (
                <Crown className="w-2.5 h-2.5 text-amber-300" />
              ) : (
                <Star className="w-2.5 h-2.5 text-amber-300 fill-amber-300" />
              )}
              <span>{upperBadge}</span>
            </span>
          </div>
        </div>

        {/* Bold Uppercase Title */}
        <h3 className="font-display font-extrabold text-[12px] sm:text-[13.5px] text-slate-900 dark:text-white leading-snug line-clamp-1 uppercase tracking-tight">
          {product.title}
        </h3>

        {/* Clean 1-Line Subtitle */}
        <p className="text-[10.5px] sm:text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
          {product.notice_text || product.description}
        </p>
      </div>

      {/* Bottom Price + Rating + BUY NOW / OWNED Footer */}
      <div className="flex items-center justify-between gap-1 mt-2 pt-2 border-t border-slate-100 dark:border-white/10">
        <div className="min-w-0 flex items-center gap-1">
          <span className="font-mono font-extrabold text-[13px] sm:text-[15px] text-slate-900 dark:text-[#F5D078] tabular-nums leading-tight truncate">
            {priceDisplay.primary}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isOwned && (
            <span className="hidden xs:inline-flex items-center gap-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-300 tabular-nums">
              <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
              {ratingText}
            </span>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(product);
            }}
            className={`min-h-[28px] px-2.5 sm:px-3 py-1 rounded-lg text-[10px] font-extrabold tracking-wide uppercase flex items-center gap-1 transition-all active:scale-95 shrink-0 whitespace-nowrap ${
              isOwned
                ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-400/50'
                : 'bg-gradient-to-r from-blue-600 to-blue-500 hover:brightness-110 text-white shadow-[0_4px_12px_rgba(37,99,235,0.35)]'
            }`}
          >
            {isOwned ? (
              <>
                <span>OWNED</span>
                <Check className="w-3 h-3" />
              </>
            ) : (
              <span>BUY NOW</span>
            )}
          </button>
        </div>
      </div>
    </motion.article>
  );
};
