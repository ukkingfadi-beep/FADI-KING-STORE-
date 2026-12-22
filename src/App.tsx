import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import {
  Search,
  SlidersHorizontal,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Shield,
  Smartphone,
  Terminal,
  Radar,
  Key,
  Cpu,
  Layers,
  Wallet,
  PackageCheck,
  MessageSquare,
  Radio,
  LogIn,
  LogOut,
  Zap,
  ShoppingCart,
  Bell,
  BellRing,
  X,
  Camera,
  CheckCircle2,
  Coins,
  Crown,
  Edit3,
  Headphones,
  Lock,
  Phone,
  Play,
  Upload,
  KeyRound,
  Video,
  Flame,
  Star,
  Menu,
  ShieldCheck,
  Gem,
  MessageCircle,
  User as UserIcon,
  History,
  Settings,
  Info,
  Share2,
  Plus,
  BadgeCheck,
  Mail,
  Sun,
  Moon,
  Volume2,
  VolumeX,
  ChevronDown,
} from 'lucide-react';
import type {
  Announcement,
  AppNotification,
  Banner,
  Category,
  ChannelPost,
  ChatMessage,
  CurrencyMode,
  DepositRequest,
  Product,
  PurchaseRecord,
  SiteSettings,
  UserProfile,
} from './types';
import {
  formatOwnerWhatsAppHref,
  formatPriceDisplay,
  formatTimeAgo,
  isValidOwnerContactNumber,
  uploadMediaFile,
} from './lib/api';
import {
  auth,
  db,
  handleFirestoreError,
  isFirestoreQuotaError,
  OperationType,
  signOutFirebase,
} from './lib/firebase';
import {
  adminFetchAllUsers,
  checkIsAdminUser,
  checkIsToolManagerUser,
  clearAllNotificationsForUser,
  DEFAULT_SITE_SETTINGS,
  deleteNotificationItem,
  ensureUserProfile,
  fetchDeliverableForOwnedProduct,
  initializeStarterCatalogOnce,
  isBootstrappedAdminEmail,
  mapAnnouncement,
  mapBanner,
  mapCategory,
  mapChannelPost,
  mapChatMessage,
  mapDepositRequest,
  mapNotification,
  mapProduct,
  mapPurchaseRecord,
  mapStoreSettings,
  mapUserProfile,
  markUserNotificationsRead,
  recordQuotaSafeSiteVisit,
  sortByCreatedDesc,
  updateUserProfileSelf,
  verifyGlobalBanStatusOnLoad,
} from './lib/firestoreStore';
import {
  isSoundMuted,
  playAlertChime,
  playChatMessageTone,
  playTikSound,
  setSoundMuted,
  unlockAudio,
} from './lib/sound';
import {
  getNotificationPermissionState,
  listenForegroundFcm,
  registerPushDevice,
  triggerLocalOSPushNotification,
} from './lib/fcm';
import { HeaderAndNav, type ActiveTab } from './components/HeaderAndNav';
import { ProductCard } from './components/ProductCard';
import { ProductModal } from './components/ProductModal';
import { AuthModal } from './components/AuthModal';
import { ChatRoom } from './components/ChatRoom';
import { OfficialChannel } from './components/OfficialChannel';
import { WalletView, PurchasesView } from './components/WalletAndPurchases';
import { AdminPanel, type AdminSection } from './components/AdminPanel';
import { ToolManagerDashboard } from './components/ToolManagerDashboard';
import { BottomAppDownloadToast, OfflineIndicator, PWAInstallButton } from './components/PWAInstallPrompt';
import { ResolvedAudio, ResolvedImage, ResolvedVideo } from './components/ResolvedMedia';
import { InfinitySplashScreen } from './components/InfinitySplashScreen';
import { WelcomeVoiceButton } from './components/WelcomeVoiceButton';
import { getPolishedBannerCopy } from './lib/productPolish';
import { LiveScreenModal } from './components/LiveScreenModal';
import { BannedAccountScreen } from './components/BannedAccountScreen';
import {
  BlueDiamondSvg,
  ReplicaGoldCrown,
  ReplicaHomeView,
  RocketPillSvg,
  ShieldPillSvg,
  WrenchPillSvg,
} from './components/ReplicaHomeView';
import {
  GoldOrnamentDivider,
  GoldenParticlesField,
  HexMedallion,
  RoyalCrownCrest,
} from './components/LuxuryPrimitives';
import heroRoyalCrownStage from './assets/images/hero_royal_crown_stage_1797809293726.jpg';
import royalGoldCrownAlpha from './assets/images/royal_gold_crown_alpha.png';
import neonVipEnergyBg from './assets/images/neon_vip_highcolor_bg.jpg';

const CATEGORY_ICONS: Record<string, React.ElementType> = {
  Smartphone,
  Shield,
  Terminal,
  Radar,
  Key,
  Cpu,
  Layers,
};

const DARK_MODE_STORAGE_KEY = 'fkmd_dark_mode';
const CURRENCY_STORAGE_KEY = 'fkmd_currency_override';
const GUEST_HIDDEN_NOTIFS_KEY = 'fkmd_hidden_notifs';
const READ_BROADCASTS_KEY = 'fkmd_read_broadcasts_v1';
const STORE_SNAPSHOT_CACHE_KEY = 'fkmd_store_snapshot_v1';

interface CachedStoreSnapshot {
  settings?: SiteSettings;
  categories?: Category[];
  products?: Product[];
  announcements?: Announcement[];
  banners?: Banner[];
  channelPosts?: ChannelPost[];
}

