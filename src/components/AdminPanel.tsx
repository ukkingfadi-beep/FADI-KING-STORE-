import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Users,
  Wallet,
  Package,
  Megaphone,
  Radio,
  Settings,
  Plus,
  Trash2,
  Edit3,
  CheckCircle2,
  XCircle,
  Ban,
  Upload,
  Lock,
  LogOut,
  AlertCircle,
  Bell,
  Image as ImageIcon,
  ArrowLeft,
  MessageSquareOff,
  MessageSquare,
  Music,
} from 'lucide-react';
import type {
  AdminStats,
  Announcement,
  Banner,
  Category,
  ChannelPost,
  CurrencyMode,
  DepositRequest,
  MediaType,
  Product,
  PurchaseMode,
  SiteSettings,
  UserProfile,
} from '../types';
import {
  apiFetch,
  formatPriceDisplay,
  formatTimeAgo,
  uploadMediaFile,
} from '../lib/api';

interface AdminPanelProps {
  adminToken: string | null;
  onAdminAuthenticated: (token: string) => void;
  onAdminLogout: () => void;
  onBackToStore: () => void;
  onRefreshStore: () => void;
}

type AdminSection =
  | 'overview'
  | 'deposits'
  | 'products'
  | 'users'
  | 'channel'
  | 'banners'
  | 'settings';

