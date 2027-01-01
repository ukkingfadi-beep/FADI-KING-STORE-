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
import { ResolvedAudio, ResolvedImage, useResolvedMediaUrl } from './ResolvedMedia';
import { PWAInstallButton } from './PWAInstallPrompt';
import { ReplicaGoldCrown } from './ReplicaHomeView';

const CrimsonCrownSvg: React.FC<{ className?: string }> = ({ className = 'w-9 h-6' }) => (
  <svg viewBox="0 0 64 42" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="fkCrimsonCrown" x1="8" y1="4" x2="56" y2="38" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FF4D6D" />
        <stop offset="48%" stopColor="#E11D2E" />
        <stop offset="100%" stopColor="#9B0619" />
      </linearGradient>
    </defs>
    <path
      d="M12 31L7 12L21 21.5L32 7.5L43 21.5L57 12L52 31H12Z"
      fill="url(#fkCrimsonCrown)"
      stroke="#FFFFFF"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    <circle cx="7" cy="11" r="2.6" fill="#EF233C" stroke="#FFFFFF" strokeWidth="0.9" />
    <circle cx="32" cy="6.2" r="3" fill="#FF4D6D" stroke="#FFFFFF" strokeWidth="0.9" />
    <circle cx="57" cy="11" r="2.6" fill="#EF233C" stroke="#FFFFFF" strokeWidth="0.9" />
    <circle cx="32" cy="24" r="2.2" fill="#FFFFFF" opacity="0.92" />
    <rect x="12" y="32.5" width="40" height="4.8" rx="2.4" fill="url(#fkCrimsonCrown)" />
  </svg>
);

