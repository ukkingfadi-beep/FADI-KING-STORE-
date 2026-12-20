import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Bell,
  CheckCircle2,
  Clock,
  Edit3,
  Package,
  Plus,
  ShoppingBag,
  Trash2,
  Upload,
  XCircle,
  KeyRound,
  Unlock,
  CheckCheck,
  Store,
} from 'lucide-react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import netProbeImg from '../assets/images/tool_network_scanner_1796652854179.jpg';
import type {
  AppNotification,
  Category,
  MediaType,
  Product,
  PurchaseMode,
  PurchaseRecord,
  SiteSettings,
  UserProfile,
} from '../types';
import { db } from '../lib/firebase';
import {
  adminFetchProductDeliverable,
  managerDeleteProduct,
  managerSaveProduct,
  mapNotification,
  mapProduct,
  mapPurchaseRecord,
  markUserNotificationsRead,
  sortByCreatedDesc,
} from '../lib/firestoreStore';
import {
  formatPriceDisplay,
  formatTimeAgo,
  pkrToUsd,
  uploadMediaFile,
  usdToPkrNumber,
} from '../lib/api';
import { ResolvedImage, ResolvedVideo } from './ResolvedMedia';

type ManagerSection = 'tools' | 'sales' | 'notifications';

interface ToolManagerDashboardProps {
  user: UserProfile;
  categories: Category[];
  settings: SiteSettings;
  onBackToStore: () => void;
}