export const AdminPanel: React.FC<AdminPanelProps> = ({
  adminToken,
  onAdminAuthenticated,
  onAdminLogout,
  onBackToStore,
  onRefreshStore,
}) => {
  const [statusLoading, setStatusLoading] = useState(true);
  const [needsClaim, setNeedsClaim] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [section, setSection] = useState<AdminSection>('overview');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [deposits, setDeposits] = useState<DepositRequest[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [channelPosts, setChannelPosts] = useState<ChannelPost[]>([]);
  const [settings, setSettings] = useState<SiteSettings | null>(null);

  const [creditAmounts, setCreditAmounts] = useState<Record<string, string>>({});
  const [depNotes, setDepNotes] = useState<Record<string, string>>({});
  const [walletDeltas, setWalletDeltas] = useState<Record<string, string>>({});

  // Product editor state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [prodTitle, setProdTitle] = useState('');
  const [prodImage, setProdImage] = useState('/src/assets/images/tool_network_scanner_1796652854179.jpg');
  const [prodMediaType, setProdMediaType] = useState<MediaType>('image');
  const [prodMediaSize, setProdMediaSize] = useState<'cover' | 'contain'>('cover');
  const [prodPrice, setProdPrice] = useState('29.99');
  const [prodDeliveryUrl, setProdDeliveryUrl] = useState('');
  const [prodKeyTemplate, setProdKeyTemplate] = useState('VH-PRO-{RAND}');
  const [prodCategory, setProdCategory] = useState('security-tools');
  const [prodBadge, setProdBadge] = useState('NEW');
  const [prodTags, setProdTags] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodNotice, setProdNotice] = useState('');
  const [prodMode, setProdMode] = useState<PurchaseMode>('direct');
  const [prodPassword, setProdPassword] = useState('');
  const [prodMsg, setProdMsg] = useState('');
  const [uploadingField, setUploadingField] = useState('');

  // Announcement / Channel / Broadcast state
  const [newAnnText, setNewAnnText] = useState('');
  const [newAnnLink, setNewAnnLink] = useState('');
  const [postTitle, setPostTitle] = useState('');
  const [postContent, setPostContent] = useState('');
  const [postTag, setPostTag] = useState('VIP UPDATE');
  const [postLink, setPostLink] = useState('');
  const [postLinkLabel, setPostLinkLabel] = useState('');
  const [postPinned, setPostPinned] = useState(false);
  const [bcTitle, setBcTitle] = useState('');
  const [bcBody, setBcBody] = useState('');

  // Banner / Category state
  const [banKicker, setBanKicker] = useState('NEW RELEASE');
  const [banTitle, setBanTitle] = useState('');
  const [banHighlight, setBanHighlight] = useState('');
  const [banSubtitle, setBanSubtitle] = useState('');
  const [banCta, setBanCta] = useState('EXPLORE');
  const [banTarget, setBanTarget] = useState<'catalog' | 'channel' | 'wallet' | 'chat'>('catalog');
  const [banPlacement, setBanPlacement] = useState<'hero' | 'secondary'>('hero');
  const [banImage, setBanImage] = useState('/src/assets/images/hero_toolkit_banner_1796652854962.jpg');
  const [banMediaType, setBanMediaType] = useState<MediaType>('image');
  const [banHeight, setBanHeight] = useState(250);

  const [newCatName, setNewCatName] = useState('');
  const [newCatIcon, setNewCatIcon] = useState('Shield');
  const [newCatCustomIcon, setNewCatCustomIcon] = useState('');

  const [newAdminPass, setNewAdminPass] = useState('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    apiFetch<{ envConfigured: boolean; isClaimed: boolean }>('/api/admin/status')
      .then((res) => {
        setNeedsClaim(!res.envConfigured && !res.isClaimed);
      })
      .catch(() => {})
      .finally(() => setStatusLoading(false));
  }, []);

  const loadOverview = async (tok: string) => {
    const data = await apiFetch<{
      stats: AdminStats;
      users: UserProfile[];
      deposits: DepositRequest[];
      products: Product[];
      announcements: Announcement[];
      banners: Banner[];
      categories: Category[];
      channelPosts: ChannelPost[];
      settings: SiteSettings;
    }>('/api/admin/overview', { token: tok });
    setStats(data.stats);
    setUsers(data.users);
    setDeposits(data.deposits);
    setProducts(data.products);
    setAnnouncements(data.announcements);
    setBanners(data.banners);
    setCategories(data.categories);
    setChannelPosts(data.channelPosts);
    setSettings(data.settings);

    const defaults: Record<string, string> = {};
    for (const d of data.deposits) {
      defaults[d.id] = String(d.amount_submitted);
    }
    setCreditAmounts(defaults);
  };

  useEffect(() => {
    if (adminToken) {
      loadOverview(adminToken).catch(() => {});
    }
  }, [adminToken]);

  const handleAdminAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const endpoint = needsClaim ? '/api/admin/claim' : '/api/admin/login';
      const res = await apiFetch<{ token: string }>(endpoint, {
        method: 'POST',
        body: { password: passcodeInput },
      });
      setNeedsClaim(false);
      setPasscodeInput('');
      onAdminAuthenticated(res.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const resetProductForm = () => {
    setEditingId(null);
    setProdTitle('');
    setProdImage('/src/assets/images/tool_network_scanner_1796652854179.jpg');
    setProdMediaType('image');
    setProdMediaSize('cover');
    setProdPrice('29.99');
    setProdDeliveryUrl('');
    setProdKeyTemplate('VH-PRO-{RAND}');
    setProdCategory(categories[0]?.slug || 'security-tools');
    setProdBadge('NEW');
    setProdTags('');
    setProdDesc('');
    setProdNotice('');
    setProdMode('direct');
    setProdPassword('');
  };

  const startEditProduct = (p: Product) => {
    setEditingId(p.id);
    setProdTitle(p.title);
    setProdImage(p.image_url);
    setProdMediaType(p.media_type || 'image');
    setProdMediaSize(p.media_size || 'cover');
    setProdPrice(String(p.price));
    setProdDeliveryUrl(p.delivery_url || '');
    setProdKeyTemplate(p.license_key_template || '');
    setProdCategory(p.category_slug);
    setProdBadge(p.badge);
    setProdTags(p.tags || '');
    setProdDesc(p.description);
    setProdNotice(p.notice_text || '');
    setProdMode(p.purchase_mode);
    setProdPassword('');
    setProdMsg('');
    setSection('products');
  };

  const handleUpload = async (
    file: File | undefined,
    fieldKey: string,
    onDone: (url: string, kind: 'image' | 'video' | 'audio') => void
  ) => {
    if (!file || !adminToken) return;
    setUploadingField(fieldKey);
    try {
      const uploaded = await uploadMediaFile(file, adminToken);
      onDone(uploaded.url, uploaded.kind);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingField('');
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setProdMsg('');
    try {
      const payload = {
        title: prodTitle,
        image_url: prodImage,
        media_type: prodMediaType,
        media_size: prodMediaSize,
        price: Number(prodPrice),
        delivery_url: prodDeliveryUrl,
        license_key_template: prodKeyTemplate,
        category_slug: prodCategory,
        badge: prodBadge,
        tags: prodTags,
        description: prodDesc,
        notice_text: prodNotice,
        purchase_mode: prodMode,
        access_password: prodPassword,
      };
      if (editingId) {
        await apiFetch(`/api/admin/products/${editingId}`, {
          method: 'PUT',
          token: adminToken,
          body: payload,
        });
        setProdMsg('Product updated successfully.');
      } else {
        await apiFetch('/api/admin/products', {
          method: 'POST',
          token: adminToken,
          body: payload,
        });
        setProdMsg('Product published to storefront.');
      }
      resetProductForm();
      await loadOverview(adminToken);
      onRefreshStore();
    } catch (err) {
      setProdMsg(err instanceof Error ? err.message : 'Failed to save product.');
    }
  };

  // Locked Admin Gate (Hidden behind Brand Name click)
  if (!adminToken) {
    return (
      <div className="max-w-md mx-auto bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-5">
        <div className="flex items-center justify-between">
          <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <button
            type="button"
            onClick={onBackToStore}
            className="text-xs font-semibold text-slate-500 hover:text-slate-900 flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Store
          </button>
        </div>

        <div>
          <h2 className="font-display font-bold text-xl text-slate-900">
            {needsClaim ? 'First-Run Admin Setup' : 'Admin Access'}
          </h2>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            {needsClaim
              ? 'Set your Admin Panel passcode below. It will be securely hashed on the server.'
              : 'Enter the Admin passcode to manage products, deposits, media, currencies, and user email blocks.'}
          </p>
        </div>

        {statusLoading ? (
          <div className="py-4 text-xs text-slate-400">Checking status...</div>
        ) : (
          <form onSubmit={handleAdminAuth} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {needsClaim ? 'Create Admin Passcode' : 'Admin Password'}
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder={needsClaim ? 'Enter passcode to claim...' : 'Enter admin password...'}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-300 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 outline-none text-sm"
              />
            </div>

            {authError && (
              <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full min-h-[48px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm flex items-center justify-center gap-2"
            >
              <Lock className="w-4 h-4" />
              {authLoading
                ? 'Verifying...'
                : needsClaim
                ? 'Save Passcode & Open Admin Panel'
                : 'Unlock Admin Panel'}
            </button>
          </form>
        )}
      </div>
    );
  }

  const activeSettings: SiteSettings = settings || {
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

  const tabs: { id: AdminSection; label: string; icon: React.ElementType; count?: number }[] = [
    { id: 'overview', label: 'Overview', icon: ShieldCheck },
    { id: 'deposits', label: 'Deposits', icon: Wallet, count: stats?.pending_deposits },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'users', label: 'Users & Chat Block', icon: Users },
    { id: 'channel', label: 'Channel & Alerts', icon: Radio },
    { id: 'banners', label: 'Banners & Icons', icon: ImageIcon },
    { id: 'settings', label: 'Wallpaper, Audio & Currency', icon: Settings },
  ];

  return (
    <div className="space-y-5">
      {/* Top Admin Header */}
      <div className="bg-[#0B1324] text-white rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-blue-400 text-xs font-bold uppercase tracking-wider">
            <ShieldCheck className="w-4 h-4" />
            Hidden Admin Control Console
          </div>
          <h2 className="font-display font-extrabold text-xl sm:text-2xl mt-0.5">
            Storefront, Media, Wallet & Email Moderation
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBackToStore}
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Storefront
          </button>
          <button
            type="button"
            onClick={onAdminLogout}
            className="px-3.5 py-2 rounded-xl bg-rose-600/80 hover:bg-rose-600 text-xs font-semibold flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            Lock
          </button>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = section === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setSection(t.id);
                setFeedback('');
              }}
              className={`whitespace-nowrap shrink-0 px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors ${
                active
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
              {t.count !== undefined && t.count > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-bold tabular-nums">
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
          {feedback}
        </div>
      )}

      {/* OVERVIEW */}
      {section === 'overview' && stats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Users', val: stats.total_users },
            { label: 'Products', val: stats.total_products },
            { label: 'Orders', val: stats.total_purchases },
            { label: 'Revenue', val: formatPriceDisplay(stats.total_revenue, activeSettings).primary },
            { label: 'Pending Deposits', val: stats.pending_deposits },
            { label: 'Live Connections', val: stats.online_clients },
          ].map((k) => (
            <div key={k.label} className="bg-white rounded-2xl border border-slate-200/80 p-4">
              <div className="text-xs text-slate-500">{k.label}</div>
              <div className="font-mono font-extrabold text-xl text-slate-900 mt-1 tabular-nums">
                {k.val}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* DEPOSITS VERIFICATION */}
      {section === 'deposits' && (
        <div className="space-y-3">
          {deposits.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              No deposit requests found.
            </div>
          ) : (
            deposits.map((dep) => {
              const subDisp = formatPriceDisplay(dep.amount_submitted, activeSettings);
              return (
                <div
                  key={dep.id}
                  className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-sm text-slate-900">@{dep.username}</span>
                      {dep.user_email && (
                        <span className="text-xs font-mono text-slate-500 ml-2">{dep.user_email}</span>
                      )}
                      <span className="text-xs text-slate-400 ml-2">
                        {formatTimeAgo(dep.created_at)}
                      </span>
                    </div>
                    <span
                      className={`text-xs font-bold uppercase ${
                        dep.status === 'approved'
                          ? 'text-emerald-600'
                          : dep.status === 'rejected'
                          ? 'text-rose-600'
                          : 'text-amber-600'
                      }`}
                    >
                      {dep.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs bg-slate-50 p-3 rounded-xl">
                    <div>
                      <span className="text-slate-400 block">Submitted Amount</span>
                      <span className="font-mono font-bold text-slate-900 tabular-nums">
                        {subDisp.primary} {subDisp.secondary ? `(${subDisp.secondary})` : ''}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Payment Method</span>
                      <span className="font-semibold text-slate-800">{dep.payment_method}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Transaction ID</span>
                      <code className="font-mono font-semibold text-blue-700 break-all">
                        {dep.transaction_ref}
                      </code>
                    </div>
                  </div>

                  {dep.proof_note && (
                    <p className="text-xs text-slate-600">User note: {dep.proof_note}</p>
                  )}
                  {dep.proof_image && (
                    <img
                      src={dep.proof_image}
                      alt="Payment proof"
                      className="h-32 rounded-xl border border-slate-200 object-cover"
                    />
                  )}

                  {dep.status === 'pending' && (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2 pt-2 border-t border-slate-100">
                      <div className="w-full sm:w-40">
                        <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                          Exact Credit (USD)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={creditAmounts[dep.id] ?? String(dep.amount_submitted)}
                          onChange={(e) =>
                            setCreditAmounts((p) => ({ ...p, [dep.id]: e.target.value }))
                          }
                          className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm font-mono"
                        />
                      </div>
                      <div className="flex-1">
                        <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                          Admin Note (Optional)
                        </label>
                        <input
                          type="text"
                          value={depNotes[dep.id] || ''}
                          onChange={(e) =>
                            setDepNotes((p) => ({ ...p, [dep.id]: e.target.value }))
                          }
                          placeholder="Verified EasyPaisa / JazzCash TID"
                          className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/admin/deposits/${dep.id}/approve`, {
                            method: 'POST',
                            token: adminToken,
                            body: {
                              amount_approved: Number(
                                creditAmounts[dep.id] ?? dep.amount_submitted
                              ),
                              admin_note: depNotes[dep.id] || '',
                            },
                          });
                          setFeedback(`Credited wallet for @${dep.username}.`);
                          await loadOverview(adminToken);
                          onRefreshStore();
                        }}
                        className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Approve & Credit
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/admin/deposits/${dep.id}/reject`, {
                            method: 'POST',
                            token: adminToken,
                            body: { admin_note: depNotes[dep.id] || 'Payment not found.' },
                          });
                          setFeedback(`Rejected deposit for @${dep.username}.`);
                          await loadOverview(adminToken);
                        }}
                        className="h-10 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0"
                      >
                        <XCircle className="w-4 h-4" />
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* PRODUCTS MANAGEMENT (Photo + Video + Media Size + Tags + Locked Download URL) */}
      {section === 'products' && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          <form
            onSubmit={handleSaveProduct}
            className="lg:col-span-2 bg-white rounded-3xl border border-slate-200/80 p-5 space-y-3.5 h-fit"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-slate-900">
                {editingId ? 'Edit Product' : 'Upload New Product'}
              </h3>
              {editingId && (
                <button
                  type="button"
                  onClick={resetProductForm}
                  className="text-xs font-semibold text-blue-600"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Product Name
              </label>
              <input
                type="text"
                required
                value={prodTitle}
                onChange={(e) => setProdTitle(e.target.value)}
                placeholder="e.g. ZeroDay Recon Toolkit Pro"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Product Media (Photo or Video Upload / URL)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={prodImage}
                  onChange={(e) => setProdImage(e.target.value)}
                  placeholder="Media URL or upload from gallery"
                  className="flex-1 h-10 px-3 rounded-xl border border-slate-300 text-xs"
                />
                <label className="h-10 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingField === 'prod' ? '...' : 'Upload'}
                  <input
                    type="file"
                    accept="image/*,video/*"
                    onChange={(e) =>
                      handleUpload(e.target.files?.[0], 'prod', (url, kind) => {
                        setProdImage(url);
                        setProdMediaType(kind === 'video' ? 'video' : 'image');
                      })
                    }
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Media Type
                </label>
                <select
                  value={prodMediaType}
                  onChange={(e) => setProdMediaType(e.target.value as MediaType)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 text-xs bg-white"
                >
                  <option value="image">Photo</option>
                  <option value="video">Video</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Media Size Fit
                </label>
                <select
                  value={prodMediaSize}
                  onChange={(e) => setProdMediaSize(e.target.value as 'cover' | 'contain')}
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 text-xs bg-white"
                >
                  <option value="cover">Fill Card (Cover)</option>
                  <option value="contain">Fit Whole (Contain)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Price in USD (≈ {formatPriceDisplay(Number(prodPrice) || 0, { ...activeSettings, currency_mode: 'PKR' }).primary})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={prodPrice}
                  onChange={(e) => setProdPrice(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Badge
                </label>
                <input
                  type="text"
                  value={prodBadge}
                  onChange={(e) => setProdBadge(e.target.value)}
                  placeholder="VIP / TRENDING"
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tags (comma-separated)
              </label>
              <input
                type="text"
                value={prodTags}
                onChange={(e) => setProdTags(e.target.value)}
                placeholder="Security, Pentest, Script, Course"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Category
              </label>
              <select
                value={prodCategory}
                onChange={(e) => setProdCategory(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Product Download URL (Hidden Until Purchased)
              </label>
              <input
                type="url"
                required
                value={prodDeliveryUrl}
                onChange={(e) => setProdDeliveryUrl(e.target.value)}
                placeholder="https://downloads.example.com/tool.zip"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                License Key Pattern
              </label>
              <input
                type="text"
                value={prodKeyTemplate}
                onChange={(e) => setProdKeyTemplate(e.target.value)}
                placeholder="VH-PRO-{RAND}"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 text-xs font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Description
              </label>
              <textarea
                rows={2}
                required
                value={prodDesc}
                onChange={(e) => setProdDesc(e.target.value)}
                placeholder="Detailed tool capabilities..."
                className="w-full p-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Checkout Notice Text
              </label>
              <input
                type="text"
                value={prodNotice}
                onChange={(e) => setProdNotice(e.target.value)}
                placeholder="Instant ZIP + setup guide delivered upon purchase."
                className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Purchase Mode
              </label>
              <select
                value={prodMode}
                onChange={(e) => setProdMode(e.target.value as PurchaseMode)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="direct">Direct Wallet Buy</option>
                <option value="password">Password / Secret Access Key Protected</option>
              </select>
            </div>

            {prodMode === 'password' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Secret Unlock Password
                </label>
                <input
                  type="text"
                  required={!editingId}
                  value={prodPassword}
                  onChange={(e) => setProdPassword(e.target.value)}
                  placeholder={editingId ? 'Leave blank to keep existing key' : 'Enter secret key...'}
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            )}

            {prodMsg && (
              <div className="text-xs font-medium text-blue-700 bg-blue-50 p-2.5 rounded-xl">
                {prodMsg}
              </div>
            )}

            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              {editingId ? 'Update Product' : 'Publish Product'}
            </button>
          </form>

          {/* Existing Products List */}
          <div className="lg:col-span-3 space-y-3">
            {products.map((p) => {
              const pd = formatPriceDisplay(p.price, activeSettings);
              return (
                <div
                  key={p.id}
                  className="bg-white rounded-2xl border border-slate-200/80 p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {p.media_type === 'video' ? (
                      <video
                        src={p.image_url}
                        muted
                        className="w-16 h-12 rounded-xl object-cover bg-slate-900 shrink-0"
                      />
                    ) : (
                      <img
                        src={p.image_url}
                        alt={p.title}
                        className="w-16 h-12 rounded-xl object-cover bg-slate-100 shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="font-display font-bold text-sm text-slate-900 truncate">
                        {p.title}
                      </div>
                      <div className="text-xs text-slate-500 flex items-center gap-2">
                        <span className="font-mono font-bold text-blue-600 tabular-nums">
                          {pd.primary}
                        </span>
                        <span>·</span>
                        <span>{p.badge}</span>
                        <span>·</span>
                        <span>{p.media_type === 'video' ? 'Video' : 'Photo'}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEditProduct(p)}
                      className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:text-blue-600"
                      title="Edit"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/admin/products/${p.id}`, {
                          method: 'DELETE',
                          token: adminToken,
                        });
                        await loadOverview(adminToken);
                        onRefreshStore();
                      }}
                      className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:text-rose-600"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* USERS & EMAIL CHAT BLOCKING */}
      {section === 'users' && (
        <div className="space-y-3">
          {users.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              No registered users yet.
            </div>
          ) : (
            users.map((u) => {
              const bal = formatPriceDisplay(u.wallet_balance, activeSettings);
              return (
                <div
                  key={u.id}
                  className="bg-white rounded-2xl border border-slate-200/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-bold text-sm text-slate-900">{u.email}</span>
                      <span className="text-xs text-slate-500">@{u.username}</span>
                      {u.is_chat_blocked && (
                        <span className="text-[11px] font-bold text-rose-600">CHAT BLOCKED</span>
                      )}
                      {u.is_banned && (
                        <span className="text-[11px] font-bold text-rose-700">BANNED</span>
                      )}
                    </div>
                    <div className="font-mono font-bold text-sm text-blue-600 mt-0.5 tabular-nums">
                      Wallet: {bal.primary} {bal.secondary ? `(${bal.secondary})` : ''}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="number"
                      step="0.01"
                      placeholder="+10 or -5"
                      value={walletDeltas[u.id] || ''}
                      onChange={(e) =>
                        setWalletDeltas((p) => ({ ...p, [u.id]: e.target.value }))
                      }
                      className="w-24 h-9 px-2.5 rounded-xl border border-slate-300 text-xs font-mono"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const delta = Number(walletDeltas[u.id]);
                        if (!Number.isFinite(delta) || delta === 0) return;
                        await apiFetch(`/api/admin/users/${u.id}`, {
                          method: 'PATCH',
                          token: adminToken,
                          body: { wallet_delta: delta },
                        });
                        setWalletDeltas((p) => ({ ...p, [u.id]: '' }));
                        setFeedback(`Adjusted wallet for ${u.email}.`);
                        await loadOverview(adminToken);
                      }}
                      className="h-9 px-3 rounded-xl bg-blue-600 text-white text-xs font-semibold"
                    >
                      Credit / Deduct
                    </button>

                    {/* Instant Email Chat Block / Unblock */}
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/admin/users/${u.id}`, {
                          method: 'PATCH',
                          token: adminToken,
                          body: { is_chat_blocked: !u.is_chat_blocked },
                        });
                        setFeedback(
                          !u.is_chat_blocked
                            ? `Blocked ${u.email} from community chat.`
                            : `Restored chat access for ${u.email}.`
                        );
                        await loadOverview(adminToken);
                      }}
                      className={`h-9 px-3 rounded-xl border text-xs font-semibold flex items-center gap-1 ${
                        u.is_chat_blocked
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                          : 'bg-rose-50 border-rose-200 text-rose-700'
                      }`}
                    >
                      {u.is_chat_blocked ? (
                        <>
                          <MessageSquare className="w-3.5 h-3.5" />
                          Unblock Email
                        </>
                      ) : (
                        <>
                          <MessageSquareOff className="w-3.5 h-3.5" />
                          Block Email (Chat)
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/admin/users/${u.id}`, {
                          method: 'PATCH',
                          token: adminToken,
                          body: { is_banned: !u.is_banned },
                        });
                        await loadOverview(adminToken);
                      }}
                      className={`h-9 px-3 rounded-xl border text-xs font-semibold flex items-center gap-1 ${
                        u.is_banned
                          ? 'bg-rose-600 border-rose-600 text-white'
                          : 'border-slate-200 text-slate-700'
                      }`}
                    >
                      <Ban className="w-3.5 h-3.5" />
                      {u.is_banned ? 'Unban' : 'Ban Account'}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* OFFICIAL CHANNEL, ANNOUNCEMENTS & NOTIFICATIONS */}
      {section === 'channel' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-3xl border border-slate-200/80 p-5 space-y-3.5">
            <h3 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
              <Radio className="w-4 h-4 text-blue-600" />
              Post Official Channel Update
            </h3>
            <input
              type="text"
              placeholder="Update Title"
              value={postTitle}
              onChange={(e) => setPostTitle(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
            />
            <textarea
              rows={3}
              placeholder="Write release notes, VIP drop details, or channel alert..."
              value={postContent}
              onChange={(e) => setPostContent(e.target.value)}
              className="w-full p-3 rounded-xl border border-slate-300 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Tag (VIP UPDATE)"
                value={postTag}
                onChange={(e) => setPostTag(e.target.value)}
                className="h-10 px-3 rounded-xl border border-slate-300 text-xs"
              />
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 px-2">
                <input
                  type="checkbox"
                  checked={postPinned}
                  onChange={(e) => setPostPinned(e.target.checked)}
                />
                Pin to top
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="url"
                placeholder="Optional Action URL"
                value={postLink}
                onChange={(e) => setPostLink(e.target.value)}
                className="h-10 px-3 rounded-xl border border-slate-300 text-xs"
              />
              <input
                type="text"
                placeholder="Button Label"
                value={postLinkLabel}
                onChange={(e) => setPostLinkLabel(e.target.value)}
                className="h-10 px-3 rounded-xl border border-slate-300 text-xs"
              />
            </div>
            <button
              type="button"
              onClick={async () => {
                if (!postTitle.trim() || !postContent.trim()) return;
                await apiFetch('/api/admin/channel-posts', {
                  method: 'POST',
                  token: adminToken,
                  body: {
                    title: postTitle,
                    content: postContent,
                    tag: postTag,
                    link_url: postLink,
                    link_label: postLinkLabel,
                    is_pinned: postPinned,
                  },
                });
                setPostTitle('');
                setPostContent('');
                setPostLink('');
                setPostLinkLabel('');
                setFeedback('Channel post published & notified.');
                await loadOverview(adminToken);
                onRefreshStore();
              }}
              className="w-full h-10 rounded-xl bg-blue-600 text-white text-xs font-semibold"
            >
              Publish Channel Update
            </button>

            <div className="space-y-2 pt-2">
              {channelPosts.map((cp) => (
                <div
                  key={cp.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 text-xs"
                >
                  <span className="font-semibold truncate">{cp.title}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/api/admin/channel-posts/${cp.id}`, {
                        method: 'DELETE',
                        token: adminToken,
                      });
                      await loadOverview(adminToken);
                      onRefreshStore();
                    }}
                    className="text-rose-600 p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-5">
            <div className="bg-white rounded-3xl border border-slate-200/80 p-5 space-y-3">
              <h3 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-blue-600" />
                Top Announcement Bar Items
              </h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Scrolling announcement text..."
                  value={newAnnText}
                  onChange={(e) => setNewAnnText(e.target.value)}
                  className="flex-1 h-10 px-3 rounded-xl border border-slate-300 text-xs"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!newAnnText.trim()) return;
                    await apiFetch('/api/admin/announcements', {
                      method: 'POST',
                      token: adminToken,
                      body: { text: newAnnText, link_url: newAnnLink },
                    });
                    setNewAnnText('');
                    setNewAnnLink('');
                    await loadOverview(adminToken);
                    onRefreshStore();
                  }}
                  className="h-10 px-4 rounded-xl bg-blue-600 text-white text-xs font-semibold shrink-0"
                >
                  Add
                </button>
              </div>
              <input
                type="url"
                placeholder="Optional link URL..."
                value={newAnnLink}
                onChange={(e) => setNewAnnLink(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border border-slate-300 text-xs"
              />
              <div className="space-y-2">
                {announcements.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 text-xs"
                  >
                    <span className="truncate flex-1">{a.text}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/admin/announcements/${a.id}`, {
                          method: 'DELETE',
                          token: adminToken,
                        });
                        await loadOverview(adminToken);
                        onRefreshStore();
                      }}
                      className="text-rose-600 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200/80 p-5 space-y-3">
              <h3 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                <Bell className="w-4 h-4 text-blue-600" />
                Send Instant Alert Notification
              </h3>
              <input
                type="text"
                placeholder="Alert Title"
                value={bcTitle}
                onChange={(e) => setBcTitle(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 text-xs"
              />
              <input
                type="text"
                placeholder="Alert message to all users..."
                value={bcBody}
                onChange={(e) => setBcBody(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 text-xs"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!bcTitle.trim() || !bcBody.trim()) return;
                  await apiFetch('/api/admin/notifications/broadcast', {
                    method: 'POST',
                    token: adminToken,
                    body: { title: bcTitle, body: bcBody },
                  });
                  setBcTitle('');
                  setBcBody('');
                  setFeedback('Live notification broadcast sent.');
                }}
                className="w-full h-10 rounded-xl bg-slate-900 text-white text-xs font-semibold"
              >
                Broadcast Alert
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BANNERS (IMAGE/VIDEO + RESIZABLE) & CUSTOM CATEGORY ICONS */}
      {section === 'banners' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-3xl border border-slate-200/80 p-5 space-y-3">
            <h3 className="font-display font-bold text-base text-slate-900">
              Live Media Banners (Photo or Video + Resizable)
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Kicker (NEW RELEASES)"
                value={banKicker}
                onChange={(e) => setBanKicker(e.target.value)}
                className="h-9 px-3 rounded-xl border border-slate-300 text-xs"
              />
              <select
                value={banPlacement}
                onChange={(e) => setBanPlacement(e.target.value as 'hero' | 'secondary')}
                className="h-9 px-3 rounded-xl border border-slate-300 text-xs bg-white"
              >
                <option value="hero">Hero Carousel</option>
                <option value="secondary">Secondary Promo</option>
              </select>
            </div>
            <input
              type="text"
              placeholder="Main Headline"
              value={banTitle}
              onChange={(e) => setBanTitle(e.target.value)}
              className="w-full h-9 px-3 rounded-xl border border-slate-300 text-xs"
            />
            <input
              type="text"
              placeholder="Blue Highlight Line"
              value={banHighlight}
              onChange={(e) => setBanHighlight(e.target.value)}
              className="w-full h-9 px-3 rounded-xl border border-slate-300 text-xs"
            />
            <input
              type="text"
              placeholder="Subtitle text..."
              value={banSubtitle}
              onChange={(e) => setBanSubtitle(e.target.value)}
              className="w-full h-9 px-3 rounded-xl border border-slate-300 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Button Label"
                value={banCta}
                onChange={(e) => setBanCta(e.target.value)}
                className="h-9 px-3 rounded-xl border border-slate-300 text-xs"
              />
              <select
                value={banTarget}
                onChange={(e) =>
                  setBanTarget(e.target.value as 'catalog' | 'channel' | 'wallet' | 'chat')
                }
                className="h-9 px-3 rounded-xl border border-slate-300 text-xs bg-white"
              >
                <option value="catalog">Open Catalog</option>
                <option value="wallet">Open Wallet</option>
                <option value="channel">Open Channel</option>
                <option value="chat">Open Live Chat</option>
              </select>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Banner Photo/Video URL"
                value={banImage}
                onChange={(e) => setBanImage(e.target.value)}
                className="flex-1 h-9 px-3 rounded-xl border border-slate-300 text-xs"
              />
              <label className="h-9 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0">
                <Upload className="w-3.5 h-3.5" />
                {uploadingField === 'ban' ? '...' : 'Photo/Video'}
                <input
                  type="file"
                  accept="image/*,video/*"
                  onChange={(e) =>
                    handleUpload(e.target.files?.[0], 'ban', (url, kind) => {
                      setBanImage(url);
                      setBanMediaType(kind === 'video' ? 'video' : 'image');
                    })
                  }
                  className="hidden"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2 items-center">
              <select
                value={banMediaType}
                onChange={(e) => setBanMediaType(e.target.value as MediaType)}
                className="h-9 px-3 rounded-xl border border-slate-300 text-xs bg-white"
              >
                <option value="image">Image Banner</option>
                <option value="video">Video Banner</option>
              </select>
              <div className="text-xs text-slate-600">
                Height: <span className="font-mono font-bold">{banHeight}px</span>
                <input
                  type="range"
                  min={160}
                  max={440}
                  value={banHeight}
                  onChange={(e) => setBanHeight(Number(e.target.value))}
                  className="w-full accent-blue-600"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={async () => {
                if (!banTitle.trim()) return;
                await apiFetch('/api/admin/banners', {
                  method: 'POST',
                  token: adminToken,
                  body: {
                    kicker: banKicker,
                    title: banTitle,
                    highlight: banHighlight,
                    subtitle: banSubtitle,
                    cta_label: banCta,
                    cta_target: banTarget,
                    placement: banPlacement,
                    image_url: banImage,
                    media_type: banMediaType,
                    banner_height: banHeight,
                  },
                });
                setBanTitle('');
                setBanHighlight('');
                setBanSubtitle('');
                await loadOverview(adminToken);
                onRefreshStore();
              }}
              className="w-full h-10 rounded-xl bg-blue-600 text-white text-xs font-semibold"
            >
              Add Media Banner
            </button>

            <div className="space-y-2 pt-2">
              {banners.map((b) => (
                <div
                  key={b.id}
                  className="p-2.5 rounded-xl bg-slate-50 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">
                      [{b.placement}/{b.media_type || 'image'}] {b.title} {b.highlight}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/admin/banners/${b.id}`, {
                          method: 'DELETE',
                          token: adminToken,
                        });
                        await loadOverview(adminToken);
                        onRefreshStore();
                      }}
                      className="text-rose-600 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-500 shrink-0">
                      Resize ({b.banner_height || 250}px):
                    </span>
                    <input
                      type="range"
                      min={160}
                      max={440}
                      defaultValue={b.banner_height || 250}
                      onMouseUp={async (e) => {
                        const h = Number((e.target as HTMLInputElement).value);
                        await apiFetch(`/api/admin/banners/${b.id}`, {
                          method: 'PATCH',
                          token: adminToken,
                          body: { banner_height: h },
                        });
                        await loadOverview(adminToken);
                        onRefreshStore();
                      }}
                      onTouchEnd={async (e) => {
                        const h = Number((e.target as HTMLInputElement).value);
                        await apiFetch(`/api/admin/banners/${b.id}`, {
                          method: 'PATCH',
                          token: adminToken,
                          body: { banner_height: h },
                        });
                        await loadOverview(adminToken);
                        onRefreshStore();
                      }}
                      className="flex-1 accent-blue-600"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Custom Category Icons */}
          <div className="bg-white rounded-3xl border border-slate-200/80 p-5 space-y-3 h-fit">
            <h3 className="font-display font-bold text-base text-slate-900">
              Categories & Custom Gallery Icons
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Category name"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                className="h-10 px-3 rounded-xl border border-slate-300 text-xs"
              />
              <select
                value={newCatIcon}
                onChange={(e) => setNewCatIcon(e.target.value)}
                className="h-10 px-2.5 rounded-xl border border-slate-300 text-xs bg-white"
              >
                <option value="Shield">Shield</option>
                <option value="Smartphone">Apps</option>
                <option value="Terminal">Scripts</option>
                <option value="Radar">OSINT</option>
                <option value="Key">Keys</option>
                <option value="Cpu">Dev</option>
              </select>
            </div>
            <div className="flex gap-2">
              <label className="flex-1 h-10 px-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-xs font-semibold text-slate-600 flex items-center justify-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-blue-600" />
                {newCatCustomIcon ? 'Custom Icon Uploaded' : 'Upload Custom Category Icon'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    handleUpload(e.target.files?.[0], 'new_cat', (url) =>
                      setNewCatCustomIcon(url)
                    )
                  }
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={async () => {
                  if (!newCatName.trim()) return;
                  await apiFetch('/api/admin/categories', {
                    method: 'POST',
                    token: adminToken,
                    body: {
                      name: newCatName,
                      icon: newCatIcon,
                      custom_icon_url: newCatCustomIcon,
                    },
                  });
                  setNewCatName('');
                  setNewCatCustomIcon('');
                  await loadOverview(adminToken);
                  onRefreshStore();
                }}
                className="h-10 px-4 rounded-xl bg-blue-600 text-white text-xs font-semibold shrink-0"
              >
                Add Category
              </button>
            </div>

            <div className="space-y-2 pt-2">
              {categories.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {c.custom_icon_url ? (
                      <img
                        src={c.custom_icon_url}
                        alt={c.name}
                        className="w-8 h-8 rounded-full object-cover border border-slate-200"
                      />
                    ) : (
                      <span className="w-8 h-8 rounded-full bg-white border border-slate-200 flex items-center justify-center text-[10px] font-bold text-slate-500">
                        {c.icon.slice(0, 3)}
                      </span>
                    )}
                    <span className="font-semibold truncate">{c.name}</span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <label className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-slate-700 hover:text-blue-600 cursor-pointer">
                      Icon
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          handleUpload(e.target.files?.[0], `cat_${c.id}`, async (url) => {
                            await apiFetch(`/api/admin/categories/${c.id}`, {
                              method: 'PATCH',
                              token: adminToken,
                              body: { custom_icon_url: url },
                            });
                            await loadOverview(adminToken);
                            onRefreshStore();
                          })
                        }
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/admin/categories/${c.id}`, {
                          method: 'DELETE',
                          token: adminToken,
                        });
                        await loadOverview(adminToken);
                        onRefreshStore();
                      }}
                      className="text-rose-600 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* WALLPAPER, BACKGROUND AUDIO, MULTI-CURRENCY & SETTINGS */}
      {section === 'settings' && settings && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-3xl border border-slate-200/80 p-5 space-y-3.5">
            <h3 className="font-display font-bold text-base text-slate-900">
              Multi-Currency, Wallpaper & Background Audio
            </h3>

            {/* Multi-Currency Controls */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Display Currency Mode
                </label>
                <select
                  value={settings.currency_mode || 'BOTH'}
                  onChange={(e) =>
                    setSettings((prev) =>
                      prev ? { ...prev, currency_mode: e.target.value as CurrencyMode } : prev
                    )
                  }
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 text-xs bg-white"
                >
                  <option value="BOTH">Both USD & PKR</option>
                  <option value="PKR">PKR Only (Rs)</option>
                  <option value="USD">USD Only ($)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  1 USD to PKR Rate
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={settings.usd_to_pkr_rate || '278.5'}
                  onChange={(e) =>
                    setSettings((prev) =>
                      prev ? { ...prev, usd_to_pkr_rate: e.target.value } : prev
                    )
                  }
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 text-xs font-mono"
                />
              </div>
            </div>

            {/* Storefront Background Wallpaper Upload */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
              <label className="block text-xs font-semibold text-slate-800">
                Storefront Background Wallpaper
              </label>
              <div className="flex gap-2">
                <label className="flex-1 h-10 px-3 rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-700 flex items-center justify-center gap-1.5 cursor-pointer hover:border-blue-500">
                  <Upload className="w-3.5 h-3.5 text-blue-600" />
                  {uploadingField === 'wall' ? 'Uploading...' : 'Upload Wallpaper from Gallery'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      handleUpload(e.target.files?.[0], 'wall', (url) =>
                        setSettings((prev) => (prev ? { ...prev, wallpaper_url: url } : prev))
                      )
                    }
                    className="hidden"
                  />
                </label>
                {settings.wallpaper_url && (
                  <button
                    type="button"
                    onClick={() =>
                      setSettings((prev) => (prev ? { ...prev, wallpaper_url: '' } : prev))
                    }
                    className="h-10 px-3 rounded-xl bg-rose-50 text-rose-600 text-xs font-semibold"
                  >
                    Clear
                  </button>
                )}
              </div>
              {settings.wallpaper_url && (
                <img
                  src={settings.wallpaper_url}
                  alt="Wallpaper preview"
                  className="h-20 w-full object-cover rounded-xl border border-slate-200"
                />
              )}
            </div>

            {/* Store Background Audio / Music Upload */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <Music className="w-3.5 h-3.5 text-blue-600" />
                Background Music / Audio Player
              </label>
              <input
                type="text"
                placeholder="Track Title"
                value={settings.audio_title || ''}
                onChange={(e) =>
                  setSettings((prev) =>
                    prev ? { ...prev, audio_title: e.target.value } : prev
                  )
                }
                className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white text-xs"
              />
              <div className="flex gap-2">
                <label className="flex-1 h-10 px-3 rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-700 flex items-center justify-center gap-1.5 cursor-pointer hover:border-blue-500">
                  <Upload className="w-3.5 h-3.5 text-blue-600" />
                  {uploadingField === 'audio' ? 'Uploading...' : 'Upload Audio from Gallery'}
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={(e) =>
                      handleUpload(e.target.files?.[0], 'audio', (url) =>
                        setSettings((prev) => (prev ? { ...prev, audio_url: url } : prev))
                      )
                    }
                    className="hidden"
                  />
                </label>
                {settings.audio_url && (
                  <button
                    type="button"
                    onClick={() =>
                      setSettings((prev) => (prev ? { ...prev, audio_url: '' } : prev))
                    }
                    className="h-10 px-3 rounded-xl bg-rose-50 text-rose-600 text-xs font-semibold"
                  >
                    Remove
                  </button>
                )}
              </div>
              {settings.audio_url && (
                <audio src={settings.audio_url} controls className="w-full h-9" />
              )}
            </div>

            {(
              [
                ['site_name', 'Store Brand Name (Clicking opens Admin)'],
                ['site_tagline', 'Header Tagline'],
                ['telegram_channel_url', 'Telegram Channel URL'],
                ['discord_channel_url', 'Discord Invite URL'],
                ['whatsapp_channel_url', 'WhatsApp Channel URL'],
              ] as [keyof SiteSettings, string][]
            ).map(([key, label]) => (
              <div key={key}>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {label}
                </label>
                <input
                  type="text"
                  value={settings[key] || ''}
                  onChange={(e) =>
                    setSettings((prev) => (prev ? { ...prev, [key]: e.target.value } : prev))
                  }
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 text-xs"
                />
              </div>
            ))}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Deposit Instructions (EasyPaisa, JazzCash, USDT)
              </label>
              <textarea
                rows={3}
                value={settings.deposit_instructions || ''}
                onChange={(e) =>
                  setSettings((prev) =>
                    prev ? { ...prev, deposit_instructions: e.target.value } : prev
                  )
                }
                className="w-full p-3 rounded-xl border border-slate-300 text-xs"
              />
            </div>
            <button
              type="button"
              onClick={async () => {
                await apiFetch('/api/admin/settings', {
                  method: 'PUT',
                  token: adminToken,
                  body: settings,
                });
                setFeedback('Visuals, currency, audio & store settings saved.');
                onRefreshStore();
              }}
              className="w-full h-11 rounded-xl bg-blue-600 text-white text-xs font-semibold"
            >
              Save All Settings
            </button>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200/80 p-5 space-y-3 h-fit">
            <h3 className="font-display font-bold text-base text-slate-900">
              Update Admin Passcode
            </h3>
            <input
              type="password"
              minLength={6}
              placeholder="New Admin Passcode (min 6 chars)"
              value={newAdminPass}
              onChange={(e) => setNewAdminPass(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-300 text-xs"
            />
            <button
              type="button"
              onClick={async () => {
                if (newAdminPass.length < 6) return;
                await apiFetch('/api/admin/change-password', {
                  method: 'POST',
                  token: adminToken,
                  body: { new_password: newAdminPass },
                });
                setNewAdminPass('');
                setFeedback('Admin passcode updated.');
              }}
              className="w-full h-10 rounded-xl bg-slate-900 text-white text-xs font-semibold"
            >
              Change Passcode
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
