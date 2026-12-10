import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Menu,
  Bell,
  ShoppingCart,
  ShoppingBag,
  Crown,
  Wallet,
  Home,
  Radio,
  MessageSquare,
  User,
  X,
  ChevronRight,
  LogIn,
  LogOut,
  PackageCheck,
  Volume2,
  VolumeX,
  Pause,
  Play,
  Moon,
  Sun,
  Headphones,
  Monitor,
  Search,
  Zap,
  BarChart3,
} from 'lucide-react';
import type { AdminSection } from './AdminPanel';
import type {
  Announcement,
  AppNotification,
  CurrencyMode,
  SiteSettings,
  UserProfile,
} from '../types';
import {
  formatOwnerWhatsAppHref,
  formatPriceDisplay,
  formatTimeAgo,
  isValidOwnerContactNumber,
} from '../lib/api';
import { ResolvedAudio, useResolvedMediaUrl } from './ResolvedMedia';
import { PWAInstallButton } from './PWAInstallPrompt';

export type ActiveTab =
  | 'home'
  | 'catalog'
  | 'channel'
  | 'chat'
  | 'wallet'
  | 'purchases'
  | 'account'
  | 'admin';

interface HeaderAndNavProps {
  settings: SiteSettings;
  announcements: Announcement[];
  notifications: AppNotification[];
  user: UserProfile | null;
  isAdmin?: boolean;
  purchasesCount: number;
  activeTab: ActiveTab;
  darkMode: boolean;
  soundMuted: boolean;
  searchOpen: boolean;
  drawerOpen: boolean;
  onSetDrawerOpen: (open: boolean) => void;
  onToggleSearch: () => void;
  onToggleDarkMode: () => void;
  onToggleSoundMute: () => void;
  onSelectCurrencyMode: (mode: CurrencyMode) => void;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenHiddenAdmin: () => void;
  onOpenAdminSection?: (section: AdminSection) => void;
  onOpenLiveScreen: () => void;
  onOpenAuth: () => void;
  onLogout: () => void;
  onMarkNotificationsRead: () => void;
  onDeleteNotification?: (notif: AppNotification) => void;
  onClearAllNotifications?: () => void;
}

