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
      {/* Cosmic Gold-Framed Channel Header Hero */}
      <div className="rounded-3xl bg-white dark:bg-gradient-to-br dark:from-[#1A162C] dark:via-[#141224] dark:to-[#0F0E1D] text-slate-900 dark:text-white p-5 sm:p-6 relative overflow-hidden border border-slate-200 dark:border-amber-300/45 shadow-[0_0_28px_rgba(245,196,94,0.12)]">
        <svg
          aria-hidden="true"
          viewBox="0 0 220 140"
          className="pointer-events-none hidden dark:block absolute right-0 top-0 w-48 h-32 opacity-[0.09] text-amber-200"
        >
          <path
            d="M220 25 H140 L115 50 H55 M220 65 H160 L135 90 H75 M220 105 H175 L155 125 H110"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <circle cx="55" cy="50" r="3" fill="currentColor" />
          <circle cx="75" cy="90" r="3" fill="currentColor" />
          <circle cx="110" cy="125" r="3" fill="currentColor" />
        </svg>

        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-[0.1em] uppercase text-purple-600 dark:text-purple-300 mb-2">
            <Radio className="w-4 h-4 text-purple-500 dark:text-purple-300" />
            Official Channel &amp; VIP Feed
          </div>
          <h2 className="font-display font-extrabold text-xl sm:text-3xl tracking-tight">
            Verified Updates &amp; Releases
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
            Follow official announcements, tool changelogs, and limited access keys published directly by the {brandName} team.
          </p>
        </div>
      </div>

      {/* Stacked Channel Join Cards + Glowing Gold Owner Direct Support */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {socialChannels.map((ch, idx) => {
          const Icon = ch.icon;
          return (
            <motion.a
              key={ch.name}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, delay: idx * 0.05 }}
              href={ch.url}
              target="_blank"
              rel="noopener noreferrer"
              className={`flex items-center justify-between gap-3 p-4 rounded-2xl bg-white dark:bg-gradient-to-r dark:from-[#16152B] dark:to-[#111022] border border-slate-200/80 ${ch.cardBorder} hover:shadow-[0_8px_24px_rgba(168,85,247,0.18)] transition-all active:scale-[0.98]`}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className={`w-11 h-11 rounded-xl border ${ch.iconBox} flex items-center justify-center shrink-0 shadow-inner`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="font-display font-bold text-sm text-slate-900 dark:text-white truncate">
                    {ch.name}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-300/80 truncate">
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
            className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-amber-50/90 dark:bg-gradient-to-r dark:from-[#302516] dark:via-[#241C14] dark:to-[#18141A] border border-amber-300 dark:border-amber-400/55 hover:border-amber-300 shadow-[0_6px_22px_rgba(245,196,94,0.16)] transition-all active:scale-[0.98]"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-amber-500/20 border border-amber-300/60 text-amber-700 dark:text-[#F7DC94] flex items-center justify-center shrink-0">
                <Headphones className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-display font-bold text-sm text-amber-900 dark:text-[#F7DC94] truncate">
                  {settings.owner_contact_label || 'Owner Direct Support'}
                </div>
                <div className="text-xs font-mono text-amber-700 dark:text-amber-200/85 truncate flex items-center gap-1 mt-0.5">
                  <Phone className="w-3 h-3 shrink-0" />
                  {settings.owner_contact_number}
                </div>
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-amber-600 dark:text-[#F7DC94] shrink-0" />
          </motion.a>
        ) : (
          <button
            type="button"
            disabled
            className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-[#141326] border border-slate-200 dark:border-white/10 text-left opacity-60 cursor-not-allowed"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-slate-200 dark:bg-white/10 text-slate-500 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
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

      {/* Channel Feed Posts */}
      <div className="space-y-3">
        {posts.length === 0 ? (
          <div className="bg-white dark:bg-[#151428] rounded-2xl border border-slate-200 dark:border-white/12 p-8 text-center text-sm text-slate-500 dark:text-slate-300/80">
            No channel posts published yet.
          </div>
        ) : (
          posts.map((post) => (
            <motion.article
              key={post.id}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="bg-white dark:bg-gradient-to-b dark:from-[#16152B] dark:to-[#100F20] rounded-2xl border border-slate-200/80 dark:border-amber-300/20 p-5 shadow-xs space-y-2.5"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs">
                  {post.is_pinned && (
                    <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-300">
                      <Pin className="w-3.5 h-3.5" />
                      Pinned
                    </span>
                  )}
                  <span className="font-extrabold uppercase tracking-wider text-purple-600 dark:text-purple-300">
                    {post.tag}
                  </span>
                </div>
                <span className="text-xs text-slate-400">{formatTimeAgo(post.created_at)}</span>
              </div>

              <h3 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white">
                {post.title}
              </h3>

              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                {post.content}
              </p>

              {post.link_url && (
                <div className="pt-1">
                  <a
                    href={post.link_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#FFE08A] via-[#E5B84B] to-[#C28E2B] hover:brightness-105 text-slate-950 text-xs font-extrabold transition-all active:scale-95"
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
