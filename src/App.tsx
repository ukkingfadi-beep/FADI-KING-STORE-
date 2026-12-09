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
import { AnimatePresence, motion } from 'motion/react';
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
  Upload,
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
  sortByCreatedDesc,
  updateUserProfileSelf,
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
import { AdminPanel } from './components/AdminPanel';
import { BottomAppDownloadToast, OfflineIndicator, PWAInstallButton } from './components/PWAInstallPrompt';
import { ResolvedImage, ResolvedVideo } from './components/ResolvedMedia';
import { InfinitySplashScreen } from './components/InfinitySplashScreen';
import { LiveScreenModal } from './components/LiveScreenModal';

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
  const [adminRequestedSection, setAdminRequestedSection] = useState<'overview' | 'deposits' | null>(null);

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
    url?: string;
  } | null>(null);
  const [liveDepositAlert, setLiveDepositAlert] = useState<DepositRequest | null>(null);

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
  const [settings, setSettings] = useState<SiteSettings>(
    () => initialStoreCache?.settings || DEFAULT_SITE_SETTINGS
  );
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
        const [profile, adminFlag] = await Promise.all([
          ensureUserProfile(fbUser),
          checkIsAdminUser(fbUser),
        ]);
        setUser(profile);
        setIsAdmin(adminFlag);
        if (getNotificationPermissionState() === 'granted') {
          registerPushDevice(profile, adminFlag).catch(() => {});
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
          handleFirestoreError(err, OperationType.GET, 'settings/store');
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
          handleFirestoreError(err, OperationType.LIST, 'categories');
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
          handleFirestoreError(err, OperationType.LIST, 'products');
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
          handleFirestoreError(err, OperationType.LIST, 'banners');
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
        (err) => handleFirestoreError(err, OperationType.LIST, 'announcements')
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
        (err) => handleFirestoreError(err, OperationType.LIST, 'channel_posts')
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
        (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)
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
        (err) => handleFirestoreError(err, OperationType.LIST, 'purchases')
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
        (err) => handleFirestoreError(err, OperationType.LIST, 'deposit_requests')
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
                    url: item.type === 'deposit' ? '/?tab=wallet' : '/?tab=catalog',
                  });
                }
              }
            }
          }
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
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
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/hidden_messages`)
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
        if (msg.toLowerCase().includes('permission')) {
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
      const priceText = formatPriceDisplay(prod.price, effectiveSettings, prod.price_pkr).primary;
      return {
        id: `hero_prod_${prod.id}`,
        kicker: `${prod.badge || 'FEATURED'} · ${priceText}`,
        title: prod.title.toUpperCase(),
        highlight: prod.purchase_mode === 'password' ? 'VIP KEY ACCESS' : 'INSTANT UNLOCK',
        subtitle: prod.notice_text || prod.description,
        cta_label: `BUY NOW · ${priceText}`,
        cta_target: 'product',
        product_id: prod.id,
        image_url: prod.image_url,
        media_type: prod.media_type || 'image',
        banner_height: rawHero[0]?.banner_height || 265,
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
  const showSplash = !splashForceClose && !(minSplashElapsed && authReady && storeReady);

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-white dark:bg-[#060B16] text-slate-900 dark:text-slate-100 pb-24 md:pb-12 relative transition-colors duration-200">
      <AnimatePresence>
        {showSplash && (
          <InfinitySplashScreen key="infinity-splash" brandName="FADI KING STORE" />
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
          <div className="absolute inset-0 bg-white/75 dark:bg-[#060B16]/80 backdrop-blur-[2px]" />
        </div>
      )}

      <div className="relative z-10">
        <HeaderAndNav
          settings={effectiveSettings}
          announcements={announcements}
          notifications={visibleNotifications}
          user={user}
          purchasesCount={purchases.length}
          activeTab={activeTab}
          darkMode={darkMode}
          soundMuted={soundMuted}
          onToggleDarkMode={handleToggleDarkMode}
          onToggleSoundMute={handleToggleSoundMute}
          onSelectCurrencyMode={handleSelectCurrencyMode}
          onSelectTab={setActiveTab}
          onOpenHiddenAdmin={() => setActiveTab('admin')}
          onOpenLiveScreen={() => setLiveScreenOpen(true)}
          onOpenAuth={() => setAuthModalOpen(true)}
          onLogout={handleLogout}
          onMarkNotificationsRead={handleMarkNotificationsRead}
          onDeleteNotification={handleDeleteNotification}
          onClearAllNotifications={handleClearAllNotifications}
        />

        <main className="w-full max-w-6xl mx-auto px-3 sm:px-6 pt-4 space-y-6 overflow-x-clip">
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
              className="rounded-2xl bg-blue-600 text-white p-3.5 shadow-lg flex items-center justify-between gap-3"
            >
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
            </motion.div>
          )}

          {/* Search Bar + Filter Button */}
          {(activeTab === 'home' || activeTab === 'catalog') && (
            <motion.section
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="space-y-2.5"
            >
              <div className="flex items-center gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      if (activeTab === 'home' && e.target.value.trim()) {
                        setActiveTab('catalog');
                      }
                    }}
                    placeholder="Search apps, scripts, security tools, tags..."
                    className="w-full h-11 pl-11 pr-4 rounded-full bg-white/95 dark:bg-[#0D1424]/95 border border-slate-200 dark:border-slate-800 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 outline-none text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 shadow-2xs transition-colors"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setFilterOpen((v) => !v)}
                  aria-label="Toggle filters"
                  className={`w-11 h-11 rounded-full border flex items-center justify-center transition-all active:scale-95 shrink-0 ${
                    filterOpen || modeFilter !== 'all' || sortBy !== 'featured'
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white dark:bg-[#0D1424] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <SlidersHorizontal className="w-4 h-4" />
                </button>
              </div>

              {filterOpen && (
                <div className="p-3.5 rounded-2xl bg-white/95 dark:bg-[#0D1424]/95 border border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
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
                            ? 'bg-blue-600 text-white'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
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
                      className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      <option value="featured">Featured</option>
                      <option value="price_asc">Price: Low to High</option>
                      <option value="price_desc">Price: High to Low</option>
                    </select>
                  </div>
                </div>
              )}
            </motion.section>
          )}

          {/* HOME STOREFRONT VIEW */}
          {activeTab === 'home' && (
            <div className="space-y-6">
              {/* Dynamic Multi-Slide Hero Showcase (Photo + Video + Manual Swipe + Configurable Timer) */}
              {activeHero && (
                <section
                  onPointerDown={handleHeroPointerDown}
                  onPointerUp={handleHeroPointerUp}
                  style={{ minHeight: `${activeHero.banner_height || 255}px` }}
                  className="relative rounded-3xl overflow-hidden bg-[#081022] text-white flex items-center shadow-md select-none touch-pan-y border border-slate-800/60"
                >
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeHero.id}
                      initial={{ opacity: 0.3, scale: 1.02 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0.3 }}
                      transition={{ duration: 0.4 }}
                      className="absolute inset-0"
                    >
                      {activeHero.media_type === 'video' ? (
                        <ResolvedVideo
                          src={activeHero.image_url}
                          autoPlay
                          muted
                          loop
                          playsInline
                          preload="metadata"
                          className="w-full h-full object-cover opacity-95"
                        />
                      ) : (
                        <ResolvedImage
                          src={activeHero.image_url}
                          alt={activeHero.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-center opacity-95"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-r from-[#050B18]/85 via-[#07122B]/45 to-transparent" />
                    </motion.div>
                  </AnimatePresence>

                  <motion.div
                    key={`copy-${activeHero.id}`}
                    initial={{ opacity: 0, x: 14 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3 }}
                    className="relative z-10 p-6 sm:p-10 max-w-xl space-y-2.5"
                  >
                    <div className="text-[11px] sm:text-xs font-bold tracking-[0.14em] uppercase text-blue-300 drop-shadow-xs">
                      {activeHero.kicker}
                    </div>
                    <h1 className="font-display font-extrabold text-2xl sm:text-4xl leading-[1.08] tracking-tight text-wrap:balance drop-shadow-sm">
                      <span className="block text-white line-clamp-1">{activeHero.title}</span>
                      <span className="block text-blue-400">{activeHero.highlight}</span>
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-100/95 leading-relaxed max-w-md line-clamp-2 drop-shadow-xs">
                      {activeHero.subtitle}
                    </p>
                    <div className="pt-1.5">
                      <button
                        type="button"
                        onClick={() => handleBannerAction(activeHero)}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-bold tracking-wide transition-all active:scale-95 shadow-lg shadow-blue-600/40"
                      >
                        {activeHero.cta_target === 'product' && (
                          <ShoppingCart className="w-3.5 h-3.5" />
                        )}
                        <span>{activeHero.cta_label}</span>
                        <span className="w-5 h-5 rounded-full bg-white text-blue-600 flex items-center justify-center">
                          <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </button>
                    </div>
                  </motion.div>

                  {/* Manual Swipe Arrow Controls & Dots */}
                  {heroBanners.length > 1 && (
                    <>
                      <button
                        type="button"
                        aria-label="Previous slide"
                        onClick={() =>
                          setHeroIndex((i) => (i - 1 + heroBanners.length) % heroBanners.length)
                        }
                        className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-black/35 hover:bg-black/60 text-white items-center justify-center backdrop-blur-xs transition-all active:scale-90"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Next slide"
                        onClick={() => setHeroIndex((i) => (i + 1) % heroBanners.length)}
                        className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-black/35 hover:bg-black/60 text-white items-center justify-center backdrop-blur-xs transition-all active:scale-90"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                      <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5">
                        {heroBanners.map((b, idx) => (
                          <button
                            key={b.id}
                            type="button"
                            aria-label={`Slide ${idx + 1}`}
                            onClick={() => setHeroIndex(idx)}
                            className={`h-2 rounded-full transition-all ${
                              idx === heroIndex % heroBanners.length
                                ? 'w-6 bg-blue-500'
                                : 'w-2 bg-white/40 hover:bg-white/70'
                            }`}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </section>
              )}

              {/* Horizontal Circular Category Strip (Supports Custom Uploaded Gallery Icons) */}
              <section>
                <div className="flex items-start gap-3.5 sm:gap-5 overflow-x-auto no-scrollbar py-1">
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('all')}
                    className="flex flex-col items-center gap-1.5 shrink-0 w-16 group active:scale-95 transition-transform"
                  >
                    <div
                      className={`w-14 h-14 rounded-full flex items-center justify-center border transition-all ${
                        selectedCategory === 'all'
                          ? 'bg-blue-600 text-white border-blue-600 shadow-sm shadow-blue-600/25'
                          : 'bg-slate-50 dark:bg-[#0D1424] text-slate-700 dark:text-slate-200 border-slate-200/80 dark:border-slate-800 group-hover:border-blue-400'
                      }`}
                    >
                      <Zap className="w-6 h-6" />
                    </div>
                    <span
                      className={`text-[11px] font-medium text-center leading-tight ${
                        selectedCategory === 'all'
                          ? 'text-blue-600 dark:text-blue-400 font-semibold'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      All Tools
                    </span>
                  </button>

                  {categories.map((cat) => {
                    const Icon = CATEGORY_ICONS[cat.icon] || Layers;
                    const active = selectedCategory === cat.slug;
                    const shapeClass =
                      cat.icon_shape === 'rect'
                        ? 'w-20 h-14 rounded-2xl'
                        : cat.icon_shape === 'square'
                        ? 'w-14 h-14 rounded-2xl'
                        : 'w-14 h-14 rounded-full';
                    const btnWidthClass = cat.icon_shape === 'rect' ? 'w-20' : 'w-16';
                    const fitClass =
                      cat.icon_fit === 'contain'
                        ? 'object-contain p-1 bg-white dark:bg-slate-900'
                        : 'object-cover';

                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategory(cat.slug)}
                        className={`flex flex-col items-center gap-1.5 shrink-0 ${btnWidthClass} group active:scale-95 transition-transform`}
                      >
                        <div
                          className={`${shapeClass} flex items-center justify-center border overflow-hidden transition-all ${
                            active
                              ? 'bg-blue-600 text-white border-blue-600 ring-2 ring-blue-600/30 shadow-sm'
                              : 'bg-slate-50 dark:bg-[#0D1424] text-slate-700 dark:text-slate-200 border-slate-200/80 dark:border-slate-800 group-hover:border-blue-400'
                          }`}
                        >
                          {cat.custom_icon_url ? (
                            <img
                              src={cat.custom_icon_url}
                              alt={cat.name}
                              className={`w-full h-full ${fitClass}`}
                            />
                          ) : (
                            <Icon className="w-6 h-6" />
                          )}
                        </div>
                        <span
                          className={`text-[11px] font-medium text-center leading-tight line-clamp-1 ${
                            active
                              ? 'text-blue-600 dark:text-blue-400 font-semibold'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {cat.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Trending Digital Tools */}
              <section className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <h2 className="font-display font-bold text-lg sm:text-xl text-slate-900 dark:text-white">
                    {selectedCategory === 'all'
                      ? 'Trending Digital Tools'
                      : categories.find((c) => c.slug === selectedCategory)?.name || 'Tools'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('catalog')}
                    className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400"
                  >
                    View All
                    <ArrowRight className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  </button>
                </div>

                {loading && products.length === 0 ? (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                    {[1, 2, 3, 4].map((n) => (
                      <div
                        key={n}
                        className="h-64 rounded-2xl bg-slate-100 dark:bg-slate-800/60 animate-pulse"
                      />
                    ))}
                  </div>
                ) : filteredProducts.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0D1424]/95 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    No matching tools found in this category.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                    {filteredProducts.slice(0, 8).map((prod) => (
                      <ProductCard
                        key={prod.id}
                        product={prod}
                        settings={effectiveSettings}
                        isOwned={ownedProductMap.has(prod.id)}
                        onSelect={setSelectedProduct}
                      />
                    ))}
                  </div>
                )}
              </section>

              {/* Secondary Media Promo Banner */}
              {secondaryBanner && (
                <motion.section
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  style={{ minHeight: `${secondaryBanner.banner_height || 190}px` }}
                  className="relative rounded-3xl overflow-hidden bg-[#071127] text-white p-6 sm:p-8 flex items-center justify-between gap-4 border border-slate-800"
                >
                  {secondaryBanner.media_type === 'video' ? (
                    <ResolvedVideo
                      src={secondaryBanner.image_url}
                      autoPlay
                      muted
                      loop
                      playsInline
                      preload="metadata"
                      className="absolute inset-0 w-full h-full object-cover opacity-60"
                    />
                  ) : (
                    <ResolvedImage
                      src={secondaryBanner.image_url}
                      alt={secondaryBanner.title}
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover opacity-55"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-r from-[#060D1E]/95 via-[#0A183B]/85 to-transparent" />

                  <div className="relative z-10 max-w-lg space-y-2">
                    <div className="text-[11px] font-bold tracking-[0.14em] uppercase text-blue-400">
                      {secondaryBanner.kicker}
                    </div>
                    <h3 className="font-display font-extrabold text-xl sm:text-2xl tracking-tight">
                      {secondaryBanner.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-200/90 leading-relaxed">
                      {secondaryBanner.subtitle}
                    </p>
                    <div className="flex items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => handleBannerAction(secondaryBanner)}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold active:scale-95 transition-transform"
                      >
                        <span>{secondaryBanner.cta_label}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      {secondaryBanner.highlight && (
                        <span className="w-12 h-12 rounded-full bg-blue-600/90 border border-blue-400/50 text-white text-[10px] font-extrabold flex items-center justify-center text-center leading-tight px-1">
                          {secondaryBanner.highlight}
                        </span>
                      )}
                    </div>
                  </div>
                </motion.section>
              )}

              {/* Official Channel Preview */}
              {channelPosts.length > 0 && (
                <section className="bg-slate-50/90 dark:bg-[#0D1424]/80 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Radio className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                        Official Channel Updates
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('channel')}
                      className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      Open Channel
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {channelPosts.slice(0, 2).map((post) => (
                      <div
                        key={post.id}
                        onClick={() => setActiveTab('channel')}
                        className="bg-white dark:bg-[#090F1E] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 cursor-pointer hover:border-blue-300 dark:hover:border-blue-600 transition-colors"
                      >
                        <div className="flex items-center justify-between text-[11px] mb-1">
                          <span className="font-bold text-blue-600 dark:text-blue-400 uppercase">{post.tag}</span>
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

          {/* FULL CATALOG VIEW */}
          {activeTab === 'catalog' && (
            <motion.section
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white">
                  Complete Digital Catalog
                </h2>
                <span className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                  {filteredProducts.length} tools
                </span>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className={`px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 active:scale-95 ${
                    selectedCategory === 'all'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  All
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.slug)}
                    className={`px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 active:scale-95 ${
                      selectedCategory === cat.slug
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>

              {filteredProducts.length === 0 ? (
                <div className="bg-white/95 dark:bg-[#0D1424] rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  No products match your search or filters.
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                  {filteredProducts.map((prod) => (
                    <ProductCard
                      key={prod.id}
                      product={prod}
                      settings={effectiveSettings}
                      isOwned={ownedProductMap.has(prod.id)}
                      onSelect={setSelectedProduct}
                    />
                  ))}
                </div>
              )}
            </motion.section>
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
              className="space-y-4"
            >
              <div className="bg-[#0B1324] dark:bg-[#0D162B] text-white rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-slate-800">
                {user && walletDisplay ? (
                  <>
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="relative shrink-0">
                        <div
                          className={`w-16 h-16 overflow-hidden border-2 border-blue-500/60 bg-slate-800 flex items-center justify-center ${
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
                            <span className="font-display font-extrabold text-xl text-blue-300">
                              {user.username.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <label
                          className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-blue-600 hover:bg-blue-500 text-white flex items-center justify-center cursor-pointer shadow-md border-2 border-[#0B1324]"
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
                          <span className="text-xs font-semibold text-blue-400 uppercase tracking-wider">
                            Member Account
                          </span>
                          {user.is_owner ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-300 text-[10px] font-extrabold uppercase">
                              <Crown className="w-3 h-3" />
                              Owner
                            </span>
                          ) : isAdmin ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-500/20 border border-blue-400/50 text-blue-300 text-[10px] font-extrabold uppercase">
                              <Shield className="w-3 h-3" />
                              Admin
                            </span>
                          ) : null}
                        </div>
                        <h2 className="font-display font-extrabold text-2xl mt-0.5 truncate">
                          @{user.username}
                        </h2>
                        <p className="text-xs font-mono text-slate-300 truncate">{user.email}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 flex-wrap">
                      <div className="bg-white/10 rounded-2xl px-4 py-2.5">
                        <span className="text-[11px] text-slate-300 block">Wallet</span>
                        <span className="font-mono font-bold text-lg tabular-nums">
                          {walletDisplay.primary}
                        </span>
                        {walletDisplay.secondary && (
                          <span className="block text-[11px] font-mono text-slate-300">
                            {walletDisplay.secondary}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold flex items-center gap-1.5"
                      >
                        <LogOut className="w-4 h-4" />
                        Sign Out
                      </button>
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
                    <button
                      type="button"
                      onClick={() => setAuthModalOpen(true)}
                      className="px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold flex items-center justify-center gap-2 active:scale-95"
                    >
                      <LogIn className="w-4 h-4" />
                      Continue with Google Email
                    </button>
                  </div>
                )}
              </div>

              {/* User Profile Management (Avatar Upload + One-Time Username Change) */}
              {user && (
                <div className="bg-white/95 dark:bg-[#0D1424]/95 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                        <Edit3 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                        Profile Settings
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Update your profile picture anytime. Username change is strictly limited to one time only.
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => setAvatarPreviewShape('circle')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                          avatarPreviewShape === 'circle'
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Circle
                      </button>
                      <button
                        type="button"
                        onClick={() => setAvatarPreviewShape('square')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                          avatarPreviewShape === 'square'
                            ? 'bg-blue-600 text-white'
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

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-12 h-12 shrink-0 overflow-hidden bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 flex items-center justify-center ${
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
                            <span className="font-display font-bold text-sm text-slate-600 dark:text-slate-300">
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
                      <label className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 active:scale-95">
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
                      className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          Username
                        </span>
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded inline-flex items-center gap-1 ${
                            user.username_changed
                              ? 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                              : 'bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300'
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
                          className="flex-1 h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-900 dark:text-slate-100 disabled:opacity-60"
                        />
                        <button
                          type="submit"
                          disabled={Boolean(user.username_changed) || usernameSaving}
                          className="h-9 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 dark:disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-semibold shrink-0"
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

              {/* Display Currency Switcher & Owner Support Integration */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="bg-white/95 dark:bg-[#0D1424]/95 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                      <Coins className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="font-display font-bold text-sm text-slate-900 dark:text-white">
                        Display Currency
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Switch pricing &amp; balances between USD / PKR
                      </div>
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
                    {(['USD', 'PKR', 'BOTH'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => handleSelectCurrencyMode(mode)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                          effectiveSettings.currency_mode === mode
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-white/95 dark:bg-[#0D1424]/95 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        ownerContactReady
                          ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                      }`}
                    >
                      {ownerContactReady ? (
                        <Headphones className="w-5 h-5" />
                      ) : (
                        <Lock className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="font-display font-bold text-sm text-slate-900 dark:text-white truncate">
                        {ownerContactReady
                          ? settings.owner_contact_label || 'Owner Support'
                          : 'Owner Support'}
                      </div>
                      <div className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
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
                        className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold active:scale-95"
                      >
                        Owner Support
                      </a>
                      <a
                        href={`tel:${(settings.owner_contact_number || '').replace(/\s+/g, '')}`}
                        className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                        title="Call Owner"
                      >
                        <Phone className="w-4 h-4" />
                      </a>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="px-3 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-400 text-xs font-bold cursor-not-allowed shrink-0"
                    >
                      Disabled
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  {
                    tab: 'wallet' as ActiveTab,
                    title: 'Wallet & Top-Up Requests',
                    desc: 'EasyPaisa, JazzCash & USDT deposits',
                    icon: Wallet,
                  },
                  {
                    tab: 'purchases' as ActiveTab,
                    title: 'My Purchases Vault',
                    desc: `${purchases.length} unlocked digital tools & links`,
                    icon: PackageCheck,
                  },
                  {
                    tab: 'chat' as ActiveTab,
                    title: 'Live Community Chat',
                    desc: 'Text, voice notes, photos & video chat',
                    icon: MessageSquare,
                  },
                ].map((card) => {
                  const Icon = card.icon;
                  return (
                    <button
                      key={card.tab}
                      type="button"
                      onClick={() => setActiveTab(card.tab)}
                      className="bg-white/95 dark:bg-[#0D1424]/95 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 text-left hover:border-blue-300 dark:hover:border-blue-600 transition-all active:scale-[0.98] flex items-center gap-3.5"
                    >
                      <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="font-display font-bold text-sm text-slate-900 dark:text-white">
                          {card.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{card.desc}</div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Mobile App Install & Real-Time Push Alerts Card */}
              <div className="bg-white/95 dark:bg-[#0D1424]/95 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 font-display font-bold text-sm text-slate-900 dark:text-white">
                    <BellRing className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    Real-Time Push Alerts &amp; Mobile App
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {pushPermission === 'granted'
                      ? 'Push alerts are active on this device for new VIP tool drops, broadcasts, and wallet credits.'
                      : 'Enable instant notifications for new tool releases, deposit approvals, and store updates.'}
                  </p>
                  {pushStatusNote && (
                    <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                      {pushStatusNote}
                    </p>
                  )}
                </div>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={pushRegistering || pushPermission === 'unsupported'}
                    onClick={handleEnablePushAlerts}
                    className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-95 ${
                      pushPermission === 'granted'
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                        : 'bg-blue-600 hover:bg-blue-700 text-white'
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
  );
}