const ChromeSilverCrown: React.FC<{ className?: string }> = ({ className = 'w-10 h-6' }) => (
  <svg viewBox="0 0 64 40" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="cscSilver" x1="8" y1="4" x2="56" y2="36" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="32%" stopColor="#CBD5E1" />
        <stop offset="68%" stopColor="#94A3B8" />
        <stop offset="100%" stopColor="#475569" />
      </linearGradient>
      <linearGradient id="cscBlue" x1="26" y1="16" x2="38" y2="28" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#7DD3FC" />
        <stop offset="100%" stopColor="#1D4ED8" />
      </linearGradient>
    </defs>
    <path
      d="M12 30L8 12L21 21L32 7L43 21L56 12L52 30H12Z"
      fill="url(#cscSilver)"
      stroke="#F8FAFC"
      strokeWidth="1.25"
      strokeLinejoin="round"
    />
    <circle cx="8" cy="11" r="2.2" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.6" />
    <circle cx="32" cy="5.8" r="2.7" fill="#FFFFFF" stroke="#93C5FD" strokeWidth="0.7" />
    <circle cx="56" cy="11" r="2.2" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.6" />
    <path d="M32 18L35.4 22.8L32 27.2L28.6 22.8L32 18Z" fill="url(#cscBlue)" stroke="#E0F2FE" strokeWidth="0.7" />
    <circle cx="20.5" cy="24.5" r="1.5" fill="#1E293B" opacity="0.65" />
    <circle cx="43.5" cy="24.5" r="1.5" fill="#1E293B" opacity="0.65" />
    <rect x="12" y="31.5" width="40" height="4.8" rx="2.4" fill="url(#cscSilver)" stroke="#F1F5F9" strokeWidth="0.9" />
  </svg>
);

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
  bellPulseKey?: number;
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
  bellPulseKey = 0,
  onMarkNotificationsRead,
  onDeleteNotification,
  onClearAllNotifications,
}) => {
  const [notifOpen, setNotifOpen] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [headerAvatarFailed, setHeaderAvatarFailed] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const { resolvedUrl: resolvedAudioUrl } = useResolvedMediaUrl(settings.audio_url);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  useEffect(() => {
    setHeaderAvatarFailed(false);
  }, [user?.avatar_url]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    setAudioPlaying(false);
    el.pause();
    el.load();
  }, [resolvedAudioUrl]);

  useEffect(() => {
    if (!notifOpen && !drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        onSetDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [notifOpen, drawerOpen, onSetDrawerOpen]);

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
    if (next && unreadCount > 0) {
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

      {/* Top Scrolling Announcement Bar (Hidden on replica storefront screens so every screen stays identical) */}
      {announcements.length > 0 && activeTab === 'admin' && (
        <div className="bg-[#05060A] text-amber-100/90 h-7 overflow-hidden flex items-center border-b border-amber-300/25 text-[11px]">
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

      {/* Sticky Header: Clean Pearl-White / Obsidian + Crimson Brand Lockup + Sun/Moon Pill Toggle */}
      {activeTab !== 'admin' ? (
        <header className="sticky top-0 z-30 w-full max-w-[440px] mx-auto px-2.5 pt-2 pb-1.5 bg-[#f6f4f3]/95 dark:bg-[#08080d]/95 backdrop-blur-md transition-colors transform-gpu border-b border-transparent dark:border-white/8">
          <div className="h-[58px] flex items-center justify-between gap-1.5 min-w-0">
            {/* Left: Soft Rounded-Square Menu Button */}
            <button
              type="button"
              onClick={() => onSetDrawerOpen(true)}
              aria-label="Open menu"
              className="fk-neo-icon-btn flex h-[38px] w-[38px] items-center justify-center rounded-[12px] hover:brightness-98 active:scale-92 transition-all shrink-0 cursor-pointer"
            >
              <Menu className="w-[19px] h-[19px] stroke-[2.2]" />
            </button>

            {/* Center: Crimson 3D Crown + Unclipped Italic Wordmark + Tagline */}
            <button
              type="button"
              onClick={onOpenHiddenAdmin}
              className="flex-1 flex flex-col items-center justify-center text-center cursor-pointer active:scale-[0.98] transition-transform min-w-0 overflow-visible px-0.5"
            >
              <CrimsonCrownSvg className="w-[28px] h-[18px] -mb-[1px]" />
              <span className="inline-block font-display italic font-black text-[13.5px] min-[375px]:text-[15px] min-[405px]:text-[16.5px] leading-[1.18] tracking-[0.01em] whitespace-nowrap pr-[3px] overflow-visible">
                {brandWords.length >= 3 ? (
                  <>
                    <span className="text-[#111115] dark:text-[#F8FAFC]">{brandWords[0]}</span>{' '}
                    <span className="text-[#E11D2E] dark:text-[#EF4444]">{brandWords[1]}</span>{' '}
                    <span className="text-[#111115] dark:text-[#F8FAFC]">
                      {brandWords.slice(2).join(' ')}
                    </span>
                  </>
                ) : brandWords.length === 2 ? (
                  <>
                    <span className="text-[#111115] dark:text-[#F8FAFC]">{brandWords[0]}</span>{' '}
                    <span className="text-[#E11D2E] dark:text-[#EF4444]">{brandWords[1]}</span>
                  </>
                ) : (
                  <span className="text-[#111115] dark:text-[#F8FAFC]">{brandName}</span>
                )}
              </span>
              <span className="flex items-center justify-center gap-1 w-full mt-[1px]">
                <span aria-hidden="true" className="h-[1.5px] w-2.5 bg-[#E11D2E] dark:bg-[#EF4444] rounded-full shrink-0" />
                <span className="text-[5.2px] min-[390px]:text-[5.8px] font-bold tracking-[0.07em] text-[#4B5563] dark:text-[#CBD5E1] uppercase whitespace-nowrap">
                  {brandTagline}
                </span>
                <span aria-hidden="true" className="h-[1.5px] w-2.5 bg-[#E11D2E] dark:bg-[#EF4444] rounded-full shrink-0" />
              </span>
            </button>

            {/* Right: Sun/Moon Pill Toggle + Notification Bell + Profile Button */}
            <div className="flex items-center gap-1.5 shrink-0">
              {/* Exact Pill Sun/Moon Theme Switch (Matches user attachment) */}
              <button
                type="button"
                role="switch"
                aria-checked={darkMode}
                aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                title={darkMode ? 'Light Mode' : 'Dark Mode'}
                onClick={onToggleDarkMode}
                className="relative h-[28px] w-[50px] rounded-full bg-white dark:bg-[#1e1e2c] border border-slate-200/90 dark:border-white/20 shadow-[0_3px_10px_-3px_rgba(15,23,42,0.14),inset_0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-[0_3px_10px_-3px_rgba(0,0,0,0.7)] flex items-center justify-between px-[5px] cursor-pointer active:scale-95 transition-colors shrink-0"
              >
                <span
                  aria-hidden="true"
                  className={`absolute top-[2px] left-[2px] h-[22px] w-[22px] rounded-full transition-transform duration-200 ${
                    darkMode
                      ? 'translate-x-[22px] bg-[#34344a] shadow-[0_1px_4px_rgba(0,0,0,0.5)]'
                      : 'translate-x-0 bg-[#E5E7EB]'
                  }`}
                />
                <Sun
                  className={`relative z-10 w-[13px] h-[13px] ml-[1px] transition-colors ${
                    darkMode ? 'text-slate-500' : 'text-[#111115]'
                  }`}
                  strokeWidth={2.4}
                />
                <Moon
                  className={`relative z-10 w-[12px] h-[12px] mr-[1px] transition-colors ${
                    darkMode ? 'text-[#F8FAFC] fill-[#F8FAFC]' : 'text-[#9CA3AF] fill-[#9CA3AF]'
                  }`}
                  strokeWidth={2}
                />
              </button>

              <button
                type="button"
                onClick={handleToggleNotif}
                aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
                className="relative fk-neo-icon-btn flex h-[36px] w-[36px] items-center justify-center rounded-[12px] cursor-pointer active:scale-92 transition-all"
              >
                <Bell
                  key={`bell_${bellPulseKey}`}
                  className={`w-[17px] h-[17px] stroke-[2] ${
                    bellPulseKey > 0
                      ? 'text-[#E11D2E] animate-bell-ring'
                      : unreadCount > 0
                      ? 'text-[#E11D2E] dark:text-[#EF4444] animate-bell-ring-loop'
                      : 'text-[#111115] dark:text-[#F1F5F9]'
                  }`}
                />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 z-20 min-w-[16px] h-[16px] px-1 rounded-full bg-[#E11D2E] border-2 border-[#f6f4f3] dark:border-[#08080d] text-white text-[8.5px] font-black flex items-center justify-center tabular-nums shadow-[0_2px_8px_rgba(225,29,46,0.55)]">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => (user ? onSelectTab('account') : onOpenAuth())}
                aria-label={user ? `${user.username} Profile` : 'Sign In / Profile'}
                className="relative fk-neo-icon-btn flex h-[36px] w-[36px] items-center justify-center rounded-[12px] overflow-visible active:scale-92 transition-transform cursor-pointer shrink-0"
              >
                {user && user.avatar_url && !headerAvatarFailed ? (
                  <span className="w-full h-full rounded-[11px] overflow-hidden flex items-center justify-center">
                    <ResolvedImage
                      src={user.avatar_url}
                      alt={user.username}
                      loading="eager"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={() => setHeaderAvatarFailed(true)}
                      className="w-full h-full object-cover object-center"
                    />
                  </span>
                ) : (
                  <User className="w-[17px] h-[17px] stroke-[2.1] text-[#111115] dark:text-[#F1F5F9]" />
                )}
                {user && (
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#10B981] border-[2px] border-[#f6f4f3] dark:border-[#08080d]"
                  />
                )}
              </button>
            </div>
          </div>
        </header>
      ) : (
        <header
          className={`sticky top-0 z-30 w-full ${
            activeTab === 'admin' ? '' : 'max-w-[440px] mx-auto'
          } bg-white/95 dark:bg-transparent fk-header-3d transition-colors overflow-x-clip`}
        >
          <div className="max-w-6xl mx-auto px-2.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-1.5 sm:gap-3 min-w-0">
            {/* Left: Hamburger + Metallic Gold Wordmark */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => onSetDrawerOpen(true)}
                aria-label="Open menu"
                className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl text-slate-700 dark:text-[#EAD6A4] hover:bg-slate-100 dark:hover:bg-white/5 active:scale-95 transition-all shrink-0"
              >
                <Menu className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={onOpenHiddenAdmin}
                className="flex items-center text-left cursor-pointer active:scale-[0.98] transition-transform shrink-0"
              >
                <div className="flex flex-col items-start">
                  <span className="font-luxury font-bold text-[12px] sm:text-lg tracking-[0.04em] leading-tight whitespace-nowrap drop-shadow-[0_2px_8px_rgba(235,193,102,0.22)]">
                    <span className="fk-gold-text">{brandLeading}</span>
                    {brandLastWord && (
                      <>
                        {' '}
                        <span className="text-slate-900 dark:text-white">{brandLastWord}</span>
                      </>
                    )}
                  </span>
                  <span className="text-[5.8px] sm:text-[9px] font-semibold tracking-[0.06em] sm:tracking-[0.14em] text-slate-500 dark:text-[#D8C597]/85 uppercase whitespace-nowrap mt-0.5">
                    {brandTagline}
                  </span>
                </div>
              </button>
            </div>

            {/* Desktop Inline Nav (Only on wide Admin view) */}
            {activeTab === 'admin' && (
              <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-[#D4C8E8]">
                {navItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectTab(item.id)}
                    className="relative whitespace-nowrap shrink-0 py-1.5 transition-colors active:scale-95 hover:text-slate-900 dark:hover:text-amber-100"
                  >
                    {item.label}
                  </button>
                ))}
              </nav>
            )}

            {/* Right Action Cluster */}
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 relative">
              <button
                type="button"
                onClick={() =>
                  onSelectCurrencyMode(settings.currency_mode === 'PKR' ? 'USD' : 'PKR')
                }
                title="Switch Display Currency (USD / PKR)"
                className="h-7 sm:h-8 px-2 sm:px-3 rounded-full fk-pill-dark-3d text-[9.5px] sm:text-[11px] font-bold text-slate-800 dark:text-[#F5EFE0] hover:border-amber-300/80 flex items-center gap-1.5 active:scale-95 transition-all whitespace-nowrap shrink-0"
              >
                <span>{settings.currency_mode === 'PKR' ? 'PKR Rs' : 'USD $'}</span>
                <span
                  aria-hidden="true"
                  className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-gradient-to-br from-[#FFF1C2] via-[#E2B552] to-[#9B6C1B] text-[#1A1104] flex items-center justify-center shadow-[0_0_6px_rgba(235,193,102,0.55)] shrink-0"
                >
                  <Crown className="w-2.5 h-2.5" />
                </span>
              </button>

              <button
                type="button"
                onClick={handleToggleNotif}
                aria-label="Notifications"
                className="h-7.5 w-7.5 sm:h-9 sm:w-9 flex items-center justify-center rounded-xl text-amber-600 dark:text-[#F2C96B] hover:bg-slate-100 dark:hover:bg-white/5 active:scale-95 transition-all relative shrink-0"
              >
                <Bell className="w-4.5 h-4.5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 right-0 min-w-[15px] h-[15px] px-1 rounded-full bg-[#EF4444] text-white text-[9px] font-extrabold flex items-center justify-center tabular-nums">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={onToggleSearch}
                aria-label="Search tools"
                className={`flex h-7.5 w-7.5 sm:h-9 sm:w-9 items-center justify-center rounded-xl transition-all active:scale-90 shrink-0 ${
                  searchOpen
                    ? 'fk-pill-violet-active'
                    : 'text-slate-700 dark:text-[#E9C97B] hover:bg-slate-100 dark:hover:bg-white/5'
                }`}
              >
                <Search className="w-4 h-4" />
              </button>

              {activeTab === 'admin' && (
                <>
                  <button
                    type="button"
                    onClick={onToggleSoundMute}
                    aria-label={soundMuted ? 'Unmute sound' : 'Mute sound'}
                    className="hidden sm:flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 dark:text-[#E5D3A3] hover:bg-white/5"
                  >
                    {soundMuted ? (
                      <VolumeX className="w-4 h-4 text-slate-400" />
                    ) : (
                      <Volume2 className="w-4 h-4 text-[#F4CE74]" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={onToggleDarkMode}
                    aria-label="Toggle dark mode"
                    className="hidden sm:flex h-9 w-9 items-center justify-center rounded-xl text-[#F4CE74] hover:bg-white/5"
                  >
                    {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                  </button>
                  {settings.audio_url && (
                    <button
                      type="button"
                      onClick={toggleAudio}
                      aria-label="Toggle store audio"
                      className={`hidden sm:flex h-9 w-9 rounded-xl items-center justify-center ${
                        audioPlaying ? 'fk-btn-gold-3d' : 'fk-pill-dark-3d text-[#F4CE74]'
                      }`}
                    >
                      {audioPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    </button>
                  )}
                  <div className="hidden md:flex">
                    <PWAInstallButton compact />
                  </div>
                </>
              )}

              <button
                type="button"
                onClick={() => onSelectTab('purchases')}
                aria-label="My Purchases"
                className="hidden xs:flex h-7.5 w-7.5 sm:h-9 sm:w-9 items-center justify-center rounded-xl text-amber-600 dark:text-[#F2C96B] hover:bg-white/5 active:scale-95 transition-all relative shrink-0"
              >
                <ShoppingCart className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
                {purchasesCount > 0 && (
                  <span className="absolute -top-0.5 right-0 min-w-[15px] h-[15px] px-1 rounded-full fk-pill-gold-badge text-[8.5px] font-extrabold flex items-center justify-center tabular-nums">
                    {purchasesCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Compact Viewport-Anchored 3D Gold-Framed Alert Center Popup */}
      <AnimatePresence>
        {notifOpen && (
          <div className="fixed inset-0 z-[60]">
            <div
              className="fixed inset-0 bg-black/65 backdrop-blur-sm"
              onClick={() => setNotifOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, y: -12, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              className={`fixed top-16 z-[60] fk-modal-3d rounded-2xl overflow-hidden flex flex-col max-h-[68dvh] backdrop-blur-md ${
                activeTab === 'admin'
                  ? 'left-3 right-3 sm:left-auto sm:right-6 sm:w-88'
                  : 'left-3 right-3 sm:left-1/2 sm:-translate-x-1/2 sm:right-auto sm:w-[416px]'
              }`}
            >
              <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-slate-200 dark:border-white/10 gap-2 shrink-0 bg-slate-50 dark:bg-[#14141d]">
                <div className="flex items-center gap-2 min-w-0">
                  <Bell className={`w-4 h-4 text-[#E11D2E] dark:text-[#EF4444] shrink-0 ${unreadCount > 0 ? 'animate-bell-ring' : ''}`} />
                  <span className="font-display font-extrabold text-xs sm:text-sm text-[#111115] dark:text-white truncate">
                    Alerts ({notifications.length})
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={onToggleSoundMute}
                    title={soundMuted ? 'Unmute alert sound' : 'Mute alert sound'}
                    aria-label={soundMuted ? 'Unmute alert sound' : 'Mute alert sound'}
                    className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-[#E11D2E] dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    {soundMuted ? <VolumeX className="w-3.5 h-3.5 text-slate-400" /> : <Volume2 className="w-3.5 h-3.5 text-[#E11D2E] dark:text-[#EF4444]" />}
                  </button>
                  {notifications.length > 0 && onClearAllNotifications && (
                    <button
                      type="button"
                      onClick={() => onClearAllNotifications()}
                      className="px-2 py-1 rounded-lg text-[10px] font-bold text-slate-600 dark:text-slate-200 hover:text-[#E11D2E] dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      Clear all
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    aria-label="Close alerts"
                    className="text-slate-500 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white p-1 rounded-lg hover:bg-slate-200/70 dark:hover:bg-white/10 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto overscroll-contain divide-y divide-slate-100 dark:divide-white/10 bg-white dark:bg-[#101017]">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center space-y-3">
                    <div className="w-11 h-11 mx-auto rounded-2xl fk-well-3d flex items-center justify-center text-[#E11D2E] dark:text-[#EF4444]">
                      <Bell className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <p className="font-display font-bold text-xs sm:text-sm text-[#111115] dark:text-white">
                        All caught up
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-[#CFC6E6]/80 leading-relaxed max-w-[230px] mx-auto">
                        No unread alerts right now. Order unlocks, deposit approvals, and VIP drops appear here instantly.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        onSelectTab('channel');
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl fk-pill-dark-3d text-[11px] font-bold text-amber-700 dark:text-[#F4CE74] hover:border-amber-300/60 transition-colors cursor-pointer"
                    >
                      Explore Broadcasts
                    </button>
                  </div>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`px-3.5 py-2.5 text-left space-y-1 ${
                        n.is_read
                          ? 'bg-white dark:bg-transparent'
                          : 'bg-amber-50/50 dark:bg-purple-500/18'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {!n.is_read && (
                            <span
                              aria-hidden="true"
                              className="w-2 h-2 rounded-full bg-[#F5C542] shadow-[0_0_6px_rgba(245,197,66,0.9)] shrink-0"
                            />
                          )}
                          <span className="font-bold text-xs text-slate-900 dark:text-[#F7E9C4] leading-snug truncate">
                            {n.title}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="text-[10px] text-slate-400 dark:text-amber-200/60 pt-0.5">
                            {formatTimeAgo(n.created_at)}
                          </span>
                          {onDeleteNotification && (
                            <button
                              type="button"
                              onClick={() => onDeleteNotification(n)}
                              aria-label="Dismiss notification"
                              className="p-0.5 rounded text-slate-400 hover:text-rose-400 hover:bg-white/10 transition-colors cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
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

      {/* Animated Slide-Out 3D Luxury Navigation Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <div className="fixed inset-0 z-[60] flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-black/75 backdrop-blur-xs"
              onClick={() => onSetDrawerOpen(false)}
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="relative w-[308px] max-w-[86vw] bg-[#faf8f7] dark:bg-[#0d0d14] h-full shadow-[20px_0_55px_rgba(15,23,42,0.22)] dark:shadow-[20px_0_55px_rgba(0,0,0,0.9)] flex flex-col z-10 border-r border-slate-200 dark:border-white/10 overflow-hidden"
            >
              {/* Compact Drawer Header */}
              <div className="relative z-10 px-4 pt-3.5 pb-2 flex items-center justify-between border-b border-slate-200/80 dark:border-white/10">
                <div className="flex items-center gap-2 min-w-0">
                  <CrimsonCrownSvg className="w-6 h-4 shrink-0" />
                  <span className="font-display italic font-black text-sm tracking-tight truncate text-[#111115] dark:text-white">
                    FADI <span className="text-[#E11D2E] dark:text-[#EF4444]">KING</span> STORE
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onSetDrawerOpen(false)}
                  aria-label="Close navigation menu"
                  className="w-8 h-8 flex items-center justify-center rounded-xl bg-white dark:bg-[#191924] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:text-[#E11D2E] active:scale-90 transition-transform cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {settings.audio_url && (
                <div className="relative z-10 mx-3.5 mt-2.5 mb-1 px-3 py-2 rounded-xl bg-white dark:bg-[#161621] border border-slate-200 dark:border-white/10 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[9.5px] font-bold uppercase tracking-wider text-[#E11D2E] block">
                      Store Audio
                    </span>
                    <span className="text-[11px] font-semibold text-slate-900 dark:text-white truncate block">
                      {settings.audio_title || 'Background Track'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={toggleAudio}
                    className="px-2.5 py-1 rounded-full fk-crimson-btn text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    {audioPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                    {audioPlaying ? 'Pause' : 'Play'}
                  </button>
                </div>
              )}

              {/* Profile & Wallet Card */}
              <div className="relative z-10 px-3.5 pt-3 pb-2.5">
                {user && walletDisplay ? (
                  <div className="rounded-2xl fk-soft-card p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-10 h-10 rounded-full p-[2px] bg-gradient-to-br from-[#EF233C] to-[#9B0619] shrink-0">
                          {user.avatar_url ? (
                            <img
                              src={user.avatar_url}
                              alt={user.username}
                              className="w-full h-full rounded-full object-cover"
                            />
                          ) : (
                            <span className="w-full h-full rounded-full bg-[#111115] text-white text-xs font-black flex items-center justify-center">
                              {user.username.slice(0, 1).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <span className="text-[12.5px] font-extrabold text-slate-900 dark:text-white truncate max-w-[112px]">
                          @{user.username}
                        </span>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/35 text-[11.5px] font-mono font-black text-[#D90429] dark:text-[#FCA5A5] tabular-nums shrink-0">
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
                        className="flex-1 h-9 px-3 rounded-xl fk-crimson-btn text-[12.5px] font-black flex items-center justify-center gap-1.5 active:scale-95 transition-transform cursor-pointer"
                      >
                        <Wallet className="w-4 h-4" />
                        Add Funds
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onLogout();
                          onSetDrawerOpen(false);
                        }}
                        className="h-9 px-3.5 rounded-xl fk-buy-soft-btn text-[12px] font-bold flex items-center gap-1.5 active:scale-95 transition-transform cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5 text-[#E11D2E]" />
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
                    className="w-full h-11 px-4 rounded-xl fk-crimson-btn text-sm font-black flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    Continue with Email
                  </button>
                )}
              </div>

              {/* Navigation Items */}
              <div className="relative z-10 flex-1 overflow-y-auto overscroll-contain px-3.5 py-1 space-y-0.5">
                {[
                  { id: 'home' as ActiveTab, label: 'Storefront Home', icon: Home },
                  { id: 'catalog' as ActiveTab, label: 'VIP Shop & Apps', icon: ShoppingBag },
                  { id: 'channel' as ActiveTab, label: 'Live Channel Updates', icon: Radio },
                  { id: 'chat' as ActiveTab, label: 'Live Community Chat', icon: MessageSquare },
                  { id: 'wallet' as ActiveTab, label: 'Fast Wallet & Top-Up', icon: Wallet },
                  { id: 'purchases' as ActiveTab, label: 'My Purchases Vault', icon: PackageCheck },
                  { id: 'account' as ActiveTab, label: 'VIP Account Settings', icon: User },
                ].map((item, idx, arr) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  const isLast = idx === arr.length - 1;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectTab(item.id);
                        onSetDrawerOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 text-[13px] font-bold transition-all active:scale-[0.98] cursor-pointer ${
                        active
                          ? 'rounded-xl fk-crimson-btn text-white my-1'
                          : `text-slate-800 dark:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-white/5 ${
                              !isLast ? 'border-b border-slate-200/70 dark:border-white/8' : ''
                            }`
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon
                          className={`w-[18px] h-[18px] shrink-0 ${
                            active ? 'text-white' : 'text-[#E11D2E] dark:text-[#EF4444]'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      <ChevronRight
                        className={`w-4 h-4 shrink-0 ${
                          active ? 'text-white' : 'text-slate-400 dark:text-slate-500'
                        }`}
                      />
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => {
                    onSetDrawerOpen(false);
                    onOpenLiveScreen();
                  }}
                  className="w-full mt-2 flex items-center justify-between px-3.5 py-2.5 rounded-xl text-left font-bold fk-soft-card text-slate-900 dark:text-white transition-transform active:scale-[0.98] cursor-pointer"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Monitor className="w-[18px] h-[18px] shrink-0 text-[#E11D2E] dark:text-[#EF4444]" />
                    <span className="min-w-0">
                      <span className="block text-[12.5px] leading-tight">Live Stream Tutorial</span>
                      <span className="block text-[9.5px] font-medium text-slate-500 dark:text-slate-400 truncate">
                        Deposit aur App Buy Karne Ka Tarika
                      </span>
                    </span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#E11D2E] shrink-0" />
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
                    className="w-full mt-1.5 flex items-center justify-between px-3.5 py-2.5 rounded-xl text-[13px] font-black text-amber-700 dark:text-[#FFE066] bg-amber-50 dark:bg-[#1C1406] border border-amber-300 dark:border-[#F8D264]/45 transition-transform active:scale-[0.98] cursor-pointer"
                  >
                    <span className="flex items-center gap-3">
                      <BarChart3 className="w-[18px] h-[18px]" />
                      Analytics
                    </span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Footer Controls with Crisp Dual-Theme Switch */}
              <div className="relative z-10 px-3.5 pt-2.5 pb-4 space-y-2 border-t border-slate-200/80 dark:border-white/10">
                {isValidOwnerContactNumber(settings.owner_contact_number) ? (
                  <a
                    href={formatOwnerWhatsAppHref(settings.owner_contact_number)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full h-10 px-3 rounded-xl fk-crimson-btn text-[12px] font-black flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
                  >
                    <Headphones className="w-4 h-4 shrink-0" />
                    <span className="truncate">Support 24/7 ({settings.owner_contact_number})</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="w-full h-10 px-3 rounded-xl fk-buy-soft-btn text-slate-400 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-not-allowed"
                  >
                    <Headphones className="w-3.5 h-3.5" />
                    Support 24/7 (Not Set)
                  </button>
                )}

                <div className="grid grid-cols-3 gap-0.5 p-0.5 rounded-full bg-slate-200/75 dark:bg-[#181822] border border-slate-300/60 dark:border-white/10">
                  {(['USD', 'PKR', 'BOTH'] as CurrencyMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onSelectCurrencyMode(mode)}
                      className={`h-8 rounded-full text-[11.5px] font-black transition-all cursor-pointer ${
                        settings.currency_mode === mode
                          ? 'fk-crimson-btn text-white'
                          : 'text-slate-700 dark:text-slate-200 hover:text-[#E11D2E]'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>

                <div className="[&_a]:!rounded-xl [&_a]:!bg-[#111115] dark:[&_a]:!bg-white [&_a]:!text-white dark:[&_a]:!text-[#111115] [&_a]:!font-black [&_a]:!h-10 [&_a]:!py-0">
                  <PWAInstallButton />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onToggleDarkMode}
                    className="h-9 px-3 rounded-full fk-buy-soft-btn text-[12px] font-bold flex items-center justify-center gap-1.5 active:scale-95 transition-transform cursor-pointer"
                  >
                    {darkMode ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-[#E11D2E]" />}
                    {darkMode ? 'Light Mode' : 'Dark Mode'}
                  </button>
                  <button
                    type="button"
                    onClick={onToggleSoundMute}
                    className="h-9 px-3 rounded-full fk-buy-soft-btn text-[12px] font-bold flex items-center justify-center gap-1.5 active:scale-95 transition-transform cursor-pointer"
                  >
                    {soundMuted ? <VolumeX className="w-3.5 h-3.5 text-slate-400" /> : <Volume2 className="w-3.5 h-3.5 text-[#E11D2E]" />}
                    {soundMuted ? 'Muted' : 'Sound'}
                  </button>
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Clean White / Obsidian Bottom Navigation Dock + Elevated Circular Crimson VIP SHOP Orb */}
      {activeTab !== 'admin' && (
        <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[440px] z-40 pointer-events-none overflow-visible">
          <div className="pointer-events-auto relative fk-dock-float-pill px-1 pb-[calc(env(safe-area-inset-bottom)+6px)] pt-1">
            <div className="relative h-[56px] grid grid-cols-5 items-center overflow-visible">
              {/* Home */}
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => onSelectTab('home')}
                className="relative flex flex-col items-center justify-center h-full cursor-pointer"
              >
                <Home
                  className={`w-[22px] h-[22px] transition-colors ${
                    activeTab === 'home'
                      ? 'fill-[#E11D2E] text-[#E11D2E] dark:fill-[#EF4444] dark:text-[#EF4444]'
                      : 'text-[#18181B] dark:text-[#CBD5E1] stroke-[2]'
                  }`}
                />
                <span
                  className={`text-[9.5px] font-bold mt-0.5 leading-none whitespace-nowrap ${
                    activeTab === 'home'
                      ? 'text-[#E11D2E] dark:text-[#EF4444]'
                      : 'text-[#18181B] dark:text-[#CBD5E1]'
                  }`}
                >
                  Home
                </span>
              </motion.button>

              {/* Live Channel */}
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => onSelectTab('channel')}
                className="relative flex flex-col items-center justify-center h-full cursor-pointer"
              >
                <Radio
                  className={`w-[22px] h-[22px] transition-colors ${
                    activeTab === 'channel'
                      ? 'text-[#E11D2E] dark:text-[#EF4444] stroke-[2.4]'
                      : 'text-[#18181B] dark:text-[#CBD5E1] stroke-[2]'
                  }`}
                />
                <span
                  className={`text-[9px] font-bold mt-0.5 leading-none whitespace-nowrap ${
                    activeTab === 'channel'
                      ? 'text-[#E11D2E] dark:text-[#EF4444]'
                      : 'text-[#18181B] dark:text-[#CBD5E1]'
                  }`}
                >
                  Live Channel
                </span>
              </motion.button>

              {/* Center Elevated Circular Crimson VIP SHOP Orb matching screenshot */}
              <div className="relative flex items-center justify-center h-full z-20">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.06, y: -2 }}
                  whileTap={{ scale: 0.92 }}
                  onClick={() => onSelectTab('catalog')}
                  aria-label="Browse VIP Shop"
                  className="absolute -top-[18px] w-[68px] h-[68px] rounded-full fk-dock-vip-crimson-orb flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                >
                  <ShoppingCart className="w-[24px] h-[24px] text-white stroke-[2.3] -mt-0.5" />
                  <span className="text-[7.5px] font-black tracking-[0.04em] uppercase leading-none text-white whitespace-nowrap">
                    VIP SHOP
                  </span>
                </motion.button>
              </div>

              {/* Chats */}
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => onSelectTab('chat')}
                className="relative flex flex-col items-center justify-center h-full cursor-pointer"
              >
                <MessageSquare
                  className={`w-[21px] h-[21px] transition-colors ${
                    activeTab === 'chat'
                      ? 'fill-[#E11D2E]/15 text-[#E11D2E] dark:text-[#EF4444] stroke-[2.3]'
                      : 'text-[#18181B] dark:text-[#CBD5E1] stroke-[2]'
                  }`}
                />
                <span
                  className={`text-[9.5px] font-bold mt-0.5 leading-none whitespace-nowrap ${
                    activeTab === 'chat'
                      ? 'text-[#E11D2E] dark:text-[#EF4444]'
                      : 'text-[#18181B] dark:text-[#CBD5E1]'
                  }`}
                >
                  Chats
                </span>
              </motion.button>

              {/* Account */}
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => onSelectTab('account')}
                className="relative flex flex-col items-center justify-center h-full cursor-pointer"
              >
                <User
                  className={`w-[22px] h-[22px] transition-colors ${
                    activeTab === 'account' || activeTab === 'wallet' || activeTab === 'purchases'
                      ? 'fill-[#E11D2E]/15 text-[#E11D2E] dark:text-[#EF4444] stroke-[2.3]'
                      : 'text-[#18181B] dark:text-[#CBD5E1] stroke-[2]'
                  }`}
                />
                <span
                  className={`text-[9.5px] font-bold mt-0.5 leading-none whitespace-nowrap ${
                    activeTab === 'account' || activeTab === 'wallet' || activeTab === 'purchases'
                      ? 'text-[#E11D2E] dark:text-[#EF4444]'
                      : 'text-[#18181B] dark:text-[#CBD5E1]'
                  }`}
                >
                  Account
                </span>
              </motion.button>
            </div>
          </div>
        </nav>
      )}
    </>
  );
};
