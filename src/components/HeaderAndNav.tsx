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

      {/* Sticky Header: Obsidian Carbon-Black & Brushed Metallic Gold Capsule matching screenshot */}
      {activeTab !== 'admin' ? (
        <header className="sticky top-0 z-30 w-full max-w-[440px] mx-auto px-1.5 pt-1.5 pb-1 bg-[#030306]/88 backdrop-blur-md transform-gpu">
          <div className="relative overflow-hidden rounded-[22px] fk-hdr-chrome-blue px-2.5 h-[66px] grid grid-cols-[auto_1fr_auto] items-center gap-1.5 min-w-0">
            {/* Subtle Brushed Gold Top & Bottom Center Light Flares */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-28 h-[1.5px] bg-gradient-to-r from-transparent via-[#fde047] to-transparent shadow-[0_0_12px_1px_rgba(250,204,21,0.72)]"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 w-32 h-[1.5px] bg-gradient-to-r from-transparent via-[#f5c542] to-transparent shadow-[0_0_12px_1px_rgba(245,197,66,0.68)]"
            />
            {/* Geometric Diagonal Gold Bevel Lines Left & Right */}
            <svg
              viewBox="0 0 80 68"
              fill="none"
              aria-hidden="true"
              className="pointer-events-none absolute left-9 inset-y-0 w-16 h-full opacity-55"
            >
              <path d="M2 66 L36 0" stroke="#fde047" strokeWidth="1.25" />
              <path d="M18 68 L54 0" stroke="#b45309" strokeWidth="0.95" opacity="0.65" />
            </svg>
            <svg
              viewBox="0 0 80 68"
              fill="none"
              aria-hidden="true"
              className="pointer-events-none absolute right-14 inset-y-0 w-16 h-full opacity-45"
            >
              <path d="M78 66 L44 0" stroke="#fde047" strokeWidth="1.2" />
              <path d="M62 68 L26 0" stroke="#b45309" strokeWidth="0.9" opacity="0.6" />
            </svg>

            {/* Left: Circular Obsidian & Gold-Rimmed Hamburger Button */}
            <button
              type="button"
              onClick={() => onSetDrawerOpen(true)}
              aria-label="Open menu"
              className="relative z-10 fk-hdr-circle-blue flex h-[40px] w-[40px] items-center justify-center rounded-full text-white hover:brightness-115 active:scale-92 transition-all shrink-0 cursor-pointer"
            >
              <Menu className="w-[19px] h-[19px] stroke-[2.5]" />
            </button>

            {/* Center: Metallic Gold 3D Crown + Silver/Gold/Silver Wordmark + Gold Flanked Tagline */}
            <button
              type="button"
              onClick={onOpenHiddenAdmin}
              className="relative z-10 flex flex-col items-center justify-center text-center cursor-pointer active:scale-[0.98] transition-transform min-w-0 px-0.5"
            >
              <ReplicaGoldCrown className="w-[42px] h-[24px] -mb-[3px] drop-shadow-[0_2px_10px_rgba(250,204,21,0.48)]" />
              <span className="font-display italic font-black text-[17.5px] xs:text-[20px] leading-[1.02] tracking-[0.02em] whitespace-nowrap truncate max-w-full drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
                {brandWords.length >= 3 ? (
                  <>
                    <span className="bg-gradient-to-b from-[#FFFFFF] via-[#E5E7EB] to-[#9CA3AF] bg-clip-text text-transparent">
                      {brandWords[0]}
                    </span>{' '}
                    <span className="bg-gradient-to-b from-[#FFF8DC] via-[#F5C542] to-[#B45309] bg-clip-text text-transparent">
                      {brandWords[1]}
                    </span>{' '}
                    <span className="bg-gradient-to-b from-[#FFFFFF] via-[#E5E7EB] to-[#9CA3AF] bg-clip-text text-transparent">
                      {brandWords.slice(2).join(' ')}
                    </span>
                  </>
                ) : brandWords.length === 2 ? (
                  <>
                    <span className="bg-gradient-to-b from-[#FFFFFF] via-[#E5E7EB] to-[#9CA3AF] bg-clip-text text-transparent">
                      {brandWords[0]}
                    </span>{' '}
                    <span className="bg-gradient-to-b from-[#FFF8DC] via-[#F5C542] to-[#B45309] bg-clip-text text-transparent">
                      {brandWords[1]}
                    </span>
                  </>
                ) : (
                  <span className="bg-gradient-to-b from-[#FFF8DC] via-[#F5C542] to-[#B45309] bg-clip-text text-transparent">
                    {brandName}
                  </span>
                )}
              </span>
              <span className="flex items-center justify-center gap-1.5 w-full mt-[2px]">
                <span aria-hidden="true" className="h-[1px] w-4 bg-gradient-to-r from-transparent to-[#F5C542] shrink-0" />
                <span className="text-[6.2px] xs:text-[6.8px] font-bold tracking-[0.1em] text-[#E5E7EB]/90 uppercase whitespace-nowrap truncate">
                  {brandTagline}
                </span>
                <span aria-hidden="true" className="h-[1px] w-4 bg-gradient-to-l from-transparent to-[#F5C542] shrink-0" />
              </span>
            </button>

            {/* Right: Obsidian Gold-Rimmed Bell (real unread count only!) + Gold-Rimmed Real Avatar */}
            <div className="relative z-10 flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleToggleNotif}
                aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
                className="relative fk-hdr-circle-blue flex h-[36px] w-[36px] items-center justify-center rounded-full cursor-pointer active:scale-92 transition-all hover:brightness-115"
              >
                <Bell
                  key={`bell_${bellPulseKey}`}
                  className={`w-[17px] h-[17px] stroke-[2.1] ${
                    bellPulseKey > 0
                      ? 'text-[#FDE047] animate-bell-ring'
                      : unreadCount > 0
                      ? 'text-[#FDE047] animate-bell-ring-loop'
                      : 'text-[#FEF3C7]'
                  }`}
                />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 z-20 min-w-[16px] h-[16px] px-1 rounded-full bg-gradient-to-b from-[#FDE047] to-[#D97706] border border-[#FFFBEB]/90 text-[#1A1102] text-[9px] font-black flex items-center justify-center tabular-nums shadow-[0_0_10px_rgba(250,204,21,0.85)]">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => (user ? onSelectTab('account') : onOpenAuth())}
                aria-label={user ? `${user.username} Profile` : 'VIP Profile'}
                className="relative w-[42px] h-[42px] rounded-full p-[1.8px] bg-gradient-to-br from-[#FEF9C3] via-[#F5C542] to-[#92400E] shadow-[0_0_12px_rgba(245,197,66,0.48)] active:scale-92 transition-transform cursor-pointer shrink-0"
              >
                <span className="w-full h-full rounded-full bg-[#090806] flex flex-col items-center justify-center overflow-hidden">
                  {user && user.avatar_url && !headerAvatarFailed ? (
                    <ResolvedImage
                      src={user.avatar_url}
                      alt={user.username}
                      loading="eager"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={() => setHeaderAvatarFailed(true)}
                      className="w-full h-full object-cover object-center"
                    />
                  ) : (
                    <>
                      <ReplicaGoldCrown className="w-[18px] h-[11px] -mb-0.5" />
                      <span className="font-display font-black text-[8.5px] leading-none tracking-[0.04em] bg-gradient-to-b from-[#FFF8DC] to-[#D97706] bg-clip-text text-transparent">
                        FK
                      </span>
                    </>
                  )}
                </span>
                {user && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-[#10B981] border-[2px] border-[#090806] shadow-[0_0_8px_rgba(16,185,129,0.9)]"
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
              <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-slate-100 dark:border-[#F5C542]/40 gap-2 shrink-0 bg-slate-50/80 dark:bg-gradient-to-r dark:from-[#1B1406] dark:via-[#08090F] dark:to-[#071127]">
                <div className="flex items-center gap-2 min-w-0">
                  <Bell className={`w-4 h-4 text-amber-500 dark:text-[#F5D078] shrink-0 ${unreadCount > 0 ? 'animate-bell-ring' : ''}`} />
                  <span className="font-luxury font-bold text-xs sm:text-sm fk-gold-text truncate">
                    Alerts ({notifications.length})
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={onToggleSoundMute}
                    title={soundMuted ? 'Unmute alert sound' : 'Mute alert sound'}
                    aria-label={soundMuted ? 'Unmute alert sound' : 'Mute alert sound'}
                    className="p-1.5 rounded-lg text-amber-200/85 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    {soundMuted ? <VolumeX className="w-3.5 h-3.5 text-slate-400" /> : <Volume2 className="w-3.5 h-3.5 text-[#F5C542]" />}
                  </button>
                  {notifications.length > 0 && onClearAllNotifications && (
                    <button
                      type="button"
                      onClick={() => onClearAllNotifications()}
                      className="px-2 py-1 rounded-lg text-[10px] font-bold text-amber-200/90 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      Clear all
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    aria-label="Close alerts"
                    className="text-slate-400 hover:text-slate-700 dark:text-amber-200/80 dark:hover:text-white p-1 rounded-lg hover:bg-slate-200/60 dark:hover:bg-white/10 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto overscroll-contain divide-y divide-slate-100 dark:divide-amber-300/12">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center space-y-3">
                    <div className="w-11 h-11 mx-auto rounded-2xl fk-well-3d border border-amber-300/35 flex items-center justify-center text-[#F4CE74] shadow-[0_0_20px_rgba(168,85,247,0.28)]">
                      <Bell className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <p className="font-display font-bold text-xs sm:text-sm text-slate-900 dark:text-[#F8E2A3]">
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
              className="relative w-[308px] max-w-[86vw] bg-[#06040D] h-full shadow-[20px_0_55px_rgba(0,0,0,0.96),4px_0_24px_rgba(168,85,247,0.22)] flex flex-col z-10 border-r-[1.5px] border-[#F8D264]/75 overflow-hidden"
            >
              {/* Top & Bottom Silk Wave Ambient Glows */}
              <svg
                viewBox="0 0 310 110"
                fill="none"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="pointer-events-none absolute top-0 inset-x-0 w-full h-24 opacity-90 z-0"
              >
                <defs>
                  <linearGradient id="drwTopWave" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#4C1D95" stopOpacity="0.15" />
                    <stop offset="55%" stopColor="#9333EA" stopOpacity="0.7" />
                    <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.35" />
                  </linearGradient>
                </defs>
                <path d="M0 0 H310 V52 C245 78, 175 18, 0 88 Z" fill="url(#drwTopWave)" />
                <path d="M0 86 C140 24, 232 82, 310 42" stroke="#FDE047" strokeWidth="1.6" strokeOpacity="0.75" />
              </svg>

              <svg
                viewBox="0 0 310 90"
                fill="none"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 inset-x-0 w-full h-20 opacity-90 z-0"
              >
                <defs>
                  <linearGradient id="drwBotWave" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#6D28D9" stopOpacity="0.82" />
                    <stop offset="52%" stopColor="#9333EA" stopOpacity="0.78" />
                    <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.52" />
                  </linearGradient>
                </defs>
                <path d="M0 90 V42 C72 16, 178 72, 310 22 V90 Z" fill="url(#drwBotWave)" />
                <path d="M0 54 C96 18, 200 68, 310 18" stroke="#FDE047" strokeWidth="1.8" strokeOpacity="0.85" />
              </svg>

              {/* Compact Drawer Close Row (no duplicate top logo/name) */}
              <div className="relative z-10 px-3.5 pt-2.5 pb-1 flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => onSetDrawerOpen(false)}
                  aria-label="Close navigation menu"
                  className="w-8 h-8 flex items-center justify-center rounded-full bg-[#0C0916]/85 border border-[#F8D264]/45 text-[#FEF08A] hover:bg-white/10 active:scale-90 transition-transform cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {settings.audio_url && (
                <div className="relative z-10 mx-3.5 mb-2 px-3 py-2 rounded-xl bg-[#1A0D33]/85 border border-[#C084FC]/45 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[9.5px] font-bold uppercase tracking-wider text-[#FFE066] block">
                      Store Audio
                    </span>
                    <span className="text-[11px] font-semibold text-white truncate block">
                      {settings.audio_title || 'Background Track'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={toggleAudio}
                    className="px-2.5 py-1 rounded-full bg-gradient-to-r from-[#FFF099] via-[#F5C542] to-[#E59E16] text-[#1A1102] text-[11px] font-black flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    {audioPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                    {audioPlaying ? 'Pause' : 'Play'}
                  </button>
                </div>
              )}

              {/* Profile & Wallet Card */}
              <div className="relative z-10 px-3.5 pb-3">
                {user && walletDisplay ? (
                  <div className="rounded-2xl bg-[#0A0814]/92 border border-[#F8D264]/50 p-3 space-y-2.5 shadow-[0_6px_22px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.06)]">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-10 h-10 rounded-full p-[2px] bg-gradient-to-br from-[#FFF9C4] via-[#F5C542] to-[#B45309] shrink-0 shadow-[0_0_10px_rgba(248,210,100,0.35)]">
                          {user.avatar_url ? (
                            <img
                              src={user.avatar_url}
                              alt={user.username}
                              className="w-full h-full rounded-full object-cover"
                            />
                          ) : (
                            <span className="w-full h-full rounded-full bg-gradient-to-br from-purple-700 to-indigo-950 text-[#FFE066] text-xs font-black flex items-center justify-center">
                              {user.username.slice(0, 1).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <span className="text-[12.5px] font-extrabold text-white truncate max-w-[112px]">
                          @{user.username}
                        </span>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-[#06040D] border border-[#F8D264]/60 text-[11.5px] font-mono font-black text-[#FFE066] tabular-nums shrink-0 shadow-[0_0_10px_rgba(248,210,100,0.18)]">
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
                        className="flex-1 h-9 px-3 rounded-xl bg-gradient-to-b from-[#FFF3A1] via-[#F5C542] to-[#D98A0C] text-[#1A1102] text-[12.5px] font-black flex items-center justify-center gap-1.5 shadow-[0_0_16px_rgba(248,210,100,0.42)] active:scale-95 transition-transform cursor-pointer"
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
                        className="h-9 px-3.5 rounded-xl bg-[#0B0815] border border-[#F8D264]/55 text-white text-[12px] font-bold flex items-center gap-1.5 active:scale-95 transition-transform cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5 text-[#FFE066]" />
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
                    className="w-full h-11 px-4 rounded-xl bg-gradient-to-b from-[#FFF3A1] via-[#F5C542] to-[#D98A0C] text-[#1A1102] text-sm font-black flex items-center justify-center gap-2 shadow-[0_0_18px_rgba(248,210,100,0.45)] cursor-pointer"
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
                          ? 'rounded-full bg-gradient-to-r from-[#6D28D9] via-[#7C3AED] to-[#4C1D95] border border-[#F8D264]/85 text-white shadow-[0_0_20px_rgba(147,51,234,0.6),0_4px_12px_rgba(248,210,100,0.22)] my-1'
                          : `text-white/95 hover:text-[#FEF08A] hover:bg-white/5 ${
                              !isLast ? 'border-b border-white/10' : ''
                            }`
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon
                          className={`w-[18px] h-[18px] shrink-0 ${
                            active ? 'text-[#FFE066]' : 'text-[#F5C542]'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      <ChevronRight
                        className={`w-4 h-4 shrink-0 ${
                          active ? 'text-[#FEF08A]' : 'text-white/80'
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
                  className="w-full mt-1.5 flex items-center justify-between px-3.5 py-2.5 rounded-xl text-left font-bold bg-[#1D0F38]/85 border border-[#C084FC]/45 text-white transition-transform active:scale-[0.98] cursor-pointer"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Monitor className="w-[18px] h-[18px] shrink-0 text-[#C084FC]" />
                    <span className="min-w-0">
                      <span className="block text-[12.5px] leading-tight">Live Stream Tutorial</span>
                      <span className="block text-[9.5px] font-medium text-purple-200/80 truncate">
                        Deposit aur App Buy Karne Ka Tarika
                      </span>
                    </span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#C084FC] shrink-0" />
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
                    className="w-full mt-1.5 flex items-center justify-between px-3.5 py-2.5 rounded-xl text-[13px] font-black text-[#FFE066] bg-[#1C1406]/85 border border-[#F8D264]/45 transition-transform active:scale-[0.98] cursor-pointer"
                  >
                    <span className="flex items-center gap-3">
                      <BarChart3 className="w-[18px] h-[18px]" />
                      Analytics
                    </span>
                    <ChevronRight className="w-4 h-4 text-[#FFE066]" />
                  </button>
                )}
              </div>

              {/* Stacked Gold Footer Controls */}
              <div className="relative z-10 px-3.5 pt-2.5 pb-4 space-y-2">
                {isValidOwnerContactNumber(settings.owner_contact_number) ? (
                  <a
                    href={formatOwnerWhatsAppHref(settings.owner_contact_number)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full h-10 px-3 rounded-xl bg-gradient-to-b from-[#FFF3A1] via-[#F5C542] to-[#D98A0C] text-[#1A1102] text-[12px] font-black flex items-center justify-center gap-2 shadow-[0_0_16px_rgba(248,210,100,0.42)] active:scale-[0.98] transition-transform"
                  >
                    <Headphones className="w-4 h-4 shrink-0" />
                    <span className="truncate">Support 24/7 ({settings.owner_contact_number})</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="w-full h-10 px-3 rounded-xl bg-[#0D0B14] border border-[#F8D264]/25 text-white/45 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-not-allowed"
                  >
                    <Headphones className="w-3.5 h-3.5" />
                    Support 24/7 (Not Set)
                  </button>
                )}

                <div className="grid grid-cols-3 gap-0.5 p-0.5 rounded-full bg-[#090710]/95 border border-[#F8D264]/50">
                  {(['USD', 'PKR', 'BOTH'] as CurrencyMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onSelectCurrencyMode(mode)}
                      className={`h-8 rounded-full text-[11.5px] font-black transition-all cursor-pointer ${
                        settings.currency_mode === mode
                          ? 'bg-gradient-to-b from-[#FFF3A1] via-[#F5C542] to-[#D98A0C] text-[#1A1102] shadow-[0_0_12px_rgba(248,210,100,0.45)]'
                          : 'text-white/90 hover:text-[#FEF08A]'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>

                <div className="[&_a]:!rounded-xl [&_a]:!bg-gradient-to-b [&_a]:!from-[#FFF3A1] [&_a]:!via-[#F5C542] [&_a]:!to-[#D98A0C] [&_a]:!text-[#1A1102] [&_a]:!font-black [&_a]:!h-10 [&_a]:!py-0 [&_a]:!shadow-[0_0_16px_rgba(248,210,100,0.42)]">
                  <PWAInstallButton />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onToggleDarkMode}
                    className="h-9 px-3 rounded-full bg-[#090710]/92 border border-[#F8D264]/55 text-[12px] font-bold text-white flex items-center justify-center gap-1.5 active:scale-95 transition-transform cursor-pointer"
                  >
                    {darkMode ? <Sun className="w-3.5 h-3.5 text-[#FFE066]" /> : <Moon className="w-3.5 h-3.5 text-[#FFE066]" />}
                    {darkMode ? 'Light' : 'Night'}
                  </button>
                  <button
                    type="button"
                    onClick={onToggleSoundMute}
                    className="h-9 px-3 rounded-full bg-[#090710]/92 border border-[#F8D264]/55 text-[12px] font-bold text-white flex items-center justify-center gap-1.5 active:scale-95 transition-transform cursor-pointer"
                  >
                    {soundMuted ? <VolumeX className="w-3.5 h-3.5 text-white/75" /> : <Volume2 className="w-3.5 h-3.5 text-[#FFE066]" />}
                    {soundMuted ? 'Muted' : 'Sound'}
                  </button>
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Obsidian Glass Dock: Blue/Gold/Purple Outer Rim + Gold Inner Frame + Square Gold VIP SHOP Box */}
      {activeTab !== 'admin' && (
        <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[440px] z-40 px-1.5 pb-[calc(env(safe-area-inset-bottom)+10px)] pt-3.5 pointer-events-none overflow-visible">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#020308]/94 via-[#020308]/48 to-transparent"
          />

          <div className="pointer-events-auto relative fk-dock-float-pill rounded-[22px] p-[5px]">
            {/* Inner Gold-Bordered 5-Column Rounded Frame */}
            <div className="relative fk-dock-inner-gold rounded-[16px] h-[54px] grid grid-cols-5 items-center overflow-visible">
              {/* Home */}
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => onSelectTab('home')}
                className="relative flex flex-col items-center justify-center h-full cursor-pointer border-r border-white/[0.08]"
              >
                {activeTab === 'home' && (
                  <motion.span
                    layoutId="dockActiveArch"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0.5 rounded-[13px] fk-dock-active-box"
                  />
                )}
                <Home
                  className={`relative z-10 w-[21px] h-[21px] transition-colors ${
                    activeTab === 'home'
                      ? 'fill-[#F5C542] text-[#FDE047] drop-shadow-[0_0_8px_rgba(250,204,21,0.72)]'
                      : 'text-[#E5E7EB] stroke-[2.1]'
                  }`}
                />
                <span
                  className={`relative z-10 text-[9px] font-bold mt-0.5 leading-none whitespace-nowrap ${
                    activeTab === 'home' ? 'text-[#FEF3C7]' : 'text-[#D1D5DB]'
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
                {activeTab === 'channel' && (
                  <motion.span
                    layoutId="dockActiveArch"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0.5 rounded-[13px] fk-dock-active-box"
                  />
                )}
                <Radio
                  className={`relative z-10 w-[21px] h-[21px] transition-colors ${
                    activeTab === 'channel'
                      ? 'text-[#FDE047] drop-shadow-[0_0_8px_rgba(250,204,21,0.72)]'
                      : 'text-[#E5E7EB] stroke-[2.1]'
                  }`}
                />
                <span
                  className={`relative z-10 text-[8.5px] font-semibold mt-0.5 leading-none whitespace-nowrap ${
                    activeTab === 'channel' ? 'text-[#FEF3C7]' : 'text-[#D1D5DB]'
                  }`}
                >
                  Live Channel
                </span>
              </motion.button>

              {/* Center Rounded-Square Obsidian & Molten-Gold VIP SHOP Tile */}
              <div className="relative flex items-center justify-center h-full z-20">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.05, y: -1 }}
                  whileTap={{ scale: 0.92 }}
                  onClick={() => onSelectTab('catalog')}
                  aria-label="Browse VIP Shop"
                  className="absolute -top-[10px] w-[70px] xs:w-[76px] h-[64px] rounded-[15px] fk-dock-vip-square flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                >
                  <svg viewBox="0 0 48 38" fill="none" className="w-[31px] h-[25px] -mt-0.5 drop-shadow-[0_0_8px_rgba(250,204,21,0.45)]" aria-hidden="true">
                    <defs>
                      <linearGradient id="vipDockCartGold" x1="10" y1="2" x2="38" y2="36" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#FFFBEB" />
                        <stop offset="45%" stopColor="#FACC15" />
                        <stop offset="100%" stopColor="#B45309" />
                      </linearGradient>
                    </defs>
                    <path d="M18 11.5L16.5 6L21.5 9.2L24 4L26.5 9.2L31.5 6L30 11.5H18Z" fill="url(#vipDockCartGold)" />
                    <path d="M7.5 11.5H12L15.5 25.5H34.5L38 14.5H13.5" stroke="url(#vipDockCartGold)" strokeWidth="2.9" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M15.5 24.5L13.5 14.5H37L34 24.5H15.5Z" fill="url(#vipDockCartGold)" />
                    <circle cx="19" cy="31.5" r="2.9" fill="url(#vipDockCartGold)" />
                    <circle cx="31.5" cy="31.5" r="2.9" fill="url(#vipDockCartGold)" />
                  </svg>
                  <span className="text-[8.5px] font-black tracking-[0.04em] uppercase leading-none whitespace-nowrap bg-gradient-to-b from-[#FEF9C3] via-[#FACC15] to-[#D97706] bg-clip-text text-transparent">
                    VIP SHOP
                  </span>
                </motion.button>
                {/* Tiny Centered Molten-Gold Upward Triangle Wedge Beneath Square Tile */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-[7px] left-1/2 -translate-x-1/2 w-0 h-0 border-l-[6px] border-r-[6px] border-b-[6px] border-l-transparent border-r-transparent border-b-[#FACC15] drop-shadow-[0_0_6px_rgba(250,204,21,0.85)]"
                />
              </div>

              {/* Chats */}
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => onSelectTab('chat')}
                className="relative flex flex-col items-center justify-center h-full cursor-pointer border-r border-white/[0.08]"
              >
                {activeTab === 'chat' && (
                  <motion.span
                    layoutId="dockActiveArch"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0.5 rounded-[13px] fk-dock-active-box"
                  />
                )}
                <MessageSquare
                  className={`relative z-10 w-[20px] h-[20px] transition-colors ${
                    activeTab === 'chat'
                      ? 'fill-[#F5C542]/25 text-[#FDE047] drop-shadow-[0_0_8px_rgba(250,204,21,0.72)]'
                      : 'text-[#E5E7EB] stroke-[2.1]'
                  }`}
                />
                <span
                  className={`relative z-10 text-[9px] font-semibold mt-0.5 leading-none whitespace-nowrap ${
                    activeTab === 'chat' ? 'text-[#FEF3C7]' : 'text-[#D1D5DB]'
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
                {(activeTab === 'account' || activeTab === 'wallet' || activeTab === 'purchases') && (
                  <motion.span
                    layoutId="dockActiveArch"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0.5 rounded-[13px] fk-dock-active-box"
                  />
                )}
                <User
                  className={`relative z-10 w-[21px] h-[21px] transition-colors ${
                    activeTab === 'account' || activeTab === 'wallet' || activeTab === 'purchases'
                      ? 'fill-[#F5C542]/25 text-[#FDE047] drop-shadow-[0_0_8px_rgba(250,204,21,0.72)]'
                      : 'text-[#E5E7EB] stroke-[2.1]'
                  }`}
                />
                <span
                  className={`relative z-10 text-[9px] font-semibold mt-0.5 leading-none whitespace-nowrap ${
                    activeTab === 'account' || activeTab === 'wallet' || activeTab === 'purchases'
                      ? 'text-[#FEF3C7]'
                      : 'text-[#D1D5DB]'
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