export const ToolManagerDashboard: React.FC<ToolManagerDashboardProps> = ({
  user,
  categories,
  settings,
  onBackToStore,
}) => {
  const [section, setSection] = useState<ManagerSection>('tools');
  const [myTools, setMyTools] = useState<Product[]>([]);
  const [mySales, setMySales] = useState<PurchaseRecord[]>([]);
  const [saleNotifs, setSaleNotifs] = useState<AppNotification[]>([]);
  const [loadingTools, setLoadingTools] = useState(true);
  const [loadingSales, setLoadingSales] = useState(true);

  // Tool editor state
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [prodTitle, setProdTitle] = useState('');
  const [prodImage, setProdImage] = useState<string>(netProbeImg);
  const [prodMediaType, setProdMediaType] = useState<MediaType>('image');
  const [prodMediaSize, setProdMediaSize] = useState<'cover' | 'contain'>('cover');
  const [prodMediaHeight, setProdMediaHeight] = useState<number>(210);
  const [prodPriceCurrency, setProdPriceCurrency] = useState<'PKR' | 'USD'>(
    settings.currency_mode === 'USD' ? 'USD' : 'PKR'
  );
  const [prodPrice, setProdPrice] = useState('1500');
  const [prodDeliveryUrl, setProdDeliveryUrl] = useState('');
  const [prodKeyTemplate, setProdKeyTemplate] = useState('FKMD-PRO-{RAND}');
  const [prodCategory, setProdCategory] = useState(categories[0]?.slug || 'security-tools');
  const [prodBadge, setProdBadge] = useState('NEW');
  const [prodTags, setProdTags] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodNotice, setProdNotice] = useState('');
  const [prodMode, setProdMode] = useState<PurchaseMode>('direct');
  const [prodPassword, setProdPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Strictly isolated listener: ONLY tools where addedBy.userId == user.id
  useEffect(() => {
    setLoadingTools(true);
    const q = query(
      collection(db, 'products'),
      where('addedBy.userId', '==', user.id),
      limit(100)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMyTools(sortByCreatedDesc(snap.docs.map((d) => mapProduct(d.id, d.data()))));
        setLoadingTools(false);
      },
      () => {
        setMyTools([]);
        setLoadingTools(false);
      }
    );
    return () => unsub();
  }, [user.id]);

  // Strictly isolated listener: ONLY sales where vendorId == user.id
  useEffect(() => {
    setLoadingSales(true);
    const q = query(
      collection(db, 'purchases'),
      where('vendorId', '==', user.id),
      limit(200)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMySales(sortByCreatedDesc(snap.docs.map((d) => mapPurchaseRecord(d.id, d.data()))));
        setLoadingSales(false);
      },
      () => {
        setMySales([]);
        setLoadingSales(false);
      }
    );
    return () => unsub();
  }, [user.id]);

  // Real-time sales notifications ONLY for this Tool Manager
  useEffect(() => {
    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', user.id),
      limit(100)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const salesOnly = snap.docs
          .map((d) => mapNotification(d.id, d.data()))
          .filter((n) => n.type === 'sale');
        setSaleNotifs(sortByCreatedDesc(salesOnly));
      },
      () => {
        setSaleNotifs([]);
      }
    );
    return () => unsub();
  }, [user.id]);

  const unreadSalesCount = useMemo(
    () => saleNotifs.filter((n) => !n.is_read).length,
    [saleNotifs]
  );

  const totalRevenueUsd = useMemo(
    () => mySales.reduce((acc, s) => acc + Number(s.price_paid || 0), 0),
    [mySales]
  );
  const totalRevenueDisplay = formatPriceDisplay(totalRevenueUsd, settings);

  const resetForm = () => {
    setEditingProduct(null);
    setProdTitle('');
    setProdImage(netProbeImg);
    setProdMediaType('image');
    setProdMediaSize('cover');
    setProdMediaHeight(210);
    setProdPrice(prodPriceCurrency === 'PKR' ? '1500' : '5.00');
    setProdDeliveryUrl('');
    setProdKeyTemplate('FKMD-PRO-{RAND}');
    setProdCategory(categories[0]?.slug || 'security-tools');
    setProdBadge('NEW');
    setProdTags('');
    setProdDesc('');
    setProdNotice('');
    setProdMode('direct');
    setProdPassword('');
    setErrorMsg('');
  };

  const startEdit = async (p: Product) => {
    setEditingProduct(p);
    setProdTitle(p.title);
    setProdImage(p.image_url || netProbeImg);
    setProdMediaType(p.media_type);
    setProdMediaSize(p.media_size);
    setProdMediaHeight(p.media_height || 210);
    if (prodPriceCurrency === 'PKR') {
      const pkr = p.price_pkr ?? usdToPkrNumber(p.price, settings.usd_to_pkr_rate);
      setProdPrice(String(pkr));
    } else {
      setProdPrice(String(p.price));
    }
    setProdCategory(p.category_slug);
    setProdBadge(p.badge);
    setProdTags(p.tags);
    setProdDesc(p.description);
    setProdNotice(p.notice_text);
    setProdMode(p.purchase_mode);
    setProdPassword('');
    setFeedback('');
    setErrorMsg('');
    const deliv = await adminFetchProductDeliverable(p.id);
    setProdDeliveryUrl(deliv.delivery_url);
    setProdKeyTemplate(deliv.license_key_template || 'FKMD-PRO-{RAND}');
  };

  const handleUploadMedia = async (file: File, kind: 'image' | 'video') => {
    setUploading(true);
    setErrorMsg('');
    setUploadProgress('Preparing media...');
    try {
      const uploaded = await uploadMediaFile(file, kind === 'video' ? 'products_vid' : 'products_img', {
        onProgress: (pct) => setUploadProgress(`Uploading ${pct}%...`),
      });
      setProdImage(uploaded.url);
      setProdMediaType(uploaded.kind === 'video' ? 'video' : 'image');
      setUploadProgress('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Media upload failed.');
      setUploadProgress('');
    } finally {
      setUploading(false);
    }
  };

  const handleSaveTool = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setFeedback('');
    if (!prodTitle.trim()) {
      setErrorMsg('Tool title is required.');
      return;
    }
    if (!prodDesc.trim()) {
      setErrorMsg('Please enter a short tool description.');
      return;
    }
    if (!prodDeliveryUrl.trim()) {
      setErrorMsg('Please enter the download / delivery URL buyers unlock after purchase.');
      return;
    }
    const rawPrice = Number(prodPrice);
    if (!Number.isFinite(rawPrice) || rawPrice < 0) {
      setErrorMsg('Please enter a valid price.');
      return;
    }
    if (prodMode === 'password' && !editingProduct && !prodPassword.trim()) {
      setErrorMsg('Please set an access passcode for key-protected mode.');
      return;
    }

    const priceUsd =
      prodPriceCurrency === 'PKR'
        ? pkrToUsd(rawPrice, settings.usd_to_pkr_rate)
        : Number(rawPrice.toFixed(4));
    const pricePkr =
      prodPriceCurrency === 'PKR'
        ? Math.round(rawPrice)
        : usdToPkrNumber(rawPrice, settings.usd_to_pkr_rate);

    setSaving(true);
    try {
      const res = await managerSaveProduct({
        manager: user,
        requireApproval: Boolean(settings.require_tool_approval),
        editingProduct,
        title: prodTitle,
        mediaUrl: prodImage,
        mediaType: prodMediaType,
        mediaSize: prodMediaSize,
        mediaHeight: prodMediaHeight,
        price: priceUsd,
        pricePkr,
        deliveryUrl: prodDeliveryUrl,
        licenseKeyTemplate: prodKeyTemplate,
        categorySlug: prodCategory,
        badge: prodBadge,
        tags: prodTags,
        description: prodDesc,
        noticeText: prodNotice,
        purchaseMode: prodMode,
        accessPassword: prodPassword,
      });

      setFeedback(
        editingProduct
          ? 'Your tool has been updated.'
          : res.approvalStatus === 'pending'
          ? 'Tool submitted! It is now Pending Review until the Owner approves it.'
          : 'Your new tool is now live on the storefront.'
      );
      resetForm();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save tool.');
    } finally {
      setSaving(false);
    }
  };

  const handleMarkSalesRead = async () => {
    await markUserNotificationsRead(saleNotifs, user.id);
  };

  const tabs: { id: ManagerSection; label: string; icon: React.ElementType; count?: number }[] = [
    { id: 'tools', label: 'My Tools', icon: Package, count: myTools.length },
    { id: 'sales', label: 'My Sales', icon: ShoppingBag, count: mySales.length },
    {
      id: 'notifications',
      label: 'Sales Notifications',
      icon: Bell,
      count: unreadSalesCount || undefined,
    },
  ];

  const inputCls =
    'w-full h-10 px-3 rounded-xl fk-well-3d text-slate-900 dark:text-amber-50 placeholder:text-slate-400 dark:placeholder:text-purple-200/45 text-xs outline-none focus:border-amber-400 dark:focus:border-amber-300/70 transition-colors';

  const statusBadge = (status?: Product['approval_status']) => {
    if (status === 'pending') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
          <Clock className="w-2.5 h-2.5" />
          Pending Review
        </span>
      );
    }
    if (status === 'rejected') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/50 text-rose-700 dark:text-rose-300 text-[10px] font-bold">
          <XCircle className="w-2.5 h-2.5" />
          Rejected
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
        <CheckCircle2 className="w-2.5 h-2.5" />
        Live
      </span>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-5"
    >
      {/* Top Restricted Vendor Header */}
      <div className="fk-card-gold-3d rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 w-56 h-56 rounded-full bg-purple-600/25 blur-3xl"
        />
        <div className="relative z-10">
          <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300 text-xs font-bold uppercase tracking-wider">
            <Store className="w-4 h-4 text-purple-500 dark:text-purple-300" />
            Tool Manager Dashboard
          </div>
          <h2 className="font-luxury fk-gold-text font-extrabold text-xl sm:text-2xl mt-0.5 tracking-wide">
            {user.username || 'Vendor'} · My Isolated Workspace
          </h2>
          <p className="text-[11px] text-slate-600 dark:text-[#CFC6E6]/80 mt-0.5 font-mono">
            {user.email}
          </p>
        </div>
        <button
          type="button"
          onClick={onBackToStore}
          className="relative z-10 h-10 px-4 rounded-xl fk-pill-dark-3d text-xs font-bold text-slate-800 dark:text-[#F5EFE0] flex items-center gap-1.5 self-start sm:self-center active:scale-95 transition-transform"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Store
        </button>
      </div>

      {/* Quick Isolated Stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="fk-card-3d rounded-2xl p-3.5 text-center">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            My Tools
          </div>
          <div className="font-mono font-extrabold text-xl text-slate-900 dark:text-white mt-0.5 tabular-nums">
            {myTools.length}
          </div>
        </div>
        <div className="fk-card-3d rounded-2xl p-3.5 text-center">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            My Sales
          </div>
          <div className="font-mono font-extrabold text-xl text-purple-700 dark:text-purple-300 mt-0.5 tabular-nums">
            {mySales.length}
          </div>
        </div>
        <div className="fk-card-3d rounded-2xl p-3.5 text-center">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Revenue
          </div>
          <div className="font-mono font-extrabold text-base sm:text-xl fk-gold-text mt-0.5 tabular-nums truncate">
            {totalRevenueDisplay.primary}
          </div>
        </div>
      </div>

      {/* Restricted Navigation (ONLY 3 TABS) */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = section === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setSection(t.id);
                if (t.id === 'notifications' && unreadSalesCount > 0) {
                  void handleMarkSalesRead();
                }
              }}
              className={`h-10 px-4 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-all active:scale-95 ${
                active
                  ? 'fk-btn-gold-3d'
                  : 'fk-pill-dark-3d text-slate-700 dark:text-[#E7DCF7] hover:border-amber-300/60'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
              {typeof t.count === 'number' && t.count > 0 && (
                <span className="px-1.5 py-0.5 rounded-full fk-pill-gold-badge text-[10px] font-extrabold tabular-nums">
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {feedback && (
        <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/50 text-emerald-700 dark:text-emerald-300 px-4 py-2.5 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-400/50 text-rose-700 dark:text-rose-300 px-4 py-2.5 text-xs font-semibold flex items-center gap-2">
          <XCircle className="w-4 h-4 shrink-0" />
          {errorMsg}
        </div>
      )}

      {/* TAB 1: MY TOOLS */}
      {section === 'tools' && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          <form onSubmit={handleSaveTool} className="lg:col-span-2 fk-card-3d rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-sm text-slate-900 dark:text-[#F8E2A3]">
                {editingProduct ? 'Edit My Tool' : 'Add New Tool'}
              </h3>
              {editingProduct && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-[11px] font-bold text-rose-500 hover:underline"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            {settings.require_tool_approval && !editingProduct && (
              <div className="rounded-xl bg-amber-500/15 border border-amber-400/40 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-200 font-medium">
                Approval Mode is ON: New tools start as <strong>Pending Review</strong> and go live after Owner approval.
              </div>
            )}

            <input
              type="text"
              placeholder="Tool Name (e.g. Apex Recon Kit)"
              value={prodTitle}
              onChange={(e) => setProdTitle(e.target.value)}
              className={inputCls}
            />

            <div className="flex items-center gap-2">
              <label className="flex-1 h-9 px-3 rounded-xl fk-pill-dark-3d text-[11px] font-bold text-slate-700 dark:text-amber-200 flex items-center justify-center gap-1.5 cursor-pointer hover:border-amber-300/60">
                <Upload className="w-3.5 h-3.5" />
                {uploading ? uploadProgress || 'Uploading...' : 'Upload Photo'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUploadMedia(f, 'image');
                  }}
                />
              </label>
              <label className="flex-1 h-9 px-3 rounded-xl fk-pill-dark-3d text-[11px] font-bold text-slate-700 dark:text-purple-200 flex items-center justify-center gap-1.5 cursor-pointer hover:border-purple-400/60">
                <Upload className="w-3.5 h-3.5" />
                Upload Video
                <input
                  type="file"
                  accept="video/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUploadMedia(f, 'video');
                  }}
                />
              </label>
            </div>

            {prodImage && (
              <div className="relative rounded-2xl overflow-hidden border border-amber-300/25 bg-[radial-gradient(circle_at_center,_rgba(168,85,247,0.26)_0%,_rgba(88,28,135,0.14)_45%,_rgba(11,6,24,0.92)_82%)] aspect-[4/3] max-h-44 mx-auto w-full flex flex-col items-center justify-center p-3">
                {prodMediaType === 'video' ? (
                  <ResolvedVideo src={prodImage} muted controls className="w-full h-full rounded-xl object-cover" />
                ) : (
                  <div className="w-24 h-24 sm:w-28 sm:h-28 aspect-square shrink-0 rounded-full p-[2.5px] bg-gradient-to-br from-[#FFF3CA] via-[#D8A43F] to-[#6E4911] shadow-[0_10px_24px_rgba(0,0,0,0.75)]">
                    <div className="w-full h-full rounded-full overflow-hidden bg-[#0B0618]">
                      <ResolvedImage
                        src={prodImage}
                        alt="Tool preview"
                        className="w-full h-full object-cover object-center"
                      />
                    </div>
                  </div>
                )}
                <span className="absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-0.5 rounded-full bg-black/70 border border-amber-300/35 text-[9.5px] font-bold text-amber-200">
                  {prodMediaType === 'video'
                    ? 'Uniform Card Video (4:3)'
                    : 'Auto-Cropped Circle (1:1)'}
                </span>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <input
                  type="number"
                  step={prodPriceCurrency === 'PKR' ? '1' : '0.01'}
                  min="0"
                  placeholder={prodPriceCurrency === 'PKR' ? 'Price (PKR)' : 'Price (USD)'}
                  value={prodPrice}
                  onChange={(e) => setProdPrice(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div className="inline-flex rounded-xl fk-well-3d p-0.5 text-[10px] font-bold">
                {(['PKR', 'USD'] as const).map((curr) => (
                  <button
                    key={curr}
                    type="button"
                    onClick={() => setProdPriceCurrency(curr)}
                    className={`flex-1 rounded-lg ${
                      prodPriceCurrency === curr ? 'fk-pill-violet-active' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {curr}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={prodCategory}
                onChange={(e) => setProdCategory(e.target.value)}
                className={inputCls}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.name}
                  </option>
                ))}
                {categories.length === 0 && <option value="security-tools">Security</option>}
              </select>
              <input
                type="text"
                placeholder="Badge (NEW, VIP)"
                value={prodBadge}
                onChange={(e) => setProdBadge(e.target.value)}
                className={inputCls}
              />
            </div>

            <input
              type="text"
              placeholder="Tags (comma separated)"
              value={prodTags}
              onChange={(e) => setProdTags(e.target.value)}
              className={inputCls}
            />

            <textarea
              rows={2}
              placeholder="Short description..."
              value={prodDesc}
              onChange={(e) => setProdDesc(e.target.value)}
              className="w-full p-3 rounded-xl fk-well-3d text-slate-900 dark:text-amber-50 placeholder:text-slate-400 dark:placeholder:text-purple-200/45 text-xs outline-none focus:border-amber-400"
            />

            <input
              type="text"
              placeholder="Protected Download / Delivery URL (unlocked on purchase)"
              value={prodDeliveryUrl}
              onChange={(e) => setProdDeliveryUrl(e.target.value)}
              className={inputCls}
            />

            <input
              type="text"
              placeholder="Notice shown inside My Purchases (optional)"
              value={prodNotice}
              onChange={(e) => setProdNotice(e.target.value)}
              className={inputCls}
            />

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setProdMode('direct')}
                className={`h-9 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
                  prodMode === 'direct' ? 'fk-pill-violet-active' : 'fk-pill-dark-3d text-slate-600 dark:text-slate-300'
                }`}
              >
                <Unlock className="w-3.5 h-3.5" />
                Direct Buy
              </button>
              <button
                type="button"
                onClick={() => setProdMode('password')}
                className={`h-9 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
                  prodMode === 'password' ? 'fk-pill-violet-active' : 'fk-pill-dark-3d text-slate-600 dark:text-slate-300'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                Key Lock
              </button>
            </div>

            {prodMode === 'password' && (
              <input
                type="text"
                placeholder={editingProduct ? 'New access passcode (leave blank to keep)' : 'Required access passcode'}
                value={prodPassword}
                onChange={(e) => setProdPassword(e.target.value)}
                className={inputCls}
              />
            )}

            <button
              type="submit"
              disabled={saving || uploading}
              className="w-full h-11 rounded-xl fk-btn-gold-3d text-xs font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              {saving ? 'Saving...' : editingProduct ? 'Update My Tool' : 'Publish My Tool'}
            </button>
          </form>

          {/* My Tools List */}
          <div className="lg:col-span-3 space-y-3">
            {loadingTools ? (
              <div className="fk-card-3d rounded-2xl p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                Loading your tools...
              </div>
            ) : myTools.length === 0 ? (
              <div className="fk-card-3d rounded-2xl p-8 text-center space-y-2">
                <Package className="w-8 h-8 mx-auto text-amber-400/70" />
                <p className="font-bold text-sm text-slate-900 dark:text-white">
                  No tools added yet
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Add your first tool on the left. Only you and the Owner can manage your listings.
                </p>
              </div>
            ) : (
              myTools.map((p) => {
                const pd = formatPriceDisplay(p.price, settings, p.price_pkr);
                return (
                  <div
                    key={p.id}
                    className="fk-card-3d rounded-2xl p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {p.media_type === 'video' ? (
                        <ResolvedVideo
                          src={p.image_url}
                          muted
                          preload="metadata"
                          className="w-12 h-12 aspect-square rounded-full object-cover bg-slate-900 border border-amber-300/40 shrink-0"
                        />
                      ) : (
                        <ResolvedImage
                          src={p.image_url}
                          alt={p.title}
                          className="w-12 h-12 aspect-square rounded-full object-cover object-center bg-[#0B0618] border border-amber-300/50 shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-display font-bold text-sm text-slate-900 dark:text-white truncate">
                            {p.title}
                          </span>
                          {statusBadge(p.approval_status)}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5">
                          <span className="font-mono font-bold text-amber-600 dark:text-[#F4CE74] tabular-nums">
                            {pd.primary}
                          </span>
                          <span>·</span>
                          <span>{p.sales_count} sold</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void startEdit(p)}
                        className="p-2 rounded-xl border border-slate-200 dark:border-amber-300/25 text-slate-600 dark:text-amber-200 hover:border-amber-300"
                        title="Edit Tool"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await managerDeleteProduct(p, user);
                          setFeedback(`Deleted "${p.title}".`);
                          if (editingProduct?.id === p.id) resetForm();
                        }}
                        className="p-2 rounded-xl border border-slate-200 dark:border-rose-400/25 text-slate-600 dark:text-rose-300 hover:bg-rose-500/15"
                        title="Delete Tool"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 2: MY SALES */}
      {section === 'sales' && (
        <div className="space-y-3">
          {loadingSales ? (
            <div className="fk-card-3d rounded-2xl p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              Loading your sales...
            </div>
          ) : mySales.length === 0 ? (
            <div className="fk-card-3d rounded-2xl p-8 text-center space-y-2">
              <ShoppingBag className="w-8 h-8 mx-auto text-purple-400/70" />
              <p className="font-bold text-sm text-slate-900 dark:text-white">No sales yet</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Whenever a customer buys one of your tools, it will appear here in real time.
              </p>
            </div>
          ) : (
            mySales.map((s) => {
              const price = formatPriceDisplay(s.price_paid, settings);
              return (
                <div
                  key={s.id}
                  className="fk-card-3d rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="font-display font-bold text-sm text-slate-900 dark:text-white truncate">
                      {s.product_title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-300 flex flex-wrap items-center gap-2">
                      <span>
                        Buyer: <strong className="text-slate-800 dark:text-amber-100">{s.buyer_name || 'Customer'}</strong>
                      </span>
                      {s.buyer_email && <span className="font-mono text-[11px]">({s.buyer_email})</span>}
                      <span>·</span>
                      <span className="font-mono text-[10px] text-slate-400">ID: {s.id.slice(0, 14)}</span>
                    </div>
                  </div>
                  <div className="text-left sm:text-right shrink-0">
                    <div className="font-mono font-extrabold text-sm text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {price.primary}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {formatTimeAgo(s.created_at)}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 3: SALES NOTIFICATIONS */}
      {section === 'notifications' && (
        <div className="space-y-3">
          {saleNotifs.length > 0 && unreadSalesCount > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => void handleMarkSalesRead()}
                className="h-8 px-3 rounded-xl fk-pill-dark-3d text-xs font-bold text-amber-700 dark:text-amber-300 inline-flex items-center gap-1.5"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Mark all read
              </button>
            </div>
          )}

          {saleNotifs.length === 0 ? (
            <div className="fk-card-3d rounded-2xl p-8 text-center space-y-2">
              <Bell className="w-8 h-8 mx-auto text-amber-400/70" />
              <p className="font-bold text-sm text-slate-900 dark:text-white">
                No sales notifications yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Instant alerts will fire here every time one of your tools is purchased.
              </p>
            </div>
          ) : (
            saleNotifs.map((n) => (
              <div
                key={n.id}
                className={`rounded-2xl p-4 flex items-start justify-between gap-3 border ${
                  n.is_read
                    ? 'fk-card-3d border-slate-200 dark:border-amber-300/15'
                    : 'fk-card-gold-3d border-amber-400/60'
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-slate-900 dark:text-[#F8E2A3]">
                      {n.title}
                    </span>
                    {!n.is_read && (
                      <span className="px-1.5 py-0.5 rounded-full fk-pill-gold-badge text-[9px] font-extrabold uppercase">
                        New
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-200 leading-relaxed">
                    {n.body}
                  </p>
                </div>
                <span className="text-[11px] text-slate-400 dark:text-amber-200/70 shrink-0">
                  {formatTimeAgo(n.created_at)}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </motion.div>
  );
};
