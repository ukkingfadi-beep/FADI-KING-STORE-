import React from 'react';
import { motion } from 'motion/react';
import {
  Radio,
  Pin,
  ExternalLink,
  Send,
  MessageCircle,
  Globe,
  Headphones,
  Lock,
  Phone,
} from 'lucide-react';
import type { ChannelPost, SiteSettings } from '../types';
import {
  formatOwnerWhatsAppHref,
  formatTimeAgo,
  isValidOwnerContactNumber,
} from '../lib/api';
import { GoldOrnamentDivider, HexMedallion } from './LuxuryPrimitives';

interface OfficialChannelProps {
  posts: ChannelPost[];
  settings: SiteSettings;
}

export const OfficialChannel: React.FC<OfficialChannelProps> = ({ posts, settings }) => {
  const socialChannels = [
    {
      name: 'Telegram Official',
      subtitle: 'Instant release drops & VIP keys',
      url: settings.telegram_channel_url,
      icon: Send,
      iconBox: 'bg-sky-500/20 border-sky-400/55 text-sky-300',
      cardBorder: 'dark:border-sky-400/35 hover:border-sky-300/65',
    },
    {
      name: 'Discord Community',
      subtitle: 'Scripts, feedback & live support',
      url: settings.discord_channel_url,
      icon: MessageCircle,
      iconBox: 'bg-indigo-500/25 border-indigo-400/55 text-indigo-300',
      cardBorder: 'dark:border-indigo-400/35 hover:border-indigo-300/65',
    },
    {
      name: 'WhatsApp Channel',
      subtitle: 'Direct mobile broadcast alerts',
      url: settings.whatsapp_channel_url,
      icon: Globe,
      iconBox: 'bg-emerald-500/20 border-emerald-400/55 text-emerald-300',
      cardBorder: 'dark:border-emerald-400/35 hover:border-emerald-300/65',
    },
  ].filter((c) => Boolean(c.url));

  const brandName = settings.site_name || 'FADI KING STORE';
  const ownerContactReady = isValidOwnerContactNumber(settings.owner_contact_number);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-4 sm:space-y-5"
    >
      {/* 3D Dark-Violet & Gold Broadcast Header Hero */}
      <div className="fk-card-violet-3d rounded-3xl p-5 sm:p-6 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 w-56 h-56 rounded-full bg-purple-600/30 blur-3xl"
        />
        <div className="relative z-10 max-w-2xl space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full fk-pill-gold-badge text-[10px] font-extrabold tracking-[0.1em] uppercase">
            <Radio className="w-3.5 h-3.5" />
            <span>Official Broadcast Channel · LIVE</span>
          </div>
          <h2 className="font-luxury font-bold text-xl sm:text-3xl tracking-wide fk-gold-text">
            Verified Updates &amp; Releases
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-[#E5DCF5]/85 leading-relaxed">
            Follow official announcements, tool changelogs, and limited access keys published directly by the {brandName} team.
          </p>
        </div>
      </div>

      {/* Section Ornament */}
      <div className="flex items-center gap-3">
        <span className="font-luxury font-bold text-sm sm:text-base fk-gold-text whitespace-nowrap">
          Official Channels
        </span>
        <GoldOrnamentDivider />
      </div>

      {/* 3D Channel Join Cards + Double-Gold Owner Direct Support */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {socialChannels.map((ch, idx) => {
          const Icon = ch.icon;
          const variant = idx % 2 === 0 ? 'violet' : 'dual';
          return (
            <motion.a
              key={ch.name}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, delay: idx * 0.05 }}
              href={ch.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-3 p-4 rounded-2xl fk-card-3d fk-card-3d-hover transition-all active:scale-[0.98]"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <HexMedallion variant={variant} size="sm">
                  <Icon className="w-5 h-5 text-[#F8E2A3]" />
                </HexMedallion>
                <div className="min-w-0">
                  <div className="font-display font-bold text-sm text-slate-900 dark:text-[#F5EFE0] truncate">
                    {ch.name}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-[#CFC6E6]/75 truncate">
                    {ch.subtitle}
                  </div>
                </div>
              </div>
              <ExternalLink className="w-4 h-4 text-amber-600 dark:text-[#F4CE74] shrink-0" />
            </motion.a>
          );
        })}

        {ownerContactReady ? (
          <motion.a
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, delay: 0.18 }}
            href={formatOwnerWhatsAppHref(settings.owner_contact_number)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-3 p-4 rounded-2xl fk-card-gold-3d transition-all active:scale-[0.98]"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <HexMedallion variant="gold" size="sm">
                <Headphones className="w-5 h-5 text-[#F8E2A3]" />
              </HexMedallion>
              <div className="min-w-0">
                <div className="font-display font-bold text-sm text-amber-900 dark:text-[#F8E2A3] truncate">
                  {settings.owner_contact_label || 'Owner Direct Support'}
                </div>
                <div className="text-xs font-mono text-amber-700 dark:text-amber-200/80 truncate flex items-center gap-1 mt-0.5">
                  <Phone className="w-3 h-3 shrink-0" />
                  {settings.owner_contact_number}
                </div>
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-amber-600 dark:text-[#F8E2A3] shrink-0" />
          </motion.a>
        ) : (
          <button
            type="button"
            disabled
            className="flex items-center justify-between gap-3 p-4 rounded-2xl fk-well-3d text-left opacity-60 cursor-not-allowed"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <HexMedallion variant="dual" size="sm">
                <Lock className="w-5 h-5 text-slate-400" />
              </HexMedallion>
              <div className="min-w-0">
                <div className="font-display font-bold text-sm text-slate-600 dark:text-slate-300 truncate">
                  Owner Direct Support
                </div>
                <div className="text-xs text-slate-400 truncate">
                  Unavailable until Owner configures contact
                </div>
              </div>
            </div>
          </button>
        )}
      </div>

      {/* Feed Heading Ornament */}
      <div className="flex items-center gap-3 pt-1">
        <span className="font-luxury font-bold text-sm sm:text-base fk-gold-text whitespace-nowrap">
          Latest Broadcasts
        </span>
        <GoldOrnamentDivider />
      </div>

      {/* Channel Feed Posts */}
      <div className="space-y-3">
        {posts.length === 0 ? (
          <div className="space-y-3">
            <article className="fk-card-3d rounded-2xl p-5 space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full fk-pill-violet-active text-[10px] font-bold">
                    <Pin className="w-3 h-3" />
                    Pinned
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full fk-pill-gold-badge text-[10px] font-extrabold uppercase tracking-wider">
                    Official
                  </span>
                </div>
                <span className="text-xs text-slate-400">Welcome update</span>
              </div>
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-[#F5EFE0]">
                Welcome to {brandName} Broadcasts
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-[#DFD5F2]/85 leading-relaxed">
                New VIP tool releases, setup tips, app updates, and verified announcement notes are posted right here. Join any official channel above for instant mobile alerts.
              </p>
            </article>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {[
                { title: 'Instant Vault Unlock', desc: 'License keys & downloads appear right after checkout.' },
                { title: 'Verified Deposits', desc: 'Automated receipt scanning keeps wallet top-ups secure.' },
                { title: 'Direct Support', desc: 'Reach the team via Official Channels whenever needed.' },
              ].map((item) => (
                <div key={item.title} className="fk-well-3d rounded-2xl p-3.5 space-y-1">
                  <div className="font-display font-bold text-xs text-slate-900 dark:text-[#F8E2A3]">
                    {item.title}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-[#CFC6E6]/78 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          posts.map((post) => (
            <motion.article
              key={post.id}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="fk-card-3d fk-card-3d-hover rounded-2xl p-5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs">
                  {post.is_pinned && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full fk-pill-violet-active text-[10px] font-bold">
                      <Pin className="w-3 h-3" />
                      Pinned
                    </span>
                  )}
                  <span className="px-2.5 py-0.5 rounded-full fk-pill-gold-badge text-[10px] font-extrabold uppercase tracking-wider">
                    {post.tag}
                  </span>
                </div>
                <span className="text-xs text-slate-400">{formatTimeAgo(post.created_at)}</span>
              </div>

              <h3 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-[#F5EFE0]">
                {post.title}
              </h3>

              <p className="text-sm text-slate-600 dark:text-[#DFD5F2]/85 leading-relaxed whitespace-pre-line">
                {post.content}
              </p>

              {post.link_url && (
                <div className="pt-1">
                  <a
                    href={post.link_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl fk-btn-gold-3d text-xs font-extrabold uppercase tracking-wide"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    {post.link_label || 'Open Resource'}
                  </a>
                </div>
              )}
            </motion.article>
          ))
        )}
      </div>
    </motion.div>
  );
};
