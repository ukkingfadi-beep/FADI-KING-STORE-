import React from 'react';
import { motion } from 'motion/react';
import { Radio, Pin, ExternalLink, Send, MessageCircle, Globe, Headphones, Lock, Phone } from 'lucide-react';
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
      accent: 'bg-sky-600',
    },
    {
      name: 'Discord Community',
      subtitle: 'Scripts, feedback & live support',
      url: settings.discord_channel_url,
      icon: MessageCircle,
      accent: 'bg-indigo-600',
    },
    {
      name: 'WhatsApp Channel',
      subtitle: 'Direct mobile broadcast alerts',
      url: settings.whatsapp_channel_url,
      icon: Globe,
      accent: 'bg-emerald-600',
    },
  ].filter((c) => Boolean(c.url));

  const brandName = settings.site_name || 'FADI KING MD';
  const ownerContactReady = isValidOwnerContactNumber(settings.owner_contact_number);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-6"
    >
      {/* Header Hero */}
      <div className="rounded-3xl bg-[#0B1324] dark:bg-[#0D162B] text-white p-6 relative overflow-hidden border border-slate-800">
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider uppercase text-blue-400 mb-2">
            <Radio className="w-4 h-4" />
            Official Channel & VIP Feed
          </div>
          <h2 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight">
            Verified Updates & Releases
          </h2>
          <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">
            Follow official announcements, tool changelogs, and limited access keys published directly by the {brandName} team.
          </p>
        </div>
      </div>

      {/* External Channel Join Links + Dynamic Owner Support */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {socialChannels.map((ch) => {
          const Icon = ch.icon;
          return (
            <a
              key={ch.name}
              href={ch.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-white dark:bg-[#0D1424] border border-slate-200/80 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-600 hover:shadow-sm transition-all active:scale-[0.98]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className={`w-10 h-10 rounded-xl ${ch.accent} text-white flex items-center justify-center shrink-0`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="font-display font-bold text-sm text-slate-900 dark:text-white truncate">
                    {ch.name}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{ch.subtitle}</div>
                </div>
              </div>
              <ExternalLink className="w-4 h-4 text-slate-400 shrink-0" />
            </a>
          );
        })}

        {ownerContactReady ? (
          <a
            href={formatOwnerWhatsAppHref(settings.owner_contact_number)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 hover:border-amber-400 hover:shadow-sm transition-all active:scale-[0.98]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                <Headphones className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-display font-bold text-sm text-amber-900 dark:text-amber-200 truncate">
                  {settings.owner_contact_label || 'Owner Support'}
                </div>
                <div className="text-xs font-mono text-amber-700 dark:text-amber-300 truncate flex items-center gap-1">
                  <Phone className="w-3 h-3 shrink-0" />
                  {settings.owner_contact_number}
                </div>
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-amber-500 shrink-0" />
          </a>
        ) : (
          <button
            type="button"
            disabled
            className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-left opacity-60 cursor-not-allowed"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-500 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-display font-bold text-sm text-slate-600 dark:text-slate-300 truncate">
                  Owner Support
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
          <div className="bg-white dark:bg-[#0D1424] rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No channel posts published yet.
          </div>
        ) : (
          posts.map((post) => (
            <motion.article
              key={post.id}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="bg-white dark:bg-[#0D1424] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-2.5"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs">
                  {post.is_pinned && (
                    <span className="inline-flex items-center gap-1 font-semibold text-blue-600 dark:text-blue-400">
                      <Pin className="w-3.5 h-3.5" />
                      Pinned
                    </span>
                  )}
                  <span className="font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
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
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-all active:scale-95"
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
