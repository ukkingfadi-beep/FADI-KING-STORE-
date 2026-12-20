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
import { getPolishedBannerCopy } from './lib/productPolish';
import { LiveScreenModal } from './components/LiveScreenModal';
import { BannedAccountScreen } from './components/BannedAccountScreen';
import { GoldOrnamentDivider, HexMedallion } from './components/LuxuryPrimitives';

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
  const seenPendingDepositIdsRef = useRef<Set<string> | null>(null);
  const seenChatIdsRef = useRef<Set<string> | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const presenceSessionIdRef = useRef<string>(
    `tab_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  );

  useEffect(() => {
    if (searchOpen) {
      const id = window.setTimeout(() => searchInputRef.current?.focus(), 60);
      return () => window.clearTimeout(id);
    }
  }, [searchOpen]);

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

  // Global subtle "tik-tik" click tone on interactive controls
  useEffect(() => {
    const onPointerDown = (ev: PointerEvent) => {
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
      setLiveToast({
        id: `fcm_${Date.now()}`,
        title: payload.title,
        body: payload.body,
        url: payload.url,
      });
    })
      .then((fn) => {
        unsub = fn;
      })
      .catch(() => {});
    return () => unsub();
  }, []);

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
          setAnnouncements(
            snap.docs.map((d) => mapAnnouncement(d.id, d.data())).filter((a) => a.is_active)
          );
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
                  playAlertChime(item.type === 'release');
                  void triggerLocalOSPushNotification({
                    title: item.title,
                    body: item.body,
                    tag: `ntf-${item.id}`,
                    url: item.type === 'deposit' ? '/?tab=wallet' : '/',
                    highPriority: item.type === 'release',
                  });
                  setLiveToast({
                    id: item.id,
                    title: item.title,
                    body: item.body,
                    audioUrl: item.audio_url || undefined,
                    url: item.type === 'deposit' ? '/?tab=wallet' : '/?tab=catalog',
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
              playAlertChime(item.type === 'release');
              void triggerLocalOSPushNotification({
                title: item.title,
                body: item.body,
                tag: `ntf-${item.id}`,
                url: '/?tab=catalog',
                highPriority: item.type === 'release',
              });
              setLiveToast({
                id: item.id,
                title: item.title,
                body: item.body,
                audioUrl: item.audio_url || undefined,
                url: '/?tab=catalog',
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
          for (const msg of list) {
            if (!prevSeen.has(msg.id)) {
              prevSeen.add(msg.id);
              if (msg.user_id !== uid) {
                hasNewIncoming = true;
              }
            }
          }
          if (hasNewIncoming) {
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
    () => notifications.filter((n) => !hiddenNotificationIds.has(n.id)),
    [notifications, hiddenNotificationIds]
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
    <div className="min-h-screen w-full max-w-full overflow-x-clip fk-canvas text-slate-900 dark:text-[#F5EFE0] pb-28 md:pb-12 relative transition-colors duration-200">
      <AnimatePresence>
        {showSplash && (
          <InfinitySplashScreen
            key="infinity-splash"
            brandName={settings.site_name || 'FADI KING STORE'}
          />
        )}
      </AnimatePresence>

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
          <div className="absolute inset-0 bg-white/75 dark:bg-[#07040F]/84 backdrop-blur-[2px]" />
        </div>
      )}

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
          onMarkNotificationsRead={handleMarkNotificationsRead}
          onDeleteNotification={handleDeleteNotification}
          onClearAllNotifications={handleClearAllNotifications}
        />

        <main className="w-full max-w-6xl mx-auto px-3 sm:px-6 pt-3.5 sm:pt-5 space-y-5 overflow-x-clip">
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

          {/* Live User Push / Broadcast Toast */}
          {liveToast && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-2xl fk-card-violet-3d text-slate-900 dark:text-white p-3.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl fk-pill-violet-active flex items-center justify-center shrink-0">
                    <Bell className="w-4 h-4 text-[#FFE08A]" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display font-bold text-xs sm:text-sm truncate">
                      {liveToast.title}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-purple-100/85 line-clamp-2">{liveToast.body}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {liveToast.url && (
                    <button
                      type="button"
                      onClick={() => {
                        if (liveToast.url?.includes('tab=wallet')) setActiveTab('wallet');
                        else if (liveToast.url?.includes('tab=catalog')) setActiveTab('catalog');
                        else if (liveToast.url?.includes('tab=channel')) setActiveTab('channel');
                        setLiveToast(null);
                      }}
                      className="px-3 py-1.5 rounded-lg fk-btn-gold-3d text-xs font-extrabold"
                    >
                      Open
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setLiveToast(null)}
                    className="p-1.5 rounded-lg fk-pill-dark-3d text-slate-500 dark:text-slate-200"
                    aria-label="Dismiss notification"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              {liveToast.audioUrl && (
                <ResolvedAudio src={liveToast.audioUrl} controls className="w-full h-8" />
              )}
            </motion.div>
          )}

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
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-6"
          >

          {/* HOME STOREFRONT VIEW (3D LUXURY OBSIDIAN, VIOLET & METALLIC GOLD) */}
          {activeTab === 'home' && (
            <div className="space-y-4 sm:space-y-6">
              {/* 1. Double-Gold-Framed 3D Hero Showcase Card (FIRST — matching luxury reference) */}
              {activeHero && (() => {
                const linkedProduct =
                  liveProducts.find((p) => p.id === activeHero.product_id) || liveProducts[0] || null;
                const polishedHero = getPolishedBannerCopy(activeHero, linkedProduct);
                const heroPriceText = linkedProduct
                  ? formatPriceDisplay(
                      linkedProduct.price,
                      effectiveSettings,
                      linkedProduct.price_pkr
                    ).primary
                  : null;
                const heroRating = linkedProduct
                  ? Number(linkedProduct.rating || 4.9).toFixed(1)
                  : '4.9';

                return (
                  <div className="space-y-3">
                    <div className="p-[3px] rounded-[28px] bg-gradient-to-br from-[#F8E2A3]/55 via-[#7A5214]/45 to-[#DFAF4F]/55 shadow-[0_22px_54px_-16px_rgba(109,40,217,0.62)]">
                      <section
                        onPointerDown={handleHeroPointerDown}
                        onPointerUp={handleHeroPointerUp}
                        style={{ minHeight: `${activeHero.banner_height || 230}px` }}
                        className="relative rounded-[25px] overflow-hidden fk-card-gold-3d text-slate-900 dark:text-white flex items-center select-none touch-pan-y"
                      >
                        {/* Layered Diagonal Bevel Slab (Left panel) */}
                        <div
                          aria-hidden="true"
                          className="hidden dark:block pointer-events-none absolute inset-y-0 left-0 w-[68%] sm:w-[62%] fk-hero-slab border-r border-amber-300/35"
                          style={{
                            clipPath: 'polygon(0 0, 100% 0, 86% 100%, 0% 100%)',
                          }}
                        />

                        {/* Royal Violet Ambient Radial Burst Behind Right Artwork */}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute -right-6 top-1/2 -translate-y-1/2 w-56 h-56 sm:w-72 sm:h-72 rounded-full bg-[radial-gradient(circle,_rgba(168,85,247,0.52)_0%,_rgba(109,40,217,0.22)_44%,_transparent_72%)] blur-xl"
                        />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute -left-8 -bottom-12 w-44 h-44 rounded-full bg-amber-400/10 blur-3xl"
                        />

                        {/* Right-Hand Floating Animated Showcase Artwork */}
                        <AnimatePresence mode="wait">
                          <motion.div
                            key={activeHero.id}
                            initial={{ opacity: 0, x: 24, scale: 0.94 }}
                            animate={{ opacity: 1, x: 0, scale: 1 }}
                            exit={{ opacity: 0, x: -16 }}
                            transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
                            className="absolute inset-y-0 right-0 w-[42%] sm:w-[40%] flex items-center justify-center p-2.5 sm:p-5 pointer-events-none"
                          >
                            <div className="relative w-full max-w-[178px] sm:max-w-[232px] aspect-square flex items-center justify-center animate-hero-float rounded-full bg-[radial-gradient(circle_at_center,_rgba(192,132,252,0.42),_rgba(45,18,86,0.75)_58%,_rgba(14,8,28,0.92)_100%)] p-[3px] shadow-[0_0_32px_rgba(168,85,247,0.55),_0_16px_34px_rgba(0,0,0,0.75)] ring-2 ring-[#E8BF6A]/70">
                              <div className="relative w-full h-full rounded-full overflow-hidden ring-2 ring-[#0E081A] bg-[#0B0616]">
                                {activeHero.media_type === 'video' && !polishedHero.usesUnifiedEmblem ? (
                                  <ResolvedVideo
                                    src={polishedHero.imageUrl}
                                    autoPlay
                                    muted
                                    loop
                                    playsInline
                                    preload="metadata"
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <ResolvedImage
                                    src={polishedHero.imageUrl}
                                    alt={polishedHero.title}
                                    referrerPolicy="no-referrer"
                                    className={`w-full h-full object-cover dark:brightness-[0.98] ${
                                      polishedHero.usesUnifiedEmblem ? 'scale-[1.12]' : ''
                                    }`}
                                  />
                                )}
                                <div
                                  aria-hidden="true"
                                  className="absolute inset-0 bg-[radial-gradient(circle,_transparent_54%,_rgba(11,6,22,0.55)_100%)]"
                                />
                              </div>
                            </div>
                          </motion.div>
                        </AnimatePresence>

                        {/* Left-Hand Copy, Metallic Gold Pills & Chamfered Gold CTA */}
                        <AnimatePresence mode="wait">
                          <motion.div
                            key={`copy-${activeHero.id}`}
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -16 }}
                            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                            className="relative z-10 p-4 sm:p-7 max-w-[64%] sm:max-w-lg space-y-2.5"
                          >
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full fk-pill-gold-badge text-[9px] sm:text-[10px] font-extrabold tracking-[0.08em] uppercase max-w-full">
                              {activeBrandLogoUrl ? (
                                <img
                                  src={activeBrandLogoUrl}
                                  alt={settings.site_name || 'Store logo'}
                                  className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full object-cover border border-[#6E4A10]/60 shrink-0"
                                />
                              ) : (
                                <Star className="w-3 h-3 fill-[#1C1204] text-[#1C1204] shrink-0" />
                              )}
                              <span className="truncate">
                                {activeHero.kicker || 'EXCLUSIVE VIP TOOLKIT · NEW'}
                              </span>
                            </div>

                            <h2 className="font-luxury font-extrabold text-lg sm:text-3xl leading-[1.1] tracking-wide fk-gold-text drop-shadow-[0_2px_10px_rgba(226,181,82,0.28)] text-balance">
                              <span className="line-clamp-2">{polishedHero.title}</span>
                            </h2>

                            <p className="text-[11px] sm:text-sm text-slate-600 dark:text-[#E5DCF5]/85 leading-snug line-clamp-2">
                              {polishedHero.subtitle}
                            </p>

                            {/* Embossed Stat Pills (ONLY Rs ... | 4.9 Verified) */}
                            <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                              {heroPriceText && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full fk-pill-gold-badge text-[10px] sm:text-xs font-extrabold tabular-nums">
                                  <Flame className="w-3 h-3 fill-[#1C1204] text-[#1C1204]" />
                                  <span>ONLY {heroPriceText}</span>
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full fk-pill-dark-3d text-[10px] sm:text-xs font-semibold text-slate-700 dark:text-[#F5EFE0] tabular-nums">
                                <Star className="w-3 h-3 text-[#F5D078] fill-[#F5D078]" />
                                <span>{heroRating} Verified</span>
                              </span>
                            </div>

                            <div className="pt-1">
                              <button
                                type="button"
                                onClick={() => handleBannerAction(activeHero)}
                                className="fk-btn-gold-chamfer cursor-pointer"
                              >
                                <span className="fk-btn-gold-chamfer-inner px-5 sm:px-6 py-2 sm:py-2.5 text-[11px] sm:text-sm font-extrabold tracking-wider uppercase">
                                  <span
                                    aria-hidden="true"
                                    className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-white/45 blur-[2px] animate-gold-sheen"
                                  />
                                  <span className="relative z-10">
                                    {activeHero.cta_target === 'product'
                                      ? 'GET ACCESS NOW'
                                      : activeHero.cta_label || 'GET ACCESS NOW'}
                                  </span>
                                  <Zap className="w-3.5 h-3.5 fill-[#160E03] relative z-10" />
                                </span>
                              </button>
                            </div>
                          </motion.div>
                        </AnimatePresence>

                        {/* Manual Swipe Controls on Desktop */}
                        {heroBanners.length > 1 && (
                          <>
                            <button
                              type="button"
                              aria-label="Previous slide"
                              onClick={() =>
                                setHeroIndex((i) => (i - 1 + heroBanners.length) % heroBanners.length)
                              }
                              className="hidden sm:flex absolute left-2.5 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full fk-pill-dark-3d text-amber-700 dark:text-[#F8E2A3] items-center justify-center transition-all active:scale-90"
                            >
                              <ChevronLeft className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              aria-label="Next slide"
                              onClick={() => setHeroIndex((i) => (i + 1) % heroBanners.length)}
                              className="hidden sm:flex absolute right-2.5 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full fk-pill-dark-3d text-amber-700 dark:text-[#F8E2A3] items-center justify-center transition-all active:scale-90"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </section>
                    </div>

                    {/* Gold Pagination Pills Directly Below Hero Card */}
                    {heroBanners.length > 1 && (
                      <div className="flex items-center justify-center gap-2 pt-0.5">
                        {heroBanners.map((b, idx) => (
                          <button
                            key={b.id}
                            type="button"
                            aria-label={`Slide ${idx + 1}`}
                            onClick={() => setHeroIndex(idx)}
                            className={`h-1.5 rounded-full transition-all duration-300 ${
                              idx === heroIndex % heroBanners.length
                                ? 'w-7 bg-gradient-to-r from-[#FFF1C2] via-[#E2B552] to-[#B58020] shadow-[0_0_10px_rgba(235,193,102,0.72)]'
                                : 'w-2 bg-slate-300 dark:bg-amber-200/25 hover:bg-amber-300/60'
                            }`}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* 2. Four True 3D Hexagonal Quick-Action Medallions */}
              <section className="grid grid-cols-4 gap-2 sm:gap-4 pt-1">
                <motion.button
                  type="button"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: 0.03 }}
                  whileHover={{ y: -3 }}
                  whileTap={{ scale: 0.93 }}
                  onClick={() => setActiveTab('catalog')}
                  className="group flex flex-col items-center gap-2 cursor-pointer"
                >
                  <HexMedallion variant="gold" className="group-hover:scale-105">
                    <KeyRound className="w-6 h-6 sm:w-7 sm:h-7 text-[#F8E2A3] drop-shadow-[0_0_8px_rgba(248,226,163,0.65)]" />
                  </HexMedallion>
                  <span className="text-[9px] sm:text-[11px] font-extrabold tracking-[0.06em] uppercase text-slate-800 dark:text-[#F5EFE0] text-center leading-tight line-clamp-1">
                    VIP UNLOCK
                  </span>
                </motion.button>

                <motion.button
                  type="button"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: 0.08 }}
                  whileHover={{ y: -3 }}
                  whileTap={{ scale: 0.93 }}
                  onClick={() => setLiveScreenOpen(true)}
                  className="group flex flex-col items-center gap-2 cursor-pointer"
                >
                  <HexMedallion variant="violet" className="group-hover:scale-105">
                    <Video className="w-6 h-6 sm:w-7 sm:h-7 text-[#E9D5FF] drop-shadow-[0_0_10px_rgba(192,132,252,0.85)]" />
                  </HexMedallion>
                  <span className="text-[9px] sm:text-[11px] font-extrabold tracking-[0.06em] uppercase text-slate-800 dark:text-[#F5EFE0] text-center leading-tight line-clamp-1">
                    LIVE STREAM
                  </span>
                </motion.button>

                <motion.button
                  type="button"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: 0.13 }}
                  whileHover={{ y: -3 }}
                  whileTap={{ scale: 0.93 }}
                  onClick={() => setActiveTab('wallet')}
                  className="group flex flex-col items-center gap-2 cursor-pointer"
                >
                  <HexMedallion variant="gold" className="group-hover:scale-105">
                    <Wallet className="w-6 h-6 sm:w-7 sm:h-7 text-[#F8E2A3] drop-shadow-[0_0_8px_rgba(248,226,163,0.65)]" />
                  </HexMedallion>
                  <span className="text-[9px] sm:text-[11px] font-extrabold tracking-[0.06em] uppercase text-slate-800 dark:text-[#F5EFE0] text-center leading-tight line-clamp-1">
                    FAST WALLET
                  </span>
                </motion.button>

                {ownerContactReady ? (
                  <motion.a
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, delay: 0.18 }}
                    whileHover={{ y: -3 }}
                    whileTap={{ scale: 0.93 }}
                    href={formatOwnerWhatsAppHref(settings.owner_contact_number)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex flex-col items-center gap-2 cursor-pointer"
                  >
                    <HexMedallion variant="dual" className="group-hover:scale-105">
                      <Headphones className="w-6 h-6 sm:w-7 sm:h-7 text-[#F8E2A3] drop-shadow-[0_0_10px_rgba(192,132,252,0.75)]" />
                    </HexMedallion>
                    <span className="text-[9px] sm:text-[11px] font-extrabold tracking-[0.06em] uppercase text-slate-800 dark:text-[#F5EFE0] text-center leading-tight line-clamp-1">
                      SUPPORT 24/7
                    </span>
                  </motion.a>
                ) : (
                  <motion.button
                    type="button"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, delay: 0.18 }}
                    whileHover={{ y: -3 }}
                    whileTap={{ scale: 0.93 }}
                    onClick={() => setActiveTab('chat')}
                    className="group flex flex-col items-center gap-2 cursor-pointer"
                  >
                    <HexMedallion variant="dual" className="group-hover:scale-105">
                      <Headphones className="w-6 h-6 sm:w-7 sm:h-7 text-[#F8E2A3] drop-shadow-[0_0_10px_rgba(192,132,252,0.75)]" />
                    </HexMedallion>
                    <span className="text-[9px] sm:text-[11px] font-extrabold tracking-[0.06em] uppercase text-slate-800 dark:text-[#F5EFE0] text-center leading-tight line-clamp-1">
                      SUPPORT 24/7
                    </span>
                  </motion.button>
                )}
              </section>

              {/* 3. Gold-Rimmed Category Filter Pills */}
              <section>
                <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar py-1">
                  <motion.button
                    type="button"
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.94 }}
                    onClick={() => setSelectedCategory('all')}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[11px] sm:text-xs font-extrabold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                      selectedCategory === 'all'
                        ? 'fk-pill-violet-active'
                        : 'fk-pill-dark-3d text-slate-700 dark:text-[#E9DFC8] hover:border-amber-300/60'
                    }`}
                  >
                    <Flame className="w-3.5 h-3.5 text-[#F8E2A3] fill-amber-400 shrink-0" />
                    <span>All Tools</span>
                  </motion.button>

                  {categories.map((cat, idx) => {
                    const Icon = CATEGORY_ICONS[cat.icon] || Layers;
                    const active = selectedCategory === cat.slug;
                    return (
                      <motion.button
                        key={cat.id}
                        type="button"
                        initial={{ opacity: 0, x: 10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.22, delay: Math.min(idx * 0.04, 0.24) }}
                        whileHover={{ y: -2 }}
                        whileTap={{ scale: 0.94 }}
                        onClick={() => setSelectedCategory(cat.slug)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[11px] sm:text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                          active
                            ? 'fk-pill-violet-active'
                            : 'fk-pill-dark-3d text-slate-700 dark:text-[#E9DFC8] hover:border-amber-300/60'
                        }`}
                      >
                        {cat.custom_icon_url ? (
                          <img
                            src={cat.custom_icon_url}
                            alt=""
                            className="w-3.5 h-3.5 rounded-full object-cover shrink-0"
                          />
                        ) : (
                          <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#F8E2A3]' : 'text-amber-600 dark:text-[#DFAF4F]'}`} />
                        )}
                        <span>{cat.name}</span>
                      </motion.button>
                    );
                  })}
                </div>
              </section>

              {/* 4. Featured VIP Tools Heading with Gold Diamond Ornament Divider */}
              <section className="space-y-3.5">
                <div className="flex items-center gap-3">
                  <h2 className="font-luxury font-bold text-base sm:text-xl fk-gold-text tracking-wide whitespace-nowrap">
                    {selectedCategory === 'all'
                      ? 'Featured VIP Tools'
                      : categories.find((c) => c.slug === selectedCategory)?.name || 'Tools'}
                  </h2>
                  <GoldOrnamentDivider />
                  <button
                    type="button"
                    onClick={() => setActiveTab('catalog')}
                    className="inline-flex items-center gap-1 text-xs font-bold text-purple-700 dark:text-[#F4CE74] hover:brightness-110 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    View All
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {loading && products.length === 0 ? (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                    {[1, 2, 3, 4].map((n) => (
                      <div
                        key={n}
                        className="rounded-[22px] fk-card-3d p-3 space-y-3 animate-pulse"
                      >
                        <div className="aspect-[4/3] rounded-2xl bg-purple-950/30 dark:bg-white/5 flex items-center justify-center">
                          <div className="w-20 h-20 rounded-full bg-amber-300/10 border border-amber-300/15" />
                        </div>
                        <div className="h-3.5 w-3/4 rounded-md bg-slate-200 dark:bg-white/10" />
                        <div className="h-2.5 w-full rounded-md bg-slate-200/70 dark:bg-white/5" />
                        <div className="flex items-center justify-between pt-2 border-t border-white/10">
                          <div className="h-6 w-16 rounded-full bg-amber-300/15" />
                          <div className="h-7 w-18 rounded-lg bg-purple-500/20" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : filteredProducts.length === 0 ? (
                  <div className="rounded-2xl fk-card-3d p-8 text-center text-sm text-slate-500 dark:text-[#D9CFF0]/75">
                    No matching tools found in this category.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 items-stretch">
                    {filteredProducts.slice(0, 8).map((prod, idx) => (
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

              {/* 5. Double-Gold-Framed Upgrade + Live Tutorial Mini-Player Card */}
              <motion.section
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                className="relative rounded-3xl overflow-hidden fk-card-gold-3d p-5 sm:p-6"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-12 -top-12 w-52 h-52 rounded-full bg-purple-600/25 blur-3xl"
                />
                <div className="relative z-10 grid grid-cols-1 sm:grid-cols-[1.35fr_0.95fr] gap-4 items-center">
                  {/* Left: UPGRADE YOUR DIGITAL ARSENAL + 3D Action Buttons */}
                  <div className="space-y-2.5">
                    <div className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-purple-600 dark:text-[#F4CE74]">
                      <Crown className="w-3.5 h-3.5" />
                      <span>Instant Wallet Delivery</span>
                    </div>
                    <h3 className="font-luxury font-bold text-base sm:text-xl tracking-wide uppercase fk-gold-text">
                      {secondaryBanner?.title || 'UPGRADE YOUR DIGITAL ARSENAL'}
                    </h3>
                    <p className="text-[11px] sm:text-xs text-slate-600 dark:text-[#DFD5F2]/80 leading-relaxed">
                      {secondaryBanner?.subtitle ||
                        'Quick Top-Up: EasyPaisa, JazzCash, USDT'}
                    </p>
                    <div className="flex items-center gap-2.5 flex-wrap pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          secondaryBanner
                            ? handleBannerAction(secondaryBanner)
                            : setActiveTab('wallet')
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl fk-btn-violet-3d text-[11px] font-extrabold tracking-wide uppercase whitespace-nowrap cursor-pointer"
                      >
                        <Wallet className="w-3.5 h-3.5" />
                        <span>{secondaryBanner?.cta_label || 'ADD FUNDS'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setLiveScreenOpen(true)}
                        className="relative overflow-hidden inline-flex items-center gap-1.5 px-4 py-2 rounded-xl fk-btn-gold-3d text-[11px] font-extrabold tracking-wide uppercase whitespace-nowrap cursor-pointer"
                      >
                        <span>WATCH TUTORIAL</span>
                        <Play className="w-3 h-3 fill-[#181004]" />
                      </button>
                    </div>
                  </div>

                  {/* Right: Recessed 3D Mini Video Player Frame */}
                  <button
                    type="button"
                    onClick={() => setLiveScreenOpen(true)}
                    className="group relative rounded-2xl overflow-hidden fk-well-3d hover:border-amber-300/65 p-3.5 flex flex-col justify-between min-h-[112px] text-left transition-all active:scale-[0.98] cursor-pointer"
                  >
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-[radial-gradient(circle_at_center,_rgba(168,85,247,0.22),_transparent_72%)] opacity-85 group-hover:opacity-100 transition-opacity"
                    />
                    <div className="relative z-10 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-slate-800 dark:text-[#F5EFE0]">
                        Live Tutorial (2:40m)
                      </span>
                      <span className="px-2 py-0.5 rounded-full fk-pill-gold-badge text-[9px] font-extrabold uppercase">
                        HD
                      </span>
                    </div>

                    <div className="relative z-10 flex items-center justify-center my-2">
                      <span className="w-11 h-11 rounded-full fk-vip-orb text-white flex items-center justify-center transition-transform group-hover:scale-110">
                        <Play className="w-4 h-4 fill-[#F8E2A3] text-[#F8E2A3] ml-0.5" />
                      </span>
                    </div>

                    {/* Golden Progress Scrubber Bar */}
                    <div className="relative z-10 flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                        <div className="w-2/5 h-full rounded-full bg-gradient-to-r from-[#FFF1C2] via-[#E2B552] to-[#B58020]" />
                      </div>
                      <span className="w-2.5 h-2.5 rounded-full bg-[#F8E2A3] shadow-[0_0_10px_rgba(248,226,163,0.9)]" />
                    </div>
                  </button>
                </div>
              </motion.section>

              {/* 6. Official Channel Preview / Trust Strip */}
              <section className="fk-card-3d rounded-3xl p-4 sm:p-5 space-y-3.5">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2 shrink-0">
                    <Radio className="w-4 h-4 text-purple-600 dark:text-[#F4CE74]" />
                    <h3 className="font-luxury font-bold text-sm sm:text-base fk-gold-text whitespace-nowrap">
                      {channelPosts.length > 0 ? 'Official Channel Updates' : 'Why Shop With Us'}
                    </h3>
                  </div>
                  <GoldOrnamentDivider />
                  <button
                    type="button"
                    onClick={() => setActiveTab('channel')}
                    className="text-xs font-bold text-purple-700 dark:text-[#F4CE74] hover:brightness-110 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Open Channel
                  </button>
                </div>

                {channelPosts.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {channelPosts.slice(0, 2).map((post) => (
                      <div
                        key={post.id}
                        onClick={() => setActiveTab('channel')}
                        className="fk-well-3d rounded-2xl p-4 cursor-pointer hover:border-amber-300/60 transition-colors"
                      >
                        <div className="flex items-center justify-between text-[11px] mb-1.5">
                          <span className="px-2 py-0.5 rounded-full fk-pill-gold-badge text-[9px] font-extrabold uppercase">
                            {post.tag}
                          </span>
                          <span className="text-slate-400">{formatTimeAgo(post.created_at)}</span>
                        </div>
                        <h4 className="font-display font-bold text-sm text-slate-900 dark:text-[#F5EFE0] line-clamp-1">
                          {post.title}
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-[#CFC6E6]/75 mt-1 line-clamp-2">{post.content}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {[
                      {
                        title: 'Instant Vault Unlock',
                        desc: 'Download links and license keys appear immediately after purchase.',
                      },
                      {
                        title: 'Verified Receipt Check',
                        desc: 'Automated payment screening protects every EasyPaisa, JazzCash & bank top-up.',
                      },
                      {
                        title: '24/7 Direct Support',
                        desc: 'Quick help inside Official Channels whenever you need setup assistance.',
                      },
                    ].map((trust) => (
                      <div key={trust.title} className="fk-well-3d rounded-2xl p-3.5 space-y-1">
                        <div className="font-display font-bold text-xs text-slate-900 dark:text-[#F8E2A3]">
                          {trust.title}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-[#CFC6E6]/78 leading-relaxed">
                          {trust.desc}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* FULL VIP SHOP / CATALOG SCREEN */}
          {activeTab === 'catalog' && (
            <section className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="shrink-0">
                  <span className="text-[10px] font-extrabold tracking-[0.14em] uppercase text-purple-600 dark:text-[#F5CF76] block">
                    COMPLETE TOOLKIT VAULT
                  </span>
                  <h2 className="font-luxury font-bold text-xl sm:text-2xl fk-gold-text uppercase tracking-wide">
                    VIP Digital Shop
                  </h2>
                </div>
                <GoldOrnamentDivider className="hidden sm:flex" />
                <span className="ml-auto px-3 py-1 rounded-full fk-price-pill-3d text-xs font-mono font-bold tabular-nums shrink-0">
                  {filteredProducts.length} tools
                </span>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-extrabold whitespace-nowrap shrink-0 active:scale-95 transition-all cursor-pointer ${
                    selectedCategory === 'all'
                      ? 'fk-pill-violet-active'
                      : 'fk-pill-dark-3d text-slate-700 dark:text-[#E9DFC8] hover:border-amber-300/60'
                  }`}
                >
                  <Flame className="w-3.5 h-3.5 text-[#F8E2A3] fill-amber-400 shrink-0" />
                  <span>All Tools</span>
                </button>
                {categories.map((cat) => {
                  const Icon = CATEGORY_ICONS[cat.icon] || Layers;
                  const active = selectedCategory === cat.slug;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.slug)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 active:scale-95 transition-all cursor-pointer ${
                        active
                          ? 'fk-pill-violet-active'
                          : 'fk-pill-dark-3d text-slate-700 dark:text-[#E9DFC8] hover:border-amber-300/60'
                      }`}
                    >
                      {cat.custom_icon_url ? (
                        <img
                          src={cat.custom_icon_url}
                          alt=""
                          className="w-3.5 h-3.5 rounded-full object-cover shrink-0"
                        />
                      ) : (
                        <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#F8E2A3]' : 'text-amber-600 dark:text-[#DFAF4F]'}`} />
                      )}
                      <span>{cat.name}</span>
                    </button>
                  );
                })}
              </div>

              {filteredProducts.length === 0 ? (
                <div className="fk-card-3d rounded-2xl p-10 text-center text-sm text-slate-500 dark:text-[#D9CFF0]/75">
                  No products match your search or filters.
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 items-stretch">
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

          {/* ACCOUNT HUB (3D Double-Gold VIP Profile & Obsidian Controls) */}
          {activeTab === 'account' && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4"
            >
              {/* Top Double-Gold VIP Profile Header Card */}
              <div className="fk-card-gold-3d rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative overflow-hidden">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-12 -top-12 w-48 h-48 rounded-full bg-purple-600/20 blur-3xl"
                />
                {user && walletDisplay ? (
                  <>
                    <div className="relative z-10 flex items-center gap-4 min-w-0">
                      <div className="relative shrink-0">
                        <div
                          className={`p-[2.5px] bg-gradient-to-br from-[#FFF1C2] via-[#E2B552] to-[#7A5214] shadow-[0_0_22px_rgba(235,193,102,0.42)] ${
                            avatarPreviewShape === 'square' ? 'rounded-2xl' : 'rounded-full'
                          }`}
                        >
                          <div
                            className={`w-16 h-16 overflow-hidden bg-[#140E26] border-2 border-[#0E091A] flex items-center justify-center ${
                              avatarPreviewShape === 'square' ? 'rounded-[14px]' : 'rounded-full'
                            }`}
                          >
                            {user.avatar_url ? (
                              <img
                                src={user.avatar_url}
                                alt={user.username}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span className="font-luxury font-bold text-xl fk-gold-text">
                                {user.username.slice(0, 2).toUpperCase()}
                              </span>
                            )}
                          </div>
                        </div>
                        <label
                          className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full fk-btn-violet-3d flex items-center justify-center cursor-pointer"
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
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[11px] font-bold text-purple-600 dark:text-[#C084FC] uppercase tracking-wider">
                            VIP Member Account
                          </span>
                          {user.is_owner ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full fk-pill-gold-badge text-[10px] font-extrabold uppercase">
                              <Crown className="w-3 h-3" />
                              Owner
                            </span>
                          ) : isAdmin ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full fk-pill-violet-active text-[10px] font-extrabold uppercase">
                              <Shield className="w-3 h-3" />
                              Admin
                            </span>
                          ) : isToolManager ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-600/25 border border-purple-400/50 text-purple-700 dark:text-purple-200 text-[10px] font-extrabold uppercase">
                              <Shield className="w-3 h-3" />
                              Tool Manager
                            </span>
                          ) : null}
                        </div>
                        <h2 className="font-luxury font-bold text-xl sm:text-2xl mt-0.5 truncate uppercase fk-gold-text">
                          @{user.username}
                        </h2>
                        <p className="text-xs font-mono text-slate-500 dark:text-[#DFD5F2]/80 truncate">{user.email}</p>
                      </div>
                    </div>

                    <div className="relative z-10 flex items-center gap-2.5 flex-wrap justify-between sm:justify-end">
                      <div className="fk-well-3d rounded-2xl px-4 py-2.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#F4CE74]/80 block">
                          Wallet Balance
                        </span>
                        <span className="font-mono font-extrabold text-base sm:text-lg text-slate-900 dark:text-[#F8E2A3] tabular-nums">
                          {walletDisplay.primary}
                        </span>
                        {walletDisplay.secondary && (
                          <span className="block text-[10px] font-mono text-slate-500 dark:text-purple-200/70">
                            {walletDisplay.secondary}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setDrawerOpen(true)}
                          className="px-3.5 py-2.5 rounded-xl fk-pill-dark-3d text-slate-700 dark:text-[#F5EFE0] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Menu className="w-4 h-4 text-amber-600 dark:text-[#F4CE74]" />
                          Menu
                        </button>
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="px-3.5 py-2.5 rounded-xl fk-pill-dark-3d text-slate-700 dark:text-[#F5EFE0] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <LogOut className="w-4 h-4" />
                          Sign Out
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 w-full">
                    <div>
                      <h2 className="font-luxury font-bold text-xl fk-gold-text">One-Tap Device Email Sign In</h2>
                      <p className="text-xs text-slate-600 dark:text-[#DFD5F2]/80 mt-1">
                        Sign in with your Google email to manage wallet deposits and downloads.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setAuthModalOpen(true)}
                        className="px-5 py-3 rounded-xl fk-btn-gold-3d text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <LogIn className="w-4 h-4" />
                        Continue with Google Email
                      </button>
                      <button
                        type="button"
                        onClick={() => setDrawerOpen(true)}
                        className="px-4 py-3 rounded-xl fk-pill-dark-3d text-slate-700 dark:text-[#F5EFE0] text-sm font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Menu className="w-4 h-4 text-[#F4CE74]" />
                        Menu
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* User Profile Settings */}
              {user && (
                <div className="fk-card-3d rounded-3xl p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display font-bold text-sm text-slate-900 dark:text-[#F5EFE0] flex items-center gap-2">
                        <Edit3 className="w-4 h-4 text-purple-600 dark:text-[#F4CE74]" />
                        Profile Settings
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-[#CFC6E6]/75 mt-0.5">
                        Update your profile picture anytime. Username change is strictly limited to one time only.
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-1 fk-well-3d p-1 rounded-xl">
                      <button
                        type="button"
                        onClick={() => setAvatarPreviewShape('circle')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                          avatarPreviewShape === 'circle'
                            ? 'fk-pill-violet-active'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Circle
                      </button>
                      <button
                        type="button"
                        onClick={() => setAvatarPreviewShape('square')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                          avatarPreviewShape === 'square'
                            ? 'fk-pill-violet-active'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Square
                      </button>
                    </div>
                  </div>

                  {profileError && (
                    <div className="text-xs font-semibold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/60 rounded-xl px-3 py-2">
                      {profileError}
                    </div>
                  )}
                  {profileNotice && (
                    <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900/60 rounded-xl px-3 py-2 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      {profileNotice}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <div className="p-3.5 rounded-2xl fk-well-3d flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-11 h-11 shrink-0 overflow-hidden bg-slate-200 dark:bg-[#1B1433] border border-slate-300 dark:border-amber-300/45 flex items-center justify-center ${
                            avatarPreviewShape === 'square' ? 'rounded-xl' : 'rounded-full'
                          }`}
                        >
                          {user.avatar_url ? (
                            <img
                              src={user.avatar_url}
                              alt={user.username}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="font-luxury font-bold text-sm text-slate-600 dark:text-[#F8E2A3]">
                              {user.username.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-[#F5EFE0]">
                            Profile Picture
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-[#CFC6E6]/75">
                            Visible in Chat &amp; Account Hub
                          </div>
                        </div>
                      </div>
                      <label className="px-3.5 py-2 rounded-xl fk-btn-gold-3d text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shrink-0">
                        <Upload className="w-3.5 h-3.5" />
                        {avatarUploading ? 'Uploading...' : 'Upload'}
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
                      className="p-3.5 rounded-2xl fk-well-3d space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-[#F5EFE0]">
                          Username
                        </span>
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full inline-flex items-center gap-1 ${
                            user.username_changed
                              ? 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                              : 'fk-pill-gold-badge'
                          }`}
                        >
                          {user.username_changed && <Lock className="w-3 h-3" />}
                          {user.username_changed ? '1/1 Used · Locked' : '1-Time Change'}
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
                          className="flex-1 h-9 px-3 rounded-xl border border-slate-200 dark:border-amber-300/25 bg-white dark:bg-[#130D24] text-xs font-semibold text-slate-900 dark:text-[#F5EFE0] disabled:opacity-60 outline-none focus:border-amber-300"
                        />
                        <button
                          type="submit"
                          disabled={Boolean(user.username_changed) || usernameSaving}
                          className={`h-9 px-3.5 rounded-xl text-xs font-extrabold shrink-0 ${
                            user.username_changed
                              ? 'bg-slate-200 dark:bg-white/10 text-slate-500 cursor-not-allowed'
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
                </div>
              )}

              {/* Display Currency Switcher & Glowing Gold Owner Support Card */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="fk-card-3d rounded-2xl p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <HexMedallion variant="violet" size="sm">
                      <Coins className="w-5 h-5 text-[#E9D5FF]" />
                    </HexMedallion>
                    <div className="min-w-0">
                      <div className="font-display font-bold text-sm text-slate-900 dark:text-[#F5EFE0]">
                        Display Currency
                      </div>
                      <div className="text-xs text-slate-500 dark:text-[#CFC6E6]/75">
                        Switch pricing &amp; balances (USD / PKR)
                      </div>
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-1 fk-well-3d p-1 rounded-xl shrink-0">
                    {(['USD', 'PKR', 'BOTH'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => handleSelectCurrencyMode(mode)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                          effectiveSettings.currency_mode === mode
                            ? 'fk-pill-violet-active'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="fk-card-gold-3d rounded-2xl p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <HexMedallion variant={ownerContactReady ? 'gold' : 'dual'} size="sm">
                      {ownerContactReady ? (
                        <Headphones className="w-5 h-5 text-[#F8E2A3]" />
                      ) : (
                        <Lock className="w-5 h-5 text-slate-400" />
                      )}
                    </HexMedallion>
                    <div className="min-w-0">
                      <div className="font-display font-bold text-sm text-amber-950 dark:text-[#F8E2A3] truncate">
                        {ownerContactReady
                          ? settings.owner_contact_label || 'Owner Direct Support'
                          : 'Owner Direct Support'}
                      </div>
                      <div className="text-xs font-mono text-amber-700 dark:text-amber-200/80 truncate">
                        {ownerContactReady
                          ? settings.owner_contact_number
                          : 'Unavailable until Owner configures number'}
                      </div>
                    </div>
                  </div>
                  {ownerContactReady ? (
                    <a
                      href={formatOwnerWhatsAppHref(settings.owner_contact_number)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2 rounded-xl fk-btn-gold-3d text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      Support
                    </a>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="px-3 py-2 rounded-xl bg-slate-200 dark:bg-white/10 text-slate-400 text-xs font-bold cursor-not-allowed shrink-0"
                    >
                      Disabled
                    </button>
                  )}
                </div>
              </div>

              {/* 3D Hex Medallion Navigation Rows */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {[
                  {
                    tab: 'wallet' as ActiveTab,
                    title: 'Wallet & Top-Up Requests',
                    desc: 'EasyPaisa, JazzCash & USDT deposits',
                    icon: Wallet,
                    variant: 'gold' as const,
                    iconColor: 'text-[#F8E2A3]',
                  },
                  {
                    tab: 'purchases' as ActiveTab,
                    title: 'My Purchases Vault',
                    desc: `${purchases.length} unlocked digital tools & links`,
                    icon: PackageCheck,
                    variant: 'violet' as const,
                    iconColor: 'text-[#E9D5FF]',
                  },
                  {
                    tab: 'chat' as ActiveTab,
                    title: 'Live Community Chat',
                    desc: 'Text, voice notes, photos & video chat',
                    icon: MessageSquare,
                    variant: 'dual' as const,
                    iconColor: 'text-[#F8E2A3]',
                  },
                ].map((card) => {
                  const Icon = card.icon;
                  return (
                    <button
                      key={card.tab}
                      type="button"
                      onClick={() => setActiveTab(card.tab)}
                      className="fk-card-3d fk-card-3d-hover rounded-2xl p-4 text-left transition-all active:scale-[0.98] flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <HexMedallion variant={card.variant} size="sm">
                          <Icon className={`w-5 h-5 ${card.iconColor}`} />
                        </HexMedallion>
                        <div className="min-w-0">
                          <div className="font-display font-bold text-sm text-slate-900 dark:text-[#F5EFE0] truncate">
                            {card.title}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-[#CFC6E6]/75 mt-0.5 truncate">
                            {card.desc}
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#DFAF4F] shrink-0" />
                    </button>
                  );
                })}
              </div>

              {/* Mobile App Install & Real-Time Push Alerts Card */}
              <div className="fk-card-3d rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 font-display font-bold text-sm text-slate-900 dark:text-[#F5EFE0]">
                    <BellRing className="w-4 h-4 text-purple-600 dark:text-[#F4CE74]" />
                    Real-Time Push Alerts &amp; Mobile App
                  </div>
                  <p className="text-xs text-slate-500 dark:text-[#CFC6E6]/75">
                    {pushPermission === 'granted'
                      ? 'Push alerts are active on this device for new VIP tool drops, broadcasts, and wallet credits.'
                      : 'Enable instant notifications for new tool releases, deposit approvals, and store updates.'}
                  </p>
                  {pushStatusNote && (
                    <p className="text-xs font-semibold text-purple-600 dark:text-[#F4CE74]">
                      {pushStatusNote}
                    </p>
                  )}
                </div>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={pushRegistering || pushPermission === 'unsupported'}
                    onClick={handleEnablePushAlerts}
                    className={`px-4 py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
                      pushPermission === 'granted'
                        ? 'bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/50 text-emerald-700 dark:text-emerald-300'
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
                  <div className="sm:w-44">
                    <PWAInstallButton />
                  </div>
                </div>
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

          <footer className="pt-4 pb-2 border-t border-slate-200/50 dark:border-amber-300/12 text-center">
            <p className="text-[11px] tracking-wide text-slate-500 dark:text-[#CFC6E6]/65">
              &copy; {new Date().getFullYear()} {settings.site_name || 'FADI KING STORE'} · Verified VIP Digital Vault
            </p>
          </footer>
        </main>

        <OfflineIndicator />
        <BottomAppDownloadToast visible={!showSplash} />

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
