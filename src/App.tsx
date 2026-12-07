import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  SlidersHorizontal,
  ArrowRight,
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
} from 'lucide-react';
import type {
  Announcement,
  AppNotification,
  Banner,
  Category,
  ChannelPost,
  ChatMessage,
  DepositRequest,
  Product,
  PurchaseRecord,
  SiteSettings,
  UserProfile,
} from './types';
import { apiFetch, formatPriceDisplay, formatTimeAgo } from './lib/api';
import { HeaderAndNav, type ActiveTab } from './components/HeaderAndNav';
import { ProductCard } from './components/ProductCard';
import { ProductModal } from './components/ProductModal';
import { AuthModal } from './components/AuthModal';
import { ChatRoom } from './components/ChatRoom';
import { OfficialChannel } from './components/OfficialChannel';
import { WalletView, PurchasesView } from './components/WalletAndPurchases';
import { AdminPanel } from './components/AdminPanel';

const CATEGORY_ICONS: Record<string, React.ElementType> = {
  Smartphone,
  Shield,
  Terminal,
  Radar,
  Key,
  Cpu,
  Layers,
};

const DEFAULT_SETTINGS: SiteSettings = {
  site_name: 'VAULTHUB',
  site_tagline: 'TOOLKIT. UNLOCKED.',
  currency_symbol: '$',
  currency_mode: 'BOTH',
  usd_to_pkr_rate: '278.5',
  wallpaper_url: '',
  audio_url: '',
  audio_title: '',
  telegram_channel_url: '',
  discord_channel_url: '',
  whatsapp_channel_url: '',
  deposit_instructions: '',
};

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [userToken, setUserToken] = useState<string | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);

  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SETTINGS);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [channelPosts, setChannelPosts] = useState<ChannelPost[]>([]);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [purchases, setPurchases] = useState<PurchaseRecord[]>([]);
  const [depositRequests, setDepositRequests] = useState<DepositRequest[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [onlineClients, setOnlineClients] = useState(1);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [filterOpen, setFilterOpen] = useState(false);
  const [modeFilter, setModeFilter] = useState<'all' | 'direct' | 'password'>('all');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc'>('featured');
  const [heroIndex, setHeroIndex] = useState(0);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const wsRef = useRef<WebSocket | null>(null);
  const userTokenRef = useRef<string | null>(null);
  const adminTokenRef = useRef<string | null>(null);
  userTokenRef.current = userToken;
  adminTokenRef.current = adminToken;

  const loadBootstrap = useCallback(async (tok?: string | null) => {
    const activeTok = tok !== undefined ? tok : userTokenRef.current;
    const data = await apiFetch<{
      settings: SiteSettings;
      categories: Category[];
      products: Product[];
      announcements: Announcement[];
      banners: Banner[];
      channelPosts: ChannelPost[];
      user: UserProfile | null;
      purchases: PurchaseRecord[];
      depositRequests: DepositRequest[];
      notifications: AppNotification[];
      onlineClients: number;
    }>('/api/bootstrap', { token: activeTok });

    setSettings(data.settings);
    setCategories(data.categories);
    setProducts(data.products);
    setAnnouncements(data.announcements);
    setBanners(data.banners);
    setChannelPosts(data.channelPosts);
    setUser(data.user);
    setPurchases(data.purchases);
    setDepositRequests(data.depositRequests);
    setNotifications(data.notifications);
    setOnlineClients(data.onlineClients || 1);
  }, []);

  const loadChat = useCallback(async (tok?: string | null) => {
    const activeTok = tok !== undefined ? tok : adminTokenRef.current || userTokenRef.current;
    try {
      const res = await apiFetch<{ messages: ChatMessage[] }>('/api/chat/messages', {
        token: activeTok,
      });
      setChatMessages(res.messages);
    } catch {
      setChatMessages([]);
    }
  }, []);

  useEffect(() => {
    Promise.all([loadBootstrap(null), loadChat(null)])
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [loadBootstrap, loadChat]);

  // Real-time WebSocket connection
  useEffect(() => {
    let closed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      if (closed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        const tok = adminTokenRef.current || userTokenRef.current;
        if (tok) {
          ws.send(JSON.stringify({ type: 'auth', token: tok }));
        }
      };

      ws.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data) as { event: string; payload: unknown };
          if (parsed.event === 'presence:count') {
            const p = parsed.payload as { count: number };
            setOnlineClients(p.count);
          } else if (parsed.event === 'chat:message') {
            const msg = parsed.payload as ChatMessage;
            setChatMessages((prev) =>
              prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
            );
          } else if (parsed.event === 'chat:deleted') {
            const p = parsed.payload as { id: string };
            setChatMessages((prev) => prev.filter((m) => m.id !== p.id));
          } else if (parsed.event === 'chat:pinned') {
            const p = parsed.payload as { id: string; is_pinned: boolean };
            setChatMessages((prev) =>
              prev.map((m) => (m.id === p.id ? { ...m, is_pinned: p.is_pinned } : m))
            );
          } else if (parsed.event === 'chat:user_blocked') {
            const p = parsed.payload as { is_chat_blocked: boolean };
            setUser((prev) =>
              prev ? { ...prev, is_chat_blocked: p.is_chat_blocked } : prev
            );
            if (!p.is_chat_blocked) {
              loadChat().catch(() => {});
            }
          } else if (parsed.event === 'wallet:updated') {
            const p = parsed.payload as { wallet_balance: number };
            setUser((prev) => (prev ? { ...prev, wallet_balance: p.wallet_balance } : prev));
            loadBootstrap().catch(() => {});
          } else if (parsed.event === 'notification:new') {
            const ntf = parsed.payload as AppNotification;
            setNotifications((prev) =>
              prev.some((n) => n.id === ntf.id) ? prev : [ntf, ...prev]
            );
          } else if (parsed.event === 'store:updated') {
            loadBootstrap().catch(() => {});
          }
        } catch {
          // ignore malformed event
        }
      };

      ws.onclose = () => {
        if (!closed) {
          reconnectTimer = setTimeout(connect, 2500);
        }
      };
    };

    connect();
    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [loadBootstrap, loadChat]);

  useEffect(() => {
    const ws = wsRef.current;
    const tok = adminToken || userToken;
    if (ws && ws.readyState === WebSocket.OPEN && tok) {
      ws.send(JSON.stringify({ type: 'auth', token: tok }));
    }
  }, [userToken, adminToken]);

  const heroBanners = useMemo(
    () => banners.filter((b) => b.placement === 'hero'),
    [banners]
  );
  const secondaryBanner = useMemo(
    () => banners.find((b) => b.placement === 'secondary') || null,
    [banners]
  );

  useEffect(() => {
    if (heroBanners.length <= 1) return;
    const timer = setInterval(() => {
      setHeroIndex((i) => (i + 1) % heroBanners.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [heroBanners.length]);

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

  const handleBannerAction = (target: Banner['cta_target']) => {
    setActiveTab(target);
  };

  const handleAuthSuccess = async (token: string, authedUser: UserProfile) => {
    setUserToken(token);
    setUser(authedUser);
    await Promise.all([loadBootstrap(token), loadChat(token)]);
  };

  const handleLogout = () => {
    setUserToken(null);
    setUser(null);
    setPurchases([]);
    setDepositRequests([]);
    loadBootstrap(null).catch(() => {});
    loadChat(null).catch(() => {});
  };

  const handleMarkNotificationsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    if (userToken) {
      apiFetch('/api/notifications/read', { method: 'POST', token: userToken }).catch(() => {});
    }
  };

  const activeHero = heroBanners[heroIndex % Math.max(1, heroBanners.length)] || null;
  const walletDisplay = user ? formatPriceDisplay(user.wallet_balance, settings) : null;

  return (
    <div className="min-h-screen bg-white text-slate-900 pb-24 md:pb-12 relative">
      {/* Custom Uploaded Wallpaper Layer */}
      {settings.wallpaper_url && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-0 pointer-events-none"
        >
          <img
            src={settings.wallpaper_url}
            alt=""
            className="w-full h-full object-cover opacity-20"
          />
          <div className="absolute inset-0 bg-white/70 backdrop-blur-[2px]" />
        </div>
      )}

      <div className="relative z-10">
        <HeaderAndNav
          settings={settings}
          announcements={announcements}
          notifications={notifications}
          user={user}
          purchasesCount={purchases.length}
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          onOpenHiddenAdmin={() => setActiveTab('admin')}
          onOpenAuth={() => setAuthModalOpen(true)}
          onLogout={handleLogout}
          onMarkNotificationsRead={handleMarkNotificationsRead}
        />

        <main className="max-w-6xl mx-auto px-3.5 sm:px-6 pt-4 space-y-6">
          {/* Search Bar + Filter Button */}
          {(activeTab === 'home' || activeTab === 'catalog') && (
            <section className="space-y-2.5">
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
                    className="w-full h-11 pl-11 pr-4 rounded-full bg-white/95 border border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 outline-none text-sm text-slate-800 placeholder:text-slate-400 shadow-2xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setFilterOpen((v) => !v)}
                  aria-label="Toggle filters"
                  className={`w-11 h-11 rounded-full border flex items-center justify-center transition-colors shrink-0 ${
                    filterOpen || modeFilter !== 'all' || sortBy !== 'featured'
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <SlidersHorizontal className="w-4 h-4" />
                </button>
              </div>

              {filterOpen && (
                <div className="p-3.5 rounded-2xl bg-white/95 border border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-semibold text-slate-500 mr-1">Access:</span>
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
                            : 'bg-white text-slate-700 border border-slate-200'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-500">Sort:</span>
                    <select
                      value={sortBy}
                      onChange={(e) =>
                        setSortBy(e.target.value as 'featured' | 'price_asc' | 'price_desc')
                      }
                      className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700"
                    >
                      <option value="featured">Featured</option>
                      <option value="price_asc">Price: Low to High</option>
                      <option value="price_desc">Price: High to Low</option>
                    </select>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* HOME STOREFRONT VIEW */}
          {activeTab === 'home' && (
            <div className="space-y-6">
              {/* Live Media Hero Banner Carousel (Image or Video + Resizable) */}
              {activeHero && (
                <section
                  style={{ minHeight: `${activeHero.banner_height || 240}px` }}
                  className="relative rounded-3xl overflow-hidden bg-[#081022] text-white flex items-center shadow-sm"
                >
                  {activeHero.media_type === 'video' ? (
                    <video
                      src={activeHero.image_url}
                      autoPlay
                      muted
                      loop
                      playsInline
                      className="absolute inset-0 w-full h-full object-cover opacity-80"
                    />
                  ) : (
                    <img
                      src={activeHero.image_url}
                      alt={activeHero.title}
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover object-center opacity-75"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-r from-[#060D1E]/95 via-[#091532]/85 to-[#091532]/30" />

                  <div className="relative z-10 p-6 sm:p-10 max-w-xl space-y-2.5">
                    <div className="text-[11px] sm:text-xs font-bold tracking-[0.14em] uppercase text-blue-400">
                      {activeHero.kicker}
                    </div>
                    <h1 className="font-display font-extrabold text-2xl sm:text-4xl leading-[1.08] tracking-tight text-wrap:balance">
                      <span className="block text-white">{activeHero.title}</span>
                      <span className="block text-blue-500">{activeHero.highlight}</span>
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-200/90 leading-relaxed max-w-md">
                      {activeHero.subtitle}
                    </p>
                    <div className="pt-1.5">
                      <button
                        type="button"
                        onClick={() => handleBannerAction(activeHero.cta_target)}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-bold tracking-wide transition-colors shadow-md shadow-blue-600/30"
                      >
                        <span>{activeHero.cta_label}</span>
                        <span className="w-5 h-5 rounded-full bg-white text-blue-600 flex items-center justify-center">
                          <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </button>
                    </div>
                  </div>

                  {heroBanners.length > 1 && (
                    <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5">
                      {heroBanners.map((b, idx) => (
                        <button
                          key={b.id}
                          type="button"
                          aria-label={`Slide ${idx + 1}`}
                          onClick={() => setHeroIndex(idx)}
                          className={`h-2 rounded-full transition-all ${
                            idx === heroIndex % heroBanners.length
                              ? 'w-5 bg-white'
                              : 'w-2 bg-white/40'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </section>
              )}

              {/* Horizontal Circular Category Strip (Supports Custom Uploaded Gallery Icons) */}
              <section>
                <div className="flex items-start gap-3.5 sm:gap-5 overflow-x-auto no-scrollbar py-1">
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('all')}
                    className="flex flex-col items-center gap-1.5 shrink-0 w-16 group"
                  >
                    <div
                      className={`w-14 h-14 rounded-full flex items-center justify-center border transition-all ${
                        selectedCategory === 'all'
                          ? 'bg-blue-600 text-white border-blue-600 shadow-sm shadow-blue-600/25'
                          : 'bg-slate-50 text-slate-700 border-slate-200/80 group-hover:border-blue-300'
                      }`}
                    >
                      <Zap className="w-6 h-6" />
                    </div>
                    <span
                      className={`text-[11px] font-medium text-center leading-tight ${
                        selectedCategory === 'all' ? 'text-blue-600 font-semibold' : 'text-slate-600'
                      }`}
                    >
                      All Tools
                    </span>
                  </button>

                  {categories.map((cat) => {
                    const Icon = CATEGORY_ICONS[cat.icon] || Layers;
                    const active = selectedCategory === cat.slug;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategory(cat.slug)}
                        className="flex flex-col items-center gap-1.5 shrink-0 w-16 group"
                      >
                        <div
                          className={`w-14 h-14 rounded-full flex items-center justify-center border overflow-hidden transition-all ${
                            active
                              ? 'bg-blue-600 text-white border-blue-600 ring-2 ring-blue-600/30 shadow-sm'
                              : 'bg-slate-50 text-slate-700 border-slate-200/80 group-hover:border-blue-300'
                          }`}
                        >
                          {cat.custom_icon_url ? (
                            <img
                              src={cat.custom_icon_url}
                              alt={cat.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Icon className="w-6 h-6" />
                          )}
                        </div>
                        <span
                          className={`text-[11px] font-medium text-center leading-tight line-clamp-1 ${
                            active ? 'text-blue-600 font-semibold' : 'text-slate-600'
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
                  <h2 className="font-display font-bold text-lg sm:text-xl text-slate-900">
                    {selectedCategory === 'all'
                      ? 'Trending Digital Tools'
                      : categories.find((c) => c.slug === selectedCategory)?.name || 'Tools'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('catalog')}
                    className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-slate-700 hover:text-blue-600"
                  >
                    View All
                    <ArrowRight className="w-4 h-4 text-blue-600" />
                  </button>
                </div>

                {loading ? (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                    {[1, 2, 3, 4].map((n) => (
                      <div
                        key={n}
                        className="h-64 rounded-2xl bg-slate-100 animate-pulse"
                      />
                    ))}
                  </div>
                ) : filteredProducts.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-white/95 p-8 text-center text-sm text-slate-500">
                    No matching tools found in this category.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                    {filteredProducts.slice(0, 8).map((prod) => (
                      <ProductCard
                        key={prod.id}
                        product={prod}
                        settings={settings}
                        isOwned={ownedProductMap.has(prod.id)}
                        onSelect={setSelectedProduct}
                      />
                    ))}
                  </div>
                )}
              </section>

              {/* Secondary Media Promo Banner */}
              {secondaryBanner && (
                <section
                  style={{ minHeight: `${secondaryBanner.banner_height || 190}px` }}
                  className="relative rounded-3xl overflow-hidden bg-[#071127] text-white p-6 sm:p-8 flex items-center justify-between gap-4"
                >
                  {secondaryBanner.media_type === 'video' ? (
                    <video
                      src={secondaryBanner.image_url}
                      autoPlay
                      muted
                      loop
                      playsInline
                      className="absolute inset-0 w-full h-full object-cover opacity-60"
                    />
                  ) : (
                    <img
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
                        onClick={() => handleBannerAction(secondaryBanner.cta_target)}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold"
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
                </section>
              )}

              {/* Official Channel Preview */}
              {channelPosts.length > 0 && (
                <section className="bg-slate-50/90 rounded-3xl border border-slate-200/80 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Radio className="w-4 h-4 text-blue-600" />
                      <h3 className="font-display font-bold text-base text-slate-900">
                        Official Channel Updates
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('channel')}
                      className="text-xs font-semibold text-blue-600 hover:underline"
                    >
                      Open Channel
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {channelPosts.slice(0, 2).map((post) => (
                      <div
                        key={post.id}
                        onClick={() => setActiveTab('channel')}
                        className="bg-white rounded-2xl border border-slate-200/80 p-4 cursor-pointer hover:border-blue-300 transition-colors"
                      >
                        <div className="flex items-center justify-between text-[11px] mb-1">
                          <span className="font-bold text-blue-600 uppercase">{post.tag}</span>
                          <span className="text-slate-400">{formatTimeAgo(post.created_at)}</span>
                        </div>
                        <h4 className="font-display font-bold text-sm text-slate-900 line-clamp-1">
                          {post.title}
                        </h4>
                        <p className="text-xs text-slate-500 mt-1 line-clamp-2">{post.content}</p>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* FULL CATALOG VIEW */}
          {activeTab === 'catalog' && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-xl text-slate-900">
                  Complete Digital Catalog
                </h2>
                <span className="text-xs font-mono font-semibold text-slate-500 tabular-nums">
                  {filteredProducts.length} tools
                </span>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className={`px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 ${
                    selectedCategory === 'all'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  All
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.slug)}
                    className={`px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 ${
                      selectedCategory === cat.slug
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>

              {filteredProducts.length === 0 ? (
                <div className="bg-white/95 rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
                  No products match your search or filters.
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                  {filteredProducts.map((prod) => (
                    <ProductCard
                      key={prod.id}
                      product={prod}
                      settings={settings}
                      isOwned={ownedProductMap.has(prod.id)}
                      onSelect={setSelectedProduct}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {/* OFFICIAL CHANNEL */}
          {activeTab === 'channel' && (
            <OfficialChannel posts={channelPosts} settings={settings} />
          )}

          {/* LIVE CHAT ROOM */}
          {activeTab === 'chat' && (
            <ChatRoom
              messages={chatMessages}
              onlineClients={onlineClients}
              user={user}
              userToken={userToken}
              adminToken={adminToken}
              onOpenAuth={() => setAuthModalOpen(true)}
              onLocalHideMessage={(id) =>
                setChatMessages((prev) => prev.filter((m) => m.id !== id))
              }
            />
          )}

          {/* WALLET */}
          {activeTab === 'wallet' && (
            <WalletView
              user={user}
              token={userToken}
              settings={settings}
              depositRequests={depositRequests}
              onOpenAuth={() => setAuthModalOpen(true)}
              onDepositSubmitted={(dep) =>
                setDepositRequests((prev) => [dep, ...prev])
              }
            />
          )}

          {/* MY PURCHASES */}
          {activeTab === 'purchases' && (
            <PurchasesView
              user={user}
              purchases={purchases}
              settings={settings}
              onOpenAuth={() => setAuthModalOpen(true)}
              onBrowseStore={() => setActiveTab('catalog')}
            />
          )}

          {/* ACCOUNT HUB (No visible Admin button — Admin opens only via Brand Name) */}
          {activeTab === 'account' && (
            <div className="space-y-4">
              <div className="bg-[#0B1324] text-white rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                {user && walletDisplay ? (
                  <>
                    <div>
                      <span className="text-xs font-semibold text-blue-400 uppercase tracking-wider">
                        Member Account
                      </span>
                      <h2 className="font-display font-extrabold text-2xl mt-0.5">
                        @{user.username}
                      </h2>
                      <p className="text-xs font-mono text-slate-300">{user.email}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="bg-white/10 rounded-2xl px-4 py-2.5">
                        <span className="text-[11px] text-slate-300 block">Wallet</span>
                        <span className="font-mono font-bold text-lg tabular-nums">
                          {walletDisplay.primary}
                        </span>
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
                      <h2 className="font-display font-bold text-xl">One-Tap Email Sign In</h2>
                      <p className="text-xs text-slate-300 mt-1">
                        Sign in with your device email to manage wallet deposits and downloads.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAuthModalOpen(true)}
                      className="px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold flex items-center justify-center gap-2"
                    >
                      <LogIn className="w-4 h-4" />
                      Continue with Email
                    </button>
                  </div>
                )}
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
                      className="bg-white/95 rounded-2xl border border-slate-200/80 p-4 text-left hover:border-blue-300 transition-colors flex items-center gap-3.5"
                    >
                      <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="font-display font-bold text-sm text-slate-900">
                          {card.title}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">{card.desc}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* HIDDEN ADMIN PANEL (Accessible ONLY via clicking Brand Name in header/menu) */}
          {activeTab === 'admin' && (
            <AdminPanel
              adminToken={adminToken}
              onAdminAuthenticated={(tok) => {
                setAdminToken(tok);
                loadChat(tok).catch(() => {});
              }}
              onAdminLogout={() => {
                setAdminToken(null);
                setActiveTab('home');
              }}
              onBackToStore={() => setActiveTab('home')}
              onRefreshStore={() => {
                loadBootstrap().catch(() => {});
              }}
            />
          )}
        </main>

        {/* Product Detail & Content-Locked Checkout Modal */}
        <ProductModal
          product={selectedProduct}
          settings={settings}
          user={user}
          token={userToken}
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
            setPurchases((prev) => [purchase, ...prev]);
            setUser((prev) => (prev ? { ...prev, wallet_balance: newBalance } : prev));
          }}
        />

        {/* One-Tap Direct Email Auth Modal */}
        <AuthModal
          open={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          onSuccess={handleAuthSuccess}
        />
      </div>
    </div>
  );
}
