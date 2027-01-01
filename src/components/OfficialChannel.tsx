import React from 'react';
import { motion } from 'motion/react';
import {
  ExternalLink,
  Globe,
  Headphones,
  Lock,
  MessageCircle,
  Phone,
  Pin,
  Radio,
  Send,
} from 'lucide-react';
import type { ChannelPost, SiteSettings } from '../types';
import {
  formatOwnerWhatsAppHref,
  formatTimeAgo,
  isValidOwnerContactNumber,
} from '../lib/api';
import { LiveBroadcastSvg, ReplicaGoldCrown } from './ReplicaHomeView';

interface OfficialChannelProps {
  posts: ChannelPost[];
  settings: SiteSettings;
}

export const OfficialChannel: React.FC<OfficialChannelProps> = ({ posts, settings }) => {
  const socialChannels = [
    {
      name: 'Telegram',
      subtitle: 'VIP keys & drops',
      url: settings.telegram_channel_url,
      icon: Send,
      tileClass: 'fk-soft-card',
      iconColor: 'text-[#0284C7] dark:text-[#38BDF8]',
    },
    {
      name: 'Discord',
      subtitle: 'Community chat',
      url: settings.discord_channel_url,
      icon: MessageCircle,
      tileClass: 'fk-soft-card',
      iconColor: 'text-[#7C3AED] dark:text-[#C084FC]',
    },
    {
      name: 'WhatsApp',
      subtitle: 'Live alerts',
      url: settings.whatsapp_channel_url,
      icon: Globe,
      tileClass: 'fk-soft-card',
      iconColor: 'text-[#059669] dark:text-[#34D399]',
    },
  ].filter((c) => Boolean(c.url));

  const brandName = settings.site_name || 'FADI KING STORE';
  const ownerContactReady = isValidOwnerContactNumber(settings.owner_contact_number);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-3"
    >
      {/* Top Broadcast Hero Banner matching Home */}
      <div className="fk-rep-hero rounded-[20px] p-4 relative overflow-hidden flex items-center justify-between gap-3">
        <div className="space-y-1.5 min-w-0 flex-1">
          <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full fk-crimson-btn text-[8.5px] font-black tracking-[0.05em] uppercase">
            <Radio className="w-2.5 h-2.5" />
            <span>OFFICIAL LIVE CHANNEL</span>
          </div>
          <h2 className="font-display italic font-black text-[20px] leading-[1.05] uppercase text-[#111115] dark:text-white">
            VERIFIED{' '}
            <span className="text-[#E11D2E] dark:text-[#EF4444]">UPDATES</span>
          </h2>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
            New VIP releases, keys &amp; official announcements directly from {brandName}.
          </p>
        </div>
        <div className="w-14 h-14 rounded-2xl fk-soft-card flex items-center justify-center shrink-0">
          <LiveBroadcastSvg className="w-9 h-9" />
        </div>
      </div>

      {/* Channel Shortcut Tiles Grid */}
      <div className="grid grid-cols-2 gap-2.5">
        {socialChannels.map((ch) => {
          const Icon = ch.icon;
          return (
            <a
              key={ch.name}
              href={ch.url}
              target="_blank"
              rel="noopener noreferrer"
              className={`${ch.tileClass} rounded-[16px] p-3 flex items-center justify-between gap-2 active:scale-95 transition-transform hover:border-[#E11D2E]/40`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Icon className={`w-5 h-5 ${ch.iconColor} shrink-0`} />
                <div className="min-w-0">
                  <div className="text-[11.5px] font-black text-[#111115] dark:text-white uppercase truncate">
                    {ch.name}
                  </div>
                  <div className="text-[9px] text-slate-500 dark:text-slate-400 truncate">
                    {ch.subtitle}
                  </div>
                </div>
              </div>
              <ExternalLink className="w-3.5 h-3.5 text-[#E11D2E] dark:text-[#EF4444] shrink-0" />
            </a>
          );
        })}

        {ownerContactReady ? (
          <a
            href={formatOwnerWhatsAppHref(settings.owner_contact_number)}
            target="_blank"
            rel="noopener noreferrer"
            className="fk-soft-card rounded-[16px] p-3 flex items-center justify-between gap-2 active:scale-95 transition-transform hover:border-[#E11D2E]/40"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Headphones className="w-5 h-5 text-[#E11D2E] dark:text-[#EF4444] shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] font-black text-[#111115] dark:text-white uppercase truncate">
                  SUPPORT 24/7
                </div>
                <div className="text-[9px] font-mono text-slate-600 dark:text-slate-300 truncate flex items-center gap-0.5">
                  <Phone className="w-2.5 h-2.5 shrink-0" />
                  {settings.owner_contact_number}
                </div>
              </div>
            </div>
            <ExternalLink className="w-3.5 h-3.5 text-[#E11D2E] dark:text-[#EF4444] shrink-0" />
          </a>
        ) : (
          <div className="fk-soft-card rounded-[16px] p-3 flex items-center gap-2 opacity-75">
            <Lock className="w-5 h-5 text-[#E11D2E] dark:text-[#EF4444] shrink-0" />
            <div className="min-w-0">
              <div className="text-[11px] font-black text-[#111115] dark:text-white uppercase truncate">
                SUPPORT
              </div>
              <div className="text-[9px] text-slate-500 dark:text-slate-400 truncate">
                Not configured
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Section Pill Divider matching Home Ticker */}
      <div className="w-full py-2 px-3 rounded-full fk-rep-ticker flex items-center justify-center gap-2">
        <ReplicaGoldCrown className="w-4 h-3 shrink-0" />
        <span className="text-[10px] font-black tracking-[0.06em] uppercase text-[#111115] dark:text-white">
          LATEST BROADCASTS
        </span>
      </div>

      {/* Dual-Theme Broadcast Post Cards */}
      <div className="space-y-2.5">
        {posts.length === 0 ? (
          <article className="relative rounded-[18px] fk-soft-card pt-8 pb-4 px-4 space-y-2 overflow-hidden">
            <div className="absolute top-0 left-0 px-3 py-1 rounded-br-[12px] fk-crimson-btn text-[8.5px] font-black uppercase tracking-[0.05em]">
              ★ OFFICIAL
            </div>
            <h3 className="font-display font-black text-sm text-[#111115] dark:text-white uppercase">
              Welcome to {brandName} Broadcasts
            </h3>
            <p className="text-[11.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
              New VIP tool releases, setup guides, app updates, and verified alerts appear right here.
            </p>
          </article>
        ) : (
          posts.map((post) => (
            <motion.article
              key={post.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="relative rounded-[18px] fk-soft-card pt-8 pb-3.5 px-4 space-y-2 overflow-hidden"
            >
              <div className="absolute top-0 left-0 px-3 py-1 rounded-br-[12px] fk-crimson-btn flex items-center gap-1 text-[8.5px] font-black uppercase tracking-[0.04em]">
                {post.is_pinned && <Pin className="w-2.5 h-2.5" />}
                <span>{post.tag}</span>
              </div>
              <span className="absolute top-2 right-3.5 text-[9.5px] font-medium text-slate-500 dark:text-slate-400">
                {formatTimeAgo(post.created_at)}
              </span>

              <h3 className="font-display font-black text-[13px] text-[#111115] dark:text-white uppercase">
                {post.title}
              </h3>

              <p className="text-[11.5px] text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                {post.content}
              </p>

              {post.link_url && (
                <a
                  href={post.link_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full fk-crimson-btn text-[10px] font-black uppercase"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>{post.link_label || 'OPEN LINK'}</span>
                </a>
              )}
            </motion.article>
          ))
        )}
      </div>
    </motion.div>
  );
};
