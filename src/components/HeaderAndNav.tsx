import React, { useEffect, useRef, useState } from 'react';
import {
  Menu,
  Bell,
  ShoppingBag,
  Zap,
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
  Trash2,
  Coins,
  Headphones,
  Monitor,
} from 'lucide-react';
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
import { useResolvedMediaUrl } from './ResolvedMedia';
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
  purchasesCount: number;
  activeTab: ActiveTab;
  darkMode: boolean;
  soundMuted: boolean;
  onToggleDarkMode: () => void;
  onToggleSoundMute: () => void;
  onSelectCurrencyMode: (mode: CurrencyMode) => void;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenHiddenAdmin: () => void;
  onOpenLiveScreen: () => void;
  onOpenAuth: () => void;
  onLogout: () => void;
  onMarkNotificationsRead: () => void;
  onDeleteNotification: (notif: AppNotification) => void;
  onClearAllNotifications: () => void;
}

export const HeaderAndNav: React.FC<HeaderAndNavProps> = ({
  settings,
  announcements,
  notifications,
  user,
  purchasesCount,
  activeTab,
  darkMode,
  soundMuted,
  onToggleDarkMode,
  onToggleSoundMute,
  onSelectCurrencyMode,
  onSelectTab,
  onOpenHiddenAdmin,
  onOpenLiveScreen,
  onOpenAuth,
  onLogout,
  onMarkNotificationsRead,
  onDeleteNotification,
  onClearAllNotifications,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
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
    { id: 'home', label: 'Store' },
    { id: 'catalog', label: 'Catalog' },
    { id: 'channel', label: 'Channel' },
    { id: 'chat', label: 'Live Chat' },
    { id: 'wallet', label: 'Wallet' },
  ];

  const walletDisplay = user ? formatPriceDisplay(user.wallet_balance, settings) : null;
  const brandName = settings.site_name || 'FADI KING MD';
  const brandTagline = settings.site_tagline || 'VIP TOOLKIT. UNLOCKED.';

  return (
    <>
      {resolvedAudioUrl && (
        <audio ref={audioRef} src={resolvedAudioUrl} loop preload="metadata" />
      )}

      {/* Top Scrolling Announcement Bar */}
      {announcements.length > 0 && (
        <div className="bg-[#0B1324] dark:bg-[#030712] text-white h-8 overflow-hidden flex items-center border-b border-slate-800/80 text-xs">
          <div className="animate-marquee flex items-center gap-12 whitespace-nowrap px-4">
            {[...announcements, ...announcements].map((ann, idx) => (
              <span key={`${ann.id}-${idx}`} className="inline-flex items-center gap-2 text-slate-200 font-medium">
                <Zap className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                {ann.link_url ? (
                  <a
                    href={ann.link_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-blue-300 underline underline-offset-2"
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

      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 w-full bg-white/95 dark:bg-[#090F1E]/95 backdrop-blur-md border-b border-slate-100 dark:border-slate-800/80 transition-colors overflow-x-clip">
        <div className="max-w-6xl mx-auto px-2 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-1.5 min-w-0">
          {/* Left: Hamburger + Brand Logo (Brand name triggers Hidden Admin Panel) */}
          <div className="flex items-center gap-1 sm:gap-3 min-w-0 flex-1 md:flex-initial">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              className="h-9 w-9 sm:h-10 sm:w-10 flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 transition-all shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={onOpenHiddenAdmin}
              className="flex flex-col items-start text-left min-w-0 cursor-pointer active:scale-95 transition-transform"
            >
              <span className="flex items-center gap-1 font-display font-extrabold text-[13px] sm:text-lg tracking-tight text-slate-900 dark:text-white max-w-full">
                <Zap className="w-3.5 h-3.5 sm:w-5 sm:h-5 text-blue-600 dark:text-blue-400 fill-blue-600 dark:fill-blue-400 shrink-0" />
                <span className="truncate">{brandName}</span>
              </span>
              <span className="text-[8px] sm:text-[10px] font-bold tracking-[0.12em] sm:tracking-[0.16em] text-blue-600 dark:text-blue-400 uppercase truncate max-w-full">
                {brandTagline}
              </span>
            </button>
          </div>

          {/* Desktop Inline Nav (No visible Admin link) */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`whitespace-nowrap shrink-0 py-1.5 transition-colors border-b-2 active:scale-95 ${
                  activeTab === item.id
                    ? 'text-blue-600 dark:text-blue-400 border-blue-600 dark:border-blue-400 font-semibold'
                    : 'border-transparent hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Right: Currency Toggle, Sound Toggle, Dark Mode Toggle, Audio Player, Wallet, Notifications, Bag */}
          <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0 relative">
            {/* Compact USD / PKR Currency Switcher */}
            <button
              type="button"
              onClick={() =>
                onSelectCurrencyMode(settings.currency_mode === 'PKR' ? 'USD' : 'PKR')
              }
              title="Switch Display Currency (USD / PKR)"
              className="h-7 sm:h-8 px-1.5 sm:px-2 rounded-lg sm:rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[10px] sm:text-[11px] font-mono font-bold text-slate-700 dark:text-slate-200 hover:border-blue-500 flex items-center gap-1 active:scale-95 transition-all"
            >
              <Coins className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
              <span>{settings.currency_mode === 'PKR' ? 'PKR' : 'USD'}</span>
            </button>

            {/* Click Sound Mute / Unmute Toggle */}
            <button
              type="button"
              onClick={onToggleSoundMute}
              title={soundMuted ? 'Unmute Sound & Message Tones' : 'Mute Sound & Message Tones'}
              aria-label={soundMuted ? 'Unmute sound' : 'Mute sound'}
              className="h-8 w-7 sm:h-9 sm:w-9 flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-90 transition-all"
            >
              {soundMuted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />}
            </button>

            {/* Persistent Dark Mode Toggle */}
            <button
              type="button"
              onClick={onToggleDarkMode}
              title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label="Toggle dark mode"
              className="h-8 w-7 sm:h-9 sm:w-9 flex items-center justify-center rounded-xl text-slate-600 dark:text-amber-300 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-90 transition-all"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {settings.audio_url && (
              <button
                type="button"
                onClick={toggleAudio}
                title={settings.audio_title || 'Background Audio'}
                aria-label="Toggle store audio"
                className={`min-h-[38px] px-2 rounded-full border text-xs font-semibold flex items-center gap-1 transition-all active:scale-95 ${
                  audioPlaying
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                {audioPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              </button>
            )}

            <div className="hidden sm:flex">
              <PWAInstallButton compact />
            </div>

            {user && walletDisplay ? (
              <button
                type="button"
                onClick={() => onSelectTab('wallet')}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 font-mono text-xs font-semibold tabular-nums transition-all active:scale-95 min-h-[38px]"
                title={walletDisplay.secondary ? `${walletDisplay.primary} (${walletDisplay.secondary})` : 'Wallet Balance'}
              >
                <Wallet className="w-3.5 h-3.5" />
                {walletDisplay.primary}
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-all active:scale-95 min-h-[38px]"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In
              </button>
            )}

            {/* Live Screen Video Guide Button */}
            <button
              type="button"
              onClick={onOpenLiveScreen}
              title="Live Screen — Deposit aur App Buy Karne Ka Tarika"
              aria-label="Live Screen — Deposit aur App Buy Karne Ka Tarika"
              className="h-8 w-8 sm:h-9 sm:w-auto sm:px-2.5 rounded-xl bg-indigo-500/15 dark:bg-indigo-500/20 border border-indigo-400/40 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-600 hover:text-white flex items-center justify-center gap-1.5 active:scale-95 transition-all shrink-0 relative"
            >
              <Monitor className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline text-xs font-bold whitespace-nowrap">Live Screen</span>
              <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-white dark:ring-[#090F1E]" />
            </button>

            {/* Notification Bell with Blinking/Pulse Animation when unread alerts exist */}
            <div className="relative">
              <button
                type="button"
                onClick={handleToggleNotif}
                aria-label="Notifications"
                className={`h-8 w-8 sm:h-10 sm:w-10 flex items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 transition-all relative ${
                  unreadCount > 0
                    ? 'text-blue-600 dark:text-blue-400 bg-blue-50/80 dark:bg-blue-950/50 animate-pulse'
                    : 'text-slate-700 dark:text-slate-200'
                }`}
              >
                <Bell className={`w-4 h-4 sm:w-5 sm:h-5 ${unreadCount > 0 ? 'animate-bounce' : ''}`} />
                {unreadCount > 0 && (
                  <span className="absolute top-0.5 right-0.5 flex h-4 min-w-[16px]">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-500 opacity-80" />
                    <span className="relative inline-flex items-center justify-center rounded-full h-4 min-w-[16px] px-1 bg-rose-600 text-white text-[10px] font-bold tabular-nums">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setNotifOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-[min(calc(100vw-1rem),24rem)] bg-white dark:bg-[#0D1424] rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 z-50 overflow-hidden">
                    <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800 gap-2">
                      <span className="font-display font-bold text-sm text-slate-900 dark:text-white">
                        Alert Center ({notifications.length})
                      </span>
                      <div className="flex items-center gap-1.5">
                        {notifications.length > 0 && (
                          <button
                            type="button"
                            onClick={onClearAllNotifications}
                            className="px-2 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 text-[11px] font-semibold flex items-center gap-1"
                          >
                            <Trash2 className="w-3 h-3" />
                            Clear All
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setNotifOpen(false)}
                          className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                      {notifications.length === 0 ? (
                        <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                          No notifications yet.
                        </div>
                      ) : (
                        notifications.map((n) => (
                          <div
                            key={n.id}
                            className={`px-4 py-3 text-left flex items-start justify-between gap-2.5 ${
                              n.is_read
                                ? 'bg-white dark:bg-[#0D1424]'
                                : 'bg-blue-50/40 dark:bg-blue-950/30'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-xs text-slate-900 dark:text-white truncate">
                                  {n.title}
                                </span>
                                <span className="text-[11px] text-slate-400 shrink-0">
                                  {formatTimeAgo(n.created_at)}
                                </span>
                              </div>
                              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                                {n.body}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onDeleteNotification(n)}
                              title="Delete notification"
                              aria-label="Delete notification"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 shrink-0 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Purchases / Bag Button */}
            <button
              type="button"
              onClick={() => onSelectTab('purchases')}
              aria-label="My Purchases"
              className="h-8 w-8 sm:h-10 sm:w-10 flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 transition-all relative"
            >
              <ShoppingBag className="w-4 h-4 sm:w-5 sm:h-5" />
              {purchasesCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-blue-600 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                  {purchasesCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Slide-out Navigation Drawer (No visible Admin button — clicking Brand Name opens Admin) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-[#0D1424] h-full shadow-2xl flex flex-col z-10 border-r border-slate-100 dark:border-slate-800">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onOpenHiddenAdmin();
                }}
                className="flex items-center gap-2 text-left active:scale-95 transition-transform"
              >
                <Zap className="w-5 h-5 text-blue-600 dark:text-blue-400 fill-blue-600 dark:fill-blue-400" />
                <span className="font-display font-extrabold text-lg text-slate-900 dark:text-white">
                  {brandName}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {settings.audio_url && (
              <div className="px-4 py-3 bg-blue-50/70 dark:bg-blue-950/40 border-b border-blue-100 dark:border-blue-900/50 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 block">
                    Store Audio
                  </span>
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate block">
                    {settings.audio_title || 'Background Track'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={toggleAudio}
                  className="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold flex items-center gap-1 shrink-0 active:scale-95"
                >
                  {audioPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {audioPlaying ? 'Pause' : 'Play'}
                </button>
              </div>
            )}

            <div className="p-4 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-100 dark:border-slate-800">
              {user && walletDisplay ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {user.avatar_url ? (
                        <img
                          src={user.avatar_url}
                          alt={user.username}
                          className="w-7 h-7 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                        />
                      ) : (
                        <span className="w-7 h-7 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                          {user.username.slice(0, 1).toUpperCase()}
                        </span>
                      )}
                      <span className="text-xs font-semibold text-slate-900 dark:text-white truncate max-w-[130px]">
                        @{user.username}
                      </span>
                    </div>
                    <span className="text-xs font-mono font-bold text-blue-600 dark:text-blue-400 tabular-nums shrink-0">
                      {walletDisplay.primary}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectTab('wallet');
                        setDrawerOpen(false);
                      }}
                      className="flex-1 py-2 px-3 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 active:scale-95"
                    >
                      Add Funds
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onLogout();
                        setDrawerOpen(false);
                      }}
                      className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 flex items-center gap-1"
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
                    setDrawerOpen(false);
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 flex items-center justify-center gap-2 active:scale-95"
                >
                  <LogIn className="w-4 h-4" />
                  Continue with Email
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-1">
              {[
                { id: 'home' as ActiveTab, label: 'Storefront Home', icon: Home },
                { id: 'catalog' as ActiveTab, label: 'All Tools & Apps', icon: ShoppingBag },
                { id: 'channel' as ActiveTab, label: 'Official Channel & Updates', icon: Radio },
                { id: 'chat' as ActiveTab, label: 'Live Community Chat', icon: MessageSquare },
                { id: 'wallet' as ActiveTab, label: 'Wallet & Top-Up', icon: Wallet },
                { id: 'purchases' as ActiveTab, label: 'My Purchases Vault', icon: PackageCheck },
                { id: 'account' as ActiveTab, label: 'Account Settings', icon: User },
              ].map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(item.id);
                      setDrawerOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-medium transition-colors ${
                      active
                        ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 font-semibold'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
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
                  setDrawerOpen(false);
                  onOpenLiveScreen();
                }}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-left font-semibold text-indigo-600 dark:text-indigo-300 bg-indigo-50/70 dark:bg-indigo-950/40 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Monitor className="w-4 h-4 shrink-0" />
                  <span className="min-w-0">
                    <span className="block text-sm leading-tight">Live Screen</span>
                    <span className="block text-[10px] font-medium text-indigo-500 dark:text-indigo-400 truncate">
                      Deposit aur App Buy Karne Ka Tarika
                    </span>
                  </span>
                </span>
                <ChevronRight className="w-4 h-4 text-indigo-400 shrink-0" />
              </button>
            </div>

            {/* Quick Controls Footer in Drawer */}
            <div className="p-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
              {isValidOwnerContactNumber(settings.owner_contact_number) ? (
                <a
                  href={formatOwnerWhatsAppHref(settings.owner_contact_number)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <Headphones className="w-3.5 h-3.5" />
                  Owner Support ({settings.owner_contact_number})
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  className="w-full py-2 px-3 rounded-xl bg-slate-100 dark:bg-slate-800/70 text-slate-400 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-not-allowed"
                >
                  <Headphones className="w-3.5 h-3.5" />
                  Owner Support (Not Set)
                </button>
              )}

              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900">
                {(['USD', 'PKR', 'BOTH'] as CurrencyMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onSelectCurrencyMode(mode)}
                    className={`py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                      settings.currency_mode === mode
                        ? 'bg-blue-600 text-white'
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
                  className="flex-1 py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5"
                >
                  {darkMode ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
                  {darkMode ? 'Light' : 'Night'}
                </button>
                <button
                  type="button"
                  onClick={onToggleSoundMute}
                  className="flex-1 py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5"
                >
                  {soundMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-blue-500" />}
                  {soundMuted ? 'Muted' : 'Click FX'}
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#090F1E]/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800 pb-[env(safe-area-inset-bottom)] transition-colors">
        <div className="grid grid-cols-5 items-center h-16 px-1">
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className={`flex flex-col items-center justify-center min-h-[44px] active:scale-90 transition-transform ${
              activeTab === 'home' ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Home className={`w-5 h-5 ${activeTab === 'home' ? 'fill-blue-600/15' : ''}`} />
            <span className="text-[10px] font-semibold mt-0.5">Home</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('channel')}
            className={`flex flex-col items-center justify-center min-h-[44px] active:scale-90 transition-transform ${
              activeTab === 'channel' ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Radio className="w-5 h-5" />
            <span className="text-[10px] font-semibold mt-0.5">Channel</span>
          </button>

          <div className="flex flex-col items-center justify-center -mt-4">
            <button
              type="button"
              onClick={() => onSelectTab('catalog')}
              aria-label="Browse Shop"
              className="w-13 h-13 rounded-full bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/35 flex flex-col items-center justify-center border-4 border-white dark:border-[#090F1E] active:scale-90 transition-transform"
            >
              <ShoppingBag className="w-5 h-5" />
            </button>
            <span
              className={`text-[10px] font-semibold mt-0.5 ${
                activeTab === 'catalog' ? 'text-blue-600 dark:text-blue-400' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Shop
            </span>
          </div>

          <button
            type="button"
            onClick={() => onSelectTab('chat')}
            className={`flex flex-col items-center justify-center min-h-[44px] active:scale-90 transition-transform ${
              activeTab === 'chat' ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <MessageSquare className="w-5 h-5" />
            <span className="text-[10px] font-semibold mt-0.5">Chat</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('account')}
            className={`flex flex-col items-center justify-center min-h-[44px] active:scale-90 transition-transform ${
              activeTab === 'account' || activeTab === 'wallet' || activeTab === 'purchases'
                ? 'text-blue-600 dark:text-blue-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <User className="w-5 h-5" />
            <span className="text-[10px] font-semibold mt-0.5">Account</span>
          </button>
        </div>
      </nav>
    </>
  );
};
