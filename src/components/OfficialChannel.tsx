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
      tileClass: 'fk-rep-tile-cyan',
      iconColor: 'text-[#38BDF8]',
    },
    {
      name: 'Discord',
      subtitle: 'Community chat',
      url: settings.discord_channel_url,
      icon: MessageCircle,
      tileClass: 'fk-rep-tile-purple',
      iconColor: 'text-[#C084FC]',
    },
    {
      name: 'WhatsApp',
      subtitle: 'Live alerts',
      url: settings.whatsapp_channel_url,
      icon: Globe,
      tileClass: 'fk-rep-tile-gold',
      iconColor: 'text-[#F5C542]',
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
      {/* Top Broadcast Hero Banner matching Home Screenshot */}
      <div className="fk-rep-hero rounded-[18px] p-3.5 relative overflow-hidden flex items-center justify-between gap-3">
        <div className="space-y-1.5 min-w-0 flex-1">
          <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#9333EA] via-[#A855F7] to-[#6B21A8] border border-purple-300/60 text-[8.5px] font-black tracking-[0.04em] text-white uppercase">
            <Radio className="w-2.5 h-2.5" />
            <span>OFFICIAL LIVE CHANNEL</span>
          </div>
          <h2 className="font-display italic font-black text-[19px] leading-[1.05] text-white uppercase">
            <span className="bg-gradient-to-b from-[#FFFFFF] to-[#CBD5E1] bg-clip-text text-transparent">
              VERIFIED
            </span>{' '}
            <span className="bg-gradient-to-b from-[#FFF3A8] via-[#F7C648] to-[#C98A14] bg-clip-text text-transparent">
              UPDATES
            </span>
          </h2>
          <p className="text-[10px] text-white/85 leading-snug">
            New VIP releases, keys &amp; official announcements directly from {brandName}.
          </p>
        </div>
        <div className="w-14 h-14 rounded-2xl fk-rep-tile-purple flex items-center justify-center shrink-0">
          <LiveBroadcastSvg />
        </div>
      </div>

      {/* Glowing Channel Shortcut Tiles Grid matching Home 4-tile row */}
      <div className="grid grid-cols-2 gap-2.5">
        {socialChannels.map((ch) => {
          const Icon = ch.icon;
          return (
            <a
              key={ch.name}
              href={ch.url}
              target="_blank"
              rel="noopener noreferrer"
              className={`${ch.tileClass} rounded-[15px] p-3 flex items-center justify-between gap-2 active:scale-95 transition-transform`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Icon className={`w-5 h-5 ${ch.iconColor} shrink-0`} />
                <div className="min-w-0">
                  <div className="text-[11px] font-black text-white uppercase truncate">
                    {ch.name}
                  </div>
                  <div className="text-[8.5px] text-white/80 truncate">{ch.subtitle}</div>
                </div>
              </div>
              <ExternalLink className="w-3.5 h-3.5 text-[#F8D264] shrink-0" />
            </a>
          );
        })}

        {ownerContactReady ? (
          <a
            href={formatOwnerWhatsAppHref(settings.owner_contact_number)}
            target="_blank"
            rel="noopener noreferrer"
            className="fk-rep-tile-crimson rounded-[15px] p-3 flex items-center justify-between gap-2 active:scale-95 transition-transform"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Headphones className="w-5 h-5 text-[#FB7185] shrink-0" />
              <div className="min-w-0">
                <div className="text-[10.5px] font-black text-white uppercase truncate">
                  SUPPORT 24/7
                </div>
                <div className="text-[8.5px] font-mono text-white/85 truncate flex items-center gap-0.5">
                  <Phone className="w-2.5 h-2.5 shrink-0" />
                  {settings.owner_contact_number}
                </div>
              </div>
            </div>
            <ExternalLink className="w-3.5 h-3.5 text-[#F8D264] shrink-0" />
          </a>
        ) : (
          <div className="fk-rep-tile-crimson rounded-[15px] p-3 flex items-center gap-2 opacity-70">
            <Lock className="w-5 h-5 text-[#FB7185] shrink-0" />
            <div className="min-w-0">
              <div className="text-[10.5px] font-black text-white uppercase truncate">
                SUPPORT
              </div>
              <div className="text-[8.5px] text-white/75 truncate">Not configured</div>
            </div>
          </div>
        )}
      </div>

      {/* Section Pill Divider matching Home Ticker */}
      <div className="w-full py-1.5 px-3 rounded-full border border-[#E5B84B]/55 bg-[#080706]/95 flex items-center justify-center gap-2">
        <ReplicaGoldCrown className="w-4 h-3 shrink-0" />
        <span className="text-[9.5px] font-black tracking-[0.06em] uppercase text-[#FFF0B8]">
          LATEST BROADCASTS
        </span>
      </div>

      {/* Glowing Broadcast Post Cards matching Home 2x2 Cards */}
      <div className="space-y-2.5">
        {posts.length === 0 ? (
          <article className="relative rounded-[16px] fk-rep-card-gold-blue pt-7 pb-3.5 px-3.5 space-y-2">
            <div className="absolute top-0 left-0 px-2.5 py-[3px] rounded-br-[12px] bg-gradient-to-r from-[#F5C542] via-[#FFE58A] to-[#D69E2E] text-[#1A1102] text-[8px] font-black uppercase tracking-[0.04em]">
              ★ OFFICIAL
            </div>
            <h3 className="font-display font-black text-sm text-white uppercase">
              Welcome to {brandName} Broadcasts
            </h3>
            <p className="text-[11px] text-white/80 leading-relaxed">
              New VIP tool releases, setup guides, app updates, and verified alerts appear right here.
            </p>
          </article>
        ) : (
          posts.map((post, idx) => {
            const frames = [
              'fk-rep-card-crimson',
              'fk-rep-card-gold-blue',
              'fk-rep-card-cyan',
              'fk-rep-card-violet',
            ];
            const ribbons = [
              'bg-gradient-to-r from-[#DC2626] via-[#EF4444] to-[#B91C1C] text-white',
              'bg-gradient-to-r from-[#F5C542] via-[#FFE58A] to-[#D69E2E] text-[#1A1102]',
              'bg-gradient-to-r from-[#EA580C] via-[#EF4444] to-[#B91C1C] text-white',
              'bg-gradient-to-r from-[#9333EA] via-[#A855F7] to-[#6B21A8] text-white',
            ];
            return (
              <motion.article
                key={post.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className={`relative rounded-[16px] ${frames[idx % 4]} pt-7 pb-3 px-3.5 space-y-2 overflow-hidden`}
              >
                <div
                  className={`absolute top-0 left-0 px-2.5 py-[3px] rounded-br-[12px] ${ribbons[idx % 4]} flex items-center gap-1 text-[8px] font-black uppercase tracking-[0.04em]`}
                >
                  {post.is_pinned && <Pin className="w-2.5 h-2.5" />}
                  <span>{post.tag}</span>
                </div>
                <span className="absolute top-1.5 right-3 text-[9px] text-white/60">
                  {formatTimeAgo(post.created_at)}
                </span>

                <h3 className="font-display font-black text-xs text-white uppercase">
                  {post.title}
                </h3>

                <p className="text-[11px] text-white/82 leading-relaxed whitespace-pre-line">
                  {post.content}
                </p>

                {post.link_url && (
                  <a
                    href={post.link_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-gradient-to-b from-[#FFEFA2] via-[#F4BE3B] to-[#C58A16] border border-[#FFF5C8] text-[#140E02] text-[9.5px] font-black uppercase shadow-[0_3px_10px_rgba(244,190,59,0.38)]"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>{post.link_label || 'OPEN LINK'}</span>
                  </a>
                )}
              </motion.article>
            );
          })
        )}
      </div>
    </motion.div>
  );
};