export const HeaderAndNav: React.FC<HeaderAndNavProps> = ({
  settings,
  announcements,
  notifications,
  user,
  isAdmin,
  purchasesCount,
  activeTab,
  darkMode,
  soundMuted,
  searchOpen,
  drawerOpen,
  onSetDrawerOpen,
  onToggleSearch,
  onToggleDarkMode,
  onToggleSoundMute,
  onSelectCurrencyMode,
  onSelectTab,
  onOpenHiddenAdmin,
  onOpenAdminSection,
  onOpenLiveScreen,
  onOpenAuth,
  onLogout,
  onMarkNotificationsRead,
}) => {
  const [notifOpen, setNotifOpen] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const { resolvedUrl: resolvedAudioUrl } = useResolvedMediaUrl(settings.audio_url);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    setAudioPlaying(false);
    el.pause();
    el.load();
  }, [resolvedAudioUrl]);

  const toggleAudio = () => {
    const el = audioRef.current;
    if (!el || !resolvedAudioUrl) return;
    if (audioPlaying) {
      el.pause();
      setAudioPlaying(false);
    } else {
      el.play().then(() => setAudioPlaying(true)).catch(() => {});
    }
  };

  const handleToggleNotif = () => {
    const next = !notifOpen;
    setNotifOpen(next);
    if (next && unreadCount > 0 && user) {
      onMarkNotificationsRead();
    }
  };

  const navItems: { id: ActiveTab; label: string }[] = [
    { id: 'home', label: 'Home' },
    { id: 'catalog', label: 'VIP Shop' },
    { id: 'channel', label: 'Live Channel' },
    { id: 'chat', label: 'Chats' },
    { id: 'wallet', label: 'Wallet' },
  ];

  const walletDisplay = user ? formatPriceDisplay(user.wallet_balance, settings) : null;
  const brandName = (settings.site_name || 'FADI KING STORE').trim();
  const brandWords = brandName.split(/\s+/);
  const brandLastWord = brandWords.length > 1 ? brandWords[brandWords.length - 1] : '';
  const brandLeading =
    brandWords.length > 1 ? brandWords.slice(0, -1).join(' ') : brandName;
  const brandTagline =
    !settings.site_tagline || settings.site_tagline === 'VIP TOOLKIT. UNLOCKED.'
      ? 'THE ULTIMATE VIP DIGITAL STORE'
      : settings.site_tagline;
  const storeLogoUrl = (
    settings.store_logo_url ||
    settings.link_preview_image_url ||
    '/brand-dp.jpg'
  ).trim();

  return (
    <>
      {resolvedAudioUrl && (
        <audio ref={audioRef} src={resolvedAudioUrl} loop preload="metadata" />
      )}

      {/* Top Scrolling Announcement Bar */}
      {announcements.length > 0 && (
        <div className="bg-[#06050F] text-amber-100/90 h-7 overflow-hidden flex items-center border-b border-amber-300/15 text-[11px]">
          <div className="animate-marquee flex items-center gap-12 whitespace-nowrap px-4">
            {[...announcements, ...announcements].map((ann, idx) => (
              <span key={`${ann.id}-${idx}`} className="inline-flex items-center gap-2 font-medium">
                <Zap className="w-3 h-3 text-amber-300 shrink-0" />
                {ann.link_url ? (
                  <a
                    href={ann.link_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-amber-300 underline underline-offset-2"
                  >
                    {ann.text}
                  </a>
                ) : (
                  <span>{ann.text}</span>
                )}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Sticky Cosmic Violet & Gold Top Header (3-Line Menu + Full Brand Name + Top Search) */}
      <header className="sticky top-0 z-30 w-full bg-white/95 dark:bg-[#090816]/95 backdrop-blur-xl border-b border-slate-200/80 dark:border-amber-300/20 shadow-[0_1px_18px_rgba(245,196,94,0.08)] transition-colors overflow-x-clip">
        <div className="max-w-6xl mx-auto px-2 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-1 sm:gap-2 min-w-0">
          {/* Left: 3-Line Menu Trigger + Full Brand Wordmark */}
          <div className="flex items-center gap-1 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => onSetDrawerOpen(true)}
              aria-label="Open menu"
              className="flex h-7 w-7 sm:h-9 sm:w-9 items-center justify-center rounded-xl text-slate-700 dark:text-amber-200/90 hover:bg-slate-100 dark:hover:bg-white/5 active:scale-95 transition-all shrink-0"
            >
              <Menu className="w-4.5 h-4.5 sm:w-5 sm:h-5" />
            </button>

            <button
              type="button"
              onClick={onOpenHiddenAdmin}
              className="flex items-center gap-1.5 sm:gap-2.5 text-left cursor-pointer active:scale-[0.98] transition-transform shrink-0"
            >
              {storeLogoUrl && (
                <img
                  src={storeLogoUrl}
                  alt={brandName}
                  className="w-6.5 h-6.5 sm:w-9 sm:h-9 rounded-lg object-cover border border-amber-300/75 shadow-[0_0_12px_rgba(245,196,94,0.34)] shrink-0"
                />
              )}
              <div className="flex flex-col items-start">
                <span className="font-display font-extrabold text-[11px] sm:text-lg tracking-tight leading-tight whitespace-nowrap">
                  <span className="text-slate-900 dark:bg-gradient-to-r dark:from-[#FCE5A2] dark:to-[#E2B250] dark:bg-clip-text dark:text-transparent">
                    {brandLeading}
                  </span>
                  {brandLastWord && (
                    <>
                      {' '}
                      <span className="bg-gradient-to-r from-purple-600 to-fuchsia-500 dark:from-[#D8B4FE] dark:to-[#A855F7] bg-clip-text text-transparent">
                        {brandLastWord}
                      </span>
                    </>
                  )}
                </span>
                <span className="text-[5.5px] sm:text-[10px] font-semibold tracking-[0.01em] sm:tracking-[0.08em] text-slate-500 dark:text-slate-300/80 uppercase whitespace-nowrap">
                  {brandTagline}
                </span>
              </div>
            </button>
          </div>

          {/* Desktop Inline Nav */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative whitespace-nowrap shrink-0 py-1.5 transition-colors active:scale-95 ${
                  activeTab === item.id
                    ? 'text-purple-700 dark:text-amber-300 font-semibold'
                    : 'hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
                {activeTab === item.id && (
                  <motion.span
                    layoutId="desktopNavUnderline"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute left-0 right-0 -bottom-0.5 h-0.5 rounded-full bg-gradient-to-r from-amber-300 via-purple-400 to-amber-300"
                  />
                )}
              </button>
            ))}
          </nav>

          {/* Right Action Cluster (Currency Pill, Search, Bell, Cart, VIP Profile Emblem) */}
          <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0 relative">
            {/* Compact Currency Pill */}
            <button
              type="button"
              onClick={() =>
                onSelectCurrencyMode(settings.currency_mode === 'PKR' ? 'USD' : 'PKR')
              }
              title="Switch Display Currency (USD / PKR)"
              className="h-6.5 sm:h-8 px-1.5 sm:px-2.5 rounded-full border border-slate-200 dark:border-white/20 bg-slate-50 dark:bg-[#17162B] text-[9px] sm:text-[11px] font-mono font-bold text-slate-700 dark:text-slate-100 hover:border-amber-400 flex items-center gap-1 active:scale-95 transition-all whitespace-nowrap shrink-0"
            >
              <span>{settings.currency_mode === 'PKR' ? 'PKR Rs' : 'USD $'}</span>
            </button>

            {/* Top Search Button (Always visible on mobile & desktop) */}
            <button
              type="button"
              onClick={onToggleSearch}
              aria-label="Search tools"
              className={`flex h-7 w-7 sm:h-9 sm:w-9 items-center justify-center rounded-xl transition-all active:scale-90 shrink-0 ${
                searchOpen
                  ? 'bg-purple-600/20 text-purple-600 dark:text-amber-300 border border-amber-300/40'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5'
              }`}
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Desktop Audio / Sound / Dark Mode Controls */}
            <button
              type="button"
              onClick={onToggleSoundMute}
              title={soundMuted ? 'Unmute Sound & Message Tones' : 'Mute Sound & Message Tones'}
              aria-label={soundMuted ? 'Unmute sound' : 'Mute sound'}
              className="hidden sm:flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 active:scale-90 transition-all"
            >
              {soundMuted ? (
                <VolumeX className="w-4 h-4 text-slate-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-amber-600 dark:text-amber-300" />
              )}
            </button>

            <button
              type="button"
              onClick={onToggleDarkMode}
              title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label="Toggle dark mode"
              className="hidden sm:flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 dark:text-amber-300 hover:bg-slate-100 dark:hover:bg-white/5 active:scale-90 transition-all"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {settings.audio_url && (
              <button
                type="button"
                onClick={toggleAudio}
                title={settings.audio_title || 'Background Audio'}
                aria-label="Toggle store audio"
                className={`hidden sm:flex h-9 w-9 rounded-xl border text-xs font-semibold items-center justify-center transition-all active:scale-95 ${
                  audioPlaying
                    ? 'bg-amber-400 text-slate-950 border-amber-300'
                    : 'bg-slate-50 dark:bg-[#17162B] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/15'
                }`}
              >
                {audioPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              </button>
            )}

            <div className="hidden md:flex">
              <PWAInstallButton compact />
            </div>

            {/* Notification Bell */}
            <button
              type="button"
              onClick={handleToggleNotif}
              aria-label="Notifications"
              className="h-7 w-7 sm:h-9 sm:w-9 flex items-center justify-center rounded-xl text-amber-600 dark:text-[#F4CE74] hover:bg-slate-100 dark:hover:bg-white/5 active:scale-95 transition-all relative shrink-0"
            >
              <Bell className="w-4 h-4 sm:w-4.5 sm:h-4.5 fill-current/20" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 right-0 min-w-[14px] h-[14px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {/* Golden Shopping Cart / Vault Bag */}
            <button
              type="button"
              onClick={() => onSelectTab('purchases')}
              aria-label="My Purchases"
              className="h-7 w-7 sm:h-9 sm:w-9 flex items-center justify-center rounded-xl text-amber-600 dark:text-[#F4CE74] hover:bg-slate-100 dark:hover:bg-white/5 active:scale-95 transition-all relative shrink-0"
            >
              <ShoppingCart className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
              {purchasesCount > 0 && (
                <span className="absolute -top-0.5 right-0 min-w-[15px] h-[15px] px-1 rounded-full bg-gradient-to-r from-[#F4D388] to-[#C89B42] text-slate-950 text-[8.5px] font-extrabold flex items-center justify-center tabular-nums shadow-xs">
                  {purchasesCount}
                </span>
              )}
            </button>

            {/* Rightmost VIP Gold Circular Emblem */}
            <button
              type="button"
              onClick={() => (user ? onSelectTab('account') : onOpenAuth())}
              aria-label={user ? 'VIP Account' : 'VIP Sign In'}
              title={user ? `@${user.username} — VIP Account` : 'Sign In / Join VIP'}
              className="h-7 w-7 sm:h-9 sm:w-9 rounded-full border-2 border-amber-400/75 bg-gradient-to-b from-[#2A223B] to-[#131122] overflow-hidden flex flex-col items-center justify-center shrink-0 active:scale-95 transition-transform shadow-[0_0_12px_rgba(245,196,94,0.3)]"
            >
              {user?.avatar_url ? (
                <img
                  src={user.avatar_url}
                  alt={user.username}
                  className="w-full h-full object-cover"
                />
              ) : storeLogoUrl ? (
                <img
                  src={storeLogoUrl}
                  alt={brandName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <>
                  <Crown className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-300 leading-none" />
                  <span className="text-[6.5px] sm:text-[7px] font-extrabold tracking-wider text-amber-200 leading-none mt-0.5">
                    VIP
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Compact Viewport-Anchored Alert Center Popup (Rendered outside header so it is never clipped) */}
      <AnimatePresence>
        {notifOpen && (
          <div className="fixed inset-0 z-50">
            <div
              className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
              onClick={() => setNotifOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.96 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="fixed left-3 right-3 top-15 sm:left-auto sm:right-6 sm:top-17 sm:w-88 z-50 bg-white dark:bg-[#131226] rounded-2xl shadow-2xl border border-slate-200 dark:border-amber-300/30 overflow-hidden flex flex-col max-h-[68vh]"
            >
              <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-slate-100 dark:border-white/10 gap-2 shrink-0 bg-slate-50/80 dark:bg-[#191731]">
                <div className="flex items-center gap-2 min-w-0">
                  <Bell className="w-4 h-4 text-amber-500 dark:text-amber-300 shrink-0" />
                  <span className="font-display font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                    Alerts ({notifications.length})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  aria-label="Close alerts"
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 rounded-lg hover:bg-slate-200/60 dark:hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-white/10">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    No notifications yet.
                  </div>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`px-3.5 py-2.5 text-left space-y-1 ${
                        n.is_read
                          ? 'bg-white dark:bg-[#131226]'
                          : 'bg-amber-50/50 dark:bg-purple-500/15'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-bold text-xs text-slate-900 dark:text-white leading-snug">
                          {n.title}
                        </span>
                        <span className="text-[10px] text-slate-400 shrink-0 pt-0.5">
                          {formatTimeAgo(n.created_at)}
                        </span>
                      </div>
                      {n.body && (
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap break-words">
                          {n.body}
                        </p>
                      )}
                      {n.audio_url && (
                        <div className="pt-1">
                          <ResolvedAudio src={n.audio_url} controls className="w-full h-8" />
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Animated Slide-Out Navigation Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <div className="fixed inset-0 z-50 flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-black/70 backdrop-blur-xs"
              onClick={() => onSetDrawerOpen(false)}
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="relative w-72 max-w-[85vw] bg-white dark:bg-[#0B0A19] h-full shadow-2xl flex flex-col z-10 border-r border-slate-100 dark:border-amber-300/20"
            >
              <div className="p-5 border-b border-slate-100 dark:border-white/10 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    onSetDrawerOpen(false);
                    onOpenHiddenAdmin();
                  }}
                  className="flex items-center gap-2.5 text-left active:scale-95 transition-transform min-w-0"
                >
                  {storeLogoUrl && (
                    <img
                      src={storeLogoUrl}
                      alt={brandName}
                      className="w-8 h-8 rounded-xl object-cover border border-amber-300/60 shrink-0"
                    />
                  )}
                  <span className="font-display font-extrabold text-sm text-slate-900 dark:text-amber-200 truncate">
                    {brandName}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onSetDrawerOpen(false)}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {settings.audio_url && (
                <div className="px-4 py-3 bg-purple-50/70 dark:bg-purple-500/12 border-b border-purple-200/60 dark:border-amber-300/20 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-purple-700 dark:text-amber-300 block">
                      Store Audio
                    </span>
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate block">
                      {settings.audio_title || 'Background Track'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={toggleAudio}
                    className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#F3D184] to-[#C89B42] text-slate-950 text-xs font-bold flex items-center gap-1 shrink-0 active:scale-95"
                  >
                    {audioPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {audioPlaying ? 'Pause' : 'Play'}
                  </button>
                </div>
              )}

              <div className="p-4 bg-slate-50 dark:bg-[#121024] border-b border-slate-100 dark:border-white/10">
                {user && walletDisplay ? (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {user.avatar_url ? (
                          <img
                            src={user.avatar_url}
                            alt={user.username}
                            className="w-8 h-8 rounded-full object-cover border border-amber-300/40 shrink-0"
                          />
                        ) : (
                          <span className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-300 to-purple-500 text-slate-950 text-xs font-extrabold flex items-center justify-center shrink-0">
                            {user.username.slice(0, 1).toUpperCase()}
                          </span>
                        )}
                        <span className="text-xs font-semibold text-slate-900 dark:text-white truncate max-w-[130px]">
                          @{user.username}
                        </span>
                      </div>
                      <span className="text-xs font-mono font-bold text-amber-700 dark:text-amber-300 tabular-nums shrink-0">
                        {walletDisplay.primary}
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectTab('wallet');
                          onSetDrawerOpen(false);
                        }}
                        className="flex-1 py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold active:scale-95 transition-colors"
                      >
                        Add Funds
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onLogout();
                          onSetDrawerOpen(false);
                        }}
                        className="py-2 px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        Out
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenAuth();
                      onSetDrawerOpen(false);
                    }}
                    className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#F3D184] to-[#C89B42] text-slate-950 text-sm font-bold flex items-center justify-center gap-2 active:scale-95"
                  >
                    <LogIn className="w-4 h-4" />
                    Continue with Email
                  </button>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-1">
                {[
                  { id: 'home' as ActiveTab, label: 'Storefront Home', icon: Home },
                  { id: 'catalog' as ActiveTab, label: 'VIP Shop & Apps', icon: ShoppingBag },
                  { id: 'channel' as ActiveTab, label: 'Live Channel Updates', icon: Radio },
                  { id: 'chat' as ActiveTab, label: 'Live Community Chat', icon: MessageSquare },
                  { id: 'wallet' as ActiveTab, label: 'Fast Wallet & Top-Up', icon: Wallet },
                  { id: 'purchases' as ActiveTab, label: 'My Purchases Vault', icon: PackageCheck },
                  { id: 'account' as ActiveTab, label: 'VIP Account Settings', icon: User },
                ].map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectTab(item.id);
                        onSetDrawerOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-medium transition-all active:scale-[0.98] ${
                        active
                          ? 'bg-purple-50 dark:bg-purple-500/18 text-purple-800 dark:text-amber-300 font-semibold border border-amber-300/35'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/5'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="w-4 h-4" />
                        {item.label}
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => {
                    onSetDrawerOpen(false);
                    onOpenLiveScreen();
                  }}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-left font-semibold text-purple-700 dark:text-purple-200 bg-purple-50/70 dark:bg-purple-500/15 border border-purple-400/30 hover:bg-purple-100 dark:hover:bg-purple-500/25 transition-colors"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Monitor className="w-4 h-4 shrink-0" />
                    <span className="min-w-0">
                      <span className="block text-sm leading-tight">Live Stream Tutorial</span>
                      <span className="block text-[10px] font-medium text-purple-600 dark:text-purple-300/85 truncate">
                        Deposit aur App Buy Karne Ka Tarika
                      </span>
                    </span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-purple-300 shrink-0" />
                </button>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      onSetDrawerOpen(false);
                      if (onOpenAdminSection) {
                        onOpenAdminSection('analytics');
                      } else {
                        onOpenHiddenAdmin();
                      }
                    }}
                    className="w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-semibold text-blue-700 dark:text-amber-300 bg-blue-50/70 dark:bg-amber-400/10 border border-blue-200/70 dark:border-amber-300/30 hover:bg-blue-100 dark:hover:bg-amber-400/20 transition-colors"
                  >
                    <span className="flex items-center gap-3">
                      <BarChart3 className="w-4 h-4" />
                      Analytics
                    </span>
                    <ChevronRight className="w-4 h-4 text-blue-400 dark:text-amber-300" />
                  </button>
                )}
              </div>

              {/* Quick Controls Footer in Drawer */}
              <div className="p-3 border-t border-slate-100 dark:border-white/10 space-y-2">
                {isValidOwnerContactNumber(settings.owner_contact_number) ? (
                  <a
                    href={formatOwnerWhatsAppHref(settings.owner_contact_number)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <Headphones className="w-3.5 h-3.5" />
                    Support 24/7 ({settings.owner_contact_number})
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="w-full py-2 px-3 rounded-xl bg-slate-100 dark:bg-white/5 text-slate-400 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-not-allowed"
                  >
                    <Headphones className="w-3.5 h-3.5" />
                    Support 24/7 (Not Set)
                  </button>
                )}

                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#121024]">
                  {(['USD', 'PKR', 'BOTH'] as CurrencyMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onSelectCurrencyMode(mode)}
                      className={`py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                        settings.currency_mode === mode
                          ? 'bg-gradient-to-r from-[#F3D184] to-[#C89B42] text-slate-950'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>

                <PWAInstallButton />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onToggleDarkMode}
                    className="flex-1 py-2 px-3 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5"
                  >
                    {darkMode ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
                    {darkMode ? 'Light' : 'Night'}
                  </button>
                  <button
                    type="button"
                    onClick={onToggleSoundMute}
                    className="flex-1 py-2 px-3 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5"
                  >
                    {soundMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-amber-400" />}
                    {soundMuted ? 'Muted' : 'Click FX'}
                  </button>
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Cosmic Violet-Gold Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#0D0C1B]/95 backdrop-blur-xl border-t border-slate-200/80 dark:border-white/12 pb-[env(safe-area-inset-bottom)] transition-colors">
        <div className="grid grid-cols-5 items-center h-16 px-1">
          {[
            { id: 'home' as ActiveTab, label: 'Home', icon: Home },
            { id: 'channel' as ActiveTab, label: 'Live Channel', icon: Radio },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative flex flex-col items-center justify-center min-h-[44px] active:scale-90 transition-transform ${
                  active ? 'text-purple-700 dark:text-[#F4CE74]' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobileBottomTabBar"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute top-0 w-10 h-0.5 rounded-full bg-gradient-to-r from-amber-300 via-purple-400 to-amber-300 shadow-[0_0_10px_rgba(245,196,94,0.6)]"
                  />
                )}
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-semibold mt-0.5 truncate max-w-full px-0.5">
                  {item.label}
                </span>
              </button>
            );
          })}

          {/* Elevated Central Glowing Violet-Gold VIP Shop Orb */}
          <div className="flex flex-col items-center justify-center -mt-4">
            <motion.button
              type="button"
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => onSelectTab('catalog')}
              aria-label="Browse VIP Shop"
              className={`w-13 h-13 rounded-full flex items-center justify-center border-2 transition-all ${
                activeTab === 'catalog'
                  ? 'bg-gradient-to-br from-purple-500 via-fuchsia-600 to-amber-400 text-white border-amber-200 shadow-[0_0_26px_rgba(217,70,239,0.55)]'
                  : 'bg-gradient-to-br from-purple-600 via-indigo-600 to-amber-400/90 text-amber-100 border-amber-300/80 shadow-[0_0_22px_rgba(168,85,247,0.48)]'
              }`}
            >
              <ShoppingBag className="w-5 h-5 drop-shadow" />
            </motion.button>
            <span
              className={`text-[10px] font-bold mt-0.5 ${
                activeTab === 'catalog'
                  ? 'text-purple-700 dark:text-[#F4CE74]'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              VIP Shop
            </span>
          </div>

          {[
            { id: 'chat' as ActiveTab, label: 'Chats', icon: MessageSquare },
            {
              id: 'account' as ActiveTab,
              label: 'Account',
              icon: User,
              matchExtra: activeTab === 'wallet' || activeTab === 'purchases',
            },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id || Boolean(item.matchExtra);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative flex flex-col items-center justify-center min-h-[44px] active:scale-90 transition-transform ${
                  active ? 'text-purple-700 dark:text-[#F4CE74]' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobileBottomTabBar"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute top-0 w-10 h-0.5 rounded-full bg-gradient-to-r from-amber-300 via-purple-400 to-amber-300 shadow-[0_0_10px_rgba(245,196,94,0.6)]"
                  />
                )}
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-semibold mt-0.5">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
