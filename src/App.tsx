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
  clearAllNotificationsForUser,
  DEFAULT_SITE_SETTINGS,
  deleteNotificationItem,
  ensureUserProfile,
  fetchDeliverableForOwnedProduct,
  initializeStarterCatalogOnce,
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
import { BottomAppDownloadToast, OfflineIndicator, PWAInstallButton } from './components/PWAInstallPrompt';
import { ResolvedAudio, ResolvedImage, ResolvedVideo } from './components/ResolvedMedia';
import { InfinitySplashScreen } from './components/InfinitySplashScreen';
import { LiveScreenModal } from './components/LiveScreenModal';
import { BannedAccountScreen } from './components/BannedAccountScreen';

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
    const minTimer = window.setTimeout(() => setMinSplashElapsed(true), 1850);
    const maxTimer = window.setTimeout(() => setSplashForceClose(true), 7000);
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
        setPurchases([]);
        setDepositRequests([]);
        setNotifications([]);
        setHiddenNotificationIds(loadGuestHiddenNotifs());
        setHiddenMessageIds(new Set());
        setAuthReady(true);
        return;
      }

      try {
        const [profile, adminFlag, serverBanned] = await Promise.all([
          ensureUserProfile(fbUser),
          checkIsAdminUser(fbUser),
          verifyGlobalBanStatusOnLoad(fbUser.uid),
        ]);
        const resolvedProfile: UserProfile =
          serverBanned && !adminFlag && !profile.is_owner
            ? { ...profile, is_banned: true }
            : profile;
        setUser(resolvedProfile);
        setIsAdmin(adminFlag);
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

    return () => {
      for (const u of unsubs) u();
    };
  }, [authReady, uid, isAdmin]);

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

    const productSlides: Banner[] = products.slice(0, 4).map((prod, idx) => {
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

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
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
  }, [products, selectedCategory, modeFilter, searchQuery, sortBy]);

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
        products.find((p) => p.id === banner.product_id) || products[0] || null;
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
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-slate-50 dark:bg-[#080713] dark:bg-[radial-gradient(ellipse_at_top,_rgba(168,85,247,0.14),_transparent_54%)] text-slate-900 dark:text-slate-100 pb-24 md:pb-12 relative transition-colors duration-200">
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
          <div className="absolute inset-0 bg-white/75 dark:bg-[#080713]/82 backdrop-blur-[2px]" />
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
          onOpenHiddenAdmin={() => setActiveTab('admin')}
          onOpenAdminSection={(sec) => {
            setAdminRequestedSection(sec);
            setActiveTab('admin');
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
              className="rounded-2xl bg-[#0B1324] dark:bg-blue-950/90 text-white border border-blue-500/60 p-4 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 animate-pulse">
                  <BellRing className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-blue-300">
                    High-Priority Admin Deposit Alert
                  </div>
                  <div className="font-display font-bold text-sm sm:text-base">
                    @{liveDepositAlert.username} submitted{' '}
                    <span className="text-blue-400 font-mono">
                      {formatPriceDisplay(liveDepositAlert.amount_submitted, effectiveSettings).primary}
                    </span>{' '}
                    via {liveDepositAlert.payment_method}
                  </div>
                  <div className="text-xs text-slate-300 font-mono">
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
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold active:scale-95"
                >
                  Review &amp; Approve
                </button>
                <button
                  type="button"
                  onClick={() => setLiveDepositAlert(null)}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200"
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
              className="rounded-2xl bg-blue-600 text-white p-3.5 shadow-lg space-y-2"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Bell className="w-5 h-5 shrink-0" />
                  <div className="min-w-0">
                    <div className="font-display font-bold text-xs sm:text-sm truncate">
                      {liveToast.title}
                    </div>
                    <div className="text-xs text-blue-100 line-clamp-2">{liveToast.body}</div>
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
                      className="px-3 py-1.5 rounded-lg bg-white text-blue-700 text-xs font-bold"
                    >
                      Open
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setLiveToast(null)}
                    className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25"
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
                    <Search className="w-4 h-4 text-slate-400 dark:text-purple-300/75 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                      className="w-full h-11 pl-10 pr-4 rounded-xl bg-white dark:bg-[#131226] border border-slate-200 dark:border-white/15 focus:border-amber-500 dark:focus:border-amber-300/65 focus:ring-2 focus:ring-amber-400/20 outline-none text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 shadow-2xs transition-colors"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setFilterOpen((v) => !v)}
                    aria-label="Toggle filters"
                    className={`w-11 h-11 rounded-xl border flex items-center justify-center transition-all active:scale-95 shrink-0 ${
                      filterOpen || modeFilter !== 'all' || sortBy !== 'featured'
                        ? 'bg-gradient-to-br from-[#F3D184] to-[#C89B42] text-slate-950 border-amber-300 shadow-sm'
                        : 'bg-white dark:bg-[#15142B] text-amber-700 dark:text-amber-300 border-amber-400/40 dark:border-amber-300/35 hover:border-amber-400'
                    }`}
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                  </button>
                  {searchOpen && activeTab !== 'catalog' && (
                    <button
                      type="button"
                      onClick={() => setSearchOpen(false)}
                      aria-label="Close search"
                      className="w-11 h-11 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#15142B] text-slate-500 dark:text-slate-300 flex items-center justify-center shrink-0 active:scale-95"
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
                      className="p-3.5 rounded-2xl bg-white dark:bg-[#131226] border border-slate-200/80 dark:border-amber-300/20 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1">Access:</span>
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
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                              modeFilter === val
                                ? 'bg-gradient-to-r from-[#F3D184] to-[#C89B42] text-slate-950 font-bold'
                                : 'bg-slate-50 dark:bg-[#0D0C1D] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Sort:</span>
                        <select
                          value={sortBy}
                          onChange={(e) =>
                            setSortBy(e.target.value as 'featured' | 'price_asc' | 'price_desc')
                          }
                          className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0D0C1D] text-xs font-semibold text-slate-700 dark:text-slate-200"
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

          {/* HOME STOREFRONT VIEW (EXACT COSMIC VIOLET & GOLD LUXURY LAYOUT) */}
          {activeTab === 'home' && (
            <div className="space-y-4 sm:space-y-5">
              {/* 4 Glassmorphic Quick Action Feature Cards (VIP UNLOCK | LIVE STREAM | FAST WALLET | SUPPORT 24/7) */}
              <section className="grid grid-cols-4 gap-2 sm:gap-3">
                <motion.button
                  type="button"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: 0.02 }}
                  whileHover={{ y: -3 }}
                  whileTap={{ scale: 0.94 }}
                  onClick={() => setActiveTab('catalog')}
                  className="group rounded-2xl bg-gradient-to-b from-amber-500/20 via-[#1B1728] to-[#110F1F] border border-amber-400/55 hover:border-amber-300 px-1.5 py-2.5 sm:py-3.5 flex flex-col items-center justify-center gap-1.5 shadow-[0_6px_18px_rgba(245,196,94,0.14)] transition-colors"
                >
                  <KeyRound className="w-5 h-5 sm:w-6 sm:h-6 text-[#F7DC94] group-hover:scale-110 transition-transform" />
                  <span className="text-[9px] sm:text-[11px] font-extrabold tracking-wide uppercase text-white text-center leading-tight line-clamp-1">
                    VIP UNLOCK
                  </span>
                </motion.button>

                <motion.button
                  type="button"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: 0.07 }}
                  whileHover={{ y: -3 }}
                  whileTap={{ scale: 0.94 }}
                  onClick={() => setLiveScreenOpen(true)}
                  className="group rounded-2xl bg-gradient-to-b from-purple-500/25 via-[#18132B] to-[#100E1F] border border-purple-400/50 hover:border-purple-300 px-1.5 py-2.5 sm:py-3.5 flex flex-col items-center justify-center gap-1.5 shadow-[0_6px_18px_rgba(168,85,247,0.16)] transition-colors"
                >
                  <Video className="w-5 h-5 sm:w-6 sm:h-6 text-purple-300 group-hover:scale-110 transition-transform" />
                  <span className="text-[9px] sm:text-[11px] font-extrabold tracking-wide uppercase text-white text-center leading-tight line-clamp-1">
                    LIVE STREAM
                  </span>
                </motion.button>

                <motion.button
                  type="button"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: 0.12 }}
                  whileHover={{ y: -3 }}
                  whileTap={{ scale: 0.94 }}
                  onClick={() => setActiveTab('wallet')}
                  className="group rounded-2xl bg-gradient-to-b from-indigo-500/25 via-[#15142B] to-[#100F20] border border-sky-400/45 hover:border-amber-300 px-1.5 py-2.5 sm:py-3.5 flex flex-col items-center justify-center gap-1.5 shadow-[0_6px_18px_rgba(56,189,248,0.14)] transition-colors"
                >
                  <Wallet className="w-5 h-5 sm:w-6 sm:h-6 text-amber-300 group-hover:scale-110 transition-transform" />
                  <span className="text-[9px] sm:text-[11px] font-extrabold tracking-wide uppercase text-white text-center leading-tight line-clamp-1">
                    FAST WALLET
                  </span>
                </motion.button>

                {ownerContactReady ? (
                  <motion.a
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, delay: 0.17 }}
                    whileHover={{ y: -3 }}
                    whileTap={{ scale: 0.94 }}
                    href={formatOwnerWhatsAppHref(settings.owner_contact_number)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group rounded-2xl bg-gradient-to-b from-fuchsia-500/20 via-[#17132A] to-[#100E1F] border border-violet-400/45 hover:border-amber-300 px-1.5 py-2.5 sm:py-3.5 flex flex-col items-center justify-center gap-1.5 shadow-[0_6px_18px_rgba(139,92,246,0.15)] transition-colors"
                  >
                    <Headphones className="w-5 h-5 sm:w-6 sm:h-6 text-[#F4D388] group-hover:scale-110 transition-transform" />
                    <span className="text-[9px] sm:text-[11px] font-extrabold tracking-wide uppercase text-white text-center leading-tight line-clamp-1">
                      SUPPORT 24/7
                    </span>
                  </motion.a>
                ) : (
                  <motion.button
                    type="button"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, delay: 0.17 }}
                    whileHover={{ y: -3 }}
                    whileTap={{ scale: 0.94 }}
                    onClick={() => setActiveTab('chat')}
                    className="group rounded-2xl bg-gradient-to-b from-fuchsia-500/20 via-[#17132A] to-[#100E1F] border border-violet-400/45 hover:border-amber-300 px-1.5 py-2.5 sm:py-3.5 flex flex-col items-center justify-center gap-1.5 shadow-[0_6px_18px_rgba(139,92,246,0.15)] transition-colors"
                  >
                    <Headphones className="w-5 h-5 sm:w-6 sm:h-6 text-[#F4D388] group-hover:scale-110 transition-transform" />
                    <span className="text-[9px] sm:text-[11px] font-extrabold tracking-wide uppercase text-white text-center leading-tight line-clamp-1">
                      SUPPORT 24/7
                    </span>
                  </motion.button>
                )}
              </section>

              {/* Cosmic Violet & Gold Hero Showcase Card */}
              {activeHero && (() => {
                const linkedProduct =
                  products.find((p) => p.id === activeHero.product_id) || products[0] || null;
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
                  <div className="space-y-2.5">
                    <section
                      onPointerDown={handleHeroPointerDown}
                      onPointerUp={handleHeroPointerUp}
                      style={{ minHeight: `${activeHero.banner_height || 235}px` }}
                      className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-[#1B1330] via-[#131026] to-[#1D1234] text-white flex items-center shadow-[0_20px_48px_-16px_rgba(88,28,135,0.55)] select-none touch-pan-y border border-amber-300/35"
                    >
                      {/* Diagonal Gold Arc + Ambient Halo */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -right-10 -bottom-16 w-64 h-64 rounded-full bg-purple-500/25 blur-3xl"
                      />
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 200 200"
                        preserveAspectRatio="none"
                        className="pointer-events-none absolute inset-y-0 right-[28%] w-32 h-full opacity-55"
                      >
                        <path
                          d="M160 0 C95 60, 80 140, 20 200"
                          fill="none"
                          stroke="#E8BF6A"
                          strokeWidth="1.5"
                        />
                      </svg>

                      {/* Right-Hand Animated Showcase Artwork (Framed Cosmic Vignette) */}
                      <AnimatePresence mode="wait">
                        <motion.div
                          key={activeHero.id}
                          initial={{ opacity: 0, x: 24, scale: 0.96 }}
                          animate={{ opacity: 1, x: 0, scale: 1 }}
                          exit={{ opacity: 0, x: -16 }}
                          transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
                          className="absolute inset-y-0 right-0 w-[41%] sm:w-[42%] flex items-center justify-center p-2.5 sm:p-5 pointer-events-none"
                        >
                          <div className="relative w-full max-w-[190px] sm:max-w-[240px] aspect-square flex items-center justify-center animate-hero-float rounded-2xl bg-[radial-gradient(circle_at_center,_rgba(168,85,247,0.34),_#110E22_75%)] p-2 border border-amber-300/35 shadow-[0_14px_34px_rgba(88,28,135,0.5)]">
                            <div className="relative w-full h-full rounded-xl overflow-hidden ring-1 ring-white/15">
                              {activeHero.media_type === 'video' ? (
                                <ResolvedVideo
                                  src={activeHero.image_url}
                                  autoPlay
                                  muted
                                  loop
                                  playsInline
                                  preload="metadata"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <ResolvedImage
                                  src={activeHero.image_url}
                                  alt={activeHero.title}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover dark:brightness-[0.94]"
                                />
                              )}
                              <div
                                aria-hidden="true"
                                className="absolute inset-0 bg-[radial-gradient(circle,_transparent_48%,_rgba(14,13,29,0.62)_100%)]"
                              />
                            </div>
                          </div>
                        </motion.div>
                      </AnimatePresence>

                      {/* Left-Hand Copy, Stat Chips & Gold CTA */}
                      <AnimatePresence mode="wait">
                        <motion.div
                          key={`copy-${activeHero.id}`}
                          initial={{ opacity: 0, x: 20 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: -16 }}
                          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                          className="relative z-10 p-4 sm:p-8 max-w-[63%] sm:max-w-lg space-y-2"
                        >
                          <div className="flex items-center gap-1.5 text-[10px] sm:text-xs font-extrabold tracking-[0.08em] uppercase text-[#F5CF76]">
                            {activeBrandLogoUrl && (
                              <img
                                src={activeBrandLogoUrl}
                                alt={settings.site_name || 'Store logo'}
                                className="w-4 h-4 sm:w-5 sm:h-5 rounded-md object-cover border border-amber-300/60 shrink-0"
                              />
                            )}
                            <span className="line-clamp-1">
                              {activeHero.kicker || 'EXCLUSIVE VIP TOOLKIT:'}
                            </span>
                          </div>

                          <h1 className="font-display font-extrabold text-lg sm:text-3xl leading-[1.08] tracking-tight text-white uppercase drop-shadow-sm text-wrap:balance">
                            <span className="line-clamp-2">{activeHero.title}</span>
                          </h1>

                          <p className="text-[11px] sm:text-sm text-slate-200/85 leading-snug line-clamp-1 sm:line-clamp-2">
                            {activeHero.subtitle}
                          </p>

                          {/* Stat Chips Row (🔥 ONLY Rs ... | ★ 4.9 Verified) */}
                          <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                            {heroPriceText && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#251A22]/90 border border-amber-300/45 text-[10px] sm:text-xs font-extrabold text-white tabular-nums">
                                <Flame className="w-3 h-3 text-amber-400 fill-amber-400" />
                                <span>ONLY {heroPriceText}</span>
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/10 border border-white/15 text-[10px] sm:text-xs font-semibold text-slate-100 tabular-nums">
                              <Star className="w-3 h-3 text-amber-300 fill-amber-300" />
                              <span>{heroRating} Verified</span>
                            </span>
                          </div>

                          <div className="pt-1.5">
                            <button
                              type="button"
                              onClick={() => handleBannerAction(activeHero)}
                              className="relative overflow-hidden inline-flex items-center gap-1.5 px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-gradient-to-r from-[#FFE08A] via-[#E5B84B] to-[#C28E2B] hover:brightness-105 text-slate-950 text-[11px] sm:text-sm font-extrabold tracking-wide uppercase transition-all active:scale-95 shadow-[0_8px_22px_rgba(245,196,94,0.36)]"
                            >
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-white/45 blur-[2px] animate-gold-sheen"
                              />
                              <span className="relative z-10">
                                {activeHero.cta_target === 'product'
                                  ? 'GET ACCESS NOW'
                                  : activeHero.cta_label || 'GET ACCESS NOW'}
                              </span>
                              <Zap className="w-3.5 h-3.5 fill-slate-950 relative z-10" />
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
                            className="hidden sm:flex absolute left-2.5 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-black/45 hover:bg-black/70 border border-amber-300/30 text-amber-100 items-center justify-center backdrop-blur-xs transition-all active:scale-90"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            aria-label="Next slide"
                            onClick={() => setHeroIndex((i) => (i + 1) % heroBanners.length)}
                            className="hidden sm:flex absolute right-2.5 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-black/45 hover:bg-black/70 border border-amber-300/30 text-amber-100 items-center justify-center backdrop-blur-xs transition-all active:scale-90"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </section>

                    {/* Clean Pagination Dashes Directly Below Hero Card */}
                    {heroBanners.length > 1 && (
                      <div className="flex items-center justify-center gap-1.5 pt-0.5">
                        {heroBanners.map((b, idx) => (
                          <button
                            key={b.id}
                            type="button"
                            aria-label={`Slide ${idx + 1}`}
                            onClick={() => setHeroIndex(idx)}
                            className={`h-1.5 rounded-full transition-all duration-300 ${
                              idx === heroIndex % heroBanners.length
                                ? 'w-6 bg-gradient-to-r from-[#FFE08A] to-[#C89B42]'
                                : 'w-1.5 bg-slate-300 dark:bg-white/25 hover:bg-amber-300/60'
                            }`}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Horizontal Compact Category Filter Chips (Matching Photo Strip) */}
              <section>
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
                  <motion.button
                    type="button"
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.94 }}
                    onClick={() => setSelectedCategory('all')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-bold whitespace-nowrap shrink-0 border transition-all ${
                      selectedCategory === 'all'
                        ? 'bg-gradient-to-r from-purple-600/85 to-indigo-600/85 text-white border-amber-300/75 shadow-[0_0_16px_rgba(168,85,247,0.42)]'
                        : 'bg-white dark:bg-[#141326] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/15 hover:border-amber-300/50'
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5 text-amber-300 fill-amber-300 shrink-0" />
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
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 border transition-all ${
                          active
                            ? 'bg-gradient-to-r from-purple-600/85 to-indigo-600/85 text-white border-amber-300/75 shadow-[0_0_16px_rgba(168,85,247,0.42)]'
                            : 'bg-white dark:bg-[#141326] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/15 hover:border-amber-300/50'
                        }`}
                      >
                        {cat.custom_icon_url ? (
                          <img
                            src={cat.custom_icon_url}
                            alt=""
                            className="w-3.5 h-3.5 rounded-full object-cover shrink-0"
                          />
                        ) : (
                          <Icon className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300 shrink-0" />
                        )}
                        <span>{cat.name}</span>
                      </motion.button>
                    );
                  })}
                </div>
              </section>

              {/* 2-Column Product Showcase Grid */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white tracking-tight">
                    {selectedCategory === 'all'
                      ? 'Featured VIP Tools'
                      : categories.find((c) => c.slug === selectedCategory)?.name || 'Tools'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('catalog')}
                    className="inline-flex items-center gap-1 text-xs font-bold text-purple-600 dark:text-[#F4CE74] hover:underline"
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
                        className="h-60 rounded-2xl bg-slate-200 dark:bg-[#141326] animate-pulse"
                      />
                    ))}
                  </div>
                ) : filteredProducts.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#141326] p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    No matching tools found in this category.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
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

              {/* Gold-Rimmed Upgrade + Live Tutorial Mini-Player Card (Matching Screenshot Bottom) */}
              <motion.section
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                className="relative rounded-2xl sm:rounded-3xl overflow-hidden bg-gradient-to-r from-[#1A162B] via-[#131224] to-[#0E0E1D] text-white p-4 sm:p-6 border border-amber-300/45 shadow-[0_0_26px_rgba(245,196,94,0.12)]"
              >
                <div className="relative z-10 grid grid-cols-1 sm:grid-cols-[1.35fr_0.95fr] gap-4 items-center">
                  {/* Left: UPGRADE YOUR DIGITAL ARSENAL + Action Buttons */}
                  <div className="space-y-2">
                    <h3 className="font-display font-extrabold text-sm sm:text-xl tracking-tight text-white uppercase">
                      {secondaryBanner?.title || 'UPGRADE YOUR DIGITAL ARSENAL'}
                    </h3>
                    <p className="text-[11px] sm:text-xs text-slate-300 leading-relaxed">
                      {secondaryBanner?.subtitle ||
                        'Quick Top-Up: EasyPaisa, JazzCash, USDT'}
                    </p>
                    <div className="flex items-center gap-2 flex-wrap pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          secondaryBanner
                            ? handleBannerAction(secondaryBanner)
                            : setActiveTab('wallet')
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-blue-500 hover:brightness-110 text-white text-[11px] font-extrabold tracking-wide uppercase active:scale-95 transition-all shadow-md shadow-blue-600/30 whitespace-nowrap"
                      >
                        <Wallet className="w-3.5 h-3.5" />
                        <span>{secondaryBanner?.cta_label || 'ADD FUNDS'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setLiveScreenOpen(true)}
                        className="relative overflow-hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-gradient-to-r from-[#FFE08A] via-[#E5B84B] to-[#C28E2B] hover:brightness-105 text-slate-950 text-[11px] font-extrabold tracking-wide uppercase active:scale-95 transition-all shadow-md shadow-amber-400/20 whitespace-nowrap"
                      >
                        <span>WATCH TUTORIAL</span>
                        <Play className="w-3 h-3 fill-slate-950" />
                      </button>
                    </div>
                  </div>

                  {/* Right: Live Tutorial Mini Video Player Preview Card */}
                  <button
                    type="button"
                    onClick={() => setLiveScreenOpen(true)}
                    className="group relative rounded-xl overflow-hidden bg-[#0A0B16] border border-white/15 hover:border-amber-300/60 p-3 flex flex-col justify-between min-h-[104px] text-left transition-all active:scale-[0.98]"
                  >
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-[radial-gradient(circle_at_center,_rgba(168,85,247,0.18),_transparent_70%)] opacity-80 group-hover:opacity-100 transition-opacity"
                    />
                    <div className="relative z-10 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-white/95">
                        Live Tutorial (2:40m)
                      </span>
                      <span className="text-[10px] font-bold text-amber-300 uppercase">
                        HD
                      </span>
                    </div>

                    <div className="relative z-10 flex items-center justify-center my-2">
                      <span className="w-10 h-10 rounded-full bg-white/15 border border-white/30 group-hover:bg-amber-300 group-hover:text-slate-950 text-white flex items-center justify-center transition-all group-hover:scale-110 shadow-lg">
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      </span>
                    </div>

                    {/* Sleek Golden Progress Scrubber Bar */}
                    <div className="relative z-10 flex items-center gap-2">
                      <div className="flex-1 h-1 rounded-full bg-white/15 overflow-hidden">
                        <div className="w-2/5 h-full rounded-full bg-gradient-to-r from-[#FFE08A] to-[#C89B42]" />
                      </div>
                      <span className="w-2 h-2 rounded-full bg-amber-300 shadow-[0_0_8px_rgba(245,196,94,0.8)]" />
                    </div>
                  </button>
                </div>
              </motion.section>

              {/* Official Channel Preview */}
              {channelPosts.length > 0 && (
                <section className="bg-white dark:bg-gradient-to-b dark:from-[#16152B] dark:to-[#0E0D1D] rounded-3xl border border-slate-200/80 dark:border-amber-300/20 p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Radio className="w-4 h-4 text-purple-600 dark:text-amber-300" />
                      <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                        Official Channel Updates
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('channel')}
                      className="text-xs font-bold text-purple-600 dark:text-[#F4CE74] hover:underline"
                    >
                      Open Channel
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {channelPosts.slice(0, 2).map((post) => (
                      <div
                        key={post.id}
                        onClick={() => setActiveTab('channel')}
                        className="bg-slate-50 dark:bg-[#0D0C1D] rounded-2xl border border-slate-200/80 dark:border-white/10 p-4 cursor-pointer hover:border-amber-300/50 transition-colors"
                      >
                        <div className="flex items-center justify-between text-[11px] mb-1">
                          <span className="font-bold text-purple-600 dark:text-amber-300 uppercase">{post.tag}</span>
                          <span className="text-slate-400">{formatTimeAgo(post.created_at)}</span>
                        </div>
                        <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white line-clamp-1">
                          {post.title}
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">{post.content}</p>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* FULL VIP SHOP / CATALOG SCREEN */}
          {activeTab === 'catalog' && (
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-extrabold tracking-[0.14em] uppercase text-purple-600 dark:text-[#F5CF76] block">
                    COMPLETE TOOLKIT VAULT
                  </span>
                  <h2 className="font-display font-extrabold text-xl text-slate-900 dark:text-white uppercase tracking-tight">
                    VIP Digital Shop
                  </h2>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-purple-50 dark:bg-[#191630] border border-purple-200 dark:border-amber-300/35 text-xs font-mono font-bold text-purple-700 dark:text-[#F5D078] tabular-nums">
                  {filteredProducts.length} tools
                </span>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 border active:scale-95 transition-all ${
                    selectedCategory === 'all'
                      ? 'bg-gradient-to-r from-purple-600/85 to-indigo-600/85 text-white border-amber-300/75 shadow-[0_0_16px_rgba(168,85,247,0.42)]'
                      : 'bg-white dark:bg-[#141326] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/15 hover:border-amber-300/50'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5 text-amber-300 fill-amber-300 shrink-0" />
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
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 border active:scale-95 transition-all ${
                        active
                          ? 'bg-gradient-to-r from-purple-600/85 to-indigo-600/85 text-white border-amber-300/75 shadow-[0_0_16px_rgba(168,85,247,0.42)]'
                          : 'bg-white dark:bg-[#141326] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/15 hover:border-amber-300/50'
                      }`}
                    >
                      {cat.custom_icon_url ? (
                        <img
                          src={cat.custom_icon_url}
                          alt=""
                          className="w-3.5 h-3.5 rounded-full object-cover shrink-0"
                        />
                      ) : (
                        <Icon className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300 shrink-0" />
                      )}
                      <span>{cat.name}</span>
                    </button>
                  );
                })}
              </div>

              {filteredProducts.length === 0 ? (
                <div className="bg-white dark:bg-[#141326] rounded-2xl border border-slate-200 dark:border-white/12 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  No products match your search or filters.
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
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

          {/* ACCOUNT HUB (No visible Admin button — Admin opens only via Brand Name) */}
          {activeTab === 'account' && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-3.5 sm:space-y-4"
            >
              {/* Top Cosmic Profile Header Card */}
              <div className="bg-[#111022] dark:bg-gradient-to-br dark:from-[#1B162D] dark:via-[#141225] dark:to-[#0E0D1C] text-white rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-amber-300/40 shadow-[0_0_28px_rgba(245,196,94,0.12)]">
                {user && walletDisplay ? (
                  <>
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="relative shrink-0">
                        <div
                          className={`w-16 h-16 overflow-hidden border-2 border-amber-300/70 bg-[#1B1833] flex items-center justify-center shadow-[0_0_18px_rgba(245,196,94,0.25)] ${
                            avatarPreviewShape === 'square' ? 'rounded-2xl' : 'rounded-full'
                          }`}
                        >
                          {user.avatar_url ? (
                            <img
                              src={user.avatar_url}
                              alt={user.username}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="font-display font-extrabold text-xl text-amber-200">
                              {user.username.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <label
                          className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-gradient-to-br from-purple-500 to-blue-600 hover:brightness-110 text-white flex items-center justify-center cursor-pointer shadow-md border-2 border-[#141225]"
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
                          <span className="text-[11px] font-bold text-purple-300 uppercase tracking-wider">
                            Member Account
                          </span>
                          {user.is_owner ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-300/60 text-[#F7DC94] text-[10px] font-extrabold uppercase">
                              <Crown className="w-3 h-3" />
                              Owner
                            </span>
                          ) : isAdmin ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-500/20 border border-purple-300/60 text-purple-200 text-[10px] font-extrabold uppercase">
                              <Shield className="w-3 h-3" />
                              Admin
                            </span>
                          ) : null}
                        </div>
                        <h2 className="font-display font-extrabold text-xl sm:text-2xl mt-0.5 truncate uppercase">
                          @{user.username}
                        </h2>
                        <p className="text-xs font-mono text-slate-300/85 truncate">{user.email}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 flex-wrap justify-between sm:justify-end">
                      <div className="bg-[#1B1729] border border-amber-300/40 rounded-xl px-4 py-2 shadow-inner">
                        <span className="text-[10px] font-semibold text-slate-300 block">
                          Wallet:
                        </span>
                        <span className="font-mono font-extrabold text-base sm:text-lg text-[#F5D078] tabular-nums">
                          {walletDisplay.primary}
                        </span>
                        {walletDisplay.secondary && (
                          <span className="block text-[10px] font-mono text-slate-300">
                            {walletDisplay.secondary}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setDrawerOpen(true)}
                          className="px-3.5 py-2.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-xs font-semibold flex items-center gap-1.5"
                        >
                          <Menu className="w-4 h-4 text-amber-300" />
                          Menu
                        </button>
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="px-3.5 py-2.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-xs font-semibold flex items-center gap-1.5"
                        >
                          <LogOut className="w-4 h-4" />
                          Sign Out
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 w-full">
                    <div>
                      <h2 className="font-display font-bold text-xl">One-Tap Device Email Sign In</h2>
                      <p className="text-xs text-slate-300 mt-1">
                        Sign in with your Google email to manage wallet deposits and downloads.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setAuthModalOpen(true)}
                        className="px-5 py-3 rounded-xl bg-gradient-to-r from-[#FFE08A] to-[#C89B42] hover:brightness-105 text-slate-950 text-sm font-extrabold flex items-center justify-center gap-2 active:scale-95"
                      >
                        <LogIn className="w-4 h-4" />
                        Continue with Google Email
                      </button>
                      <button
                        type="button"
                        onClick={() => setDrawerOpen(true)}
                        className="px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-semibold flex items-center gap-1.5"
                      >
                        <Menu className="w-4 h-4" />
                        Menu
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* User Profile Settings (Cosmic Obsidian-Violet) */}
              {user && (
                <div className="bg-white/95 dark:bg-[#131224]/95 rounded-2xl border border-slate-200/80 dark:border-white/12 p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                        <Edit3 className="w-4 h-4 text-purple-600 dark:text-amber-300" />
                        Profile Settings
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Update your profile picture anytime. Username change is strictly limited to one time only.
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-1 bg-slate-100 dark:bg-[#0D0C1B] p-1 rounded-xl border border-slate-200 dark:border-white/12">
                      <button
                        type="button"
                        onClick={() => setAvatarPreviewShape('circle')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                          avatarPreviewShape === 'circle'
                            ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white border border-amber-300/40'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Circle
                      </button>
                      <button
                        type="button"
                        onClick={() => setAvatarPreviewShape('square')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                          avatarPreviewShape === 'square'
                            ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white border border-amber-300/40'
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
                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0E0D1C] border border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-11 h-11 shrink-0 overflow-hidden bg-slate-200 dark:bg-[#1B1833] border border-slate-300 dark:border-amber-300/35 flex items-center justify-center ${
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
                            <span className="font-display font-bold text-sm text-slate-600 dark:text-amber-200">
                              {user.username.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-white">
                            Profile Picture
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            Visible in Chat &amp; Account Hub
                          </div>
                        </div>
                      </div>
                      <label className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#FFE08A] via-[#E5B84B] to-[#C28E2B] hover:brightness-105 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shrink-0 active:scale-95 shadow-sm shadow-amber-400/20">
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
                      className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0E0D1C] border border-slate-200/80 dark:border-white/10 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          Username
                        </span>
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded inline-flex items-center gap-1 ${
                            user.username_changed
                              ? 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                              : 'bg-purple-100 dark:bg-purple-500/20 text-purple-700 dark:text-amber-300'
                          }`}
                        >
                          {user.username_changed && <Lock className="w-3 h-3" />}
                          {user.username_changed ? '1/1 Used · Locked' : '1-Time Change Available'}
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
                          className="flex-1 h-9 px-3 rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#141326] text-xs font-semibold text-slate-900 dark:text-slate-100 disabled:opacity-60"
                        />
                        <button
                          type="submit"
                          disabled={Boolean(user.username_changed) || usernameSaving}
                          className="h-9 px-3.5 rounded-xl bg-gradient-to-r from-[#FFE08A] to-[#C89B42] disabled:from-slate-300 disabled:to-slate-300 dark:disabled:from-white/10 dark:disabled:to-white/10 disabled:text-slate-500 text-slate-950 text-xs font-extrabold shrink-0"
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
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="bg-white/95 dark:bg-gradient-to-r dark:from-[#17152B] dark:to-[#111022] rounded-2xl border border-slate-200/80 dark:border-purple-400/25 p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-500/20 border border-purple-200 dark:border-purple-400/35 text-purple-600 dark:text-purple-300 flex items-center justify-center shrink-0">
                      <Coins className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-display font-bold text-sm text-slate-900 dark:text-white">
                        Display Currency
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Switch pricing &amp; balances between USD / PKR
                      </div>
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-1 bg-slate-100 dark:bg-[#0D0C1B] p-1 rounded-xl border border-slate-200 dark:border-white/15 shrink-0">
                    {(['USD', 'PKR', 'BOTH'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => handleSelectCurrencyMode(mode)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                          effectiveSettings.currency_mode === mode
                            ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white border border-amber-300/50 shadow-xs'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-white/10'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-amber-50/90 dark:bg-gradient-to-r dark:from-[#302516] dark:via-[#241C14] dark:to-[#18141A] rounded-2xl border border-amber-300 dark:border-amber-400/55 p-4 flex items-center justify-between gap-3 shadow-[0_6px_22px_rgba(245,196,94,0.14)]">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                        ownerContactReady
                          ? 'bg-amber-500/20 border-amber-300/60 text-amber-700 dark:text-[#F7DC94]'
                          : 'bg-slate-100 dark:bg-white/10 border-white/10 text-slate-400'
                      }`}
                    >
                      {ownerContactReady ? (
                        <Headphones className="w-5 h-5" />
                      ) : (
                        <Lock className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="font-display font-bold text-sm text-amber-950 dark:text-white truncate">
                        {ownerContactReady
                          ? settings.owner_contact_label || 'Owner Direct Support'
                          : 'Owner Direct Support'}
                      </div>
                      <div className="text-xs font-mono text-amber-700 dark:text-amber-200/85 truncate">
                        {ownerContactReady
                          ? settings.owner_contact_number
                          : 'Unavailable until Owner configures number'}
                      </div>
                    </div>
                  </div>
                  {ownerContactReady ? (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <a
                        href={formatOwnerWhatsAppHref(settings.owner_contact_number)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-2 rounded-xl bg-gradient-to-r from-[#FFE08A] via-[#E5B84B] to-[#C28E2B] hover:brightness-105 text-slate-950 text-xs font-extrabold active:scale-95 inline-flex items-center gap-1 shadow-sm shadow-amber-400/20"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        Owner Support
                      </a>
                    </div>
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

              {/* Cosmic Navigation Rows */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  {
                    tab: 'wallet' as ActiveTab,
                    title: 'Wallet & Top-Up Requests',
                    desc: 'EasyPaisa, JazzCash & USDT deposits',
                    icon: Wallet,
                    iconStyle: 'bg-purple-50 dark:bg-purple-500/20 border-purple-200 dark:border-purple-400/40 text-purple-600 dark:text-purple-300',
                  },
                  {
                    tab: 'purchases' as ActiveTab,
                    title: 'My Purchases Vault',
                    desc: `${purchases.length} unlocked digital tools & links`,
                    icon: PackageCheck,
                    iconStyle: 'bg-indigo-50 dark:bg-indigo-500/20 border-indigo-200 dark:border-indigo-400/40 text-indigo-600 dark:text-indigo-300',
                  },
                  {
                    tab: 'chat' as ActiveTab,
                    title: 'Live Community Chat',
                    desc: 'Text, voice notes, photos & video chat',
                    icon: MessageSquare,
                    iconStyle: 'bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-300/40 text-amber-600 dark:text-amber-300',
                  },
                ].map((card) => {
                  const Icon = card.icon;
                  return (
                    <button
                      key={card.tab}
                      type="button"
                      onClick={() => setActiveTab(card.tab)}
                      className="bg-white/95 dark:bg-gradient-to-r dark:from-[#16152B] dark:to-[#111022] rounded-2xl border border-slate-200/80 dark:border-white/12 hover:border-amber-300/45 p-4 text-left transition-all active:scale-[0.98] flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className={`w-11 h-11 rounded-xl border ${card.iconStyle} flex items-center justify-center shrink-0`}>
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-display font-bold text-sm text-slate-900 dark:text-white truncate">
                            {card.title}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                            {card.desc}
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>
                  );
                })}
              </div>

              {/* Mobile App Install & Real-Time Push Alerts Card */}
              <div className="bg-white/95 dark:bg-[#131224]/95 rounded-2xl border border-slate-200/80 dark:border-white/12 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 font-display font-bold text-sm text-slate-900 dark:text-white">
                    <BellRing className="w-4 h-4 text-purple-600 dark:text-amber-300" />
                    Real-Time Push Alerts &amp; Mobile App
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {pushPermission === 'granted'
                      ? 'Push alerts are active on this device for new VIP tool drops, broadcasts, and wallet credits.'
                      : 'Enable instant notifications for new tool releases, deposit approvals, and store updates.'}
                  </p>
                  {pushStatusNote && (
                    <p className="text-xs font-semibold text-purple-600 dark:text-amber-300">
                      {pushStatusNote}
                    </p>
                  )}
                </div>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={pushRegistering || pushPermission === 'unsupported'}
                    onClick={handleEnablePushAlerts}
                    className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 ${
                      pushPermission === 'granted'
                        ? 'bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/50 text-emerald-700 dark:text-emerald-300'
                        : 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:brightness-110 text-white border border-purple-400/40 shadow-sm shadow-purple-600/25'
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

          {/* HIDDEN ADMIN PANEL (Accessible ONLY via clicking Brand Name in header/menu) */}
          {activeTab === 'admin' && (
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
          )}
          </motion.div>
          </AnimatePresence>

          <footer className="pt-2 pb-1 text-center">
            <p className="text-[10px] sm:text-[11px] text-slate-400/80 dark:text-slate-500/80 leading-relaxed">
              Fadi King MD Digital Store — Official Fadi King Store, Fahad King Store &amp; Mr Fadi King Store (FADI KING MD) · VIP Digital Toolkit, Pro Apps &amp; Instant Wallet Delivery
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
