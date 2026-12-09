import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Lock, Star, ShoppingCart, Shield, PlayCircle } from 'lucide-react';
import type { Product, SiteSettings } from '../types';
import { formatPriceDisplay } from '../lib/api';
import { ResolvedImage, ResolvedVideo } from './ResolvedMedia';

interface ProductCardProps {
  product: Product;
  settings: SiteSettings;
  isOwned: boolean;
  onSelect: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  settings,
  isOwned,
  onSelect,
}) => {
  const [imgError, setImgError] = useState(false);

  const badgeColors: Record<string, string> = {
    TRENDING: 'bg-emerald-500 text-white',
    BESTSELLER: 'bg-blue-600 text-white',
    VIP: 'bg-indigo-600 text-white',
    POPULAR: 'bg-violet-600 text-white',
    PRO: 'bg-slate-900 dark:bg-blue-700 text-white',
    NEW: 'bg-sky-600 text-white',
  };
  const badgeClass = badgeColors[product.badge?.toUpperCase()] || 'bg-blue-600 text-white';
  const priceDisplay = formatPriceDisplay(product.price, settings, product.price_pkr);

  return (
    <motion.article
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.25 }}
      whileTap={{ scale: 0.985 }}
      onClick={() => onSelect(product)}
      className="min-w-0 group bg-white/95 dark:bg-[#0D1424]/95 backdrop-blur-xs rounded-2xl border border-slate-200/80 dark:border-slate-800 p-2.5 sm:p-3 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col justify-between overflow-hidden"
    >
      <div className="min-w-0">
        {/* Studio Media Container (supports Photo or Video + Media Size & Height) */}
        <div
          style={
            product.media_height && product.media_height > 0
              ? { height: `${Math.min(340, Math.max(110, product.media_height))}px` }
              : undefined
          }
          className={`relative w-full rounded-xl overflow-hidden mb-2.5 ${
            product.media_size === 'contain' && product.media_type !== 'video'
              ? 'bg-gradient-to-br from-slate-100 to-slate-200/60 dark:from-slate-900 dark:to-slate-800/80'
              : 'bg-slate-50 dark:bg-slate-900'
          } ${
            product.media_height && product.media_height > 0 ? '' : 'aspect-[4/3]'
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
                  product.media_size === 'contain' ? 'object-contain p-1' : 'object-cover'
                }`}
              />
            ) : (
              <ResolvedImage
                src={product.image_url}
                alt={product.title}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className={`w-full h-full ${
                  product.media_size === 'contain' ? 'object-contain p-2' : 'object-cover'
                } group-hover:scale-[1.03] transition-transform duration-300`}
              />
            )
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-slate-100 to-blue-50 dark:from-slate-800 dark:to-blue-950 flex flex-col items-center justify-center p-3 text-center">
              <Shield className="w-8 h-8 text-blue-600/70 dark:text-blue-400/70 mb-1" />
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 line-clamp-1">
                {product.title}
              </span>
            </div>
          )}

          {/* Top-left badge */}
          <span
            className={`absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide uppercase shadow-xs ${badgeClass}`}
          >
            {product.badge || 'TOOL'}
          </span>

          {/* Video / Key-Protected Indicator */}
          <div className="absolute top-2 right-2 flex items-center gap-1">
            {product.media_type === 'video' && (
              <span className="px-1.5 py-0.5 rounded-full bg-slate-900/80 text-white text-[10px] font-semibold flex items-center gap-0.5">
                <PlayCircle className="w-3 h-3" />
              </span>
            )}
            {product.purchase_mode === 'password' && (
              <span
                title="Access Key Required"
                className="px-2 py-0.5 rounded-full bg-slate-900/85 text-white text-[10px] font-semibold flex items-center gap-1 backdrop-blur-xs"
              >
                <Lock className="w-2.5 h-2.5" />
                Key
              </span>
            )}
          </div>
        </div>

        {/* Title */}
        <h3 className="font-display font-semibold text-sm sm:text-[15px] text-slate-900 dark:text-white leading-snug line-clamp-1">
          {product.title}
        </h3>

        {/* Tags */}
        {product.tags && (
          <div className="text-[11px] text-blue-600/90 dark:text-blue-400 font-medium truncate mt-0.5">
            {product.tags}
          </div>
        )}

        {/* Description / Notice */}
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
          {product.notice_text || product.description}
        </p>

        {/* Rating & Access Mode */}
        <div className="flex items-center gap-1.5 mt-2 text-[11px] text-slate-500 dark:text-slate-400">
          <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400 shrink-0" />
          <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
            {Number(product.rating || 4.8).toFixed(1)}
          </span>
          <span aria-hidden="true">·</span>
          <span className="truncate">
            {product.purchase_mode === 'password' ? 'Key Locked' : 'Instant Buy'}
          </span>
        </div>
      </div>

      {/* Multi-Currency Price + Prominent Buy Button */}
      <div className="flex items-center justify-between gap-2 mt-3 pt-2 border-t border-slate-100 dark:border-slate-800">
        <div className="min-w-0">
          <span className="font-mono font-bold text-sm sm:text-[15px] text-slate-900 dark:text-white tabular-nums block leading-tight">
            {priceDisplay.primary}
          </span>
          {priceDisplay.secondary && (
            <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400 tabular-nums block">
              {priceDisplay.secondary}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelect(product);
          }}
          className={`min-h-[38px] px-3 sm:px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all active:scale-95 shrink-0 ${
            isOwned
              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60'
              : 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs shadow-blue-600/25'
          }`}
        >
          <ShoppingCart className="w-3.5 h-3.5" />
          <span>{isOwned ? 'Owned' : 'Buy'}</span>
        </button>
      </div>
    </motion.article>
  );
};