function loadCachedStoreSnapshot(): CachedStoreSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORE_SNAPSHOT_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedStoreSnapshot;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function loadGuestHiddenNotifs(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(GUEST_HIDDEN_NOTIFS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function loadReadBroadcastIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(READ_BROADCASTS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function resolveInitialTab(): ActiveTab {
  if (typeof window === 'undefined') return 'home';
  const param = new URLSearchParams(window.location.search).get('tab');
  const valid: ActiveTab[] = [
    'home',
    'catalog',
    'channel',
    'chat',
    'wallet',
    'purchases',
    'account',
    'admin',
  ];
  return param && valid.includes(param as ActiveTab) ? (param as ActiveTab) : 'home';
}

export default function App() {
  const [initialStoreCache] = useState<CachedStoreSnapshot | null>(() =>
    loadCachedStoreSnapshot()
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>(resolveInitialTab);
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isToolManager, setIsToolManager] = useState(false);
  const [adminUsersMap, setAdminUsersMap] = useState<Record<string, UserProfile>>({});
  const [adminRequestedSection, setAdminRequestedSection] = useState<AdminSection | null>(null);

  // Push Notification & Live Alert Toast state
  const [pushPermission, setPushPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    getNotificationPermissionState()
  );
  const [pushRegistering, setPushRegistering] = useState(false);
  const [pushStatusNote, setPushStatusNote] = useState('');
  const [liveToast, setLiveToast] = useState<{
    id: string;
    title: string;
    body: string;
    audioUrl?: string;
    url?: string;
  } | null>(null);
  const [bellPulseKey, setBellPulseKey] = useState(0);
  const [liveDepositAlert, setLiveDepositAlert] = useState<DepositRequest | null>(null);
  const [onlineUsersCount, setOnlineUsersCount] = useState<number>(1);

  // Theme & Sound state
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const saved = window.localStorage.getItem(DARK_MODE_STORAGE_KEY);
    if (saved === 'true') return true;
    if (saved === 'false') return false;
    return initialStoreCache?.settings?.default_dark_mode ?? true;
  });
  const [soundMuted, setSoundMutedState] = useState<boolean>(() => isSoundMuted());

  // Firestore synced state (hydrates from real cached Admin snapshot if available, never demo starter catalog)
  const [settings, setSettings] = useState<SiteSettings>(() => {
    const cached = initialStoreCache?.settings;
    if (!cached) return DEFAULT_SITE_SETTINGS;
    return {
      ...DEFAULT_SITE_SETTINGS,
      ...cached,
      link_preview_image_url:
        cached.link_preview_image_url?.trim() || DEFAULT_SITE_SETTINGS.link_preview_image_url,
      store_logo_url:
        cached.store_logo_url?.trim() || DEFAULT_SITE_SETTINGS.store_logo_url,
    };
  });
  const [categories, setCategories] = useState<Category[]>(
    () => initialStoreCache?.categories || []
  );
  const [products, setProducts] = useState<Product[]>(
    () => initialStoreCache?.products || []
  );
  const [announcements, setAnnouncements] = useState<Announcement[]>(
    () => initialStoreCache?.announcements || []
  );
  const [banners, setBanners] = useState<Banner[]>(
    () => initialStoreCache?.banners || []
  );
  const [channelPosts, setChannelPosts] = useState<ChannelPost[]>(
    () => initialStoreCache?.channelPosts || []
  );
  const [purchases, setPurchases] = useState<PurchaseRecord[]>([]);
  const [depositRequests, setDepositRequests] = useState<DepositRequest[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [hiddenNotificationIds, setHiddenNotificationIds] = useState<Set<string>>(() =>
    loadGuestHiddenNotifs()
  );
  const [readBroadcastIds, setReadBroadcastIds] = useState<Set<string>>(() =>
    loadReadBroadcastIds()
  );
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [hiddenMessageIds, setHiddenMessageIds] = useState<Set<string>>(new Set());

  // User-level currency switcher override (USD / PKR / BOTH)
  const [currencyOverride, setCurrencyOverride] = useState<CurrencyMode | null>(() => {
    if (typeof window === 'undefined') return null;
    const saved = window.localStorage.getItem(CURRENCY_STORAGE_KEY);
    return saved === 'USD' || saved === 'PKR' || saved === 'BOTH' ? saved : null;
  });

  // Profile self-management state
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarPreviewShape, setAvatarPreviewShape] = useState<'circle' | 'square'>('circle');
  const [usernameInput, setUsernameInput] = useState('');
  const [usernameSaving, setUsernameSaving] = useState(false);
  const [profileNotice, setProfileNotice] = useState('');
  const [profileError, setProfileError] = useState('');
  const [accountPanel, setAccountPanel] = useState<'none' | 'profile' | 'settings' | 'security' | 'about'>('none');
  const [shareCopied, setShareCopied] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [filterOpen, setFilterOpen] = useState(false);
  const [modeFilter, setModeFilter] = useState<'all' | 'direct' | 'password'>('all');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc'>('featured');
  const [heroIndex, setHeroIndex] = useState(0);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [liveScreenOpen, setLiveScreenOpen] = useState(false);
  const [loading, setLoading] = useState(() => !initialStoreCache?.products?.length);
  const [storeReady, setStoreReady] = useState(() => Boolean(initialStoreCache?.products?.length));
  const [minSplashElapsed, setMinSplashElapsed] = useState(false);
  const [splashForceClose, setSplashForceClose] = useState(false);

  useEffect(() => {
    const minTimer = window.setTimeout(() => setMinSplashElapsed(true), 500);
    const maxTimer = window.setTimeout(() => setSplashForceClose(true), 1350);
    return () => {
      window.clearTimeout(minTimer);
      window.clearTimeout(maxTimer);
    };
  }, []);

  const deliverablesCacheRef = useRef<Record<string, string>>({});
  const pointerStartXRef = useRef<number | null>(null);
  const seenNotificationIdsRef = useRef<Set<string> | null>(null);
  const seenAnnouncementIdsRef = useRef<Set<string> | null>(null);
  const seenPendingDepositIdsRef = useRef<Set<string> | null>(null);
  const seenChatIdsRef = useRef<Set<string> | null>(null);
  const activeTabRef = useRef<ActiveTab>(activeTab);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const presenceSessionIdRef = useRef<string>(
    `tab_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  );

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  // Auto-dismiss live blurred notification banner after 9 seconds
  useEffect(() => {
    if (!liveToast) return;
    const t = window.setTimeout(() => {
      setLiveToast((curr) => (curr?.id === liveToast.id ? null : curr));
    }, 9000);
    return () => window.clearTimeout(t);
  }, [liveToast]);

  const triggerBlurredAdminAlert = useCallback(
    (payload: {
      id: string;
      title: string;
      body: string;
      audioUrl?: string;
      url?: string;
      highPriority?: boolean;
    }) => {
      playAlertChime(Boolean(payload.highPriority));
      setBellPulseKey((k) => k + 1);
      setLiveToast({
        id: payload.id,
        title: payload.title,
        body: payload.body,
        audioUrl: payload.audioUrl,
        url: payload.url,
      });
    },
    []
  );

  useEffect(() => {
    if (searchOpen) {
      const id = window.setTimeout(() => searchInputRef.current?.focus(), 60);
      return () => window.clearTimeout(id);
    }
  }, [searchOpen]);

  // Smoothly return to top when switching primary storefront tabs
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [activeTab]);

  // Zero-Firestore-Write Live Online Users Tracking (/ws + HTTP Heartbeat)
  useEffect(() => {
    let active = true;
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;

    const pingHttpPresence = async () => {
      try {
        const res = await fetch('/api/presence/ping', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: presenceSessionIdRef.current }),
        });
        if (res.ok && active) {
          const data = (await res.json()) as { count?: number };
          if (typeof data.count === 'number' && data.count > 0) {
            setOnlineUsersCount(data.count);
          }
        }
      } catch {
        // Ignore transient network errors
      }
    };

    const connectWs = () => {
      if (!active || typeof window === 'undefined') return;
      try {
        const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        ws = new WebSocket(`${proto}//${window.location.host}/ws`);
        ws.onmessage = (ev) => {
          try {
            const msg = JSON.parse(String(ev.data)) as {
              event?: string;
              payload?: { count?: number };
            };
            if (
              msg.event === 'presence:count' &&
              typeof msg.payload?.count === 'number' &&
              msg.payload.count > 0
            ) {
              setOnlineUsersCount(msg.payload.count);
            }
          } catch {
            // Ignore malformed messages
          }
        };
        ws.onclose = () => {
          if (active) {
            reconnectTimer = window.setTimeout(connectWs, 8000);
          }
        };
      } catch {
        // Fall back silently to HTTP heartbeat
      }
    };

    void pingHttpPresence();
    connectWs();
    const hb = window.setInterval(() => void pingHttpPresence(), 25000);

    return () => {
      active = false;
      window.clearInterval(hb);
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      try {
        ws?.close();
      } catch {
        // Ignore
      }
    };
  }, []);

  // Zero-Firestore-Write Visitor & Referral Source Tracking (Once per session)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      if (window.sessionStorage.getItem('fkmd_visit_logged') === '1') return;
      window.sessionStorage.setItem('fkmd_visit_logged', '1');

      let visitorId = window.localStorage.getItem('fkmd_visitor_id') || '';
      if (!/^[a-zA-Z0-9_-]{4,80}$/.test(visitorId)) {
        visitorId = `vis_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
        window.localStorage.setItem('fkmd_visitor_id', visitorId);
      }

      const params = new URLSearchParams(window.location.search);
      const refParam = params.get('ref') || '';
      const utmSource = params.get('utm_source') || '';

      try {
        window.sessionStorage.setItem(
          'fkmd_initial_ref',
          JSON.stringify({
            visitorId,
            referrer: document.referrer || '',
            ref: refParam,
            utmSource,
          })
        );
      } catch {
        // Ignore storage restrictions
      }

      void fetch('/api/analytics/visit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          visitorId,
          referrer: document.referrer || '',
          ref: refParam,
          utmSource,
        }),
      }).catch(() => {});
    } catch {
      // Ignore storage/network restrictions
    }
  }, []);

  // Persist at most 1 daily verified visit record per user in Firestore (quota-safe)
  useEffect(() => {
    if (!authReady || !user || !auth.currentUser?.emailVerified) return;
    let visitorId = `vis_${user.id.slice(0, 20)}`;
    let referrer = document.referrer || '';
    let ref = '';
    let utmSource = '';
    try {
      const saved = window.sessionStorage.getItem('fkmd_initial_ref');
      if (saved) {
        const parsed = JSON.parse(saved) as {
          visitorId?: string;
          referrer?: string;
          ref?: string;
          utmSource?: string;
        };
        if (parsed.visitorId) visitorId = parsed.visitorId;
        if (parsed.referrer) referrer = parsed.referrer;
        if (parsed.ref) ref = parsed.ref;
        if (parsed.utmSource) utmSource = parsed.utmSource;
      } else {
        const params = new URLSearchParams(window.location.search);
        ref = params.get('ref') || '';
        utmSource = params.get('utm_source') || '';
      }
    } catch {
      // Ignore storage restrictions
    }
    void recordQuotaSafeSiteVisit({
      uid: user.id,
      visitorId,
      referrer,
      ref,
      utmSource,
      host: typeof window !== 'undefined' ? window.location.host : '',
    });
  }, [authReady, user]);

  const effectiveSettings = useMemo<SiteSettings>(
    () => (currencyOverride ? { ...settings, currency_mode: currencyOverride } : settings),
    [settings, currencyOverride]
  );

  const handleSelectCurrencyMode = useCallback((mode: CurrencyMode) => {
    setCurrencyOverride(mode);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(CURRENCY_STORAGE_KEY, mode);
    }
  }, []);

  useEffect(() => {
    setUsernameInput(user?.username || '');
  }, [user?.username]);

  // Sync Dark Mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  // Dynamically sync <head> meta tags (og:image, twitter:image, title, favicon, JSON-LD) with Firestore settings
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const toSafePublicMetaUrl = (raw: string, fallbackPath: string): string => {
      const trimmed = raw.trim();
      if (/^https?:\/\//i.test(trimmed)) return trimmed;
      if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('..')) {
        return `${window.location.origin}${trimmed}`;
      }
      return `${window.location.origin}${fallbackPath}`;
    };

    const rawPreview = (
      settings.link_preview_image_url ||
      settings.store_logo_url ||
      '/brand-dp.jpg'
    ).trim();
    const safeOgImage = toSafePublicMetaUrl(rawPreview, '/brand-dp.jpg');

    const rawLogo = (
      settings.store_logo_url ||
      settings.link_preview_image_url ||
      '/brand-dp.jpg'
    ).trim();
    const safeIconUrl = /^https?:\/\//i.test(rawLogo)
      ? rawLogo
      : rawLogo.startsWith('/') && !rawLogo.startsWith('//')
      ? rawLogo
      : '/brand-dp.jpg';

    const nextTitle =
      (settings.link_preview_title || '').trim() ||
      'Fadi King MD Digital Store — Official Fadi King Store & VIP Toolkit';
    const nextDescription =
      (settings.link_preview_description || '').trim() ||
      'Fadi King MD Digital Store (Fadi King Store, Fahad King Store & Mr Fadi King Store) — Official FADI KING MD VIP digital toolkit, pro apps, security utilities, and instant wallet delivery.';

    document.title = nextTitle;

    const upsertMeta = (attrName: 'name' | 'property', attrVal: string, content: string) => {
      let el = document.head.querySelector(`meta[${attrName}="${attrVal}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attrName, attrVal);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    upsertMeta('name', 'description', nextDescription);
    upsertMeta('property', 'og:title', nextTitle);
    upsertMeta('property', 'og:description', nextDescription);
    upsertMeta('property', 'og:image', safeOgImage);
    upsertMeta('property', 'og:image:secure_url', safeOgImage);
    upsertMeta('name', 'twitter:title', nextTitle);
    upsertMeta('name', 'twitter:description', nextDescription);
    upsertMeta('name', 'twitter:image', safeOgImage);

    const faviconEl = document.head.querySelector('link[rel="icon"]') as HTMLLinkElement | null;
    if (faviconEl) {
      faviconEl.removeAttribute('type');
      faviconEl.href = safeIconUrl;
    }
    const appleEl = document.head.querySelector('link[rel="apple-touch-icon"]') as HTMLLinkElement | null;
    if (appleEl) {
      appleEl.href = safeIconUrl;
    }

    const ldScript = document.head.querySelector('script[type="application/ld+json"]');
    if (ldScript && ldScript.textContent) {
      try {
        const parsed = JSON.parse(ldScript.textContent) as { '@graph'?: Record<string, unknown>[] };
        if (Array.isArray(parsed['@graph'])) {
          for (const node of parsed['@graph']) {
            if (node && typeof node === 'object') {
              if ('logo' in node) node.logo = safeOgImage;
              if ('image' in node) node.image = safeOgImage;
            }
          }
          ldScript.textContent = JSON.stringify(parsed);
        }
      } catch {
        // Ignore malformed JSON-LD
      }
    }
  }, [
    settings.link_preview_image_url,
    settings.store_logo_url,
    settings.link_preview_title,
    settings.link_preview_description,
    settings.site_name,
  ]);

  const handleToggleDarkMode = () => {
    setDarkMode((prev) => {
      const next = !prev;
      window.localStorage.setItem(DARK_MODE_STORAGE_KEY, next ? 'true' : 'false');
      return next;
    });
  };

  const handleToggleSoundMute = () => {
    setSoundMutedState((prev) => {
      const next = !prev;
      setSoundMuted(next);
      if (!next) {
        setTimeout(() => playTikSound(), 10);
      }
      return next;
    });
  };

  // Global subtle "tik-tik" click tone + Web Audio unlock on first gesture
  useEffect(() => {
    const onPointerDown = (ev: PointerEvent) => {
      unlockAudio();
      const target = ev.target as HTMLElement | null;
      if (!target) return;
      const interactive = target.closest('button, a, select, label, [role="button"], article');
      if (interactive) {
        playTikSound();
      }
    };
    document.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setIsAdmin(false);
        setIsToolManager(false);
        setPurchases([]);
        setDepositRequests([]);
        setNotifications([]);
        setHiddenNotificationIds(loadGuestHiddenNotifs());
        setHiddenMessageIds(new Set());
        setAuthReady(true);
        return;
      }

      try {
        const [profile, adminFlag, managerFlag, serverBanned] = await Promise.all([
          ensureUserProfile(fbUser),
          checkIsAdminUser(fbUser),
          checkIsToolManagerUser(fbUser),
          verifyGlobalBanStatusOnLoad(fbUser.uid),
        ]);
        const resolvedProfile: UserProfile =
          serverBanned && !adminFlag && !profile.is_owner
            ? { ...profile, is_banned: true }
            : profile;
        setUser(resolvedProfile);
        setIsAdmin(adminFlag);
        setIsToolManager(!adminFlag && managerFlag);
        if (getNotificationPermissionState() === 'granted') {
          registerPushDevice(resolvedProfile, adminFlag).catch(() => {});
        }
        if (adminFlag) {
          initializeStarterCatalogOnce(fbUser.uid).catch(() => {});
          adminFetchAllUsers()
            .then((list) => {
              const map: Record<string, UserProfile> = {};
              for (const u of list) map[u.id] = u;
              setAdminUsersMap(map);
            })
            .catch(() => {});
        }
      } catch {
        setUser(null);
        setIsAdmin(false);
        setIsToolManager(false);
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  // Foreground FCM Push Listener
  useEffect(() => {
    let unsub: () => void = () => {};
    listenForegroundFcm((payload) => {
      void triggerLocalOSPushNotification({
        title: payload.title,
        body: payload.body,
        url: payload.url,
        highPriority: payload.highPriority,
      });
      triggerBlurredAdminAlert({
        id: `fcm_${Date.now()}`,
        title: payload.title,
        body: payload.body,
        url: payload.url,
        highPriority: payload.highPriority,
      });
    })
      .then((fn) => {
        unsub = fn;
      })
      .catch(() => {});
    return () => unsub();
  }, [triggerBlurredAdminAlert]);

  const handleEnablePushAlerts = async () => {
    setPushRegistering(true);
    setPushStatusNote('');
    try {
      const res = await registerPushDevice(user, isAdmin);
      setPushPermission(getNotificationPermissionState());
      if (res.granted) {
        setPushStatusNote(
          res.hasFcmToken
            ? 'FCM background push + real-time alerts enabled on this device.'
            : 'Real-time device push alerts enabled on this device.'
        );
      } else {
        setPushStatusNote(res.error || 'Permission not granted.');
      }
    } finally {
      setPushRegistering(false);
    }
  };

  // Public Storefront Live Listeners (subscribe once, never flash starter demo data)
  useEffect(() => {
    const unsubs: (() => void)[] = [];
    const readiness = {
      settings: false,
      categories: false,
      products: false,
      banners: false,
    };
    const markSectionReady = (key: keyof typeof readiness) => {
      readiness[key] = true;
      if (readiness.settings && readiness.categories && readiness.products && readiness.banners) {
        setStoreReady(true);
      }
    };

    unsubs.push(
      onSnapshot(
        doc(db, 'settings', 'store'),
        (snap) => {
          if (snap.exists()) {
            const mapped = mapStoreSettings(snap.data());
            setSettings(mapped);
            if (window.localStorage.getItem(DARK_MODE_STORAGE_KEY) === null) {
              setDarkMode(mapped.default_dark_mode);
            }
          }
          markSectionReady('settings');
        },
        (err) => {
          markSectionReady('settings');
          if (!isFirestoreQuotaError(err)) {
            handleFirestoreError(err, OperationType.GET, 'settings/store');
          }
        }
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'categories'), orderBy('sortOrder', 'asc'), limit(30)),
        (snap) => {
          setCategories(snap.docs.map((d) => mapCategory(d.id, d.data())));
          markSectionReady('categories');
        },
        (err) => {
          markSectionReady('categories');
          if (!isFirestoreQuotaError(err)) {
            handleFirestoreError(err, OperationType.LIST, 'categories');
          }
        }
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'products'), orderBy('createdAt', 'desc'), limit(60)),
        (snap) => {
          setProducts(snap.docs.map((d) => mapProduct(d.id, d.data())));
          setLoading(false);
          markSectionReady('products');
        },
        (err) => {
          setLoading(false);
          markSectionReady('products');
          if (!isFirestoreQuotaError(err)) {
            handleFirestoreError(err, OperationType.LIST, 'products');
          }
        }
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'banners'), orderBy('sortOrder', 'asc'), limit(20)),
        (snap) => {
          setBanners(snap.docs.map((d) => mapBanner(d.id, d.data())).filter((b) => b.is_active));
          markSectionReady('banners');
        },
        (err) => {
          markSectionReady('banners');
          if (!isFirestoreQuotaError(err)) {
            handleFirestoreError(err, OperationType.LIST, 'banners');
          }
        }
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'announcements'), orderBy('createdAt', 'desc'), limit(20)),
        (snap) => {
          const activeList = snap.docs
            .map((d) => mapAnnouncement(d.id, d.data()))
            .filter((a) => a.is_active);
          setAnnouncements(activeList);

          const prevSeen = seenAnnouncementIdsRef.current;
          if (!prevSeen) {
            seenAnnouncementIdsRef.current = new Set(activeList.map((a) => a.id));
          } else {
            for (const ann of activeList) {
              if (!prevSeen.has(ann.id)) {
                prevSeen.add(ann.id);
                triggerBlurredAdminAlert({
                  id: `ann_${ann.id}`,
                  title: 'Admin Announcement',
                  body: ann.text,
                  url: ann.link_url || '/?tab=catalog',
                  highPriority: true,
                });
              }
            }
          }
        },
        (err) => {
          if (!isFirestoreQuotaError(err)) {
            handleFirestoreError(err, OperationType.LIST, 'announcements');
          }
        }
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'channel_posts'), orderBy('createdAt', 'desc'), limit(30)),
        (snap) => {
          const posts = snap.docs.map((d) => mapChannelPost(d.id, d.data()));
          posts.sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned));
          setChannelPosts(posts);
        },
        (err) => {
          if (!isFirestoreQuotaError(err)) {
            handleFirestoreError(err, OperationType.LIST, 'channel_posts');
          }
        }
      )
    );

    return () => {
      for (const u of unsubs) u();
    };
  }, []);

  // Cache live Admin Panel storefront locally for instant zero-flash next launch
  useEffect(() => {
    if (!storeReady || typeof window === 'undefined') return;
    try {
      const payload: CachedStoreSnapshot = {
        settings,
        categories,
        products,
        announcements,
        banners,
        channelPosts,
      };
      window.localStorage.setItem(STORE_SNAPSHOT_CACHE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota issues
    }
  }, [storeReady, settings, categories, products, announcements, banners, channelPosts]);

  // Authenticated User Live Listeners (Wallet, Purchases, Deposits, Notifications, Hidden Chat)
  const uid = user?.id;
  useEffect(() => {
    if (!authReady || !uid) return;
    const unsubs: (() => void)[] = [];

    unsubs.push(
      onSnapshot(
        doc(db, 'users', uid),
        (snap) => {
          if (snap.exists()) {
            setUser((prev) => mapUserProfile(snap.id, snap.data(), prev?.role === 'admin' || isAdmin));
          }
        },
        (err) => {
          if (!isFirestoreQuotaError(err)) {
            handleFirestoreError(err, OperationType.GET, `users/${uid}`);
          }
        }
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'purchases'), where('userId', '==', uid), limit(50)),
        async (snap) => {
          const raw = sortByCreatedDesc(
            snap.docs.map((d) =>
              mapPurchaseRecord(
                d.id,
                d.data(),
                deliverablesCacheRef.current[String(d.data().productId || '')] || ''
              )
            )
          );
          setPurchases(raw);

          // Resolve protected download URLs for newly loaded owned products
          const missingIds = raw
            .map((p) => p.product_id)
            .filter((pid) => pid && !deliverablesCacheRef.current[pid]);
          if (missingIds.length > 0) {
            const resolved = await Promise.all(
              missingIds.map(async (pid) => ({
                pid,
                url: await fetchDeliverableForOwnedProduct(pid).catch(() => ''),
              }))
            );
            for (const r of resolved) {
              if (r.url) deliverablesCacheRef.current[r.pid] = r.url;
            }
            setPurchases((prev) =>
              prev.map((p) => ({
                ...p,
                delivery_url: deliverablesCacheRef.current[p.product_id] || p.delivery_url,
              }))
            );
          }
        },
        (err) => {
          if (!isFirestoreQuotaError(err)) {
            handleFirestoreError(err, OperationType.LIST, 'purchases');
          }
        }
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'deposit_requests'), where('userId', '==', uid), limit(30)),
        (snap) => {
          setDepositRequests(
            sortByCreatedDesc(snap.docs.map((d) => mapDepositRequest(d.id, d.data())))
          );
        },
        (err) => {
          if (!isFirestoreQuotaError(err)) {
            handleFirestoreError(err, OperationType.LIST, 'deposit_requests');
          }
        }
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'notifications'), where('userId', 'in', [uid, 'ALL']), limit(30)),
        (snap) => {
          const mapped = sortByCreatedDesc(snap.docs.map((d) => mapNotification(d.id, d.data())));
          setNotifications(mapped);

          const prevSeen = seenNotificationIdsRef.current;
          if (!prevSeen) {
            seenNotificationIdsRef.current = new Set(mapped.map((n) => n.id));
          } else {
            for (const item of mapped) {
              if (!prevSeen.has(item.id)) {
                prevSeen.add(item.id);
                if (!item.is_read) {
                  void triggerLocalOSPushNotification({
                    title: item.title,
                    body: item.body,
                    tag: `ntf-${item.id}`,
                    url: item.type === 'deposit' ? '/?tab=wallet' : '/',
                    highPriority: item.type === 'release',
                  });
                  triggerBlurredAdminAlert({
                    id: item.id,
                    title: item.title,
                    body: item.body,
                    audioUrl: item.audio_url || undefined,
                    url: item.type === 'deposit' ? '/?tab=wallet' : '/?tab=catalog',
                    highPriority: true,
                  });
                }
              }
            }
          }
        },
        (err) => {
          if (!isFirestoreQuotaError(err)) {
            handleFirestoreError(err, OperationType.LIST, 'notifications');
          }
        }
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'users', uid, 'hidden_notifications'), limit(100)),
        (snap) => {
          setHiddenNotificationIds(new Set(snap.docs.map((d) => d.id)));
        },
        () => {}
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'users', uid, 'hidden_messages'), limit(100)),
        (snap) => {
          setHiddenMessageIds(new Set(snap.docs.map((d) => d.id)));
        },
        (err) => {
          if (!isFirestoreQuotaError(err)) {
            handleFirestoreError(err, OperationType.LIST, `users/${uid}/hidden_messages`);
          }
        }
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'admins', uid),
        (snap) => {
          const fb = auth.currentUser;
          const nextAdmin =
            Boolean(fb?.emailVerified && isBootstrappedAdminEmail(fb.email)) ||
            snap.exists();
          setIsAdmin(nextAdmin);
          if (nextAdmin) {
            setIsToolManager(false);
          }
        },
        () => {}
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'tool_managers', uid),
        (snap) => {
          setIsToolManager(!isAdmin && snap.exists());
        },
        () => {
          setIsToolManager(false);
        }
      )
    );

    return () => {
      for (const u of unsubs) u();
    };
  }, [authReady, uid, isAdmin]);

  // Instant Lockout Guard: redirect any dismissed/normal signed-in user out of Admin/Tool Manager view
  useEffect(() => {
    if (!authReady || activeTab !== 'admin') return;
    if (user && !isAdmin && !isToolManager) {
      setActiveTab('home');
      setLiveToast({
        id: `revoked_${Date.now()}`,
        title: 'Access Revoked',
        body: 'Your Admin / Tool Manager access has been removed. Redirected to the storefront.',
        url: '/',
      });
    }
  }, [authReady, activeTab, user, isAdmin, isToolManager]);

  // Guest Broadcast Notifications Listener (when signed out)
  useEffect(() => {
    if (!authReady || uid) return;
    seenNotificationIdsRef.current = null;
    const unsub = onSnapshot(
      query(collection(db, 'notifications'), where('userId', '==', 'ALL'), limit(20)),
      (snap) => {
        const mapped = sortByCreatedDesc(snap.docs.map((d) => mapNotification(d.id, d.data())));
        setNotifications(mapped);

        const prevSeen = seenNotificationIdsRef.current;
        if (!prevSeen) {
          seenNotificationIdsRef.current = new Set(mapped.map((n) => n.id));
        } else {
          for (const item of mapped) {
            if (!prevSeen.has(item.id)) {
              prevSeen.add(item.id);
              void triggerLocalOSPushNotification({
                title: item.title,
                body: item.body,
                tag: `ntf-${item.id}`,
                url: '/?tab=catalog',
                highPriority: item.type === 'release',
              });
              triggerBlurredAdminAlert({
                id: item.id,
                title: item.title,
                body: item.body,
                audioUrl: item.audio_url || undefined,
                url: '/?tab=catalog',
                highPriority: true,
              });
            }
          }
        }
      },
      () => {}
    );
    return unsub;
  }, [authReady, uid]);

  // Real-Time High-Priority Admin Deposit Request Alert Listener
  useEffect(() => {
    if (!authReady || !uid || !isAdmin) {
      seenPendingDepositIdsRef.current = null;
      return;
    }

    const q = query(
      collection(db, 'deposit_requests'),
      where('status', '==', 'pending'),
      limit(25)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const pending = sortByCreatedDesc(
          snap.docs.map((d) => mapDepositRequest(d.id, d.data()))
        );
        const prevSeen = seenPendingDepositIdsRef.current;
        if (!prevSeen) {
          seenPendingDepositIdsRef.current = new Set(pending.map((d) => d.id));
          return;
        }
        for (const dep of pending) {
          if (!prevSeen.has(dep.id)) {
            prevSeen.add(dep.id);
            playAlertChime(true);
            const priceLabel = formatPriceDisplay(dep.amount_submitted, effectiveSettings).primary;
            void triggerLocalOSPushNotification({
              title: `New Deposit Alert: ${priceLabel}`,
              body: `@${dep.username} via ${dep.payment_method} (TID: ${dep.transaction_ref})`,
              tag: `dep-${dep.id}`,
              url: '/?tab=admin',
              highPriority: true,
            });
            setLiveDepositAlert(dep);
          }
        }
      },
      () => {}
    );
    return unsub;
  }, [authReady, uid, isAdmin, effectiveSettings]);

  // Live Chat Room Listener (Revoked immediately if email blocked or banned)
  const isChatRevoked = Boolean(user && (user.is_chat_blocked || user.is_banned) && !isAdmin);
  useEffect(() => {
    if (!authReady) return;
    if (isChatRevoked) {
      setChatMessages([]);
      seenChatIdsRef.current = null;
      return;
    }

    const q = query(collection(db, 'chat_messages'), orderBy('createdAt', 'desc'), limit(60));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapChatMessage(d.id, d.data()))
          .reverse();
        setChatMessages(list);

        const prevSeen = seenChatIdsRef.current;
        if (!prevSeen) {
          seenChatIdsRef.current = new Set(list.map((m) => m.id));
        } else {
          let hasNewIncoming = false;
          let latestAdminMsg: ChatMessage | null = null;
          for (const msg of list) {
            if (!prevSeen.has(msg.id)) {
              prevSeen.add(msg.id);
              if (msg.user_id !== uid) {
                hasNewIncoming = true;
                if (msg.is_admin || msg.sender_role === 'owner' || msg.sender_role === 'admin') {
                  latestAdminMsg = msg;
                }
              }
            }
          }
          if (latestAdminMsg && activeTabRef.current !== 'chat') {
            triggerBlurredAdminAlert({
              id: `chat_${latestAdminMsg.id}`,
              title: `${latestAdminMsg.username || 'Admin'} sent a message`,
              body:
                latestAdminMsg.message ||
                (latestAdminMsg.msg_type === 'audio'
                  ? 'Voice message'
                  : latestAdminMsg.msg_type === 'image'
                  ? 'Photo message'
                  : latestAdminMsg.msg_type === 'video'
                  ? 'Video message'
                  : 'New message in Live Chat'),
              url: '/?tab=chat',
              highPriority: true,
            });
          } else if (hasNewIncoming) {
            playChatMessageTone();
          }
        }
      },
      (err) => {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.toLowerCase().includes('permission') || isFirestoreQuotaError(err)) {
          setChatMessages([]);
          return;
        }
        handleFirestoreError(err, OperationType.LIST, 'chat_messages');
      }
    );
    return unsub;
  }, [authReady, isChatRevoked, uid]);

  const visibleChatMessages = useMemo(
    () => chatMessages.filter((m) => !hiddenMessageIds.has(m.id)),
    [chatMessages, hiddenMessageIds]
  );

  const visibleNotifications = useMemo(
    () =>
      notifications
        .filter((n) => !hiddenNotificationIds.has(n.id))
        .map((n) =>
          n.user_id === null && readBroadcastIds.has(n.id)
            ? { ...n, is_read: true }
            : n
        ),
    [notifications, hiddenNotificationIds, readBroadcastIds]
  );

  const heroBanners = useMemo(() => {
    const rawHero = banners.filter((b) => b.placement === 'hero');
    const customHero = rawHero.filter(
      (b) =>
        b.cta_target !== 'channel' &&
        !(b.id === 'ban_hero_1' && b.cta_target === 'catalog' && b.title === 'ELITE TOOLKITS.') &&
        !(b.id === 'ban_hero_2' && b.title === 'FADI KING MD')
    );

    const liveForSlides = products.filter(
      (p) => !p.approval_status || p.approval_status === 'approved'
    );
    const productSlides: Banner[] = liveForSlides.slice(0, 4).map((prod, idx) => {
      return {
        id: `hero_prod_${prod.id}`,
        kicker: `EXCLUSIVE VIP TOOLKIT${prod.badge ? ` · ${prod.badge.toUpperCase()}` : ''}`,
        title: prod.title.toUpperCase(),
        highlight: prod.purchase_mode === 'password' ? 'VIP KEY ACCESS' : 'INSTANT UNLOCK',
        subtitle: prod.notice_text || prod.description,
        cta_label: 'GET ACCESS NOW',
        cta_target: 'product',
        product_id: prod.id,
        image_url: prod.image_url,
        media_type: prod.media_type || 'image',
        banner_height: rawHero[0]?.banner_height || 235,
        placement: 'hero',
        is_active: true,
        sort_order: idx + 1,
      };
    });

    if (customHero.length > 0 && productSlides.length > 0) {
      return [...customHero, ...productSlides];
    }
    if (productSlides.length > 0) {
      return productSlides;
    }
    return rawHero.map((b) =>
      b.cta_target === 'channel'
        ? { ...b, cta_target: 'catalog' as const, cta_label: 'BUY NOW' }
        : b
    );
  }, [banners, products, effectiveSettings]);

  const secondaryBanner = useMemo(
    () => banners.find((b) => b.placement === 'secondary') || null,
    [banners]
  );

  // Configurable Dynamic Hero Showcase Auto-Slide Timer
  useEffect(() => {
    if (heroBanners.length <= 1) return;
    const ms = Math.max(2000, Math.min(60000, (settings.hero_auto_slide_seconds || 5) * 1000));
    const timer = setInterval(() => {
      setHeroIndex((i) => (i + 1) % heroBanners.length);
    }, ms);
    return () => clearInterval(timer);
  }, [heroBanners.length, settings.hero_auto_slide_seconds]);

  const liveProducts = useMemo(
    () => products.filter((p) => !p.approval_status || p.approval_status === 'approved'),
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = liveProducts.filter((p) => {
      if (selectedCategory !== 'all' && p.category_slug !== selectedCategory) return false;
      if (modeFilter !== 'all' && p.purchase_mode !== modeFilter) return false;
      if (q) {
        const hay = `${p.title} ${p.description} ${p.badge} ${p.tags} ${p.notice_text}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price_asc') return [...list].sort((a, b) => a.price - b.price);
    if (sortBy === 'price_desc') return [...list].sort((a, b) => b.price - a.price);
    return list;
  }, [liveProducts, selectedCategory, modeFilter, searchQuery, sortBy]);

  const ownedProductMap = useMemo(() => {
    const map = new Map<string, PurchaseRecord>();
    for (const pur of purchases) {
      if (!map.has(pur.product_id)) {
        map.set(pur.product_id, pur);
      }
    }
    return map;
  }, [purchases]);

  const handleBannerAction = (banner: Banner) => {
    if (banner.cta_target === 'product') {
      const targetProd =
        liveProducts.find((p) => p.id === banner.product_id) || liveProducts[0] || null;
      if (targetProd) {
        setSelectedProduct(targetProd);
        return;
      }
      setActiveTab('catalog');
      return;
    }
    setActiveTab(banner.cta_target);
  };

  const handleHeroPointerDown = (e: React.PointerEvent) => {
    pointerStartXRef.current = e.clientX;
  };

  const handleHeroPointerUp = (e: React.PointerEvent) => {
    if (pointerStartXRef.current === null || heroBanners.length <= 1) return;
    const dx = e.clientX - pointerStartXRef.current;
    pointerStartXRef.current = null;
    if (Math.abs(dx) > 40) {
      if (dx < 0) {
        setHeroIndex((i) => (i + 1) % heroBanners.length);
      } else {
        setHeroIndex((i) => (i - 1 + heroBanners.length) % heroBanners.length);
      }
    }
  };

  const handleLogout = async () => {
    await signOutFirebase();
    setUser(null);
    setIsAdmin(false);
    setIsToolManager(false);
    setPurchases([]);
    setDepositRequests([]);
  };

  const handleMarkNotificationsRead = () => {
    const broadcastIds = visibleNotifications
      .filter((n) => n.user_id === null && !n.is_read)
      .map((n) => n.id);
    if (broadcastIds.length > 0) {
      setReadBroadcastIds((prev) => {
        const next = new Set([...prev, ...broadcastIds]);
        if (typeof window !== 'undefined') {
          try {
            window.localStorage.setItem(
              READ_BROADCASTS_KEY,
              JSON.stringify([...next].slice(-200))
            );
          } catch {
            // ignore storage limits
          }
        }
        return next;
      });
    }
    if (!user) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    markUserNotificationsRead(visibleNotifications, user.id).catch(() => {});
  };

  const handleDeleteNotification = (notif: AppNotification) => {
    setHiddenNotificationIds((prev) => {
      const next = new Set(prev);
      next.add(notif.id);
      if (!user && typeof window !== 'undefined') {
        window.localStorage.setItem(GUEST_HIDDEN_NOTIFS_KEY, JSON.stringify([...next].slice(-100)));
      }
      return next;
    });
    if (user) {
      deleteNotificationItem({ notif, uid: user.id, isAdmin }).catch(() => {});
    }
  };

  const handleClearAllNotifications = () => {
    if (visibleNotifications.length === 0) return;
    const idsToHide = visibleNotifications.map((n) => n.id);
    setHiddenNotificationIds((prev) => {
      const next = new Set([...prev, ...idsToHide]);
      if (!user && typeof window !== 'undefined') {
        window.localStorage.setItem(GUEST_HIDDEN_NOTIFS_KEY, JSON.stringify([...next].slice(-100)));
      }
      return next;
    });
    if (user) {
      clearAllNotificationsForUser({
        notifications: visibleNotifications,
        uid: user.id,
        isAdmin,
      }).catch(() => {});
    }
  };

  const handleAvatarUpload = async (file: File) => {
    if (!user) return;
    setAvatarUploading(true);
    setProfileNotice('');
    setProfileError('');
    try {
      const uploaded = await uploadMediaFile(file, 'avatars', { preferredKind: 'image' });
      await updateUserProfileSelf({ user, newAvatarUrl: uploaded.url });
      setUser((prev) => (prev ? { ...prev, avatar_url: uploaded.url } : prev));
      setProfileNotice('Profile picture updated.');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Failed to upload profile photo.');
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleSaveOneTimeUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setProfileNotice('');
    setProfileError('');
    const nextName = usernameInput.trim();
    if (user.username_changed) {
      setProfileError('Username can only be changed one time and is permanently locked.');
      return;
    }
    if (nextName.length < 2 || nextName.length > 40) {
      setProfileError('Username must be between 2 and 40 characters.');
      return;
    }
    if (nextName === user.username) {
      setProfileError('Enter a different username to use your one-time change.');
      return;
    }
    setUsernameSaving(true);
    try {
      await updateUserProfileSelf({ user, newUsername: nextName });
      setUser((prev) =>
        prev ? { ...prev, username: nextName, username_changed: true } : prev
      );
      setProfileNotice('Username updated permanently (1/1 change used).');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Failed to update username.');
    } finally {
      setUsernameSaving(false);
    }
  };

  const handleUsersLoaded = useCallback((list: UserProfile[]) => {
    const map: Record<string, UserProfile> = {};
    for (const u of list) map[u.id] = u;
    setAdminUsersMap(map);
  }, []);

  const activeHero = heroBanners[heroIndex % Math.max(1, heroBanners.length)] || null;
  const walletDisplay = user ? formatPriceDisplay(user.wallet_balance, effectiveSettings) : null;
  const ownerContactReady = isValidOwnerContactNumber(settings.owner_contact_number);
  const isGloballyBanned = Boolean(
    authReady && user && user.is_banned && !isAdmin && !user.is_owner
  );
  const showSplash = !splashForceClose && !(minSplashElapsed && authReady && storeReady);

  const activeBrandLogoUrl = (
    settings.store_logo_url ||
    settings.link_preview_image_url ||
    '/brand-dp.jpg'
  ).trim();

  if (isGloballyBanned && user) {
    return (
      <MotionConfig reducedMotion="user">
        <BannedAccountScreen
          user={user}
          brandName={settings.site_name || 'FADI KING STORE'}
          logoUrl={activeBrandLogoUrl || undefined}
          onLogout={handleLogout}
        />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
    <div className={`min-h-screen w-full max-w-full overflow-x-clip fk-canvas text-slate-900 dark:text-[#F5EFE0] relative transition-colors duration-200 ${activeTab === 'admin' ? 'pb-12' : 'pb-28'}`}>
      <AnimatePresence>
        {showSplash && (
          <InfinitySplashScreen
            key="infinity-splash"
            brandName={settings.site_name || 'FADI KING STORE'}
          />
        )}
      </AnimatePresence>

      {/* 8K Neon Electric Ribbon Backdrop (Visible on storefront views when no custom wallpaper overrides) */}
      {!settings.wallpaper_url && activeTab !== 'admin' && (
        <div
          aria-hidden="true"
          className="fixed inset-y-0 left-1/2 -translate-x-1/2 w-full max-w-[440px] z-0 pointer-events-none overflow-hidden"
        >
          <img
            src={neonVipEnergyBg}
            alt=""
            decoding="async"
            className="w-full h-full object-cover object-center opacity-95"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#020206]/30 to-transparent" />
        </div>
      )}

      {/* Custom Uploaded Wallpaper Layer */}
      {settings.wallpaper_url && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-0 pointer-events-none"
        >
          <ResolvedImage
            src={settings.wallpaper_url}
            alt=""
            className="w-full h-full object-cover opacity-20 dark:opacity-15"
          />
          <div className="absolute inset-0 bg-[#030305]/86 backdrop-blur-[2px]" />
        </div>
      )}

      <GoldenParticlesField />

      <div className="relative z-10">
        <HeaderAndNav
          settings={effectiveSettings}
          announcements={announcements}
          notifications={visibleNotifications}
          user={user}
          isAdmin={isAdmin}
          purchasesCount={purchases.length}
          activeTab={activeTab}
          darkMode={darkMode}
          soundMuted={soundMuted}
          searchOpen={searchOpen}
          drawerOpen={drawerOpen}
          onSetDrawerOpen={setDrawerOpen}
          onToggleSearch={() => setSearchOpen((v) => !v)}
          onToggleDarkMode={handleToggleDarkMode}
          onToggleSoundMute={handleToggleSoundMute}
          onSelectCurrencyMode={handleSelectCurrencyMode}
          onSelectTab={setActiveTab}
          onOpenHiddenAdmin={() => {
            if (!user || isAdmin || isToolManager) {
              setActiveTab('admin');
            } else {
              setActiveTab('home');
              setLiveToast({
                id: `denied_${Date.now()}`,
                title: 'Access Restricted',
                body: 'Only the Owner or active Tool Managers can open the management panel.',
                url: '/',
              });
            }
          }}
          onOpenAdminSection={(sec) => {
            if (isAdmin) {
              setAdminRequestedSection(sec);
              setActiveTab('admin');
            } else {
              setActiveTab('home');
            }
          }}
          onOpenLiveScreen={() => setLiveScreenOpen(true)}
          onOpenAuth={() => setAuthModalOpen(true)}
          onLogout={handleLogout}
          bellPulseKey={bellPulseKey}
          onMarkNotificationsRead={handleMarkNotificationsRead}
          onDeleteNotification={handleDeleteNotification}
          onClearAllNotifications={handleClearAllNotifications}
        />

        {/* Fixed Top Frosted-Blur Admin Notification Banner + Soft Top Blur Veil */}
        <AnimatePresence>
          {liveToast && (
            <>
              <motion.div
                key="notif-blur-veil"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
                aria-hidden="true"
                className="pointer-events-none fixed inset-x-0 top-0 h-44 z-[66] bg-gradient-to-b from-[#05060A]/75 via-[#05060A]/35 to-transparent backdrop-blur-[5px]"
              />
              <motion.div
                key={liveToast.id}
                role="alert"
                aria-live="assertive"
                initial={{ opacity: 0, y: -38, scale: 0.92 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -28, scale: 0.94 }}
                transition={{ type: 'spring', stiffness: 360, damping: 26 }}
                className="fixed top-2.5 left-1/2 -translate-x-1/2 z-[68] w-[calc(100%-20px)] max-w-[428px] rounded-2xl fk-notif-blur-banner text-white overflow-hidden"
              >
                <div className="p-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#FFEFA2] via-[#F5C542] to-[#9A640A] text-[#140E02] flex items-center justify-center shrink-0 shadow-[0_0_18px_rgba(245,197,66,0.7)]">
                        <BellRing className="w-5 h-5 animate-bell-ring-loop" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[9px] font-black uppercase tracking-[0.08em] text-[#FFE58A]">
                          New Admin Alert
                        </div>
                        <div className="font-display font-black text-xs sm:text-sm text-white truncate">
                          {liveToast.title}
                        </div>
                        <div className="text-[11px] text-white/90 leading-snug line-clamp-3 mt-0.5">
                          {liveToast.body}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                      {liveToast.url && (
                        <button
                          type="button"
                          onClick={() => {
                            if (liveToast.url?.includes('tab=wallet')) setActiveTab('wallet');
                            else if (liveToast.url?.includes('tab=catalog')) setActiveTab('catalog');
                            else if (liveToast.url?.includes('tab=channel')) setActiveTab('channel');
                            else if (liveToast.url?.includes('tab=chat')) setActiveTab('chat');
                            setLiveToast(null);
                          }}
                          className="px-2.5 py-1.5 rounded-lg fk-btn-gold-3d text-[10.5px] font-black uppercase cursor-pointer"
                        >
                          Open
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setLiveToast(null)}
                        className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white/85 cursor-pointer"
                        aria-label="Dismiss notification"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  {liveToast.audioUrl && (
                    <ResolvedAudio src={liveToast.audioUrl} controls className="w-full h-8" />
                  )}
                </div>
                <div className="h-[3px] w-full bg-white/10 overflow-hidden">
                  <div
                    key={`bar_${liveToast.id}`}
                    className="h-full w-full bg-gradient-to-r from-[#FFF3A8] via-[#F5C542] to-[#38BDF8] animate-toast-countdown"
                  />
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>

        <main
          className={`w-full mx-auto overflow-x-clip ${
            activeTab === 'admin'
              ? 'max-w-6xl px-3 sm:px-6 pt-3.5 sm:pt-5 space-y-5'
              : activeTab === 'home'
              ? 'max-w-[440px] px-2.5 pt-1.5 pb-6 space-y-2.5 fk-rep-frame-desktop'
              : 'max-w-[440px] px-3 pt-3 pb-6 space-y-4 fk-rep-frame-desktop'
          }`}
        >
          <h1 className="sr-only">
            Fadi King MD Digital Store — Official Fadi King Store, Fahad King Store, Mr Fadi King Store &amp; FADI KING MD VIP Digital Toolkit
          </h1>
          {/* High-Priority Real-Time Admin Deposit Alert Banner */}
          {isAdmin && liveDepositAlert && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-2xl fk-card-gold-3d text-slate-900 dark:text-[#F5EFE0] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl fk-btn-violet-3d flex items-center justify-center shrink-0 animate-pulse">
                  <BellRing className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-[#F4CE74]">
                    High-Priority Admin Deposit Alert
                  </div>
                  <div className="font-display font-bold text-sm sm:text-base">
                    @{liveDepositAlert.username} submitted{' '}
                    <span className="text-amber-700 dark:text-[#FFE08A] font-mono">
                      {formatPriceDisplay(liveDepositAlert.amount_submitted, effectiveSettings).primary}
                    </span>{' '}
                    via {liveDepositAlert.payment_method}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-300 font-mono">
                    TID: {liveDepositAlert.transaction_ref}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setAdminRequestedSection('deposits');
                    setActiveTab('admin');
                    setLiveDepositAlert(null);
                  }}
                  className="px-4 py-2 rounded-xl fk-btn-gold-3d text-xs font-extrabold uppercase tracking-wide"
                >
                  Review &amp; Approve
                </button>
                <button
                  type="button"
                  onClick={() => setLiveDepositAlert(null)}
                  className="p-2 rounded-xl fk-pill-dark-3d text-slate-600 dark:text-slate-200 hover:text-amber-300"
                  aria-label="Dismiss deposit alert"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          )}

          {/* (Live blurred notification banner moved to fixed top overlay z-[68]) */}

          {/* Expandable Search Bar + Filter Drawer (Visible in VIP Shop / Catalog or whenever Search toggled from header) */}
          <AnimatePresence>
            {(activeTab === 'catalog' || searchOpen) && (
              <motion.section
                initial={{ opacity: 0, y: -10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.98 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 dark:text-[#F4CE74]/75 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      ref={searchInputRef}
                      type="search"
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        if (activeTab !== 'catalog' && e.target.value.trim()) {
                          setActiveTab('catalog');
                        }
                      }}
                      placeholder="Search apps, scripts, VIP tools..."
                      className="w-full h-11 pl-10 pr-4 rounded-xl fk-well-3d focus:border-amber-400 dark:focus:border-amber-300/75 focus:ring-2 focus:ring-amber-400/20 outline-none text-sm text-slate-800 dark:text-[#F5EFE0] placeholder:text-slate-400 dark:placeholder:text-purple-200/40 transition-colors"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setFilterOpen((v) => !v)}
                    aria-label="Toggle filters"
                    className={`w-11 h-11 rounded-xl flex items-center justify-center transition-all active:scale-95 shrink-0 ${
                      filterOpen || modeFilter !== 'all' || sortBy !== 'featured'
                        ? 'fk-btn-gold-3d'
                        : 'fk-pill-dark-3d text-amber-700 dark:text-[#F4CE74] hover:border-amber-300/70'
                    }`}
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                  </button>
                  {searchOpen && activeTab !== 'catalog' && (
                    <button
                      type="button"
                      onClick={() => setSearchOpen(false)}
                      aria-label="Close search"
                      className="w-11 h-11 rounded-xl fk-pill-dark-3d text-slate-500 dark:text-slate-300 flex items-center justify-center shrink-0 active:scale-95"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <AnimatePresence>
                  {filterOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -8, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -8, scale: 0.98 }}
                      transition={{ duration: 0.18 }}
                      className="p-3.5 rounded-2xl fk-card-3d flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-semibold text-slate-500 dark:text-[#F4CE74]/80 mr-1">Access:</span>
                        {(
                          [
                            ['all', 'All Modes'],
                            ['direct', 'Direct Buy'],
                            ['password', 'Key Protected'],
                          ] as const
                        ).map(([val, label]) => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => setModeFilter(val)}
                            className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
                              modeFilter === val
                                ? 'fk-pill-violet-active'
                                : 'fk-pill-dark-3d text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-500 dark:text-[#F4CE74]/80">Sort:</span>
                        <select
                          value={sortBy}
                          onChange={(e) =>
                            setSortBy(e.target.value as 'featured' | 'price_asc' | 'price_desc')
                          }
                          className="h-8 px-2.5 rounded-lg fk-well-3d text-xs font-semibold text-slate-700 dark:text-[#F5EFE0] outline-none"
                        >
                          <option value="featured">Featured</option>
                          <option value="price_asc">Price: Low to High</option>
                          <option value="price_desc">Price: High to Low</option>
                        </select>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.section>
            )}
          </AnimatePresence>

          {/* Animated Tab Page Transitions */}
          <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 12, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.99 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-6"
          >

          {/* HOME STOREFRONT VIEW — APPROVED VIP OBSIDIAN-GOLD DESIGN WITH REAL DATA */}
          {activeTab === 'home' && (
            <ReplicaHomeView
              products={liveProducts}
              categories={categories}
              ownedProductMap={ownedProductMap}
              settings={effectiveSettings}
              onSelectProduct={setSelectedProduct}
              onGoToCatalog={(slug) => {
                setSelectedCategory(slug || 'all');
                setActiveTab('catalog');
              }}
              onOpenLiveStream={() => setLiveScreenOpen(true)}
              onGoToWallet={() => setActiveTab('wallet')}
              onGoToChat={() => setActiveTab('chat')}
            />
          )}

          {/* FULL VIP SHOP / CATALOG SCREEN (EXACT REPLICA STYLE FOR ALL TOOLS, PREMIUM APK, HACKING APP & VERIFIED) */}
          {activeTab === 'catalog' && (
            <section className="space-y-3">
              {/* Gold-bordered Ticker Pill Header matching Home */}
              <div className="w-full py-1.5 px-3 rounded-full border border-[#E5B84B]/65 bg-[#080706]/95 flex items-center justify-between gap-2 shadow-[0_0_16px_rgba(244,206,116,0.16)]">
                <div className="flex items-center gap-1.5 min-w-0">
                  <ReplicaGoldCrown className="w-5 h-3.5 shrink-0" />
                  <h2 className="font-display font-black text-[11px] tracking-[0.06em] uppercase text-[#FFF0B8] truncate">
                    {selectedCategory === 'all'
                      ? 'VIP DIGITAL SHOP • ALL TOOLS'
                      : `${(categories.find((c) => c.slug === selectedCategory)?.name || selectedCategory).toUpperCase()}`}
                  </h2>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-gradient-to-b from-[#FFEFA2] via-[#F4BE3B] to-[#C58A16] text-[#140E02] text-[9.5px] font-black tabular-nums whitespace-nowrap shrink-0">
                  {filteredProducts.length} TOOLS
                </span>
              </div>

              {/* Exact Gold-Rimmed Filter Pills Bar with Spring Sliding Active Pill */}
              <div className="rounded-full bg-[#09090E]/95 border border-[#E5B84B]/45 p-1 flex items-center gap-1 overflow-x-auto no-scrollbar">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className={`relative inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[9.5px] font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    selectedCategory === 'all' ? 'text-[#FFF4C2]' : 'text-white/90 hover:text-white'
                  }`}
                >
                  {selectedCategory === 'all' && (
                    <motion.span
                      layoutId="catalogActiveCatPill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-gradient-to-b from-[#45310A] to-[#1D1405] border border-[#F8D264] shadow-[0_0_12px_rgba(248,210,100,0.4)]"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-1">
                    <WrenchPillSvg />
                    <span>All Tools</span>
                  </span>
                </button>
                {categories.map((cat) => {
                  const active = selectedCategory === cat.slug;
                  const slugLow = `${cat.slug} ${cat.name}`.toLowerCase();
                  const pillIcon = slugLow.includes('apk') || slugLow.includes('premium') ? (
                    <BlueDiamondSvg />
                  ) : slugLow.includes('hack') ? (
                    <RocketPillSvg />
                  ) : (
                    <ShieldPillSvg />
                  );
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.slug)}
                      className={`relative inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[9.5px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        active ? 'text-[#FFF4C2]' : 'text-white/92 hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="catalogActiveCatPill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-full bg-gradient-to-b from-[#45310A] to-[#1D1405] border border-[#F8D264] shadow-[0_0_12px_rgba(248,210,100,0.4)]"
                        />
                      )}
                      <span className="relative z-10 inline-flex items-center gap-1">
                        {pillIcon}
                        <span>{cat.name}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              {filteredProducts.length === 0 ? (
                <div className="fk-card-gold-3d rounded-2xl p-8 text-center text-xs text-white/75">
                  No products match your search or filters.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5 items-stretch">
                  {filteredProducts.map((prod, idx) => (
                    <ProductCard
                      key={prod.id}
                      product={prod}
                      settings={effectiveSettings}
                      isOwned={ownedProductMap.has(prod.id)}
                      onSelect={setSelectedProduct}
                      index={idx}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {/* OFFICIAL CHANNEL */}
          {activeTab === 'channel' && (
            <OfficialChannel posts={channelPosts} settings={effectiveSettings} />
          )}

          {/* LIVE CHAT ROOM */}
          {activeTab === 'chat' && (
            <ChatRoom
              messages={visibleChatMessages}
              user={user}
              isAdmin={isAdmin}
              onlineCount={onlineUsersCount}
              settings={effectiveSettings}
              adminUsersMap={adminUsersMap}
              onOpenAuth={() => setAuthModalOpen(true)}
              onLocalHideMessage={(id) =>
                setHiddenMessageIds((prev) => new Set([...prev, id]))
              }
            />
          )}

          {/* WALLET */}
          {activeTab === 'wallet' && (
            <WalletView
              user={user}
              settings={effectiveSettings}
              depositRequests={depositRequests}
              onSelectCurrencyMode={handleSelectCurrencyMode}
              onOpenAuth={() => setAuthModalOpen(true)}
              onDepositSubmitted={(dep) =>
                setDepositRequests((prev) =>
                  prev.some((d) => d.id === dep.id) ? prev : [dep, ...prev]
                )
              }
            />
          )}

          {/* MY PURCHASES */}
          {activeTab === 'purchases' && (
            <PurchasesView
              user={user}
              purchases={purchases}
              settings={effectiveSettings}
              onOpenAuth={() => setAuthModalOpen(true)}
              onBrowseStore={() => setActiveTab('catalog')}
            />
          )}

          {/* ACCOUNT HUB (4K Molten-Gold VIP Profile & Row Controls matching Screenshots) */}
          {activeTab === 'account' && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-3"
            >
              {/* Top Hero Profile Card with Seamless Transparent 3D Sapphire-Gold Crown */}
              <div className="fk-rep-hero rounded-[20px] p-3.5 sm:p-4 relative overflow-hidden">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-4 top-1/2 -translate-y-1/2 w-40 h-40 rounded-full bg-[radial-gradient(circle,rgba(56,189,248,0.22)_0%,rgba(245,197,66,0.1)_42%,transparent_72%)]"
                />
                <img
                  src={royalGoldCrownAlpha}
                  alt=""
                  aria-hidden="true"
                  decoding="async"
                  className="pointer-events-none absolute -right-2 top-3 w-32 h-28 sm:w-36 sm:h-32 object-contain border-0 bg-transparent animate-hero-float transform-gpu"
                />

                {user && walletDisplay ? (
                  <div className="relative z-10 space-y-3">
                    <div className="flex items-start gap-3 pr-16">
                      {/* Circular Gold-Ringed Real User Avatar + Camera Upload Badge */}
                      <div className="relative shrink-0">
                        <div
                          className={`p-[2.5px] bg-gradient-to-br from-[#FFF6C8] via-[#F5C542] to-[#9A640A] shadow-[0_0_24px_rgba(245,197,66,0.58)] ${
                            avatarPreviewShape === 'square' ? 'rounded-2xl' : 'rounded-full'
                          }`}
                        >
                          <div
                            className={`w-[72px] h-[72px] overflow-hidden bg-[#07080D] border-2 border-[#05060A] flex items-center justify-center ${
                              avatarPreviewShape === 'square' ? 'rounded-[14px]' : 'rounded-full'
                            }`}
                          >
                            {user.avatar_url ? (
                              <ResolvedImage
                                src={user.avatar_url}
                                alt={user.username}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover object-center"
                              />
                            ) : (
                              <span className="font-luxury font-bold text-2xl fk-gold-text">
                                {user.username.slice(0, 2).toUpperCase()}
                              </span>
                            )}
                          </div>
                        </div>
                        <label
                          className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full fk-btn-violet-3d flex items-center justify-center cursor-pointer shadow-[0_0_12px_rgba(168,85,247,0.7)]"
                          title="Upload profile picture"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          <input
                            type="file"
                            accept="image/*"
                            disabled={avatarUploading}
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (file) void handleAvatarUpload(file);
                            }}
                          />
                        </label>
                      </div>

                      {/* Badges, Display Name & Email */}
                      <div className="min-w-0 pt-0.5 space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full fk-pill-violet-active text-[8.5px] font-black uppercase tracking-wider whitespace-nowrap">
                            <Crown className="w-2.5 h-2.5 text-[#FFEFA8]" />
                            VIP Member Account
                          </span>
                          {user.is_owner ? (
                            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full fk-pill-gold-badge text-[8.5px] font-black uppercase whitespace-nowrap">
                              <Crown className="w-2.5 h-2.5" />
                              Owner
                            </span>
                          ) : isAdmin ? (
                            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full fk-pill-gold-badge text-[8.5px] font-black uppercase whitespace-nowrap">
                              <Shield className="w-2.5 h-2.5" />
                              Admin
                            </span>
                          ) : isToolManager ? (
                            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-purple-600/35 border border-purple-300/60 text-purple-100 text-[8.5px] font-black uppercase whitespace-nowrap">
                              <Shield className="w-2.5 h-2.5" />
                              Tool Manager
                            </span>
                          ) : null}
                        </div>
                        <div className="flex items-center gap-1.5 min-w-0">
                          <h2 className="font-display font-black text-lg sm:text-xl leading-tight truncate uppercase fk-gold-text drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
                            {user.username}
                          </h2>
                          <BadgeCheck className="w-4.5 h-4.5 text-[#38BDF8] fill-[#0EA5E9]/20 shrink-0" />
                        </div>
                        <p className="text-[11px] font-medium text-white/85 flex items-center gap-1.5 truncate">
                          <Mail className="w-3 h-3 text-[#F8D264] shrink-0" />
                          <span className="truncate">{user.email}</span>
                        </p>
                      </div>
                    </div>

                    {/* Gold-Rimmed Wallet Balance Bar with + Top-Up */}
                    <div className="rounded-2xl bg-[#07080D]/90 border border-[#F8D264]/70 px-3 py-2 flex items-center justify-between gap-2.5 shadow-[inset_0_1px_0_rgba(255,245,196,0.28),0_0_16px_-6px_rgba(245,197,66,0.42)]">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-b from-[#FFEFA2] via-[#F4BE3B] to-[#C58A16] text-[#140E02] flex items-center justify-center shrink-0 shadow-[0_0_14px_rgba(244,190,59,0.5)]">
                          <Wallet className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <span className="block text-[9px] font-extrabold uppercase tracking-[0.06em] text-[#FFEFA8]/85 leading-none">
                            Wallet Balance
                          </span>
                          <span className="font-mono font-black text-base sm:text-lg text-[#FFE169] tabular-nums leading-tight block truncate">
                            {walletDisplay.primary}
                          </span>
                          {walletDisplay.secondary && (
                            <span className="block text-[9.5px] font-mono text-white/65 leading-none">
                              {walletDisplay.secondary}
                            </span>
                          )}
                        </div>
                      </div>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.9 }}
                        onClick={() => setActiveTab('wallet')}
                        aria-label="Add funds to wallet"
                        className="w-9 h-9 rounded-full bg-gradient-to-b from-[#FFF3A8] via-[#F4BE3B] to-[#C58A16] border border-[#FFF5C8] text-[#140E02] flex items-center justify-center shrink-0 shadow-[0_0_14px_rgba(244,190,59,0.55)] cursor-pointer"
                      >
                        <Plus className="w-5 h-5 stroke-[2.8]" />
                      </motion.button>
                    </div>

                    {/* Menu & Sign Out Buttons */}
                    <div className="grid grid-cols-2 gap-2">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        onClick={() => setDrawerOpen(true)}
                        className="py-2 rounded-full fk-acc-row-gold text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Menu className="w-4 h-4 text-[#F8D264]" />
                        Menu
                      </motion.button>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        onClick={handleLogout}
                        className="py-2 rounded-full fk-acc-row-gold text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <LogOut className="w-4 h-4 text-[#F8D264]" />
                        Sign Out
                      </motion.button>
                    </div>
                  </div>
                ) : (
                  <div className="relative z-10 space-y-3 pr-20">
                    <div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full fk-pill-violet-active text-[8.5px] font-black uppercase tracking-wider mb-1.5">
                        <Crown className="w-2.5 h-2.5 text-[#FFEFA8]" />
                        VIP Account Vault
                      </span>
                      <h2 className="font-display font-black text-lg fk-gold-text leading-tight">
                        Sign In to Your VIP Account
                      </h2>
                      <p className="text-[11px] text-white/80 mt-1 leading-snug">
                        Access your wallet balance, unlocked tools, profile photo, and live alerts.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setAuthModalOpen(true)}
                        className="px-4 py-2.5 rounded-full fk-btn-gold-3d text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <LogIn className="w-3.5 h-3.5" />
                        Continue with Email
                      </button>
                      <button
                        type="button"
                        onClick={() => setDrawerOpen(true)}
                        className="px-3.5 py-2.5 rounded-full fk-acc-row-gold text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Menu className="w-3.5 h-3.5 text-[#F8D264]" />
                        Menu
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* 4 Glowing Molten-Gold Quick-Action Tiles */}
              <div className="grid grid-cols-4 gap-2">
                <motion.button
                  type="button"
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.92 }}
                  onClick={() => setActiveTab('wallet')}
                  className="fk-acc-tile-gold rounded-[15px] py-2.5 px-1 flex flex-col items-center justify-center gap-1 cursor-pointer"
                >
                  <Wallet className="w-6 h-6 text-[#FFE169] drop-shadow-[0_0_8px_rgba(248,210,100,0.9)]" />
                  <span className="text-[8.5px] font-extrabold text-white whitespace-nowrap">
                    My Wallet
                  </span>
                </motion.button>
                <motion.button
                  type="button"
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.92 }}
                  onClick={() => setAccountPanel((p) => (p === 'settings' ? 'none' : 'settings'))}
                  className="fk-acc-tile-gold rounded-[15px] py-2.5 px-1 flex flex-col items-center justify-center gap-1 cursor-pointer"
                >
                  <Settings className="w-6 h-6 text-[#FFE169] drop-shadow-[0_0_8px_rgba(248,210,100,0.9)]" />
                  <span className="text-[8.5px] font-extrabold text-white whitespace-nowrap">
                    Settings
                  </span>
                </motion.button>
                <motion.button
                  type="button"
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.92 }}
                  onClick={() => setActiveTab('purchases')}
                  className="fk-acc-tile-gold rounded-[15px] py-2.5 px-1 flex flex-col items-center justify-center gap-1 cursor-pointer"
                >
                  <PackageCheck className="w-6 h-6 text-[#FFE169] drop-shadow-[0_0_8px_rgba(248,210,100,0.9)]" />
                  <span className="text-[8.5px] font-extrabold text-white whitespace-nowrap">
                    Vault ({purchases.length})
                  </span>
                </motion.button>
                <motion.button
                  type="button"
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.92 }}
                  onClick={() => setAccountPanel((p) => (p === 'security' ? 'none' : 'security'))}
                  className="fk-acc-tile-gold rounded-[15px] py-2.5 px-1 flex flex-col items-center justify-center gap-1 cursor-pointer"
                >
                  <ShieldCheck className="w-6 h-6 text-[#FFE169] drop-shadow-[0_0_8px_rgba(248,210,100,0.9)]" />
                  <span className="text-[8.5px] font-extrabold text-white whitespace-nowrap">
                    Security
                  </span>
                </motion.button>
              </div>

              {/* Stacked Molten-Gold Row Menu Cards */}
              <div className="space-y-2">
                {/* 1. Profile Settings (Expandable real avatar & 1-time username editor) */}
                {user && (
                  <div className="space-y-2">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.98 }}
                      onClick={() => setAccountPanel((p) => (p === 'profile' ? 'none' : 'profile'))}
                      className="w-full fk-acc-row-gold rounded-[18px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-gradient-to-b from-[#FFEFA2] via-[#F4BE3B] to-[#B77B14] text-[#140E02] flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(244,190,59,0.5)]">
                          <UserIcon className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-display font-extrabold text-sm text-white leading-tight truncate">
                            Profile Settings
                          </div>
                          <div className="text-[10.5px] text-white/70 truncate">
                            Update your profile picture, username and more.
                          </div>
                        </div>
                      </div>
                      {accountPanel === 'profile' ? (
                        <ChevronDown className="w-4.5 h-4.5 text-[#F8D264] shrink-0" />
                      ) : (
                        <ChevronRight className="w-4.5 h-4.5 text-[#F8D264] shrink-0" />
                      )}
                    </motion.button>

                    <AnimatePresence>
                      {accountPanel === 'profile' && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="fk-card-gold-3d rounded-2xl p-3.5 space-y-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-bold text-[#F5EFE0]">
                                Avatar Shape
                              </span>
                              <div className="inline-flex items-center gap-1 fk-well-3d p-1 rounded-xl">
                                <button
                                  type="button"
                                  onClick={() => setAvatarPreviewShape('circle')}
                                  className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer ${
                                    avatarPreviewShape === 'circle'
                                      ? 'fk-pill-violet-active'
                                      : 'text-slate-300'
                                  }`}
                                >
                                  Circle
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setAvatarPreviewShape('square')}
                                  className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer ${
                                    avatarPreviewShape === 'square'
                                      ? 'fk-pill-violet-active'
                                      : 'text-slate-300'
                                  }`}
                                >
                                  Square
                                </button>
                              </div>
                            </div>

                            {profileError && (
                              <div className="text-xs font-semibold text-red-400 bg-red-950/50 border border-red-900/60 rounded-xl px-3 py-2">
                                {profileError}
                              </div>
                            )}
                            {profileNotice && (
                              <div className="text-xs font-semibold text-emerald-300 bg-emerald-950/50 border border-emerald-900/60 rounded-xl px-3 py-2 flex items-center gap-1.5">
                                <CheckCircle2 className="w-4 h-4 shrink-0" />
                                {profileNotice}
                              </div>
                            )}

                            <div className="p-3 rounded-2xl fk-well-3d flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <div
                                  className={`w-11 h-11 shrink-0 overflow-hidden bg-[#1B1433] border border-amber-300/45 flex items-center justify-center ${
                                    avatarPreviewShape === 'square' ? 'rounded-xl' : 'rounded-full'
                                  }`}
                                >
                                  {user.avatar_url ? (
                                    <ResolvedImage
                                      src={user.avatar_url}
                                      alt={user.username}
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <span className="font-luxury font-bold text-sm text-[#F8E2A3]">
                                      {user.username.slice(0, 2).toUpperCase()}
                                    </span>
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-[#F5EFE0]">
                                    Profile Picture
                                  </div>
                                  <div className="text-[10.5px] text-white/65">
                                    Shown in Header, Chat &amp; Account
                                  </div>
                                </div>
                              </div>
                              <label className="px-3 py-2 rounded-xl fk-btn-gold-3d text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shrink-0">
                                <Upload className="w-3.5 h-3.5" />
                                {avatarUploading ? 'Saving...' : 'Upload'}
                                <input
                                  type="file"
                                  accept="image/*"
                                  disabled={avatarUploading}
                                  className="hidden"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    e.target.value = '';
                                    if (file) void handleAvatarUpload(file);
                                  }}
                                />
                              </label>
                            </div>

                            <form
                              onSubmit={handleSaveOneTimeUsername}
                              className="p-3 rounded-2xl fk-well-3d space-y-2"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-[#F5EFE0]">
                                  Username
                                </span>
                                <span
                                  className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full inline-flex items-center gap-1 ${
                                    user.username_changed
                                      ? 'bg-white/10 text-slate-300'
                                      : 'fk-pill-gold-badge'
                                  }`}
                                >
                                  {user.username_changed && <Lock className="w-3 h-3" />}
                                  {user.username_changed ? '1/1 Locked' : '1-Time Change'}
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <input
                                  type="text"
                                  value={usernameInput}
                                  onChange={(e) => setUsernameInput(e.target.value)}
                                  disabled={Boolean(user.username_changed) || usernameSaving}
                                  maxLength={40}
                                  placeholder="Enter new username"
                                  className="flex-1 h-9 px-3 rounded-xl border border-amber-300/25 bg-[#130D24] text-xs font-semibold text-[#F5EFE0] disabled:opacity-60 outline-none focus:border-amber-300"
                                />
                                <button
                                  type="submit"
                                  disabled={Boolean(user.username_changed) || usernameSaving}
                                  className={`h-9 px-3.5 rounded-xl text-xs font-extrabold shrink-0 ${
                                    user.username_changed
                                      ? 'bg-white/10 text-slate-500 cursor-not-allowed'
                                      : 'fk-btn-gold-3d cursor-pointer'
                                  }`}
                                >
                                  {user.username_changed
                                    ? 'Locked'
                                    : usernameSaving
                                    ? 'Saving...'
                                    : 'Save'}
                                </button>
                              </div>
                            </form>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}

                {/* 2. Wallet / Transaction History */}
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setActiveTab('wallet')}
                  className="w-full fk-acc-row-gold rounded-[18px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-gradient-to-b from-[#FFEFA2] via-[#F4BE3B] to-[#B77B14] text-[#140E02] flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(244,190,59,0.5)]">
                      <History className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-display font-extrabold text-sm text-white leading-tight truncate">
                        Wallet History
                      </div>
                      <div className="text-[10.5px] text-white/70 truncate">
                        View your wallet transactions &amp; deposits.
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4.5 h-4.5 text-[#F8D264] shrink-0" />
                </motion.button>

                {/* 3. My Purchases */}
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setActiveTab('purchases')}
                  className="w-full fk-acc-row-gold rounded-[18px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-gradient-to-b from-[#FFEFA2] via-[#F4BE3B] to-[#B77B14] text-[#140E02] flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(244,190,59,0.5)]">
                      <ShoppingCart className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-display font-extrabold text-sm text-white leading-tight truncate">
                        My Purchases
                      </div>
                      <div className="text-[10.5px] text-white/70 truncate">
                        {purchases.length} unlocked item{purchases.length === 1 ? '' : 's'} in your vault.
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4.5 h-4.5 text-[#F8D264] shrink-0" />
                </motion.button>

                {/* 4. Settings (Expandable currency, theme, sound, push alerts, install) */}
                <div className="space-y-2">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setAccountPanel((p) => (p === 'settings' ? 'none' : 'settings'))}
                    className="w-full fk-acc-row-gold rounded-[18px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-gradient-to-b from-[#FFEFA2] via-[#F4BE3B] to-[#B77B14] text-[#140E02] flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(244,190,59,0.5)]">
                        <Settings className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-display font-extrabold text-sm text-white leading-tight truncate">
                          Settings
                        </div>
                        <div className="text-[10.5px] text-white/70 truncate">
                          Currency, sound alerts, push &amp; app install.
                        </div>
                      </div>
                    </div>
                    {accountPanel === 'settings' ? (
                      <ChevronDown className="w-4.5 h-4.5 text-[#F8D264] shrink-0" />
                    ) : (
                      <ChevronRight className="w-4.5 h-4.5 text-[#F8D264] shrink-0" />
                    )}
                  </motion.button>

                  <AnimatePresence>
                    {accountPanel === 'settings' && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="fk-card-gold-3d rounded-2xl p-3.5 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[#F5EFE0] flex items-center gap-1.5">
                                <Coins className="w-3.5 h-3.5 text-[#F8D264]" />
                                Display Currency
                              </div>
                              <div className="text-[10px] text-white/65">USD / PKR / BOTH</div>
                            </div>
                            <div className="inline-flex items-center gap-1 fk-well-3d p-1 rounded-xl shrink-0">
                              {(['USD', 'PKR', 'BOTH'] as const).map((mode) => (
                                <button
                                  key={mode}
                                  type="button"
                                  onClick={() => handleSelectCurrencyMode(mode)}
                                  className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                                    effectiveSettings.currency_mode === mode
                                      ? 'fk-pill-violet-active'
                                      : 'text-slate-300'
                                  }`}
                                >
                                  {mode}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={handleToggleDarkMode}
                              className="py-2 px-3 rounded-xl fk-pill-dark-3d text-xs font-bold text-[#F5EFE0] flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              {darkMode ? <Sun className="w-3.5 h-3.5 text-[#F8D264]" /> : <Moon className="w-3.5 h-3.5 text-[#F8D264]" />}
                              {darkMode ? 'Light Mode' : 'VIP Dark'}
                            </button>
                            <button
                              type="button"
                              onClick={handleToggleSoundMute}
                              className="py-2 px-3 rounded-xl fk-pill-dark-3d text-xs font-bold text-[#F5EFE0] flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              {soundMuted ? <VolumeX className="w-3.5 h-3.5 text-slate-400" /> : <Volume2 className="w-3.5 h-3.5 text-[#F8D264]" />}
                              {soundMuted ? 'Sound Off' : 'Sound On'}
                            </button>
                          </div>

                          <div className="pt-1 space-y-2 border-t border-white/10">
                            <div className="text-[11px] font-bold text-[#F5EFE0] flex items-center gap-1.5">
                              <BellRing className="w-3.5 h-3.5 text-[#F8D264]" />
                              Real-Time Push Alerts &amp; Mobile App
                            </div>
                            {pushStatusNote && (
                              <p className="text-[10.5px] font-semibold text-[#F4CE74]">
                                {pushStatusNote}
                              </p>
                            )}
                            <button
                              type="button"
                              disabled={pushRegistering || pushPermission === 'unsupported'}
                              onClick={handleEnablePushAlerts}
                              className={`w-full py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
                                pushPermission === 'granted'
                                  ? 'bg-emerald-500/15 border border-emerald-400/50 text-emerald-300'
                                  : 'fk-btn-violet-3d'
                              }`}
                            >
                              <Bell className="w-3.5 h-3.5" />
                              {pushRegistering
                                ? 'Enabling...'
                                : pushPermission === 'granted'
                                ? 'Push Alerts Active'
                                : 'Enable Push Alerts'}
                            </button>
                            <PWAInstallButton />
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* 5. Security (Expandable role/auth status + Admin shortcut if authorized) */}
                <div className="space-y-2">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setAccountPanel((p) => (p === 'security' ? 'none' : 'security'))}
                    className="w-full fk-acc-row-gold rounded-[18px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-gradient-to-b from-[#FFEFA2] via-[#F4BE3B] to-[#B77B14] text-[#140E02] flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(244,190,59,0.5)]">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-display font-extrabold text-sm text-white leading-tight truncate">
                          Security
                        </div>
                        <div className="text-[10.5px] text-white/70 truncate">
                          Account verification, role &amp; access status.
                        </div>
                      </div>
                    </div>
                    {accountPanel === 'security' ? (
                      <ChevronDown className="w-4.5 h-4.5 text-[#F8D264] shrink-0" />
                    ) : (
                      <ChevronRight className="w-4.5 h-4.5 text-[#F8D264] shrink-0" />
                    )}
                  </motion.button>

                  <AnimatePresence>
                    {accountPanel === 'security' && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="fk-card-gold-3d rounded-2xl p-3.5 space-y-2.5 text-xs text-white/85">
                          <div className="flex items-center justify-between">
                            <span className="text-white/65">Account Status</span>
                            <span className="font-bold text-emerald-300 flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {user ? 'Verified & Protected' : 'Guest'}
                            </span>
                          </div>
                          {user && (
                            <div className="flex items-center justify-between">
                              <span className="text-white/65">Access Role</span>
                              <span className="font-black uppercase text-[#FFE169]">
                                {user.is_owner ? 'Owner' : isAdmin ? 'Admin' : isToolManager ? 'Tool Manager' : 'VIP Member'}
                              </span>
                            </div>
                          )}
                          {(isAdmin || isToolManager) && (
                            <button
                              type="button"
                              onClick={() => setActiveTab('admin')}
                              className="w-full py-2.5 rounded-xl fk-btn-gold-3d text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer mt-1"
                            >
                              <Crown className="w-3.5 h-3.5" />
                              {isAdmin ? 'Open Admin Command Panel' : 'Open Tool Manager Dashboard'}
                            </button>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* 6. Help & Support */}
                {ownerContactReady ? (
                  <motion.a
                    whileTap={{ scale: 0.98 }}
                    href={formatOwnerWhatsAppHref(settings.owner_contact_number)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full fk-acc-row-gold rounded-[18px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-gradient-to-b from-[#FFEFA2] via-[#F4BE3B] to-[#B77B14] text-[#140E02] flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(244,190,59,0.5)]">
                        <Headphones className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-display font-extrabold text-sm text-white leading-tight truncate">
                          Help &amp; Support
                        </div>
                        <div className="text-[10.5px] text-white/70 truncate">
                          {settings.owner_contact_number} · 24/7 WhatsApp Support
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-4.5 h-4.5 text-[#F8D264] shrink-0" />
                  </motion.a>
                ) : (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setActiveTab('chat')}
                    className="w-full fk-acc-row-gold rounded-[18px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-gradient-to-b from-[#FFEFA2] via-[#F4BE3B] to-[#B77B14] text-[#140E02] flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(244,190,59,0.5)]">
                        <Headphones className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-display font-extrabold text-sm text-white leading-tight truncate">
                          Help &amp; Support
                        </div>
                        <div className="text-[10.5px] text-white/70 truncate">
                          Get help in our Live Community Chat.
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-4.5 h-4.5 text-[#F8D264] shrink-0" />
                  </motion.button>
                )}

                {/* 7. About Us */}
                <div className="space-y-2">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setAccountPanel((p) => (p === 'about' ? 'none' : 'about'))}
                    className="w-full fk-acc-row-gold rounded-[18px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-gradient-to-b from-[#FFEFA2] via-[#F4BE3B] to-[#B77B14] text-[#140E02] flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(244,190,59,0.5)]">
                        <Info className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-display font-extrabold text-sm text-white leading-tight truncate">
                          About Us
                        </div>
                        <div className="text-[10.5px] text-white/70 truncate">
                          Learn more about {settings.site_name || 'Fadi King Store'}.
                        </div>
                      </div>
                    </div>
                    {accountPanel === 'about' ? (
                      <ChevronDown className="w-4.5 h-4.5 text-[#F8D264] shrink-0" />
                    ) : (
                      <ChevronRight className="w-4.5 h-4.5 text-[#F8D264] shrink-0" />
                    )}
                  </motion.button>

                  <AnimatePresence>
                    {accountPanel === 'about' && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="fk-card-gold-3d rounded-2xl p-3.5 text-xs text-white/85 leading-relaxed space-y-1.5">
                          <div className="font-display font-bold text-[#FFE169]">
                            {settings.site_name || 'FADI KING STORE'} — Verified VIP Digital Vault
                          </div>
                          <p>
                            Instant digital utility access, wallet-powered purchases, real-time channel drops, and live community support — secured with cloud sync.
                          </p>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* 8. Share App */}
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    const url = typeof window !== 'undefined' ? window.location.origin : '';
                    if (navigator.share) {
                      navigator.share({
                        title: settings.site_name || 'FADI KING STORE',
                        text: 'Check out FADI KING STORE — The Ultimate VIP Digital Store!',
                        url,
                      }).catch(() => {});
                    } else if (navigator.clipboard && url) {
                      navigator.clipboard.writeText(url).then(() => {
                        setShareCopied(true);
                        window.setTimeout(() => setShareCopied(false), 2200);
                      }).catch(() => {});
                    }
                  }}
                  className="w-full fk-acc-row-gold rounded-[18px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-gradient-to-b from-[#FFEFA2] via-[#F4BE3B] to-[#B77B14] text-[#140E02] flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(244,190,59,0.5)]">
                      <Share2 className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-display font-extrabold text-sm text-white leading-tight truncate">
                        {shareCopied ? 'Link Copied!' : 'Share App'}
                      </div>
                      <div className="text-[10.5px] text-white/70 truncate">
                        {shareCopied ? 'Store link ready to share with friends.' : 'Invite your friends to the VIP Store.'}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4.5 h-4.5 text-[#F8D264] shrink-0" />
                </motion.button>

                {/* 9. Logout */}
                {user && (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.98 }}
                    onClick={handleLogout}
                    className="w-full fk-acc-row-gold rounded-[18px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-gradient-to-b from-[#FFEFA2] via-[#F4BE3B] to-[#B77B14] text-[#140E02] flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(244,190,59,0.5)]">
                        <LogOut className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-display font-extrabold text-sm text-white leading-tight truncate">
                          Logout
                        </div>
                        <div className="text-[10.5px] text-white/70 truncate">
                          Sign out from your account.
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-4.5 h-4.5 text-[#F8D264] shrink-0" />
                  </motion.button>
                )}
              </div>

              {/* Gold-Divided VIP Account Footer */}
              <div className="flex items-center justify-center gap-2 py-2 px-1">
                <span className="h-[1px] flex-1 bg-gradient-to-r from-transparent via-[#F8D264]/70 to-[#F8D264]" />
                <ReplicaGoldCrown className="w-4 h-3 shrink-0" />
                <span className="text-[9.5px] font-semibold text-white/80 whitespace-nowrap">
                  © {new Date().getFullYear()} {settings.site_name || 'FADI KING STORE'} · All Rights Reserved
                </span>
                <span className="h-[1px] flex-1 bg-gradient-to-l from-transparent via-[#F8D264]/70 to-[#F8D264]" />
              </div>
            </motion.div>
          )}

          {/* HIDDEN ADMIN / SUB-ADMIN PANEL (Accessible via clicking Brand Name in header/menu) */}
          {activeTab === 'admin' && (
            !isAdmin && isToolManager && user ? (
              <ToolManagerDashboard
                user={user}
                categories={categories}
                settings={settings}
                onBackToStore={() => setActiveTab('home')}
              />
            ) : (
              <AdminPanel
                user={user}
                isAdmin={isAdmin}
                products={products}
                categories={categories}
                banners={banners}
                announcements={announcements}
                channelPosts={channelPosts}
                settings={settings}
                requestedSection={adminRequestedSection}
                onSectionConsumed={() => setAdminRequestedSection(null)}
                onOpenAuth={() => setAuthModalOpen(true)}
                onBackToStore={() => setActiveTab('home')}
                onUsersLoaded={handleUsersLoaded}
              />
            )
          )}
          </motion.div>
          </AnimatePresence>

          {activeTab !== 'home' && activeTab !== 'account' && (
            <footer className="pt-4 pb-2 border-t border-slate-200/50 dark:border-amber-300/12 text-center">
              <p className="text-[11px] tracking-wide text-slate-500 dark:text-[#CFC6E6]/65">
                &copy; {new Date().getFullYear()} {settings.site_name || 'FADI KING STORE'} · Verified VIP Digital Vault
              </p>
            </footer>
          )}
        </main>

        <OfflineIndicator />
        <BottomAppDownloadToast visible={!showSplash && activeTab !== 'home'} />
        <WelcomeVoiceButton
          readyToPlay={!showSplash}
          soundMuted={soundMuted}
          hidden={activeTab === 'admin'}
          onSetSoundMuted={(next) => {
            setSoundMuted(next);
            setSoundMutedState(next);
          }}
        />

        {/* Product Detail & Content-Locked Checkout Modal */}
        <ProductModal
          product={selectedProduct}
          settings={effectiveSettings}
          user={user}
          existingPurchase={
            selectedProduct ? ownedProductMap.get(selectedProduct.id) : undefined
          }
          onClose={() => setSelectedProduct(null)}
          onOpenAuth={() => {
            setSelectedProduct(null);
            setAuthModalOpen(true);
          }}
          onGoToWallet={() => setActiveTab('wallet')}
          onGoToPurchases={() => setActiveTab('purchases')}
          onPurchaseSuccess={(purchase, newBalance) => {
            deliverablesCacheRef.current[purchase.product_id] = purchase.delivery_url;
            setPurchases((prev) => [purchase, ...prev.filter((p) => p.id !== purchase.id)]);
            setUser((prev) => (prev ? { ...prev, wallet_balance: newBalance } : prev));
          }}
        />

        {/* One-Tap Google Email Auth Modal */}
        <AuthModal
          open={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          onSuccess={(authedUser) => setUser(authedUser)}
        />

        {/* Full-Screen Live Screen Video Modal */}
        <LiveScreenModal
          open={liveScreenOpen}
          onClose={() => setLiveScreenOpen(false)}
          videoUrl={settings.live_screen_video_url}
          brandName={settings.site_name || 'FADI KING STORE'}
        />
      </div>
    </div>
    </MotionConfig>
  );
}
