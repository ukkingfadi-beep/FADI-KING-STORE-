import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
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
  Bell,
  Image as ImageIcon,
  ArrowLeft,
  MessageSquareOff,
  MessageSquare,
  Music,
  Sparkles,
  LogIn,
  Timer,
  Video,
  Maximize2,
  Minimize2,
  BellRing,
  Send,
  Smartphone,
  Crown,
  PackageCheck,
  Search,
  Headphones,
  X,
  Wand2,
  Mic,
  Square,
  BarChart3,
  Activity,
  Globe,
  Link2,
  RefreshCw,
  Scale,
  ExternalLink,
  Share2,
  Copy,
  Check,
  Eye,
  Clock,
  Store,
  ClipboardList,
  UserCog,
  UserX,
  EyeOff,
} from 'lucide-react';
import heroBannerImg from '../assets/images/hero_toolkit_banner_1796652854962.jpg';
import netProbeImg from '../assets/images/tool_network_scanner_1796652854179.jpg';
import type {
  AdminActivityLog,
  AdminStats,
  Announcement,
  AppNotification,
  BanAppeal,
  Banner,
  Category,
  ChannelPost,
  CurrencyMode,
  DepositRequest,
  IconFit,
  IconShape,
  MediaType,
  Product,
  PurchaseMode,
  PurchaseRecord,
  SiteAnalyticsSummary,
  SiteSettings,
  ToolManagerRecord,
  UserProfile,
} from '../types';
import {
  formatMoney,
  formatPkr,
  formatPriceDisplay,
  formatTimeAgo,
  isValidOwnerContactNumber,
  pkrToUsd,
  uploadMediaFile,
  usdToPkrNumber,
} from '../lib/api';
import { AdminDepositsPipeline } from './AdminDepositsPipeline';
import { removeImageBackground } from '../lib/bgRemove';
import {
  adminAddAnnouncement,
  adminAddBanner,
  adminAddCategory,
  adminAddChannelPost,
  adminAdjustUserDoc,
  adminBroadcastNotification,
  adminCountPushDevices,
  adminDeleteAnnouncement,
  adminDeleteBanner,
  adminDeleteCategory,
  adminDeleteChannelPost,
  adminDeleteNotification,
  adminDeleteProduct,
  adminDismissElevatedAccess,
  adminFetchActivityLogs,
  adminFetchAdminIds,
  adminFetchAnalyticsSummaryFromFirestore,
  adminFetchAllBanAppeals,
  adminFetchAllDeposits,
  adminFetchAllNotifications,
  adminFetchAllUsers,
  adminFetchProductDeliverable,
  adminFetchStatsAndAllPurchases,
  adminFetchToolManagers,
  adminGrantRole,
  adminPromoteToolManager,
  adminReviewBanAppeal,
  adminSaveProduct,
  adminSaveStoreSettings,
  adminSetProductApprovalStatus,
  adminUpdateBanner,
  adminUpdateBannerHeight,
  adminUpdateCategoryIcon,
  adminUpdateCategoryStyle,
  adminUpdateNotification,
  BOOTSTRAPPED_ADMIN_EMAIL,
  initializeStarterCatalogOnce,
  isBootstrappedAdminEmail,
  isOwnerEmail,
  writeAdminActivityLog,
} from '../lib/firestoreStore';
import { auth, uploadBrandPreviewToFirebaseStorage } from '../lib/firebase';
import {
  fetchPushServerStatus,
  getNotificationPermissionState,
  registerPushDevice,
  sendPushNotificationViaServer,
  triggerLocalOSPushNotification,
} from '../lib/fcm';
import { ResolvedAudio, ResolvedImage, ResolvedVideo } from './ResolvedMedia';

interface AdminPanelProps {
  user: UserProfile | null;
  isAdmin: boolean;
  products: Product[];
  categories: Category[];
  banners: Banner[];
  announcements: Announcement[];
  channelPosts: ChannelPost[];
  settings: SiteSettings;
  requestedSection?: AdminSection | null;
  onSectionConsumed?: () => void;
  onOpenAuth: () => void;
  onBackToStore: () => void;
  onUsersLoaded: (users: UserProfile[]) => void;
}

export type AdminSection =
  | 'overview'
  | 'analytics'
  | 'appeals'
  | 'deposits'
  | 'products'
  | 'vendor_sales'
  | 'activity_logs'
  | 'users'
  | 'channel'
  | 'banners'
  | 'promo_banner'
  | 'link_preview'
  | 'settings';

export const AdminPanel: React.FC<AdminPanelProps> = ({
  user,
  isAdmin,
  products,
  categories,
  banners,
  announcements,
  channelPosts,
  settings: liveSettings,
  requestedSection,
  onSectionConsumed,
  onOpenAuth,
  onBackToStore,
  onUsersLoaded,
}) => {
  const [section, setSection] = useState<AdminSection>('overview');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [deposits, setDeposits] = useState<DepositRequest[]>([]);
  const [draftSettings, setDraftSettings] = useState<SiteSettings>(liveSettings);

  const [creditAmounts, setCreditAmounts] = useState<Record<string, string>>({});
  const [depNotes, setDepNotes] = useState<Record<string, string>>({});
  const [walletDeltas, setWalletDeltas] = useState<Record<string, string>>({});
  const [adminInputCurrency, setAdminInputCurrency] = useState<'PKR' | 'USD'>(() =>
    liveSettings.currency_mode === 'USD' ? 'USD' : 'PKR'
  );

  // Product editor state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [prodTitle, setProdTitle] = useState('');
  const [prodImage, setProdImage] = useState<string>(netProbeImg);
  const [prodMediaType, setProdMediaType] = useState<MediaType>('image');
  const [prodMediaSize, setProdMediaSize] = useState<'cover' | 'contain'>('cover');
  const [prodMediaHeight, setProdMediaHeight] = useState<number>(210);
  const [prodPriceCurrency, setProdPriceCurrency] = useState<'PKR' | 'USD'>('PKR');
  const [prodPrice, setProdPrice] = useState('1500');
  const [prodDeliveryUrl, setProdDeliveryUrl] = useState('');
  const [prodKeyTemplate, setProdKeyTemplate] = useState('FKMD-PRO-{RAND}');
  const [prodCategory, setProdCategory] = useState('security-tools');
  const [prodBadge, setProdBadge] = useState('NEW');
  const [prodTags, setProdTags] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodNotice, setProdNotice] = useState('');
  const [prodMode, setProdMode] = useState<PurchaseMode>('direct');
  const [prodPassword, setProdPassword] = useState('');
  const [prodMsg, setProdMsg] = useState('');
  const [autoRemoveBg, setAutoRemoveBg] = useState(true);
  const [removingBg, setRemovingBg] = useState(false);
  const [uploadingField, setUploadingField] = useState('');
  const [uploadProgress, setUploadProgress] = useState('');
  const [uploadError, setUploadError] = useState('');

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
  const [bcType, setBcType] = useState<'system' | 'release' | 'deposit' | 'purchase' | 'sale'>('system');
  const [bcAudioUrl, setBcAudioUrl] = useState('');
  const [editingNotifId, setEditingNotifId] = useState<string | null>(null);
  const [adminNotifications, setAdminNotifications] = useState<AppNotification[]>([]);
  const [bcRecording, setBcRecording] = useState(false);
  const bcMediaRecorderRef = useRef<MediaRecorder | null>(null);
  const bcAudioChunksRef = useRef<Blob[]>([]);

  // Banner / Category state
  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);
  const [banKicker, setBanKicker] = useState('FEATURED TOOLKIT');
  const [banTitle, setBanTitle] = useState('');
  const [banHighlight, setBanHighlight] = useState('INSTANT UNLOCK');
  const [banSubtitle, setBanSubtitle] = useState('');
  const [banCta, setBanCta] = useState('BUY NOW');
  const [banTarget, setBanTarget] = useState<'catalog' | 'channel' | 'wallet' | 'chat' | 'product'>('product');
  const [banProductId, setBanProductId] = useState('');
  const [banPlacement, setBanPlacement] = useState<'hero' | 'secondary'>('hero');
  const [banImage, setBanImage] = useState<string>(heroBannerImg);
  const [banMediaType, setBanMediaType] = useState<MediaType>('image');
  const [banHeight, setBanHeight] = useState(265);

  const [newCatName, setNewCatName] = useState('');
  const [newCatIcon, setNewCatIcon] = useState('Shield');
  const [newCatCustomIcon, setNewCatCustomIcon] = useState('');
  const [newCatShape, setNewCatShape] = useState<IconShape>('circle');
  const [newCatFit, setNewCatFit] = useState<IconFit>('cover');

  const [allPurchases, setAllPurchases] = useState<PurchaseRecord[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [inspectingUser, setInspectingUser] = useState<UserProfile | null>(null);

  // Analytics & Ban Appeals state
  const [analytics, setAnalytics] = useState<SiteAnalyticsSummary | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState('');
  const [banAppeals, setBanAppeals] = useState<BanAppeal[]>([]);
  const [appealNotes, setAppealNotes] = useState<Record<string, string>>({});
  const [reviewingAppealId, setReviewingAppealId] = useState<string | null>(null);

  // Link Preview & Store Logo Settings state
  const [pendingBrandFile, setPendingBrandFile] = useState<File | null>(null);
  const [pendingBrandObjectUrl, setPendingBrandObjectUrl] = useState<string>('');
  const [brandSyncToLogo, setBrandSyncToLogo] = useState(true);
  const [brandSaving, setBrandSaving] = useState(false);
  const [brandSaveProgress, setBrandSaveProgress] = useState('');
  const [brandSaveError, setBrandSaveError] = useState('');
  const [brandCopied, setBrandCopied] = useState(false);
  const [shareLinkCopied, setShareLinkCopied] = useState(false);

  // Bottom Offer Banner (promo_banner) editor state
  const [promoBannerSaving, setPromoBannerSaving] = useState(false);
  const [promoBannerUploading, setPromoBannerUploading] = useState<'left' | 'right' | null>(null);
  const [promoBannerError, setPromoBannerError] = useState('');

  const [feedback, setFeedback] = useState('');
  const [seeding, setSeeding] = useState(false);
  const [notifyUsersOnPublish, setNotifyUsersOnPublish] = useState(true);
  const [sendingBroadcast, setSendingBroadcast] = useState(false);
  const [adminPushPerm, setAdminPushPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    getNotificationPermissionState()
  );
  const [pushDevicesCount, setPushDevicesCount] = useState<{ total: number; admins: number }>({
    total: 0,
    admins: 0,
  });
  const [pushServerStatus, setPushServerStatus] = useState<{
    fcmServerConfigured: boolean;
    fcmVapidConfigured: boolean;
  }>({ fcmServerConfigured: false, fcmVapidConfigured: false });
  const [toolManagers, setToolManagers] = useState<ToolManagerRecord[]>([]);
  const [delegatedAdminIds, setDelegatedAdminIds] = useState<string[]>([]);
  const [dismissingUserId, setDismissingUserId] = useState<string | null>(null);
  const [activityLogs, setActivityLogs] = useState<AdminActivityLog[]>([]);
  const [productListFilter, setProductListFilter] = useState<'all' | 'pending' | 'managers'>('all');

  useEffect(() => {
    setDraftSettings(liveSettings);
  }, [liveSettings]);

  useEffect(() => {
    return () => {
      if (pendingBrandObjectUrl) {
        URL.revokeObjectURL(pendingBrandObjectUrl);
      }
    };
  }, [pendingBrandObjectUrl]);

  useEffect(() => {
    if (requestedSection) {
      setSection(requestedSection);
      onSectionConsumed?.();
    }
  }, [requestedSection, onSectionConsumed]);

  const loadAnalyticsSummary = useCallback(async () => {
    if (!isAdmin) return;
    setAnalyticsLoading(true);
    setAnalyticsError('');
    try {
      const token = await auth.currentUser?.getIdToken().catch(() => '');
      const [apiResult, firestoreResult] = await Promise.allSettled([
        token
          ? fetch('/api/analytics/summary', {
              headers: { Authorization: `Bearer ${token}` },
            }).then(async (res) => {
              if (!res.ok) {
                throw new Error(`HTTP ${res.status}`);
              }
              return (await res.json()) as SiteAnalyticsSummary;
            })
          : Promise.reject(new Error('No token')),
        adminFetchAnalyticsSummaryFromFirestore(1),
      ]);

      const apiData = apiResult.status === 'fulfilled' ? apiResult.value : null;
      const fsData = firestoreResult.status === 'fulfilled' ? firestoreResult.value : null;

      if (apiData && fsData) {
        const mergedRefs = new Map<string, SiteAnalyticsSummary['referrals'][number]>();
        for (const r of fsData.referrals) {
          mergedRefs.set(r.source_key, { ...r });
        }
        for (const r of apiData.referrals) {
          const existing = mergedRefs.get(r.source_key);
          if (!existing) {
            mergedRefs.set(r.source_key, { ...r });
          } else {
            existing.visit_count = Math.max(existing.visit_count, r.visit_count);
            existing.unique_visitors = Math.max(existing.unique_visitors, r.unique_visitors);
            if (!existing.sample_url && r.sample_url) existing.sample_url = r.sample_url;
            if (r.last_visit_at > existing.last_visit_at) existing.last_visit_at = r.last_visit_at;
          }
        }
        setAnalytics({
          totalVisitors: Math.max(apiData.totalVisitors, fsData.totalVisitors),
          totalVisits: Math.max(apiData.totalVisits, fsData.totalVisits),
          todayVisitors: Math.max(apiData.todayVisitors, fsData.todayVisitors),
          activeUsers: Math.max(apiData.activeUsers, fsData.activeUsers, 1),
          referrals: Array.from(mergedRefs.values())
            .sort((a, b) => b.unique_visitors - a.unique_visitors || b.visit_count - a.visit_count)
            .slice(0, 50),
          updatedAt: apiData.updatedAt || fsData.updatedAt,
        });
      } else if (apiData) {
        setAnalytics(apiData);
      } else if (fsData) {
        setAnalytics(fsData);
      } else {
        throw new Error('Could not fetch live analytics.');
      }
    } catch (err) {
      setAnalyticsError(err instanceof Error ? err.message : 'Could not fetch live analytics.');
    } finally {
      setAnalyticsLoading(false);
    }
  }, [isAdmin]);

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) return;
    const [
      fetchedUsers,
      fetchedDeposits,
      purchaseStats,
      deviceCounts,
      serverPush,
      fetchedNotifs,
      fetchedAppeals,
      fetchedManagers,
      fetchedAdminIds,
      fetchedLogs,
    ] = await Promise.all([
      adminFetchAllUsers(),
      adminFetchAllDeposits(),
      adminFetchStatsAndAllPurchases(),
      adminCountPushDevices(),
      fetchPushServerStatus(),
      adminFetchAllNotifications().catch(() => [] as AppNotification[]),
      adminFetchAllBanAppeals().catch(() => [] as BanAppeal[]),
      adminFetchToolManagers().catch(() => [] as ToolManagerRecord[]),
      adminFetchAdminIds().catch(() => [] as string[]),
      adminFetchActivityLogs().catch(() => [] as AdminActivityLog[]),
    ]);
    setUsers(fetchedUsers);
    onUsersLoaded(fetchedUsers);
    setDeposits(fetchedDeposits);
    setAllPurchases(purchaseStats.purchases);
    setPushDevicesCount(deviceCounts);
    setPushServerStatus(serverPush);
    setAdminNotifications(fetchedNotifs);
    setBanAppeals(fetchedAppeals);
    setToolManagers(fetchedManagers);
    setDelegatedAdminIds(fetchedAdminIds);
    setActivityLogs(fetchedLogs);

    const defaults: Record<string, string> = {};
    for (const d of fetchedDeposits) {
      defaults[d.id] =
        adminInputCurrency === 'PKR'
          ? String(usdToPkrNumber(d.amount_submitted, liveSettings.usd_to_pkr_rate))
          : String(d.amount_submitted);
    }
    setCreditAmounts(defaults);

    setStats({
      total_users: fetchedUsers.length,
      total_products: products.length,
      total_purchases: purchaseStats.totalPurchases,
      total_revenue: purchaseStats.totalRevenue,
      pending_deposits: fetchedDeposits.filter((d) => d.status === 'pending').length,
      online_clients: Math.max(1, fetchedUsers.length),
    });
  }, [isAdmin, products.length, onUsersLoaded, adminInputCurrency, liveSettings.usd_to_pkr_rate]);

  useEffect(() => {
    if (isAdmin && user) {
      loadAdminData().catch(() => {});
    }
  }, [isAdmin, user, loadAdminData]);

  useEffect(() => {
    if (!isAdmin || !user || section !== 'analytics') return;
    loadAnalyticsSummary().catch(() => {});
    const timer = window.setInterval(() => {
      loadAnalyticsSummary().catch(() => {});
    }, 30000);
    return () => window.clearInterval(timer);
  }, [isAdmin, user, section, loadAnalyticsSummary]);

  // Hidden Admin Gate (Requires verified Admin Google account)
  if (!user || !isAdmin) {
    return (
      <div className="max-w-md mx-auto fk-modal-3d rounded-3xl p-6 sm:p-8 space-y-5">
        <div className="flex items-center justify-between">
          <div className="w-12 h-12 rounded-2xl fk-vip-orb text-amber-100 flex items-center justify-center">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <button
            type="button"
            onClick={onBackToStore}
            className="text-xs font-semibold text-slate-600 dark:text-amber-200/80 hover:text-slate-900 dark:hover:text-amber-100 flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Store
          </button>
        </div>

        <div>
          <h2 className="font-luxury fk-gold-text font-extrabold text-xl tracking-wide uppercase">
            Admin Console Access
          </h2>
          <p className="text-xs text-slate-600 dark:text-purple-200/75 mt-1.5 leading-relaxed">
            {user
              ? `Signed in as ${user.email}. Admin privileges are restricted to verified owner accounts (${BOOTSTRAPPED_ADMIN_EMAIL} or authorized admins).`
              : 'Sign in with your authorized Admin Google email to manage products, deposits, media, currencies, and user email blocks.'}
          </p>
        </div>

        {!user ? (
          <button
            type="button"
            onClick={onOpenAuth}
            className="w-full min-h-[48px] rounded-xl fk-btn-gold-3d font-bold text-sm flex items-center justify-center gap-2"
          >
            <LogIn className="w-4 h-4" />
            Sign In as Admin
          </button>
        ) : (
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
            <Lock className="w-4 h-4 shrink-0" />
            <span>Your current account does not have Admin role in Firestore.</span>
          </div>
        )}
      </div>
    );
  }

  const resetProductForm = () => {
    setEditingId(null);
    setProdTitle('');
    setProdImage(netProbeImg);
    setProdMediaType('image');
    setProdMediaSize('cover');
    setProdMediaHeight(210);
    setProdPriceCurrency('PKR');
    setProdPrice('1500');
    setProdDeliveryUrl('');
    setProdKeyTemplate('FKMD-PRO-{RAND}');
    setProdCategory(categories[0]?.slug || 'security-tools');
    setProdBadge('NEW');
    setProdTags('');
    setProdDesc('');
    setProdNotice('');
    setProdMode('direct');
    setProdPassword('');
  };

  const startEditProduct = async (p: Product) => {
    setEditingId(p.id);
    setProdTitle(p.title);
    setProdImage(p.image_url);
    setProdMediaType(p.media_type || 'image');
    setProdMediaSize(p.media_size || 'cover');
    setProdMediaHeight(p.media_height && p.media_height > 0 ? p.media_height : 210);
    setProdPriceCurrency('PKR');
    setProdPrice(
      String(
        p.price_pkr !== undefined && p.price_pkr !== null
          ? Math.round(p.price_pkr)
          : usdToPkrNumber(p.price, liveSettings.usd_to_pkr_rate)
      )
    );
    setProdCategory(p.category_slug);
    setProdBadge(p.badge);
    setProdTags(p.tags || '');
    setProdDesc(p.description);
    setProdNotice(p.notice_text || '');
    setProdMode(p.purchase_mode);
    setProdPassword('');
    setProdMsg('');
    setSection('products');

    const deliv = await adminFetchProductDeliverable(p.id);
    setProdDeliveryUrl(deliv.delivery_url);
    setProdKeyTemplate(deliv.license_key_template);
  };

  const resetBannerForm = () => {
    setEditingBannerId(null);
    setBanKicker('FEATURED TOOLKIT');
    setBanTitle('');
    setBanHighlight('INSTANT UNLOCK');
    setBanSubtitle('');
    setBanCta('BUY NOW');
    setBanTarget('product');
    setBanProductId('');
    setBanPlacement('hero');
    setBanImage(heroBannerImg);
    setBanMediaType('image');
    setBanHeight(265);
  };

  const startEditBanner = (b: Banner) => {
    setEditingBannerId(b.id);
    setBanKicker(b.kicker);
    setBanTitle(b.title);
    setBanHighlight(b.highlight);
    setBanSubtitle(b.subtitle);
    setBanCta(b.cta_label || 'BUY NOW');
    setBanTarget(b.cta_target || 'product');
    setBanProductId(b.product_id || '');
    setBanPlacement(b.placement);
    setBanImage(b.image_url);
    setBanMediaType(b.media_type || 'image');
    setBanHeight(b.banner_height || 265);
    setSection('banners');
  };

  const looksLikeImageOnlyUrl = (url: string) =>
    /^data:image\//i.test(url) || /\.(jpg|jpeg|png|webp|gif|svg)(\?|$)/i.test(url);

  const handleUpload = async (
    file: File | undefined,
    fieldKey: string,
    onDone: (url: string, kind: 'image' | 'video' | 'audio') => void,
    preferredKind?: 'image' | 'video' | 'audio',
    stripBackground = false
  ) => {
    if (!file) return;
    setUploadingField(fieldKey);
    setUploadError('');
    setUploadProgress(`Preparing ${preferredKind || 'media'}...`);
    try {
      let targetFile: File | Blob = file;
      if (stripBackground && (preferredKind === 'image' || file.type.startsWith('image/'))) {
        setUploadProgress('Removing photo background automatically...');
        targetFile = await removeImageBackground(file);
      }
      const uploaded = await uploadMediaFile(targetFile, fieldKey, {
        preferredKind,
        onProgress: (msg) => setUploadProgress(msg),
      });
      onDone(uploaded.url, uploaded.kind);
      setUploadProgress('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed.';
      setUploadError(msg);
      setFeedback(msg);
      setUploadProgress('');
    } finally {
      setUploadingField('');
    }
  };

  const handleRemoveBgFromCurrentPreview = async () => {
    if (!prodImage || prodMediaType !== 'image') return;
    setRemovingBg(true);
    setUploadError('');
    setUploadProgress('Removing photo background...');
    try {
      const cutoutFile = await removeImageBackground(prodImage);
      const uploaded = await uploadMediaFile(cutoutFile, 'products_img', {
        preferredKind: 'image',
        onProgress: (msg) => setUploadProgress(msg),
      });
      setProdImage(uploaded.url);
      setProdMediaSize('contain');
      setUploadProgress('');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Could not remove background.');
      setUploadProgress('');
    } finally {
      setRemovingBg(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setProdMsg('');
    const rawNum = Math.max(0, Number(prodPrice) || 0);
    const priceUsd =
      prodPriceCurrency === 'PKR'
        ? pkrToUsd(rawNum, liveSettings.usd_to_pkr_rate)
        : Number(rawNum.toFixed(4));
    const pricePkr =
      prodPriceCurrency === 'PKR'
        ? Math.round(rawNum)
        : usdToPkrNumber(rawNum, liveSettings.usd_to_pkr_rate);

    try {
      await adminSaveProduct({
        editingId,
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

      if (!editingId && notifyUsersOnPublish) {
        const priceLabel = formatPriceDisplay(priceUsd, liveSettings, pricePkr).primary;
        const pushTitle = `New ${prodBadge || 'VIP'} Drop: ${prodTitle}`;
        const pushBody = `Available now for ${priceLabel}. ${prodDesc.slice(0, 120)}`;
        await adminBroadcastNotification(pushTitle, pushBody, 'release');
        void sendPushNotificationViaServer('/api/push/broadcast', {
          title: pushTitle,
          body: pushBody,
          url: '/?tab=catalog',
          type: 'release',
        });
      }

      setProdMsg(
        editingId
          ? 'Product updated in Firestore.'
          : notifyUsersOnPublish
          ? 'Product published & push alert sent to all users.'
          : 'Product published to Firestore.'
      );
      resetProductForm();
      await loadAdminData();
    } catch (err) {
      setProdMsg(err instanceof Error ? err.message : 'Failed to save product.');
    }
  };

  const handleBootstrapCatalog = async () => {
    setSeeding(true);
    setFeedback('');
    try {
      const created = await initializeStarterCatalogOnce(user.id);
      setFeedback(
        created
          ? 'Starter FADI KING MD catalog, banners, categories, and settings initialized in Firestore.'
          : 'Starter catalog already initialized previously — live data preserved safely.'
      );
      await loadAdminData();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Could not initialize catalog.');
    } finally {
      setSeeding(false);
    }
  };

  const pendingAppealsCount = banAppeals.filter((a) => a.status === 'pending').length;
  const pendingToolsCount = products.filter((p) => p.approval_status === 'pending').length;
  const toolManagerIds = new Set(toolManagers.map((m) => m.uid));
  const delegatedAdminIdSet = new Set(delegatedAdminIds);
  const vendorSales = allPurchases.filter(
    (p) => Boolean(p.vendor_id) && !isOwnerEmail(p.vendor_email)
  );

  const tabs: { id: AdminSection; label: string; icon: React.ElementType; count?: number }[] = [
    { id: 'overview', label: 'Overview', icon: ShieldCheck },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'appeals', label: 'Appeals', icon: Scale, count: pendingAppealsCount },
    { id: 'deposits', label: 'Deposits', icon: Wallet, count: stats?.pending_deposits },
    { id: 'products', label: 'Products', icon: Package, count: pendingToolsCount || undefined },
    { id: 'vendor_sales', label: 'Tool Manager Sales', icon: Store, count: vendorSales.length || undefined },
    { id: 'activity_logs', label: 'Activity Log', icon: ClipboardList },
    { id: 'users', label: 'Users & Site Ban', icon: Users },
    { id: 'channel', label: 'Channel & Alerts', icon: Radio },
    { id: 'banners', label: 'Showcase & Icons', icon: ImageIcon },
    { id: 'promo_banner', label: 'Bottom Offer Banner', icon: Megaphone },
    { id: 'link_preview', label: 'Link Preview & Store Logo Settings', icon: Share2 },
    { id: 'settings', label: 'Theme, Audio & Currency', icon: Settings },
  ];

  const inputCls =
    'w-full h-10 px-3 rounded-xl fk-well-3d text-slate-900 dark:text-amber-50 placeholder:text-slate-400 dark:placeholder:text-purple-200/45 text-xs outline-none focus:border-amber-400 dark:focus:border-amber-300/70 transition-colors';

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-5"
    >
      {/* Top Admin Header */}
      <div className="fk-card-gold-3d rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 w-56 h-56 rounded-full bg-purple-600/25 blur-3xl"
        />
        <div className="relative z-10">
          <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300 text-xs font-bold uppercase tracking-wider">
            {isOwnerEmail(user.email) ? <Crown className="w-4 h-4 text-amber-500 dark:text-amber-300" /> : <ShieldCheck className="w-4 h-4 text-purple-500 dark:text-purple-300" />}
            {isOwnerEmail(user.email) ? 'Owner Master Control Console' : 'Hidden Admin Control Console'}
          </div>
          <h2 className="font-luxury fk-gold-text font-extrabold text-xl sm:text-2xl mt-0.5 tracking-wide">
            {liveSettings.site_name || 'FADI KING MD'} · Firebase Live Control
          </h2>
        </div>
        <div className="relative z-10 flex items-center gap-2">
          <button
            type="button"
            disabled={seeding}
            onClick={handleBootstrapCatalog}
            className="px-3.5 py-2 rounded-xl fk-btn-gold-3d disabled:opacity-60 text-xs font-bold flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {seeding ? 'Syncing...' : 'Seed Starter Data'}
          </button>
          <button
            type="button"
            onClick={onBackToStore}
            className="px-3.5 py-2 rounded-xl fk-pill-dark-3d text-slate-800 dark:text-amber-100 text-xs font-semibold flex items-center gap-1.5 hover:border-amber-300/60 transition-colors active:scale-95"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Storefront
          </button>
        </div>
      </div>

      {/* Admin Sidebar + Main Section Workspace */}
      <div className="flex flex-col lg:flex-row lg:items-start gap-4 lg:gap-5">
        <aside
          aria-label="Admin dashboard navigation"
          className="lg:w-60 shrink-0 fk-card-3d rounded-2xl p-2 flex lg:flex-col items-center lg:items-stretch gap-1.5 overflow-x-auto lg:overflow-visible no-scrollbar lg:sticky lg:top-20"
        >
          <div className="hidden lg:block px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-widest text-amber-700 dark:text-amber-300/80">
            Admin Menu
          </div>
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
                className={`whitespace-nowrap shrink-0 px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 transition-all active:scale-95 ${
                  active
                    ? 'fk-pill-violet-active'
                    : 'bg-transparent text-slate-700 dark:text-purple-100/80 border border-transparent hover:bg-purple-500/10 dark:hover:bg-purple-500/15 hover:border-amber-300/25'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-amber-200' : 'text-amber-600/80 dark:text-amber-300/75'}`} />
                  <span>{t.label}</span>
                </span>
                {t.count !== undefined && t.count > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full fk-pill-gold-badge text-[10px] font-extrabold tabular-nums">
                    {t.count}
                  </span>
                )}
              </button>
            );
          })}
        </aside>

        <div className="flex-1 min-w-0 space-y-4">
          {feedback && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-medium">
              {feedback}
            </div>
          )}

      {/* OVERVIEW */}
      {section === 'overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Users', val: stats?.total_users ?? users.length },
              { label: 'Products', val: products.length },
              { label: 'Orders', val: stats?.total_purchases ?? 0 },
              {
                label: 'Revenue',
                val: formatPriceDisplay(stats?.total_revenue ?? 0, liveSettings).primary,
              },
              { label: 'Pending Deposits', val: stats?.pending_deposits ?? 0 },
              { label: 'Auto-Slide', val: `${liveSettings.hero_auto_slide_seconds}s` },
            ].map((k) => (
              <div
                key={k.label}
                className="fk-card-3d rounded-2xl p-4"
              >
                <div className="text-xs text-slate-500 dark:text-slate-400">{k.label}</div>
                <div className="font-mono font-extrabold text-xl text-slate-900 dark:text-white mt-1 tabular-nums">
                  {k.val}
                </div>
              </div>
            ))}
          </div>

          {/* Real-Time FCM Push Alerts & Device Registration Card */}
          <div className="fk-card-3d rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 font-display font-bold text-sm text-slate-900 dark:text-white">
                <BellRing className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                Admin Deposit Alerts &amp; FCM Push Status
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Registered push devices: <strong>{pushDevicesCount.total}</strong> ({pushDevicesCount.admins}{' '}
                admin) ·{' '}
                {pushServerStatus.fcmServerConfigured && pushServerStatus.fcmVapidConfigured
                  ? 'FCM Background HTTP v1 + Real-Time Alerts Active'
                  : 'Real-Time Service Worker OS Alerts Active (Add FCM Service Account + VAPID key for closed-app background push)'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  const res = await registerPushDevice(user, isAdmin);
                  setAdminPushPerm(getNotificationPermissionState());
                  if (res.granted) {
                    setFeedback('Admin device registered for high-priority deposit push alerts.');
                    await loadAdminData();
                  } else {
                    setFeedback(res.error || 'Could not enable push alerts.');
                  }
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 active:scale-95 ${
                  adminPushPerm === 'granted'
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                    : 'fk-btn-gold-3d'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                {adminPushPerm === 'granted' ? 'Admin Push Active' : 'Enable Admin Deposit Push'}
              </button>
              <button
                type="button"
                onClick={() => {
                  void triggerLocalOSPushNotification({
                    title: 'Test Deposit Alert: $25.00',
                    body: '@testuser via EasyPaisa (TID: 9928371)',
                    tag: `test-dep-${Date.now()}`,
                    url: '/?tab=admin',
                    highPriority: true,
                  });
                  setFeedback('Sent test high-priority deposit push alert to this device.');
                }}
                className="px-3.5 py-2 rounded-xl fk-pill-dark-3d text-slate-700 dark:text-amber-100 text-xs font-semibold hover:border-amber-300/60 active:scale-95"
              >
                Test Alert
              </button>
            </div>
          </div>

          <div className="fk-card-3d rounded-2xl p-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <strong>Safe Deployment Protection:</strong> All products, purchases, user wallets, deposits, chat logs, and visual settings live in Cloud Firestore. Pushing code updates from GitHub to Vercel never resets or overwrites your customer data.
          </div>
        </div>
      )}

      {/* LIVE ANALYTICS DASHBOARD */}
      {section === 'analytics' && (
        <div className="space-y-4">
          <div className="fk-card-3d rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                  Live Traffic &amp; Referral Analytics
                </h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Real-time visitor counter, active live users, and referral link sources{analytics?.updatedAt ? ` · Updated ${formatTimeAgo(analytics.updatedAt)}` : ''}.
              </p>
            </div>
            <button
              type="button"
              disabled={analyticsLoading}
              onClick={() => void loadAnalyticsSummary()}
              className="h-9 px-3.5 rounded-xl fk-btn-gold-3d disabled:opacity-60 text-xs font-bold flex items-center gap-1.5 self-start sm:self-auto active:scale-95"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${analyticsLoading ? 'animate-spin' : ''}`} />
              {analyticsLoading ? 'Refreshing...' : 'Refresh Live Stats'}
            </button>
          </div>

          {analyticsError && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium">
              {analyticsError}
            </div>
          )}

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="fk-card-3d rounded-2xl p-4 space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Total Visitors</span>
                <Globe className="w-4 h-4 text-blue-500" />
              </div>
              <div className="font-mono font-extrabold text-2xl text-slate-900 dark:text-white tabular-nums">
                {analytics?.totalVisitors ?? 0}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Unique browsers tracked
              </div>
            </div>

            <div className="fk-card-violet-3d rounded-2xl p-4 space-y-1">
              <div className="flex items-center justify-between text-xs text-emerald-700 dark:text-emerald-300 font-semibold">
                <span>Active Users</span>
                <Activity className="w-4 h-4 text-emerald-500 animate-pulse" />
              </div>
              <div className="font-mono font-extrabold text-2xl text-emerald-600 dark:text-emerald-400 tabular-nums">
                {analytics?.activeUsers ?? 1}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-purple-200/65">
                Live on site right now
              </div>
            </div>

            <div className="fk-card-3d rounded-2xl p-4 space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Total Visits</span>
                <BarChart3 className="w-4 h-4 text-purple-500" />
              </div>
              <div className="font-mono font-extrabold text-2xl text-slate-900 dark:text-white tabular-nums">
                {analytics?.totalVisits ?? 0}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                All recorded sessions
              </div>
            </div>

            <div className="fk-card-3d rounded-2xl p-4 space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Active Today</span>
                <Users className="w-4 h-4 text-amber-500" />
              </div>
              <div className="font-mono font-extrabold text-2xl text-slate-900 dark:text-white tabular-nums">
                {analytics?.todayVisitors ?? 0}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Unique visitors today
              </div>
            </div>
          </div>

          <div className="fk-card-3d rounded-3xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Link2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <h4 className="font-display font-bold text-sm sm:text-base text-slate-900 dark:text-white">
                  Referral Links &amp; Traffic Sources
                </h4>
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Tip: Share links with <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono">?ref=telegram</code> or <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono">?ref=whatsapp</code>
              </span>
            </div>

            {!analytics || analytics.referrals.length === 0 ? (
              <div className="p-6 rounded-2xl fk-well-3d text-center text-xs text-slate-500 dark:text-slate-400">
                No referral visits recorded yet. Traffic sources (Google, Telegram, WhatsApp, Direct, and custom ?ref= links) will populate automatically as visitors arrive.
              </div>
            ) : (
              <div className="space-y-2.5">
                {(() => {
                  const totalRefVisits = Math.max(
                    1,
                    analytics.referrals.reduce((acc, r) => acc + r.visit_count, 0)
                  );
                  return analytics.referrals.map((ref) => {
                    const pct = Math.round((ref.visit_count / totalRefVisits) * 100);
                    return (
                      <div
                        key={ref.source_key}
                        className="p-3.5 rounded-2xl fk-well-3d space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white">
                                {ref.source_label}
                              </span>
                              <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/70 border border-blue-200 dark:border-blue-800 text-[10px] font-bold text-blue-700 dark:text-blue-300 tabular-nums">
                                {pct}% share
                              </span>
                            </div>
                            {ref.sample_url && (
                              <a
                                href={ref.sample_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-mono text-blue-600 dark:text-blue-400 hover:underline mt-0.5 max-w-full truncate"
                              >
                                <ExternalLink className="w-3 h-3 shrink-0" />
                                <span className="truncate">{ref.sample_url}</span>
                              </a>
                            )}
                          </div>
                          <div className="flex items-center gap-3 text-xs shrink-0">
                            <div className="text-right">
                              <div className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                                {ref.unique_visitors}
                              </div>
                              <div className="text-[10px] text-slate-500">Visitors</div>
                            </div>
                            <div className="text-right">
                              <div className="font-mono font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                                {ref.visit_count}
                              </div>
                              <div className="text-[10px] text-slate-500">Visits</div>
                            </div>
                            <div className="text-right hidden sm:block">
                              <div className="text-[11px] text-slate-600 dark:text-slate-300">
                                {formatTimeAgo(ref.last_visit_at)}
                              </div>
                              <div className="text-[10px] text-slate-500">Last hit</div>
                            </div>
                          </div>
                        </div>
                        <div className="h-1.5 w-full rounded-full fk-well-3d overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-amber-400 via-purple-500 to-violet-600"
                            style={{ width: `${Math.max(4, pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            )}
          </div>
        </div>
      )}

      {/* BANNED USER APPEALS & REVIEW REQUESTS */}
      {section === 'appeals' && (() => {
        const sortedAppeals = [...banAppeals].sort((a, b) => {
          if (a.status === 'pending' && b.status !== 'pending') return -1;
          if (a.status !== 'pending' && b.status === 'pending') return 1;
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        });

        return (
          <div className="space-y-4">
            <div className="fk-card-3d rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                  <Scale className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  Appeals &amp; Review Requests
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Review global site ban appeals. Click &ldquo;Unban&rdquo; to restore full site access or &ldquo;Maintain Ban&rdquo; to keep the account blocked.
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs shrink-0">
                <span className="px-2.5 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                  Pending: {pendingAppealsCount}
                </span>
                <button
                  type="button"
                  onClick={() => void loadAdminData()}
                  className="h-9 px-3 rounded-xl fk-pill-dark-3d text-slate-700 dark:text-amber-100 font-semibold flex items-center gap-1.5 hover:border-amber-300/60"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Refresh
                </button>
              </div>
            </div>

            {sortedAppeals.length === 0 ? (
              <div className="fk-card-3d rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No ban appeal requests submitted yet.
              </div>
            ) : (
              <div className="space-y-3">
                {sortedAppeals.map((appeal) => {
                  const busy = reviewingAppealId === appeal.id;
                  return (
                    <div
                      key={appeal.id}
                      className="fk-card-3d rounded-2xl p-4 sm:p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap min-w-0">
                          <span className="font-mono font-bold text-sm text-slate-900 dark:text-white truncate">
                            {appeal.user_email}
                          </span>
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            @{appeal.username}
                          </span>
                          <span className="text-xs text-slate-400">
                            {formatTimeAgo(appeal.created_at)}
                          </span>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold uppercase ${
                            appeal.status === 'pending'
                              ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300'
                              : appeal.status === 'unbanned'
                              ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
                              : 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {appeal.status === 'pending'
                            ? 'Pending Review'
                            : appeal.status === 'unbanned'
                            ? 'Unbanned'
                            : 'Ban Maintained'}
                        </span>
                      </div>

                      <div className="rounded-xl fk-well-3d p-3.5 text-xs sm:text-sm text-slate-800 dark:text-purple-50/90 leading-relaxed whitespace-pre-wrap break-words">
                        {appeal.reason}
                      </div>

                      {appeal.admin_note && (
                        <div className="text-xs text-slate-600 dark:text-slate-300 bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-800/60 rounded-xl px-3 py-2">
                          <span className="font-bold">Saved Note:</span> {appeal.admin_note}
                          {appeal.reviewed_by ? ` (by ${appeal.reviewed_by})` : ''}
                        </div>
                      )}

                      <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-2.5 pt-1">
                        <input
                          type="text"
                          placeholder="Optional response note to user (visible on their appeal screen)..."
                          value={appealNotes[appeal.id] ?? appeal.admin_note ?? ''}
                          onChange={(e) =>
                            setAppealNotes((prev) => ({ ...prev, [appeal.id]: e.target.value }))
                          }
                          className={inputCls}
                        />
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                              setReviewingAppealId(appeal.id);
                              try {
                                await adminReviewBanAppeal({
                                  appeal,
                                  decision: 'unban',
                                  adminNote: appealNotes[appeal.id] ?? appeal.admin_note ?? '',
                                  adminEmail: user.email,
                                });
                                setFeedback(`Unbanned ${appeal.user_email} and restored global access.`);
                                await loadAdminData();
                              } finally {
                                setReviewingAppealId(null);
                              }
                            }}
                            className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 active:scale-95"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Unban
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                              setReviewingAppealId(appeal.id);
                              try {
                                await adminReviewBanAppeal({
                                  appeal,
                                  decision: 'maintain',
                                  adminNote: appealNotes[appeal.id] ?? appeal.admin_note ?? '',
                                  adminEmail: user.email,
                                });
                                setFeedback(`Maintained global site ban for ${appeal.user_email}.`);
                                await loadAdminData();
                              } finally {
                                setReviewingAppealId(null);
                              }
                            }}
                            className="h-10 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 active:scale-95"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            Maintain Ban
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })()}

      {/* DEPOSITS VERIFICATION, AUTO-APPROVE PIPELINE & AUDIT LOGS */}
      {section === 'deposits' && (
        <AdminDepositsPipeline
          deposits={deposits}
          liveSettings={liveSettings}
          adminInputCurrency={adminInputCurrency}
          setAdminInputCurrency={setAdminInputCurrency}
          creditAmounts={creditAmounts}
          setCreditAmounts={setCreditAmounts}
          depNotes={depNotes}
          setDepNotes={setDepNotes}
          inputCls={inputCls}
          setFeedback={setFeedback}
          loadAdminData={loadAdminData}
        />
      )}

      {/* PRODUCTS MANAGEMENT */}
      {section === 'products' && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          <form
            onSubmit={handleSaveProduct}
            className="lg:col-span-2 fk-card-3d rounded-3xl p-5 space-y-3.5 h-fit"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                {editingId ? 'Edit Product' : 'Upload New Product'}
              </h3>
              {editingId && (
                <button
                  type="button"
                  onClick={resetProductForm}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Product Name
              </label>
              <input
                type="text"
                required
                value={prodTitle}
                onChange={(e) => setProdTitle(e.target.value)}
                placeholder="e.g. ZeroDay Recon Toolkit Pro"
                className={inputCls}
              />
            </div>

            <div className="space-y-2.5 p-3.5 rounded-2xl fk-well-3d">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Product Photo / Video (Gallery or URL)
                </label>
                <button
                  type="button"
                  onClick={() => setAutoRemoveBg((v) => !v)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 border transition-colors ${
                    autoRemoveBg
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300'
                      : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Wand2 className="w-3 h-3" />
                  Auto BG Remove: {autoRemoveBg ? 'ON' : 'OFF'}
                </button>
              </div>

              {/* Direct Separate Gallery Upload Buttons for Photo & Video */}
              <div className="grid grid-cols-2 gap-2">
                <label className="h-10 px-3 rounded-xl fk-btn-gold-3d text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-transform">
                  <ImageIcon className="w-4 h-4" />
                  {uploadingField === 'products_img' ? 'Processing...' : 'Photo (Gallery)'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      handleUpload(
                        file,
                        'products_img',
                        (url) => {
                          setProdImage(url);
                          setProdMediaType('image');
                          if (autoRemoveBg) {
                            setProdMediaSize('contain');
                          }
                        },
                        'image',
                        autoRemoveBg
                      );
                    }}
                    className="hidden"
                  />
                </label>

                <label className="h-10 px-3 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-transform border border-slate-700">
                  <Video className="w-4 h-4 text-blue-400" />
                  {uploadingField === 'products_vid' ? 'Uploading...' : 'Video (Max 100MB)'}
                  <input
                    type="file"
                    accept="video/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      handleUpload(
                        file,
                        'products_vid',
                        (url) => {
                          setProdImage(url);
                          setProdMediaType('video');
                          setProdMediaSize('contain');
                        },
                        'video'
                      );
                    }}
                    className="hidden"
                  />
                </label>
              </div>

              {(uploadProgress || uploadError) && (
                <div
                  className={`p-2.5 rounded-xl text-xs font-medium ${
                    uploadError
                      ? 'bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                      : 'bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                  }`}
                >
                  {uploadError || uploadProgress}
                </div>
              )}

              <input
                type="text"
                value={prodImage}
                onChange={(e) => setProdImage(e.target.value)}
                placeholder="Or paste HTTPS Photo/Video URL"
                className={inputCls}
              />

              {/* Live Storefront Card Medallion Preview */}
              {prodImage && (
                <div className="space-y-2">
                  <div className="relative w-full aspect-[4/3] max-h-[200px] mx-auto rounded-2xl bg-[radial-gradient(circle_at_center,_rgba(168,85,247,0.28)_0%,_rgba(88,28,135,0.16)_42%,_rgba(11,6,24,0.92)_80%)] border border-amber-300/25 overflow-hidden flex items-center justify-center p-3">
                    {prodMediaType === 'video' ? (
                      looksLikeImageOnlyUrl(prodImage) ? (
                        <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-xs text-slate-300 gap-1.5">
                          <Video className="w-7 h-7 text-purple-300" />
                          <span className="font-semibold text-white">Ready for Video</span>
                          <span>Tap &quot;Video (Gallery)&quot; above or paste an MP4/WebM video URL.</span>
                        </div>
                      ) : (
                        <ResolvedVideo
                          src={prodImage}
                          controls
                          muted
                          playsInline
                          preload="metadata"
                          className="w-full h-full rounded-xl object-cover"
                        />
                      )
                    ) : (
                      <div className="relative w-[132px] max-w-[72%] aspect-square shrink-0 rounded-full p-[2.5px] bg-gradient-to-br from-[#FFF3CA] via-[#D8A43F] to-[#6E4911] shadow-[0_12px_28px_rgba(0,0,0,0.78),0_0_24px_rgba(168,85,247,0.42)]">
                        <div className="w-full h-full rounded-full overflow-hidden bg-[#0B0618]">
                          <ResolvedImage
                            src={prodImage}
                            alt="Product preview"
                            className="w-full h-full object-cover object-center"
                          />
                        </div>
                      </div>
                    )}
                    <span className="absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap px-2.5 py-0.5 rounded-full bg-black/70 border border-amber-300/35 text-[10px] font-bold text-amber-200">
                      {prodMediaType === 'video'
                        ? 'Uniform Card Video Preview (4:3)'
                        : 'Exact Storefront Circle (1:1 Auto-Crop)'}
                    </span>
                  </div>
                  {prodMediaType === 'image' && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {autoRemoveBg
                          ? 'Gallery photos automatically get transparent PNG cutout.'
                          : 'Auto BG removal is paused for uploads.'}
                      </span>
                      <button
                        type="button"
                        disabled={removingBg || uploadingField === 'products_img'}
                        onClick={handleRemoveBgFromCurrentPreview}
                        className="px-2.5 py-1.5 rounded-lg fk-btn-violet-3d disabled:opacity-60 text-[11px] font-semibold flex items-center gap-1 shrink-0 active:scale-95"
                      >
                        <Wand2 className="w-3 h-3" />
                        {removingBg ? 'Removing BG...' : 'Remove BG Now'}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Photo & Video Fit + Size Adjustment Buttons */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Media Type
                  </label>
                  <select
                    value={prodMediaType}
                    onChange={(e) => {
                      const next = e.target.value as MediaType;
                      setProdMediaType(next);
                      if (next === 'video' && looksLikeImageOnlyUrl(prodImage)) {
                        setProdImage('');
                      }
                    }}
                    className={inputCls}
                  >
                    <option value="image">Photo</option>
                    <option value="video">Video</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Photo/Video Fit Mode
                  </label>
                  <div className="grid grid-cols-2 gap-1 h-10">
                    <button
                      type="button"
                      onClick={() => setProdMediaSize('cover')}
                      className={`rounded-xl text-[11px] font-semibold border transition-colors ${
                        prodMediaSize === 'cover'
                          ? 'fk-pill-violet-active'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      Fill
                    </button>
                    <button
                      type="button"
                      onClick={() => setProdMediaSize('contain')}
                      className={`rounded-xl text-[11px] font-semibold border transition-colors ${
                        prodMediaSize === 'contain'
                          ? 'fk-pill-violet-active'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      Fit Full
                    </button>
                  </div>
                </div>
              </div>

              {/* Uniform Storefront Card Lock Notice for Images / Size Controls for Modal Video */}
              {prodMediaType === 'image' ? (
                <div className="rounded-xl px-3 py-2 bg-purple-500/10 border border-purple-400/25 text-[11px] text-purple-900 dark:text-purple-200/90 flex items-center justify-between gap-2">
                  <span>
                    Storefront cards stay locked to a uniform circular 1:1 medallion (auto-cropped with{' '}
                    <code className="font-mono text-[10px]">object-cover</code>) regardless of image resolution.
                  </span>
                </div>
              ) : (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                      Detail Modal Video Size:{' '}
                      <span className="font-mono text-blue-600 dark:text-blue-400">
                        {prodMediaHeight === 0 ? 'Auto' : `${prodMediaHeight}px`}
                      </span>
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setProdMediaHeight((h) => Math.max(120, (h || 200) - 30))
                        }
                        className="h-7 px-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-blue-500 flex items-center gap-1 active:scale-95"
                      >
                        <Minimize2 className="w-3 h-3" />
                        - Size
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setProdMediaHeight((h) => Math.min(480, (h || 200) + 30))
                        }
                        className="h-7 px-2.5 rounded-lg fk-btn-gold-3d text-xs font-bold flex items-center gap-1 active:scale-95"
                      >
                        <Maximize2 className="w-3 h-3" />
                        + Increase Size
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-5 gap-1">
                    {[
                      { label: 'Auto', val: 0 },
                      { label: 'Small', val: 140 },
                      { label: 'Med', val: 210 },
                      { label: 'Large', val: 280 },
                      { label: 'XL Video', val: 360 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setProdMediaHeight(preset.val)}
                        className={`py-1.5 rounded-lg text-[10px] font-bold border transition-colors ${
                          prodMediaHeight === preset.val
                            ? 'fk-pill-violet-active'
                            : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  <input
                    type="range"
                    min={120}
                    max={480}
                    step={10}
                    value={prodMediaHeight || 200}
                    onChange={(e) => setProdMediaHeight(Number(e.target.value))}
                    className="w-full accent-blue-600"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <div className="flex items-center justify-between gap-1 mb-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {prodPriceCurrency === 'PKR' ? 'Price PKR (Rs)' : 'Price USD ($)'}
                  </label>
                  <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 text-[10px] font-bold">
                    {(['PKR', 'USD'] as const).map((curr) => (
                      <button
                        key={curr}
                        type="button"
                        onClick={() => {
                          if (curr === prodPriceCurrency) return;
                          const num = Number(prodPrice) || 0;
                          if (curr === 'USD') {
                            setProdPrice(
                              String(Number(pkrToUsd(num, liveSettings.usd_to_pkr_rate).toFixed(2)))
                            );
                          } else {
                            setProdPrice(
                              String(usdToPkrNumber(num, liveSettings.usd_to_pkr_rate))
                            );
                          }
                          setProdPriceCurrency(curr);
                        }}
                        className={`px-2 py-0.5 rounded-md transition-colors ${
                          prodPriceCurrency === curr
                            ? 'fk-pill-violet-active'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {curr}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="number"
                  step={prodPriceCurrency === 'PKR' ? '1' : '0.01'}
                  min="0"
                  required
                  value={prodPrice}
                  onChange={(e) => setProdPrice(e.target.value)}
                  placeholder={prodPriceCurrency === 'PKR' ? '1500' : '5.50'}
                  className={`${inputCls} font-mono font-bold`}
                />
                <div className="text-[11px] font-mono text-blue-600 dark:text-blue-400 mt-1">
                  {prodPriceCurrency === 'PKR'
                    ? `≈ ${formatMoney(pkrToUsd(Number(prodPrice) || 0, liveSettings.usd_to_pkr_rate), liveSettings.currency_symbol)} USD`
                    : `≈ ${formatPkr(Number(prodPrice) || 0, liveSettings.usd_to_pkr_rate)} PKR`}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Badge
                </label>
                <input
                  type="text"
                  value={prodBadge}
                  onChange={(e) => setProdBadge(e.target.value)}
                  placeholder="VIP / TRENDING"
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Tags (comma-separated)
              </label>
              <input
                type="text"
                value={prodTags}
                onChange={(e) => setProdTags(e.target.value)}
                placeholder="Security, Pentest, Script"
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Category
              </label>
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
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Product Download URL (Locked Until Purchased)
              </label>
              <input
                type="url"
                required
                value={prodDeliveryUrl}
                onChange={(e) => setProdDeliveryUrl(e.target.value)}
                placeholder="https://downloads.example.com/tool.zip"
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                License Key Pattern
              </label>
              <input
                type="text"
                value={prodKeyTemplate}
                onChange={(e) => setProdKeyTemplate(e.target.value)}
                placeholder="FKMD-PRO-{RAND}"
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Description
              </label>
              <textarea
                rows={2}
                required
                value={prodDesc}
                onChange={(e) => setProdDesc(e.target.value)}
                placeholder="Detailed tool capabilities..."
                className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Checkout Notice Text
              </label>
              <input
                type="text"
                value={prodNotice}
                onChange={(e) => setProdNotice(e.target.value)}
                placeholder="Instant ZIP + setup guide delivered upon purchase."
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Purchase Mode
              </label>
              <select
                value={prodMode}
                onChange={(e) => setProdMode(e.target.value as PurchaseMode)}
                className={inputCls}
              >
                <option value="direct">Direct Wallet Buy</option>
                <option value="password">Password / Secret Access Key Protected</option>
              </select>
            </div>

            {prodMode === 'password' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Secret Unlock Password
                </label>
                <input
                  type="text"
                  required={!editingId}
                  value={prodPassword}
                  onChange={(e) => setProdPassword(e.target.value)}
                  placeholder={editingId ? 'Leave blank to keep existing key' : 'Enter secret key...'}
                  className={inputCls}
                />
              </div>
            )}

            {prodMsg && (
              <div className="text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 p-2.5 rounded-xl">
                {prodMsg}
              </div>
            )}

            {!editingId && (
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-blue-50/70 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/50 rounded-xl p-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyUsersOnPublish}
                  onChange={(e) => setNotifyUsersOnPublish(e.target.checked)}
                />
                <span>Send instant push notification to all app users on publish</span>
              </label>
            )}

            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl fk-btn-gold-3d text-sm font-bold flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              {editingId ? 'Update Product' : 'Publish Product'}
            </button>
          </form>

          {/* Existing Products List with Manager Attribution & Approval Queue */}
          <div className="lg:col-span-3 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {([
                { id: 'all', label: `All (${products.length})` },
                { id: 'pending', label: `Pending Review (${pendingToolsCount})` },
                {
                  id: 'managers',
                  label: `Tool Managers (${products.filter((p) => p.added_by?.role === 'tool_manager').length})`,
                },
              ] as const).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setProductListFilter(f.id)}
                  className={`h-8 px-3 rounded-xl text-[11px] font-bold transition-all ${
                    productListFilter === f.id
                      ? 'fk-pill-violet-active'
                      : 'fk-pill-dark-3d text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {products
              .filter((p) => {
                if (productListFilter === 'pending') return p.approval_status === 'pending';
                if (productListFilter === 'managers') return p.added_by?.role === 'tool_manager';
                return true;
              })
              .map((p) => {
                const pd = formatPriceDisplay(p.price, liveSettings, p.price_pkr);
                const isVendorTool = p.added_by?.role === 'tool_manager';
                return (
                  <div
                    key={p.id}
                    className={`fk-card-3d rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      p.approval_status === 'pending' ? 'border border-amber-400/50' : ''
                    }`}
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
                          {p.approval_status === 'pending' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                              <Clock className="w-2.5 h-2.5" />
                              Pending Review
                            </span>
                          )}
                          {p.approval_status === 'rejected' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/50 text-rose-700 dark:text-rose-300 text-[10px] font-bold">
                              <EyeOff className="w-2.5 h-2.5" />
                              Hidden / Rejected
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                            {pd.primary}
                          </span>
                          <span>·</span>
                          <span>{p.badge}</span>
                          <span>·</span>
                          <span>{p.media_type === 'video' ? 'Video' : 'Photo'}</span>
                        </div>
                        {isVendorTool && p.added_by && (
                          <div className="mt-1 text-[10px] font-semibold text-purple-700 dark:text-purple-300 flex items-center gap-1">
                            <Store className="w-3 h-3 shrink-0" />
                            <span className="truncate">
                              Added by: {p.added_by.name} ({p.added_by.email})
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {p.approval_status !== 'approved' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await adminSetProductApprovalStatus({
                              product: p,
                              status: 'approved',
                              adminUser: user,
                            });
                            setFeedback(`Approved "${p.title}" — now live on the storefront.`);
                            await loadAdminData();
                          }}
                          className="h-8 px-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {p.approval_status === 'rejected' ? 'Restore' : 'Approve'}
                        </button>
                      )}
                      {p.approval_status === 'approved' && isVendorTool && (
                        <button
                          type="button"
                          onClick={async () => {
                            await adminSetProductApprovalStatus({
                              product: p,
                              status: 'rejected',
                              adminUser: user,
                            });
                            setFeedback(`Hid "${p.title}" from the storefront (kept safely in Owner Panel).`);
                            await loadAdminData();
                          }}
                          className="h-8 px-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-600 border border-amber-400/50 text-amber-800 dark:text-amber-200 hover:text-white text-[11px] font-bold inline-flex items-center gap-1 transition-colors"
                          title="Hide vendor tool from storefront without deleting it"
                        >
                          <EyeOff className="w-3.5 h-3.5" />
                          Hide
                        </button>
                      )}
                      {p.approval_status === 'pending' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await adminSetProductApprovalStatus({
                              product: p,
                              status: 'rejected',
                              adminUser: user,
                            });
                            setFeedback(`Rejected "${p.title}".`);
                            await loadAdminData();
                          }}
                          className="h-8 px-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold inline-flex items-center gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Reject
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => startEditProduct(p)}
                        className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-blue-600"
                        title="Edit (Owner Override)"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await adminDeleteProduct(p.id);
                          await writeAdminActivityLog({
                            managerId: user.id,
                            managerName: user.username || 'Owner',
                            managerEmail: user.email,
                            action: 'deleted',
                            toolId: p.id,
                            toolTitle: p.title,
                            details: isVendorTool
                              ? `Owner override: deleted tool added by ${p.added_by?.email || 'Tool Manager'}.`
                              : 'Owner deleted product.',
                          });
                          await loadAdminData();
                        }}
                        className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-rose-600"
                        title="Delete (Owner Override)"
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

      {/* TOOL MANAGER SALES REPORT (Filtered separately from Owner's own sales) */}
      {section === 'vendor_sales' && (() => {
        const totalVendorUsd = vendorSales.reduce((sum, s) => sum + Number(s.price_paid || 0), 0);
        const totalVendorDisplay = formatPriceDisplay(totalVendorUsd, liveSettings);
        return (
          <div className="space-y-4">
            <div className="fk-card-gold-3d rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-[#F8E2A3] flex items-center gap-2">
                  <Store className="w-4 h-4 text-purple-500 dark:text-purple-300" />
                  Tool Manager Sales Report
                </h3>
                <p className="text-xs text-slate-600 dark:text-[#CFC6E6]/80 mt-0.5">
                  Shows ONLY tools sold by promoted Tool Managers (Owner&apos;s own sales excluded).
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="px-3 py-1.5 rounded-xl fk-well-3d text-xs font-bold text-slate-800 dark:text-white tabular-nums">
                  Orders: {vendorSales.length}
                </span>
                <span className="px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-xs font-mono font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">
                  {totalVendorDisplay.primary}
                </span>
              </div>
            </div>

            {vendorSales.length === 0 ? (
              <div className="fk-card-3d rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No Tool Manager sales recorded yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {vendorSales.map((s) => {
                  const p = formatPriceDisplay(s.price_paid, liveSettings);
                  return (
                    <div
                      key={s.id}
                      className="fk-card-3d rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="font-display font-bold text-sm text-slate-900 dark:text-white truncate">
                          {s.product_title}
                        </div>
                        <div className="text-xs text-purple-700 dark:text-purple-300 font-semibold">
                          Manager: {s.vendor_name || 'Tool Manager'}{' '}
                          <span className="font-mono text-[11px]">({s.vendor_email || s.vendor_id})</span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          Customer: <strong className="text-slate-700 dark:text-slate-200">{s.buyer_name || 'Customer'}</strong>{' '}
                          {s.buyer_email ? `(${s.buyer_email})` : ''} · Order {s.id.slice(0, 14)}
                        </div>
                      </div>
                      <div className="text-left sm:text-right shrink-0">
                        <div className="font-mono font-extrabold text-sm text-emerald-600 dark:text-emerald-400 tabular-nums">
                          {p.primary}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {formatTimeAgo(s.created_at)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })()}

      {/* ADMIN ACTIVITY LOG (Owner Panel Audit Feed) */}
      {section === 'activity_logs' && (
        <div className="space-y-4">
          <div className="fk-card-3d rounded-2xl p-4 flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-[#F8E2A3] flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-amber-500 dark:text-amber-300" />
                Tool Manager Activity Log
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Immutable audit trail of tools added, edited, deleted, approved, rejected, and dismissed admins.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadAdminData()}
              className="h-9 px-3 rounded-xl fk-pill-dark-3d text-xs font-bold text-slate-700 dark:text-amber-200 inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
          </div>

          {activityLogs.length === 0 ? (
            <div className="fk-card-3d rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No Tool Manager activity recorded yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {activityLogs.map((log) => {
                const actionColor =
                  log.action === 'added' || log.action === 'approved'
                    ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-700 dark:text-emerald-300'
                    : log.action === 'deleted' || log.action === 'rejected'
                    ? 'bg-rose-500/20 border-rose-400/50 text-rose-700 dark:text-rose-300'
                    : log.action === 'dismissed'
                    ? 'bg-amber-500/25 border-rose-500/60 text-rose-800 dark:text-amber-200'
                    : 'bg-blue-500/20 border-blue-400/50 text-blue-700 dark:text-blue-300';
                return (
                  <div
                    key={log.id}
                    className="fk-card-3d rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold uppercase ${actionColor}`}>
                          {log.action}
                        </span>
                        <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
                          {log.tool_title}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-300">
                        <strong>{log.manager_name}</strong>{' '}
                        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          ({log.manager_email})
                        </span>
                      </div>
                      {log.details && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {log.details}
                        </div>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 shrink-0">
                      {formatTimeAgo(log.created_at)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* USERS, WALLET BALANCES, PURCHASES VISIBILITY & CHAT BLOCKING */}
      {section === 'users' && (() => {
        const q = userSearch.trim().toLowerCase();
        const filteredUsers = users.filter((u) => {
          if (!q) return true;
          return (
            u.email.toLowerCase().includes(q) ||
            u.username.toLowerCase().includes(q)
          );
        });
        const totalWalletUsd = users.reduce((sum, u) => sum + Number(u.wallet_balance || 0), 0);
        const totalBalDisplay = formatPriceDisplay(totalWalletUsd, liveSettings);
        const purchasesByUser: Record<string, PurchaseRecord[]> = {};
        for (const pur of allPurchases) {
          if (!purchasesByUser[pur.user_id]) purchasesByUser[pur.user_id] = [];
          purchasesByUser[pur.user_id].push(pur);
        }

        const activeElevatedUsers = users.filter(
          (u) =>
            !isBootstrappedAdminEmail(u.email) &&
            (toolManagerIds.has(u.id) || delegatedAdminIdSet.has(u.id))
        );

        const handleDismissAdmin = async (target: UserProfile, roleLabel: string) => {
          setDismissingUserId(target.id);
          try {
            await adminDismissElevatedAccess(target, user, roleLabel);
            setFeedback(
              `Dismissed ${target.email} (${roleLabel}) back to normal user. Access revoked immediately — past sales and tools are preserved.`
            );
            await loadAdminData();
          } catch (err) {
            setFeedback(
              err instanceof Error ? err.message : `Failed to dismiss ${target.email}.`
            );
          } finally {
            setDismissingUserId(null);
          }
        };

        return (
          <div className="space-y-3.5">
            <div className="fk-card-3d rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search user by email or @username..."
                  className="w-full h-10 pl-9 pr-3 rounded-xl fk-well-3d text-slate-900 dark:text-amber-50 placeholder:text-slate-400 dark:placeholder:text-purple-200/45 text-xs outline-none focus:border-amber-400 dark:focus:border-amber-300/70"
                />
              </div>
              <div className="flex items-center gap-3 text-xs shrink-0">
                <span className="px-3 py-2 rounded-xl fk-well-3d font-semibold text-slate-700 dark:text-slate-300">
                  Users: <strong className="font-mono text-slate-900 dark:text-white">{users.length}</strong>
                </span>
                <span className="px-3 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 font-semibold text-blue-700 dark:text-blue-300 font-mono tabular-nums">
                  Total User Balances: {totalBalDisplay.primary}
                </span>
              </div>
            </div>

            {activeElevatedUsers.length > 0 && (
              <div className="fk-card-gold-3d rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <h4 className="font-display font-bold text-sm text-slate-900 dark:text-[#F8E2A3] flex items-center gap-1.5">
                      <UserCog className="w-4 h-4 text-purple-600 dark:text-purple-300" />
                      Active Tool Managers / Delegated Admins ({activeElevatedUsers.length})
                    </h4>
                    <p className="text-[11px] text-slate-600 dark:text-[#CFC6E6]/80">
                      Dismissing immediately locks them out and reverts them to a normal user while keeping all past sales and tools safe.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {activeElevatedUsers.map((m) => {
                    const isDelegated = delegatedAdminIdSet.has(m.id);
                    const roleLabel = isDelegated ? 'Delegated Admin' : 'Tool Manager';
                    const busy = dismissingUserId === m.id;
                    return (
                      <div
                        key={`mgr_${m.id}`}
                        className="rounded-xl fk-well-3d px-3 py-2.5 flex items-center justify-between gap-2.5"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono font-bold text-xs text-slate-900 dark:text-white truncate">
                              {m.email}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase ${
                                isDelegated
                                  ? 'bg-amber-500/90 text-slate-950'
                                  : 'bg-purple-600 text-white'
                              }`}
                            >
                              {isDelegated ? 'Delegated Admin' : 'Tool Manager'}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            @{m.username}
                          </div>
                        </div>
                        {isBootstrappedAdminEmail(user.email) && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleDismissAdmin(m, roleLabel)}
                            className="h-8 px-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0 transition-colors active:scale-95"
                          >
                            <UserX className="w-3.5 h-3.5" />
                            {busy ? 'Dismissing...' : 'Dismiss Admin'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {filteredUsers.length === 0 ? (
              <div className="fk-card-3d rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No matching users found.
              </div>
            ) : (
              filteredUsers.map((u) => {
                const bal = formatPriceDisplay(u.wallet_balance, liveSettings);
                const userPurchases = purchasesByUser[u.id] || [];
                const targetIsOwner = isOwnerEmail(u.email);
                const targetIsBootstrapped = isBootstrappedAdminEmail(u.email);
                const isTargetToolManager = toolManagerIds.has(u.id);
                const isTargetDelegatedAdmin = delegatedAdminIdSet.has(u.id);
                const isTargetElevated =
                  !targetIsBootstrapped && (isTargetToolManager || isTargetDelegatedAdmin);
                const targetRoleLabel = isTargetDelegatedAdmin ? 'Delegated Admin' : 'Tool Manager';
                return (
                  <div
                    key={u.id}
                    className="fk-card-3d rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      {u.avatar_url ? (
                        <img
                          src={u.avatar_url}
                          alt={u.username}
                          className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                        />
                      ) : (
                        <span className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-sm flex items-center justify-center shrink-0">
                          {u.username.slice(0, 1).toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-bold text-sm text-slate-900 dark:text-white truncate">
                            {u.email}
                          </span>
                          {!targetIsOwner && (
                            <button
                              type="button"
                              onClick={async () => {
                                const nextBanned = !u.is_banned;
                                await adminAdjustUserDoc({ targetUser: u, isBanned: nextBanned });
                                setFeedback(
                                  nextBanned
                                    ? `Site Ban activated for ${u.email}. Global website access is now restricted.`
                                    : `Site Ban removed for ${u.email}. Global website access restored.`
                                );
                                await loadAdminData();
                              }}
                              className={`h-7 px-2.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 transition-colors active:scale-95 ${
                                u.is_banned
                                  ? 'bg-emerald-600 hover:bg-emerald-700 border-emerald-600 text-white'
                                  : 'bg-rose-600/10 hover:bg-rose-600 border-rose-500/40 text-rose-600 dark:text-rose-400 hover:text-white'
                              }`}
                            >
                              <Ban className="w-3 h-3" />
                              {u.is_banned ? 'Site Unban' : 'Site Ban'}
                            </button>
                          )}
                          <span className="text-xs text-slate-500 dark:text-slate-400">@{u.username}</span>
                          {targetIsOwner && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 text-[10px] font-extrabold">
                              <Crown className="w-2.5 h-2.5" />
                              OWNER
                            </span>
                          )}
                          {!targetIsBootstrapped && isTargetToolManager && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-purple-600 text-white text-[10px] font-extrabold">
                              <Store className="w-2.5 h-2.5" />
                              TOOL MANAGER
                            </span>
                          )}
                          {!targetIsBootstrapped && isTargetDelegatedAdmin && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 text-[10px] font-extrabold">
                              <ShieldCheck className="w-2.5 h-2.5" />
                              DELEGATED ADMIN
                            </span>
                          )}
                          {u.is_chat_blocked && (
                            <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400">CHAT BLOCKED</span>
                          )}
                          {u.is_banned && (
                            <span className="text-[11px] font-bold text-rose-700 dark:text-rose-500">SITE BANNED</span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 flex-wrap mt-1">
                          <span className="font-mono font-bold text-sm text-blue-600 dark:text-blue-400 tabular-nums">
                            Remaining Balance: {bal.primary} {bal.secondary ? `(${bal.secondary})` : ''}
                          </span>
                          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                            Purchases: <strong>{userPurchases.length}</strong>
                          </span>
                          <span className="font-mono text-[10px] text-slate-400 dark:text-slate-500 truncate max-w-[200px]">
                            UID: {u.id}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setInspectingUser(u)}
                        className="h-9 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5"
                      >
                        <PackageCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                        Purchases ({userPurchases.length})
                      </button>

                      <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 text-[10px] font-bold">
                        {(['PKR', 'USD'] as const).map((curr) => (
                          <button
                            key={curr}
                            type="button"
                            onClick={() => setAdminInputCurrency(curr)}
                            className={`px-1.5 py-1 rounded-md ${
                              adminInputCurrency === curr
                                ? 'fk-pill-violet-active'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {curr}
                          </button>
                        ))}
                      </div>
                      <input
                        type="number"
                        step={adminInputCurrency === 'PKR' ? '1' : '0.01'}
                        placeholder={adminInputCurrency === 'PKR' ? '+1000 or -500 Rs' : '+10 or -5 $'}
                        value={walletDeltas[u.id] || ''}
                        onChange={(e) =>
                          setWalletDeltas((p) => ({ ...p, [u.id]: e.target.value }))
                        }
                        className="w-32 h-9 px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-mono"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const raw = Number(walletDeltas[u.id]);
                          if (!Number.isFinite(raw) || raw === 0) return;
                          const deltaUsd =
                            adminInputCurrency === 'PKR'
                              ? Math.sign(raw) *
                                pkrToUsd(Math.abs(raw), liveSettings.usd_to_pkr_rate)
                              : raw;
                          if (!deltaUsd) return;
                          await adminAdjustUserDoc({ targetUser: u, walletDelta: deltaUsd });
                          setWalletDeltas((p) => ({ ...p, [u.id]: '' }));
                          setFeedback(`Adjusted wallet for ${u.email}.`);
                          await loadAdminData();
                        }}
                        className="h-9 px-3 rounded-xl fk-btn-gold-3d text-xs font-bold"
                      >
                        Credit / Deduct ({adminInputCurrency})
                      </button>

                      {!targetIsOwner && (
                        <>
                          <button
                            type="button"
                            onClick={async () => {
                              await adminAdjustUserDoc({
                                targetUser: u,
                                isChatBlocked: !u.is_chat_blocked,
                              });
                              setFeedback(
                                !u.is_chat_blocked
                                  ? `Blocked ${u.email} from community chat.`
                                  : `Restored chat access for ${u.email}.`
                              );
                              await loadAdminData();
                            }}
                            className={`h-9 px-3 rounded-xl border text-xs font-semibold flex items-center gap-1 ${
                              u.is_chat_blocked
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300'
                                : 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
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

                          {isBootstrappedAdminEmail(user.email) && !targetIsBootstrapped && isTargetElevated && (
                            <button
                              type="button"
                              disabled={dismissingUserId === u.id}
                              onClick={() => void handleDismissAdmin(u, targetRoleLabel)}
                              className="h-9 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 border border-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-all active:scale-95"
                              title="Immediately revoke admin/manager access and revert to normal user (preserves past sales & tools)"
                            >
                              <UserX className="w-3.5 h-3.5" />
                              {dismissingUserId === u.id ? 'Dismissing...' : 'Dismiss Admin'}
                            </button>
                          )}

                          {isBootstrappedAdminEmail(user.email) && !targetIsBootstrapped && !isTargetElevated && (
                            <button
                              type="button"
                              onClick={async () => {
                                await adminPromoteToolManager(u, user.email);
                                setFeedback(
                                  `Promoted ${u.email} to Tool Manager (restricted: My Tools, My Sales & Sale Alerts only — no full admin access).`
                                );
                                await loadAdminData();
                              }}
                              className="h-9 px-3 rounded-xl border border-purple-300 dark:border-purple-700 bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-200 hover:bg-purple-600 hover:text-white text-xs font-bold inline-flex items-center gap-1.5 transition-all active:scale-95"
                            >
                              <UserCog className="w-3.5 h-3.5" />
                              Make Tool Manager
                            </button>
                          )}

                          {isOwnerEmail(user.email) && !targetIsBootstrapped && !isTargetElevated && (
                            <button
                              type="button"
                              onClick={async () => {
                                await adminGrantRole(u.id, u.email);
                                setFeedback(`Granted full Admin role to ${u.email}.`);
                                await loadAdminData();
                              }}
                              className="h-9 px-3 rounded-xl border border-amber-300/40 dark:border-amber-500/30 text-amber-700 dark:text-amber-300 hover:bg-amber-500/15 text-[11px] font-semibold"
                              title="Owner-only: grants full Master Admin access"
                            >
                              Full Admin
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}

            {/* User Purchases Inspection Modal */}
            {inspectingUser && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                <div
                  className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
                  onClick={() => setInspectingUser(null)}
                />
                <div className="relative z-10 w-full max-w-2xl fk-modal-3d rounded-3xl overflow-hidden max-h-[85vh] flex flex-col">
                  <div className="px-5 py-4 border-b border-slate-200/60 dark:border-amber-300/20 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <h4 className="font-luxury fk-gold-text font-bold text-base truncate">
                        Purchases by @{inspectingUser.username}
                      </h4>
                      <p className="text-xs font-mono text-slate-500 dark:text-purple-200/70 truncate">
                        {inspectingUser.email} · Wallet:{' '}
                        {formatPriceDisplay(inspectingUser.wallet_balance, liveSettings).primary}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInspectingUser(null)}
                      className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  <div className="p-5 overflow-y-auto space-y-3">
                    {(purchasesByUser[inspectingUser.id] || []).length === 0 ? (
                      <div className="py-10 text-center text-sm text-slate-400">
                        This user has not purchased any products yet.
                      </div>
                    ) : (
                      (purchasesByUser[inspectingUser.id] || []).map((pur) => {
                        const paid = formatPriceDisplay(pur.price_paid, liveSettings);
                        return (
                          <div
                            key={pur.id}
                            className="p-3.5 rounded-2xl fk-well-3d flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <img
                                src={pur.product_image}
                                alt={pur.product_title}
                                className="w-14 h-12 rounded-xl object-cover bg-slate-200 dark:bg-slate-800 shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="font-display font-bold text-sm text-slate-900 dark:text-white truncate">
                                  {pur.product_title}
                                </div>
                                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                                  Key: {pur.license_key}
                                </div>
                                <div className="text-[11px] text-slate-400">
                                  {pur.purchase_mode === 'password' ? 'Key Protected' : 'Direct Buy'} ·{' '}
                                  {formatTimeAgo(pur.created_at)}
                                </div>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <span className="font-mono font-bold text-sm text-blue-600 dark:text-blue-400 tabular-nums block">
                                {paid.primary}
                              </span>
                              {paid.secondary && (
                                <span className="font-mono text-[10px] text-slate-400 tabular-nums block">
                                  {paid.secondary}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* OFFICIAL CHANNEL, ANNOUNCEMENTS & NOTIFICATIONS */}
      {section === 'channel' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="fk-card-3d rounded-3xl p-5 space-y-3.5">
            <h3 className="font-display font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
              <Radio className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              Post Official Channel Update
            </h3>
            <input
              type="text"
              placeholder="Update Title"
              value={postTitle}
              onChange={(e) => setPostTitle(e.target.value)}
              className={inputCls}
            />
            <textarea
              rows={3}
              placeholder="Write release notes, VIP drop details, or channel alert..."
              value={postContent}
              onChange={(e) => setPostContent(e.target.value)}
              className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Tag (VIP UPDATE)"
                value={postTag}
                onChange={(e) => setPostTag(e.target.value)}
                className={inputCls}
              />
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 px-2">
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
                className={inputCls}
              />
              <input
                type="text"
                placeholder="Button Label"
                value={postLinkLabel}
                onChange={(e) => setPostLinkLabel(e.target.value)}
                className={inputCls}
              />
            </div>
            <button
              type="button"
              onClick={async () => {
                if (!postTitle.trim() || !postContent.trim()) return;
                await adminAddChannelPost({
                  title: postTitle,
                  content: postContent,
                  tag: postTag,
                  linkUrl: postLink,
                  linkLabel: postLinkLabel,
                  isPinned: postPinned,
                });
                void sendPushNotificationViaServer('/api/push/broadcast', {
                  title: postTitle,
                  body: postContent.slice(0, 220),
                  url: '/?tab=channel',
                  type: 'release',
                });
                setPostTitle('');
                setPostContent('');
                setPostLink('');
                setPostLinkLabel('');
                setFeedback('Channel post published & push notification dispatched.');
              }}
              className="w-full h-10 rounded-xl fk-btn-gold-3d text-xs font-bold"
            >
              Publish Channel Update
            </button>

            <div className="space-y-2 pt-2">
              {channelPosts.map((cp) => (
                <div
                  key={cp.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl fk-well-3d text-xs"
                >
                  <span className="font-semibold truncate text-slate-900 dark:text-white">{cp.title}</span>
                  <button
                    type="button"
                    onClick={() => adminDeleteChannelPost(cp.id)}
                    className="text-rose-600 p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-5">
            <div className="fk-card-3d rounded-3xl p-5 space-y-3">
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                Top Announcement Bar Items
              </h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Scrolling announcement text..."
                  value={newAnnText}
                  onChange={(e) => setNewAnnText(e.target.value)}
                  className={inputCls}
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!newAnnText.trim()) return;
                    await adminAddAnnouncement(newAnnText, newAnnLink);
                    setNewAnnText('');
                    setNewAnnLink('');
                  }}
                  className="h-10 px-4 rounded-xl fk-btn-gold-3d text-xs font-bold shrink-0"
                >
                  Add
                </button>
              </div>
              <input
                type="url"
                placeholder="Optional link URL..."
                value={newAnnLink}
                onChange={(e) => setNewAnnLink(e.target.value)}
                className={inputCls}
              />
              <div className="space-y-2">
                {announcements.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl fk-well-3d text-xs"
                  >
                    <span className="truncate flex-1 text-slate-800 dark:text-slate-200">{a.text}</span>
                    <button
                      type="button"
                      onClick={() => adminDeleteAnnouncement(a.id)}
                      className="text-rose-600 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="fk-card-3d rounded-3xl p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                  <Bell className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  {editingNotifId
                    ? 'Edit Alert Notification'
                    : 'Alert Notifications (Voice & Text)'}
                </h3>
                <div className="flex items-center gap-2">
                  {editingNotifId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingNotifId(null);
                        setBcTitle('');
                        setBcBody('');
                        setBcAudioUrl('');
                        setBcType('system');
                      }}
                      className="text-xs font-semibold text-blue-600 dark:text-blue-400"
                    >
                      Cancel Edit
                    </button>
                  )}
                  <span className="text-[11px] font-mono text-blue-600 dark:text-blue-400 font-semibold">
                    {pushDevicesCount.total} devices
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  placeholder="Alert Title (e.g. New VIP Drop!)"
                  value={bcTitle}
                  onChange={(e) => setBcTitle(e.target.value)}
                  className={`sm:col-span-2 ${inputCls}`}
                />
                <select
                  value={bcType}
                  onChange={(e) =>
                    setBcType(e.target.value as 'system' | 'release' | 'deposit' | 'purchase')
                  }
                  className={inputCls}
                >
                  <option value="system">System Alert</option>
                  <option value="release">New Release</option>
                  <option value="deposit">Deposit Update</option>
                  <option value="purchase">Purchase Info</option>
                </select>
              </div>

              <textarea
                rows={2}
                placeholder="Alert message body (or leave short caption if sending Voice Alert)..."
                value={bcBody}
                onChange={(e) => setBcBody(e.target.value)}
                className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs outline-none"
              />

              {/* Voice Alert Recorder & Gallery Audio Uploader */}
              <div className="p-3 rounded-2xl fk-well-3d space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Mic className="w-3.5 h-3.5 text-purple-600 dark:text-amber-300" />
                    Admin Voice Alert (Optional)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        if (bcRecording) {
                          bcMediaRecorderRef.current?.stop();
                          setBcRecording(false);
                          return;
                        }
                        try {
                          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                          const recorder = new MediaRecorder(stream);
                          bcAudioChunksRef.current = [];
                          recorder.ondataavailable = (ev) => {
                            if (ev.data.size > 0) bcAudioChunksRef.current.push(ev.data);
                          };
                          recorder.onstop = async () => {
                            stream.getTracks().forEach((t) => t.stop());
                            const blob = new Blob(bcAudioChunksRef.current, {
                              type: recorder.mimeType || 'audio/webm',
                            });
                            if (blob.size < 200) return;
                            setUploadingField('alert_voice');
                            try {
                              const uploaded = await uploadMediaFile(blob, 'alert_voice', {
                                preferredKind: 'audio',
                              });
                              setBcAudioUrl(uploaded.url);
                            } catch (err) {
                              setFeedback(
                                err instanceof Error
                                  ? err.message
                                  : 'Could not upload recorded voice alert.'
                              );
                            } finally {
                              setUploadingField('');
                            }
                          };
                          bcMediaRecorderRef.current = recorder;
                          recorder.start();
                          setBcRecording(true);
                        } catch {
                          setFeedback('Microphone permission is required to record a voice alert.');
                        }
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 active:scale-95 ${
                        bcRecording
                          ? 'bg-rose-600 text-white animate-pulse'
                          : 'fk-btn-violet-3d'
                      }`}
                    >
                      {bcRecording ? (
                        <>
                          <Square className="w-3 h-3 fill-white" />
                          Stop Recording
                        </>
                      ) : (
                        <>
                          <Mic className="w-3.5 h-3.5" />
                          Record Voice
                        </>
                      )}
                    </button>

                    <label className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer hover:border-blue-500">
                      <Upload className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      {uploadingField === 'alert_voice' ? 'Uploading...' : 'Audio File'}
                      <input
                        type="file"
                        accept="audio/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          handleUpload(
                            file,
                            'alert_voice',
                            (url) => setBcAudioUrl(url),
                            'audio'
                          );
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                {bcAudioUrl && (
                  <div className="flex items-center gap-2 pt-1">
                    <ResolvedAudio src={bcAudioUrl} controls className="flex-1 h-8" />
                    <button
                      type="button"
                      onClick={() => setBcAudioUrl('')}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 text-[11px] font-semibold shrink-0"
                    >
                      Clear
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={sendingBroadcast || uploadingField === 'alert_voice'}
                onClick={async () => {
                  const titleText = bcTitle.trim() || (bcAudioUrl ? 'Admin Voice Alert' : '');
                  const bodyText = bcBody.trim() || (bcAudioUrl ? 'Tap play to listen to admin voice alert.' : '');
                  if (!titleText || (!bodyText && !bcAudioUrl)) return;
                  setSendingBroadcast(true);
                  try {
                    if (editingNotifId) {
                      await adminUpdateNotification({
                        id: editingNotifId,
                        title: titleText,
                        body: bodyText,
                        type: bcType,
                        audioUrl: bcAudioUrl,
                      });
                      setFeedback('Alert notification updated for all users.');
                      setEditingNotifId(null);
                    } else {
                      const pushType = bcType === 'release' ? 'release' : 'system';
                      await adminBroadcastNotification(titleText, bodyText, pushType, bcAudioUrl);
                      const pushRes = await sendPushNotificationViaServer('/api/push/broadcast', {
                        title: titleText,
                        body: bodyText,
                        url: '/?tab=catalog',
                        type: pushType === 'release' ? 'release' : 'broadcast',
                      });
                      setFeedback(
                        pushRes.dispatched
                          ? `Broadcast saved & FCM push sent to ${pushRes.dispatched} device(s).`
                          : 'Live alert notification sent to all active users.'
                      );
                    }
                    setBcTitle('');
                    setBcBody('');
                    setBcAudioUrl('');
                    setBcType('system');
                    const refreshed = await adminFetchAllNotifications().catch(() => []);
                    setAdminNotifications(refreshed);
                  } finally {
                    setSendingBroadcast(false);
                  }
                }}
                className="w-full h-10 rounded-xl fk-btn-gold-3d disabled:opacity-60 text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.98]"
              >
                <Send className="w-3.5 h-3.5" />
                {sendingBroadcast
                  ? 'Saving...'
                  : editingNotifId
                  ? 'Save Alert Changes'
                  : 'Send Alert Notification to All Users'}
              </button>

              {/* All Old & New Alert Notifications Management (Edit / Delete ONLY inside Admin Panel) */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <span>All Sent Alerts ({adminNotifications.length})</span>
                  <span>Old &amp; New</span>
                </div>
                <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                  {adminNotifications.length === 0 ? (
                    <div className="py-4 text-center text-xs text-slate-400">
                      No alert notifications found.
                    </div>
                  ) : (
                    adminNotifications.map((n) => (
                      <div
                        key={n.id}
                        className="p-3 rounded-xl fk-well-3d space-y-1.5 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-slate-900 dark:text-white">
                                {n.title}
                              </span>
                              <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                {n.type}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {n.user_id === 'ALL' ? 'Broadcast' : n.user_id} · {formatTimeAgo(n.created_at)}
                              </span>
                            </div>
                            {n.body && (
                              <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 break-words">
                                {n.body}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNotifId(n.id);
                                setBcTitle(n.title);
                                setBcBody(n.body);
                                setBcType(n.type);
                                setBcAudioUrl(n.audio_url || '');
                              }}
                              title="Edit notification"
                              className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/60"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await adminDeleteNotification(n.id);
                                setAdminNotifications((prev) =>
                                  prev.filter((item) => item.id !== n.id)
                                );
                                if (editingNotifId === n.id) {
                                  setEditingNotifId(null);
                                  setBcTitle('');
                                  setBcBody('');
                                  setBcAudioUrl('');
                                }
                                setFeedback('Alert notification deleted.');
                              }}
                              title="Delete notification"
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        {n.audio_url && (
                          <ResolvedAudio src={n.audio_url} controls className="w-full h-8" />
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SHOWCASE BANNERS & CUSTOM CATEGORY ICONS */}
      {section === 'banners' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="fk-card-3d rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                {editingBannerId ? 'Edit Showcase Banner' : 'Hero Showcase Slides & Banners'}
              </h3>
              {editingBannerId && (
                <button
                  type="button"
                  onClick={resetBannerForm}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            {/* Quick Pick Product for Banner Background + Buy Now */}
            <div className="p-3 rounded-2xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/60 space-y-1.5">
              <label className="block text-[11px] font-bold text-blue-800 dark:text-blue-300">
                Link Product (Auto-fills Product Photo in Background + Buy Now Button)
              </label>
              <select
                value={banProductId}
                onChange={(e) => {
                  const pid = e.target.value;
                  setBanProductId(pid);
                  const found = products.find((p) => p.id === pid);
                  if (found) {
                    setBanImage(found.image_url);
                    setBanMediaType(found.media_type || 'image');
                    setBanTitle(found.title.toUpperCase());
                    setBanHighlight(found.badge || 'INSTANT UNLOCK');
                    setBanSubtitle(found.notice_text || found.description);
                    setBanTarget('product');
                    setBanCta(`BUY NOW · ${formatPriceDisplay(found.price, liveSettings, found.price_pkr).primary}`);
                  }
                }}
                className={inputCls}
              >
                <option value="">-- Choose Product Photo / Video (Optional) --</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} ({formatPriceDisplay(p.price, liveSettings, p.price_pkr).primary})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Kicker (FEATURED TOOLKIT)"
                value={banKicker}
                onChange={(e) => setBanKicker(e.target.value)}
                className={inputCls}
              />
              <select
                value={banPlacement}
                onChange={(e) => setBanPlacement(e.target.value as 'hero' | 'secondary')}
                className={inputCls}
              >
                <option value="hero">Hero Showcase Slide</option>
                <option value="secondary">Secondary Promo</option>
              </select>
            </div>
            <input
              type="text"
              placeholder="Main Headline"
              value={banTitle}
              onChange={(e) => setBanTitle(e.target.value)}
              className={inputCls}
            />
            <input
              type="text"
              placeholder="Blue Highlight Line"
              value={banHighlight}
              onChange={(e) => setBanHighlight(e.target.value)}
              className={inputCls}
            />
            <input
              type="text"
              placeholder="Subtitle text..."
              value={banSubtitle}
              onChange={(e) => setBanSubtitle(e.target.value)}
              className={inputCls}
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Button Label (BUY NOW)"
                value={banCta}
                onChange={(e) => setBanCta(e.target.value)}
                className={inputCls}
              />
              <select
                value={banTarget}
                onChange={(e) =>
                  setBanTarget(e.target.value as 'catalog' | 'channel' | 'wallet' | 'chat' | 'product')
                }
                className={inputCls}
              >
                <option value="product">Buy Linked Product (Buy Now)</option>
                <option value="catalog">Open Shop Catalog</option>
                <option value="wallet">Open Wallet</option>
                <option value="chat">Open Live Chat</option>
                <option value="channel">Open Channel</option>
              </select>
            </div>

            {/* Direct Gallery Photo & Video Buttons for Banner / Hero Diagram */}
            <div className="space-y-2 p-3 rounded-2xl fk-well-3d">
              <span className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                Banner Background Media (Direct from Gallery)
              </span>
              <div className="grid grid-cols-2 gap-2">
                <label className="h-10 px-3 rounded-xl fk-btn-gold-3d text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer active:scale-95">
                  <ImageIcon className="w-3.5 h-3.5" />
                  {uploadingField === 'banners_img' ? 'Uploading...' : 'Photo (Gallery)'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      handleUpload(
                        file,
                        'banners_img',
                        (url) => {
                          setBanImage(url);
                          setBanMediaType('image');
                        },
                        'image'
                      );
                    }}
                    className="hidden"
                  />
                </label>
                <label className="h-10 px-3 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer border border-slate-700 active:scale-95">
                  <Video className="w-3.5 h-3.5 text-blue-400" />
                  {uploadingField === 'banners_vid' ? 'Uploading...' : 'Video (Max 100MB)'}
                  <input
                    type="file"
                    accept="video/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      handleUpload(
                        file,
                        'banners_vid',
                        (url) => {
                          setBanImage(url);
                          setBanMediaType('video');
                        },
                        'video'
                      );
                    }}
                    className="hidden"
                  />
                </label>
              </div>
              {(uploadProgress || uploadError) && (
                <div
                  className={`p-2 rounded-xl text-xs font-medium ${
                    uploadError
                      ? 'bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                      : 'bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                  }`}
                >
                  {uploadError || uploadProgress}
                </div>
              )}
              <input
                type="text"
                placeholder="Or paste Banner Photo/Video URL"
                value={banImage}
                onChange={(e) => setBanImage(e.target.value)}
                className={inputCls}
              />

              {banImage && (
                <div
                  style={{ height: `${Math.min(200, Math.max(100, Math.round(banHeight * 0.5)))}px` }}
                  className="w-full rounded-xl bg-slate-950 overflow-hidden border border-slate-200 dark:border-slate-700"
                >
                  {banMediaType === 'video' ? (
                    looksLikeImageOnlyUrl(banImage) ? (
                      <div className="w-full h-full flex flex-col items-center justify-center text-center px-4 bg-slate-900 text-slate-300">
                        <Video className="w-6 h-6 text-blue-400 mb-1" />
                        <div className="text-xs font-semibold text-white">Video Mode Ready</div>
                        <div className="text-[11px] text-slate-400">
                          Tap Video (Gallery) above or paste an MP4/WebM link.
                        </div>
                      </div>
                    ) : (
                      <ResolvedVideo
                        src={banImage}
                        controls
                        muted
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-cover"
                      />
                    )
                  ) : (
                    <ResolvedImage
                      src={banImage}
                      alt="Banner preview"
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
              )}

              {/* Banner & Video Size Increase/Decrease Controls */}
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-600 dark:text-slate-300">
                    Slide/Video Height: <span className="font-mono font-bold text-blue-600 dark:text-blue-400">{banHeight}px</span>
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setBanHeight((h) => Math.max(160, h - 35))}
                      className="h-7 px-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-bold flex items-center gap-1"
                    >
                      <Minimize2 className="w-3 h-3" />
                      -
                    </button>
                    <button
                      type="button"
                      onClick={() => setBanHeight((h) => Math.min(560, h + 35))}
                      className="h-7 px-2.5 rounded-lg fk-btn-gold-3d text-xs font-bold flex items-center gap-1"
                    >
                      <Maximize2 className="w-3 h-3" />
                      + Increase Size
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={160}
                  max={560}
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
                if (editingBannerId) {
                  const existing = banners.find((x) => x.id === editingBannerId);
                  await adminUpdateBanner(editingBannerId, {
                    kicker: banKicker,
                    title: banTitle,
                    highlight: banHighlight,
                    subtitle: banSubtitle,
                    ctaLabel: banCta || 'BUY NOW',
                    ctaTarget: banTarget,
                    productId: banProductId,
                    placement: banPlacement,
                    mediaUrl: banImage,
                    mediaType: banMediaType,
                    bannerHeight: banHeight,
                    sortOrder: existing?.sort_order || 1,
                  });
                  setFeedback('Showcase banner updated.');
                  resetBannerForm();
                } else {
                  await adminAddBanner({
                    kicker: banKicker,
                    title: banTitle,
                    highlight: banHighlight,
                    subtitle: banSubtitle,
                    ctaLabel: banCta || 'BUY NOW',
                    ctaTarget: banTarget,
                    productId: banProductId,
                    placement: banPlacement,
                    mediaUrl: banImage,
                    mediaType: banMediaType,
                    bannerHeight: banHeight,
                    sortOrder: banners.length + 1,
                  });
                  setFeedback('Showcase slide added.');
                  resetBannerForm();
                }
              }}
              className="w-full h-10 rounded-xl fk-btn-gold-3d text-xs font-bold"
            >
              {editingBannerId ? 'Save Banner Changes' : 'Add Showcase Slide / Banner'}
            </button>

            <div className="space-y-2 pt-2">
              {banners.map((b) => (
                <div
                  key={b.id}
                  className="p-2.5 rounded-xl fk-well-3d text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium text-slate-900 dark:text-white">
                      [{b.placement}/{b.media_type || 'image'}] {b.title} {b.highlight}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditBanner(b)}
                        className="text-blue-600 p-1"
                        title="Edit banner"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => adminDeleteBanner(b.id)}
                        className="text-rose-600 p-1"
                        title="Delete banner"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-500 shrink-0">
                      Size ({b.banner_height || 250}px):
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        adminUpdateBannerHeight(b, Math.max(160, (b.banner_height || 250) - 35))
                      }
                      className="px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-[11px] font-bold"
                    >
                      -
                    </button>
                    <input
                      type="range"
                      min={160}
                      max={560}
                      defaultValue={b.banner_height || 250}
                      onMouseUp={(e) =>
                        adminUpdateBannerHeight(b, Number((e.target as HTMLInputElement).value))
                      }
                      onTouchEnd={(e) =>
                        adminUpdateBannerHeight(b, Number((e.target as HTMLInputElement).value))
                      }
                      className="flex-1 accent-blue-600"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        adminUpdateBannerHeight(b, Math.min(560, (b.banner_height || 250) + 35))
                      }
                      className="px-2 py-0.5 rounded fk-btn-gold-3d text-[11px] font-bold"
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Custom Category Icons with Dynamic Aspect Ratio & Fit */}
          <div className="fk-card-3d rounded-3xl p-5 space-y-3 h-fit">
            <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
              Categories &amp; Dynamic Icon Aspect Ratio
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Category name"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                className={inputCls}
              />
              <select
                value={newCatIcon}
                onChange={(e) => setNewCatIcon(e.target.value)}
                className={inputCls}
              >
                <option value="Shield">Shield</option>
                <option value="Smartphone">Apps</option>
                <option value="Terminal">Scripts</option>
                <option value="Radar">OSINT</option>
                <option value="Key">Keys</option>
                <option value="Cpu">Dev</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Icon Shape / Aspect
                </label>
                <select
                  value={newCatShape}
                  onChange={(e) => setNewCatShape(e.target.value as IconShape)}
                  className={inputCls}
                >
                  <option value="circle">Circular (1:1)</option>
                  <option value="square">Square (Rounded 1:1)</option>
                  <option value="rect">Rectangular (Wide 4:3)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Image Fit Mode
                </label>
                <select
                  value={newCatFit}
                  onChange={(e) => setNewCatFit(e.target.value as IconFit)}
                  className={inputCls}
                >
                  <option value="cover">Crop / Fill (Cover)</option>
                  <option value="contain">Fit Full Image (Contain)</option>
                </select>
              </div>
            </div>
            <div className="flex gap-2">
              <label className="flex-1 h-10 px-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 fk-well-3d text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center justify-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                {newCatCustomIcon ? 'Custom Icon Ready' : 'Upload Custom Category Icon'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    handleUpload(e.target.files?.[0], 'category_icons', (url) =>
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
                  await adminAddCategory({
                    name: newCatName,
                    icon: newCatIcon,
                    customIconUrl: newCatCustomIcon,
                    iconShape: newCatShape,
                    iconFit: newCatFit,
                    sortOrder: categories.length + 1,
                  });
                  setNewCatName('');
                  setNewCatCustomIcon('');
                }}
                className="h-10 px-4 rounded-xl fk-btn-gold-3d text-xs font-bold shrink-0"
              >
                Add Category
              </button>
            </div>

            <div className="space-y-2 pt-2">
              {categories.map((c) => {
                const shape = c.icon_shape || 'circle';
                const fit = c.icon_fit || 'cover';
                const boxShapeCls =
                  shape === 'rect'
                    ? 'w-12 h-8 rounded-xl'
                    : shape === 'square'
                    ? 'w-9 h-9 rounded-xl'
                    : 'w-9 h-9 rounded-full';
                return (
                  <div
                    key={c.id}
                    className="p-2.5 rounded-xl fk-well-3d text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {c.custom_icon_url ? (
                          <img
                            src={c.custom_icon_url}
                            alt={c.name}
                            className={`${boxShapeCls} ${
                              fit === 'contain' ? 'object-contain p-0.5 bg-white dark:bg-slate-800' : 'object-cover'
                            } border border-slate-200 dark:border-slate-700 shrink-0`}
                          />
                        ) : (
                          <span
                            className={`${boxShapeCls} bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-[10px] font-bold text-slate-500 dark:text-slate-300 shrink-0`}
                          >
                            {c.icon.slice(0, 3)}
                          </span>
                        )}
                        <span className="font-semibold truncate text-slate-900 dark:text-white">{c.name}</span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <label className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:text-blue-600 cursor-pointer">
                          Icon
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) =>
                              handleUpload(e.target.files?.[0], `cat_${c.id}`, async (url) => {
                                await adminUpdateCategoryIcon(c.id, url);
                              })
                            }
                            className="hidden"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => adminDeleteCategory(c.id)}
                          className="text-rose-600 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <select
                        value={shape}
                        onChange={(e) =>
                          adminUpdateCategoryStyle(c.id, e.target.value as IconShape, fit)
                        }
                        className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                      >
                        <option value="circle">Circular (1:1)</option>
                        <option value="square">Square (1:1)</option>
                        <option value="rect">Rectangular (Wide)</option>
                      </select>
                      <select
                        value={fit}
                        onChange={(e) =>
                          adminUpdateCategoryStyle(c.id, shape, e.target.value as IconFit)
                        }
                        className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                      >
                        <option value="cover">Cover / Crop</option>
                        <option value="contain">Contain / Full Fit</option>
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* LINK PREVIEW & STORE LOGO SETTINGS */}
      {section === 'link_preview' && (() => {
        const isValidBrandUrlOrPath = (val: string): boolean => {
          const trimmed = val.trim();
          if (!trimmed) return false;
          if (/^https?:\/\//i.test(trimmed)) return true;
          return (
            trimmed.startsWith('/') &&
            !trimmed.startsWith('//') &&
            !trimmed.includes('..') &&
            /^\/[a-zA-Z0-9_./?=&%-]+$/.test(trimmed)
          );
        };

        const currentSavedUrl = (
          draftSettings.link_preview_image_url ||
          draftSettings.store_logo_url ||
          '/brand-dp.jpg'
        ).trim();
        const activePreviewImage =
          pendingBrandObjectUrl ||
          currentSavedUrl ||
          '/brand-dp.jpg';
        const activeLogoPreview =
          pendingBrandObjectUrl ||
          (draftSettings.store_logo_url || draftSettings.link_preview_image_url || '/brand-dp.jpg').trim();
        const previewTitle =
          (draftSettings.link_preview_title || '').trim() ||
          'Fadi King MD Digital Store — Official Fadi King Store & VIP Toolkit';
        const previewDescription =
          (draftSettings.link_preview_description || '').trim() ||
          'Fadi King MD Digital Store (Fadi King Store, Fahad King Store & Mr Fadi King Store) — Official FADI KING MD VIP digital toolkit, pro apps, security utilities, and instant wallet delivery.';

        const handlePickBrandPhoto = (file?: File) => {
          setBrandSaveError('');
          setFeedback('');
          if (!file) return;
          const rawType = (file.type || '').toLowerCase();
          if (
            !rawType.startsWith('image/') &&
            !/\.(png|jpe?g|webp|gif|svg|bmp|avif)$/i.test(file.name || '')
          ) {
            setBrandSaveError('Please select a valid image file from your gallery (PNG, JPG, WebP, or GIF).');
            return;
          }
          if (pendingBrandObjectUrl) {
            URL.revokeObjectURL(pendingBrandObjectUrl);
          }
          const localUrl = URL.createObjectURL(file);
          setPendingBrandFile(file);
          setPendingBrandObjectUrl(localUrl);
        };

        const handleSaveBrandPreview = async () => {
          setBrandSaveError('');
          setFeedback('');
          setBrandSaving(true);
          try {
            let finalPreviewUrl = (draftSettings.link_preview_image_url || '').trim();
            let finalLogoUrl = (draftSettings.store_logo_url || '').trim();

            if (pendingBrandFile) {
              const uploaded = await uploadBrandPreviewToFirebaseStorage(
                pendingBrandFile,
                (status) => setBrandSaveProgress(status)
              );
              finalPreviewUrl = uploaded.url;
              if (brandSyncToLogo || !finalLogoUrl) {
                finalLogoUrl = uploaded.url;
              }
            } else {
              if (finalPreviewUrl && !isValidBrandUrlOrPath(finalPreviewUrl)) {
                throw new Error(
                  'Link Preview URL must start with https:// or / (or pick an image from gallery).'
                );
              }
              if (brandSyncToLogo && finalPreviewUrl) {
                finalLogoUrl = finalPreviewUrl;
              }
            }

            setBrandSaveProgress('Saving to Firestore & updating WhatsApp meta tags...');
            const updatedSettings: SiteSettings = {
              ...draftSettings,
              link_preview_image_url: finalPreviewUrl || '/brand-dp.jpg',
              store_logo_url: finalLogoUrl || finalPreviewUrl || '/brand-dp.jpg',
              link_preview_title: previewTitle,
              link_preview_description: previewDescription,
            };

            await adminSaveStoreSettings(updatedSettings);
            setDraftSettings(updatedSettings);

            // Invalidate Express/SSR crawler cache so WhatsApp & social bots get the latest URL immediately
            const token = await auth.currentUser?.getIdToken().catch(() => '');
            await fetch('/api/og/refresh', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
              },
            }).catch(() => {});

            if (pendingBrandObjectUrl) {
              URL.revokeObjectURL(pendingBrandObjectUrl);
            }
            setPendingBrandFile(null);
            setPendingBrandObjectUrl('');
            setBrandSaveProgress('');
            setFeedback(
              'Store DP, og:image & WhatsApp link preview updated live across website and crawlers!'
            );
          } catch (err) {
            setBrandSaveError(
              err instanceof Error ? err.message : 'Failed to save Link Preview & Store Logo.'
            );
          } finally {
            setBrandSaving(false);
            setBrandSaveProgress('');
          }
        };

        const handleResetDefaultPreview = async () => {
          setBrandSaveError('');
          setFeedback('');
          setBrandSaving(true);
          try {
            if (pendingBrandObjectUrl) {
              URL.revokeObjectURL(pendingBrandObjectUrl);
            }
            setPendingBrandFile(null);
            setPendingBrandObjectUrl('');
            const updatedSettings: SiteSettings = {
              ...draftSettings,
              link_preview_image_url: '/brand-dp.jpg',
              store_logo_url: '/brand-dp.jpg',
            };
            await adminSaveStoreSettings(updatedSettings);
            setDraftSettings(updatedSettings);
            const token = await auth.currentUser?.getIdToken().catch(() => '');
            await fetch('/api/og/refresh', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
              },
            }).catch(() => {});
            setFeedback('Restored official FADI KING STORE golden FK emblem DP.');
          } catch (err) {
            setBrandSaveError(
              err instanceof Error ? err.message : 'Failed to reset link preview settings.'
            );
          } finally {
            setBrandSaving(false);
          }
        };

        return (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left Column: Photo Picker, Pre-Upload Preview & Save Action */}
            <div className="fk-card-3d rounded-3xl p-5 space-y-4">
              <div>
                <div className="flex items-center gap-2">
                  <Share2 className="w-4 h-4 text-blue-600 dark:text-amber-300" />
                  <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                    Link Preview &amp; Store Logo Settings
                  </h3>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  Select any photo from your mobile or computer gallery, inspect the live preview below, then click{' '}
                  <strong className="text-slate-700 dark:text-slate-200">Save &amp; Update Preview</strong> to upload to cloud storage and automatically update WhatsApp/social meta tags (<code className="font-mono">og:image</code>, <code className="font-mono">twitter:image</code>) and your main store logo.
                </p>
              </div>

              {brandSaveError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium">
                  {brandSaveError}
                </div>
              )}

              {/* Gallery Upload Picker */}
              <div className="p-4 rounded-2xl fk-well-3d border-dashed border-amber-300/40 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-blue-600 dark:text-amber-300" />
                    Gallery Photo Upload (PNG / JPG / WebP)
                  </span>
                  {pendingBrandFile && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-200 text-[10px] font-bold">
                      Ready to Upload ({Math.max(1, Math.round(pendingBrandFile.size / 1024))} KB)
                    </span>
                  )}
                </div>

                {/* Live Pre-Upload Thumbnail Preview */}
                <div className="relative rounded-2xl overflow-hidden bg-slate-950 border border-slate-200 dark:border-slate-700 h-44 flex items-center justify-center">
                  <img
                    src={activePreviewImage}
                    alt="Link preview thumbnail"
                    className="w-full h-full object-contain"
                  />
                  <div className="absolute top-2 left-2 px-2.5 py-1 rounded-lg bg-black/75 backdrop-blur-xs text-[10px] font-bold text-white flex items-center gap-1.5">
                    <Eye className="w-3 h-3 text-amber-300" />
                    {pendingBrandFile
                      ? `Live Preview (Before Upload): ${pendingBrandFile.name}`
                      : currentSavedUrl === '/brand-dp.jpg'
                      ? 'Official FK Store DP Active'
                      : 'Active Saved Preview'}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <label className="flex-1 min-w-[180px] h-10 px-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-blue-500 dark:hover:border-amber-300 text-xs font-bold text-slate-800 dark:text-white flex items-center justify-center gap-2 cursor-pointer transition-colors">
                    <Upload className="w-4 h-4 text-blue-600 dark:text-amber-300" />
                    <span>
                      {pendingBrandFile
                        ? 'Change Selected Photo'
                        : 'Choose Photo from Gallery'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={brandSaving}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        handlePickBrandPhoto(file);
                      }}
                      className="hidden"
                    />
                  </label>

                  {pendingBrandFile && (
                    <button
                      type="button"
                      disabled={brandSaving}
                      onClick={() => {
                        if (pendingBrandObjectUrl) URL.revokeObjectURL(pendingBrandObjectUrl);
                        setPendingBrandFile(null);
                        setPendingBrandObjectUrl('');
                      }}
                      className="h-10 px-3 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold"
                    >
                      Cancel Selection
                    </button>
                  )}
                </div>
              </div>

              {/* Sync Toggle + Editable OG Fields */}
              <label className="flex items-center gap-2.5 p-3 rounded-xl fk-well-3d cursor-pointer">
                <input
                  type="checkbox"
                  checked={brandSyncToLogo}
                  onChange={(e) => setBrandSyncToLogo(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-600"
                />
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Automatically update Website Main Logo &amp; Header Emblem with this photo
                </span>
              </label>

              <div className="space-y-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Public Link Preview Image URL (Cloud / HTTPS)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="/brand-dp.jpg or https://..."
                      value={draftSettings.link_preview_image_url || ''}
                      onChange={(e) =>
                        setDraftSettings((prev) => ({
                          ...prev,
                          link_preview_image_url: e.target.value,
                        }))
                      }
                      className={inputCls}
                    />
                    {draftSettings.link_preview_image_url && (
                      <button
                        type="button"
                        onClick={() => {
                          const raw = draftSettings.link_preview_image_url || '';
                          const copyVal = raw.startsWith('/')
                            ? `${
                                typeof window !== 'undefined' &&
                                window.location.origin &&
                                !/localhost|127\.0\.0\.1|ais-dev-|ais-pre-|\.run\.app/i.test(
                                  window.location.origin
                                )
                                  ? window.location.origin
                                  : 'https://fadi-king-store11.vercel.app'
                              }${raw}`
                            : raw;
                          navigator.clipboard?.writeText(copyVal);
                          setBrandCopied(true);
                          window.setTimeout(() => setBrandCopied(false), 1800);
                        }}
                        title="Copy public image URL"
                        className="h-10 px-3 rounded-xl fk-pill-dark-3d text-slate-700 dark:text-amber-100 text-xs font-semibold flex items-center gap-1 shrink-0 hover:border-amber-300/60"
                      >
                        {brandCopied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                        {brandCopied ? 'Copied' : 'Copy'}
                      </button>
                    )}
                  </div>
                </div>

                {!brandSyncToLogo && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Separate Main Store Logo URL (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="/brand-dp.jpg or https://..."
                      value={draftSettings.store_logo_url || ''}
                      onChange={(e) =>
                        setDraftSettings((prev) => ({
                          ...prev,
                          store_logo_url: e.target.value,
                        }))
                      }
                      className={inputCls}
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Share Card Title (og:title &amp; twitter:title)
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={draftSettings.link_preview_title || ''}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        link_preview_title: e.target.value,
                      }))
                    }
                    placeholder="Fadi King MD Digital Store — Official Fadi King Store & VIP Toolkit"
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Share Card Description (og:description)
                  </label>
                  <textarea
                    rows={2}
                    maxLength={300}
                    value={draftSettings.link_preview_description || ''}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        link_preview_description: e.target.value,
                      }))
                    }
                    placeholder="Official FADI KING MD VIP digital toolkit, pro apps, security utilities, and instant wallet delivery."
                    className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  disabled={brandSaving}
                  onClick={() => void handleSaveBrandPreview()}
                  className="flex-1 min-w-[200px] h-11 px-4 rounded-xl bg-gradient-to-r from-[#FFE08A] via-[#E5B84B] to-[#C28E2B] hover:brightness-105 disabled:opacity-60 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-2 shadow-md shadow-amber-400/20 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  {brandSaving
                    ? brandSaveProgress || 'Uploading & Updating...'
                    : 'Save & Update Preview'}
                </button>

                {(currentSavedUrl !== '/brand-dp.jpg' || pendingBrandFile) && (
                  <button
                    type="button"
                    disabled={brandSaving}
                    onClick={() => void handleResetDefaultPreview()}
                    className="h-11 px-3.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 text-xs font-semibold"
                  >
                    Reset Default
                  </button>
                )}
              </div>
            </div>

            {/* Right Column: Live WhatsApp / Social Card & Store Header Logo Previews */}
            <div className="space-y-4">
              {/* WhatsApp / Telegram Share Preview Mockup */}
              <div className="fk-card-3d rounded-3xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-emerald-500" />
                    Live WhatsApp / Social Link Preview
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                    og:image Live Card
                  </span>
                </div>

                <div className="rounded-2xl bg-[#E7FFDB] dark:bg-[#0B2922] p-3 border border-emerald-200 dark:border-emerald-900/60 space-y-2 max-w-md">
                  <div className="rounded-xl overflow-hidden bg-white dark:bg-[#101C2B] border border-black/10 dark:border-white/10 shadow-xs">
                    <div className="h-44 w-full bg-[#090816] flex items-center justify-center overflow-hidden">
                      <img
                        src={activePreviewImage}
                        alt="WhatsApp social preview"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-3 space-y-1">
                      <div className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2">
                        {previewTitle}
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2 leading-snug">
                        {previewDescription}
                      </div>
                      <div className="text-[10px] font-mono text-slate-400 pt-0.5 truncate">
                        fadi-king-store11.vercel.app
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <div className="text-xs font-mono text-blue-600 dark:text-sky-300 underline truncate">
                      https://fadi-king-store11.vercel.app/
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const baseOrigin =
                          typeof window !== 'undefined' &&
                          window.location.origin &&
                          !/localhost|127\.0\.0\.1|ais-dev-|ais-pre-|\.run\.app/i.test(
                            window.location.origin
                          )
                            ? window.location.origin
                            : 'https://fadi-king-store11.vercel.app';
                        const freshShareUrl = `${baseOrigin}/?v=${Math.floor(Date.now() / 1000)}`;
                        navigator.clipboard?.writeText(freshShareUrl);
                        setShareLinkCopied(true);
                        window.setTimeout(() => setShareLinkCopied(false), 2500);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 shrink-0 active:scale-95"
                    >
                      {shareLinkCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {shareLinkCopied ? 'Fresh Link Copied!' : 'Copy Fresh Share Link'}
                    </button>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  <strong>WhatsApp Tip:</strong> WhatsApp caches previously shared exact links for several days. Use <strong>Copy Fresh Share Link</strong> (<code className="font-mono">?v=...</code>) whenever you update your DP so WhatsApp fetches the new emblem immediately.
                </p>
              </div>

              {/* Website Header & Store Logo Live Preview */}
              <div className="fk-card-3d rounded-3xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Crown className="w-3.5 h-3.5 text-amber-400" />
                    Website Header &amp; Store Logo Preview
                  </span>
                  <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                    Synced with Top Bar, Drawer &amp; Browser Tab Icon
                  </span>
                </div>

                <div className="rounded-2xl bg-[#090816] border border-amber-300/30 p-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {activeLogoPreview ? (
                      <img
                        src={activeLogoPreview}
                        alt="Store logo preview"
                        className="w-9 h-9 rounded-xl object-cover border border-amber-300/60 shadow-xs shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-300 to-purple-600 text-slate-950 flex items-center justify-center shrink-0">
                        <Crown className="w-4 h-4" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="font-display font-extrabold text-sm text-amber-200 truncate">
                        {draftSettings.site_name || 'FADI KING STORE'}
                      </div>
                      <div className="text-[9px] font-semibold tracking-wider text-slate-400 uppercase truncate">
                        {draftSettings.site_tagline || 'THE ULTIMATE VIP DIGITAL STORE'}
                      </div>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#17162B] border border-white/15 text-[10px] font-mono font-bold text-white shrink-0">
                    PKR Rs
                  </span>
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  <strong>Dynamic Crawler Ready:</strong> Every link share request to your server reads the live <code className="font-mono">/settings/store</code> document from Firestore and injects the updated <code className="font-mono">og:image</code>, <code className="font-mono">twitter:image</code>, and favicon tags into the page HTML before WhatsApp, Telegram, or Facebook bots parse it.
                </p>
              </div>
            </div>
          </div>
        );
      })()}

      {/* BOTTOM OFFER BANNER EDITOR */}
      {section === 'promo_banner' && (() => {
        const DEFAULT_LEFT_IMG = '/assets/aistudio/offer_vault_safe.png';
        const DEFAULT_RIGHT_IMG = '/assets/aistudio/offer_vip_boxes.png';
        const isEnabled = draftSettings.promo_banner_enabled !== false;
        const eyebrow = draftSettings.promo_banner_eyebrow ?? 'EXCLUSIVE ACCESS';
        const title = draftSettings.promo_banner_title ?? 'VIP TOOL BUNDLE';
        const subtitle = draftSettings.promo_banner_subtitle ?? 'Instant Delivery On VIP Tools';
        const cta = draftSettings.promo_banner_cta ?? 'ORDER NOW';
        const targetCategory = draftSettings.promo_banner_category ?? 'all';
        const leftImg = (draftSettings.promo_banner_left_img || '').trim() || DEFAULT_LEFT_IMG;
        const rightImg = (draftSettings.promo_banner_right_img || '').trim() || DEFAULT_RIGHT_IMG;

        const handlePromoImageUpload = async (side: 'left' | 'right', file?: File) => {
          if (!file) return;
          setPromoBannerError('');
          setPromoBannerUploading(side);
          try {
            const uploaded = await uploadMediaFile(file, 'banners', {
              preferredKind: 'image',
            });
            setDraftSettings((prev) => ({
              ...prev,
              ...(side === 'left'
                ? { promo_banner_left_img: uploaded.url }
                : { promo_banner_right_img: uploaded.url }),
            }));
            setFeedback(
              `${side === 'left' ? 'Left' : 'Right'} offer banner image uploaded. Click "Save Offer Banner" to publish live.`
            );
          } catch (err) {
            setPromoBannerError(
              err instanceof Error ? err.message : 'Failed to upload image. Please try again.'
            );
          } finally {
            setPromoBannerUploading(null);
          }
        };

        const handleSavePromoBanner = async () => {
          setPromoBannerError('');
          setFeedback('');
          setPromoBannerSaving(true);
          try {
            const updated: SiteSettings = {
              ...draftSettings,
              promo_banner_enabled: isEnabled,
              promo_banner_eyebrow: eyebrow.trim() || 'EXCLUSIVE ACCESS',
              promo_banner_title: title.trim() || 'VIP TOOL BUNDLE',
              promo_banner_subtitle: subtitle.trim() || 'Instant Delivery On VIP Tools',
              promo_banner_cta: cta.trim() || 'ORDER NOW',
              promo_banner_category: targetCategory || 'all',
              promo_banner_left_img: leftImg,
              promo_banner_right_img: rightImg,
            };
            await adminSaveStoreSettings(updated);
            setDraftSettings(updated);
            setFeedback('Bottom Offer Banner updated live on the home screen!');
          } catch (err) {
            setPromoBannerError(
              err instanceof Error ? err.message : 'Failed to save Bottom Offer Banner.'
            );
          } finally {
            setPromoBannerSaving(false);
          }
        };

        return (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Controls Card */}
            <div className="fk-card-3d rounded-3xl p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                    <Megaphone className="w-4 h-4 text-[#E11D2E] dark:text-[#EF4444]" />
                    Bottom Offer Banner
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Update the lower home screen offer card text, target category, images, and visibility live from here.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setDraftSettings((prev) => ({
                      ...prev,
                      promo_banner_enabled: !isEnabled,
                    }))
                  }
                  className={`shrink-0 px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider border transition-colors cursor-pointer ${
                    isEnabled
                      ? 'bg-emerald-600/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                      : 'bg-slate-200 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {isEnabled ? 'Visible' : 'Hidden'}
                </button>
              </div>

              {promoBannerError && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                  {promoBannerError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Eyebrow Label
                  </label>
                  <input
                    type="text"
                    value={eyebrow}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        promo_banner_eyebrow: e.target.value,
                      }))
                    }
                    placeholder="EXCLUSIVE ACCESS"
                    maxLength={40}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Button Text (CTA)
                  </label>
                  <input
                    type="text"
                    value={cta}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        promo_banner_cta: e.target.value,
                      }))
                    }
                    placeholder="ORDER NOW"
                    maxLength={28}
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Main Headline
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) =>
                    setDraftSettings((prev) => ({
                      ...prev,
                      promo_banner_title: e.target.value,
                    }))
                  }
                  placeholder="VIP TOOL BUNDLE"
                  maxLength={50}
                  className={inputCls}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Subtitle Description
                </label>
                <input
                  type="text"
                  value={subtitle}
                  onChange={(e) =>
                    setDraftSettings((prev) => ({
                      ...prev,
                      promo_banner_subtitle: e.target.value,
                    }))
                  }
                  placeholder="Instant Delivery On VIP Tools"
                  maxLength={100}
                  className={inputCls}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Target Category When Clicked
                </label>
                <select
                  value={targetCategory}
                  onChange={(e) =>
                    setDraftSettings((prev) => ({
                      ...prev,
                      promo_banner_category: e.target.value,
                    }))
                  }
                  className={inputCls}
                >
                  <option value="all">All Tools (Default)</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Left & Right Images */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Left Image
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftSettings((prev) => ({
                          ...prev,
                          promo_banner_left_img: DEFAULT_LEFT_IMG,
                        }))
                      }
                      className="text-[10px] font-bold text-[#E11D2E] dark:text-[#F87171] hover:underline cursor-pointer"
                    >
                      Reset
                    </button>
                  </div>
                  <input
                    type="text"
                    value={leftImg}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        promo_banner_left_img: e.target.value,
                      }))
                    }
                    placeholder={DEFAULT_LEFT_IMG}
                    className={inputCls}
                  />
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl fk-well-3d text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer hover:border-[#E11D2E]/50 transition-colors">
                    <Upload className="w-3.5 h-3.5 text-[#E11D2E] dark:text-[#EF4444]" />
                    <span>{promoBannerUploading === 'left' ? 'Uploading...' : 'Upload Left Image'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={promoBannerUploading !== null}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        void handlePromoImageUpload('left', file);
                      }}
                    />
                  </label>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Right Image
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftSettings((prev) => ({
                          ...prev,
                          promo_banner_right_img: DEFAULT_RIGHT_IMG,
                        }))
                      }
                      className="text-[10px] font-bold text-[#E11D2E] dark:text-[#F87171] hover:underline cursor-pointer"
                    >
                      Reset
                    </button>
                  </div>
                  <input
                    type="text"
                    value={rightImg}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        promo_banner_right_img: e.target.value,
                      }))
                    }
                    placeholder={DEFAULT_RIGHT_IMG}
                    className={inputCls}
                  />
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl fk-well-3d text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer hover:border-[#E11D2E]/50 transition-colors">
                    <Upload className="w-3.5 h-3.5 text-[#E11D2E] dark:text-[#EF4444]" />
                    <span>{promoBannerUploading === 'right' ? 'Uploading...' : 'Upload Right Image'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={promoBannerUploading !== null}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        void handlePromoImageUpload('right', file);
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={promoBannerSaving || promoBannerUploading !== null}
                  onClick={handleSavePromoBanner}
                  className="px-5 h-10 rounded-full fk-crimson-btn text-xs font-black uppercase tracking-wide inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{promoBannerSaving ? 'Saving...' : 'Save Offer Banner'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDraftSettings((prev) => ({
                      ...prev,
                      promo_banner_enabled: true,
                      promo_banner_eyebrow: 'EXCLUSIVE ACCESS',
                      promo_banner_title: 'VIP TOOL BUNDLE',
                      promo_banner_subtitle: 'Instant Delivery On VIP Tools',
                      promo_banner_cta: 'ORDER NOW',
                      promo_banner_category: 'all',
                      promo_banner_left_img: DEFAULT_LEFT_IMG,
                      promo_banner_right_img: DEFAULT_RIGHT_IMG,
                    }))
                  }
                  className="px-4 h-10 rounded-full fk-well-3d text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Reset Defaults</span>
                </button>
              </div>
            </div>

            {/* Live Preview Card */}
            <div className="fk-card-3d rounded-3xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                  <Eye className="w-4 h-4 text-[#E11D2E] dark:text-[#EF4444]" />
                  Live Home Screen Preview
                </h4>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {isEnabled ? 'Shown on Home' : 'Currently Hidden'}
                </span>
              </div>

              <div className={`transition-opacity ${isEnabled ? 'opacity-100' : 'opacity-40'}`}>
                <section className="relative overflow-hidden rounded-[20px] fk-soft-card px-3 py-3.5 flex items-center justify-between gap-2.5 max-w-[420px] mx-auto">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none hidden dark:block absolute -left-4 inset-y-0 w-28 bg-[radial-gradient(circle_at_center,rgba(239,68,68,0.16)_0%,rgba(255,255,255,0.06)_48%,transparent_76%)]"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none hidden dark:block absolute -right-4 inset-y-0 w-36 bg-[radial-gradient(circle_at_center,rgba(239,68,68,0.18)_0%,rgba(255,255,255,0.07)_50%,transparent_78%)]"
                  />
                  <div className="relative z-10 shrink-0 w-[68px] h-[68px] flex items-center justify-center">
                    <ResolvedImage
                      src={leftImg}
                      alt={title || 'Left Offer Visual'}
                      className="w-full h-full object-contain drop-shadow-[0_6px_12px_rgba(15,23,42,0.18)] dark:drop-shadow-[0_8px_16px_rgba(0,0,0,0.85)]"
                    />
                  </div>
                  <div className="relative z-10 flex-1 min-w-0 space-y-1 text-left">
                    <span className="block text-[7.5px] font-extrabold tracking-[0.06em] uppercase text-[#E11D2E] dark:text-[#F87171]">
                      {eyebrow || 'EXCLUSIVE ACCESS'}
                    </span>
                    <h4 className="font-display font-black text-[14px] leading-[1.06] text-[#111115] dark:text-white uppercase">
                      {title || 'VIP TOOL BUNDLE'}
                    </h4>
                    <p className="text-[8.5px] text-[#475569] dark:text-slate-300 leading-tight line-clamp-2">
                      {subtitle || 'Instant Delivery On VIP Tools'}
                    </p>
                    <span className="mt-1 inline-flex items-center gap-1 px-3 py-1.5 rounded-full fk-crimson-btn text-[8.5px] font-black uppercase tracking-[0.03em]">
                      <span>{cta || 'ORDER NOW'}</span>
                      <ExternalLink className="w-2.5 h-2.5" />
                    </span>
                  </div>
                  <div className="relative z-10 shrink-0 w-[96px] h-[68px] flex items-center justify-center">
                    <ResolvedImage
                      src={rightImg}
                      alt={title || 'Right Offer Visual'}
                      className="w-full h-full object-contain drop-shadow-[0_8px_14px_rgba(15,23,42,0.2)] dark:drop-shadow-[0_8px_18px_rgba(0,0,0,0.85)]"
                    />
                  </div>
                </section>
              </div>

              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                This card uses borderless radial lighting so transparent PNGs blend cleanly in both Pearl-White Light Mode and Obsidian Dark Mode. Changes save directly to Firestore <code className="font-mono">/settings/store</code> and update all visitors in real time.
              </p>
            </div>
          </div>
        );
      })()}

      {/* THEME, HERO TIMER, WALLPAPER, AUDIO & CURRENCY SETTINGS */}
      {section === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="fk-card-3d rounded-3xl p-5 space-y-3.5">
            <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
              Showcase Timer, Currency, Wallpaper & Audio
            </h3>

            {/* Multi-Currency Controls */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Display Currency Mode
                </label>
                <select
                  value={draftSettings.currency_mode || 'PKR'}
                  onChange={(e) =>
                    setDraftSettings((prev) => ({
                      ...prev,
                      currency_mode: e.target.value as CurrencyMode,
                    }))
                  }
                  className={inputCls}
                >
                  <option value="BOTH">Both USD & PKR</option>
                  <option value="PKR">PKR Only (Rs)</option>
                  <option value="USD">USD Only ($)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  1 USD to PKR Rate
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={draftSettings.usd_to_pkr_rate || '278.5'}
                  onChange={(e) =>
                    setDraftSettings((prev) => ({ ...prev, usd_to_pkr_rate: e.target.value }))
                  }
                  className={inputCls}
                />
              </div>
            </div>

            {/* Dynamic Hero Showcase Auto-Slide Timer & Default Theme */}
            <div className="grid grid-cols-2 gap-2.5 p-3.5 rounded-2xl fk-well-3d">
              <div>
                <label className="flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  <Timer className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  Hero Auto-Slide (sec)
                </label>
                <input
                  type="number"
                  min={2}
                  max={60}
                  value={draftSettings.hero_auto_slide_seconds ?? 5}
                  onChange={(e) =>
                    setDraftSettings((prev) => ({
                      ...prev,
                      hero_auto_slide_seconds: Number(e.target.value),
                    }))
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Default Theme
                </label>
                <select
                  value={draftSettings.default_dark_mode ? 'dark' : 'light'}
                  onChange={(e) =>
                    setDraftSettings((prev) => ({
                      ...prev,
                      default_dark_mode: e.target.value === 'dark',
                    }))
                  }
                  className={inputCls}
                >
                  <option value="light">Clean White (Light)</option>
                  <option value="dark">VIP Night (Dark Mode)</option>
                </select>
              </div>
            </div>

            {/* Storefront Background Wallpaper Upload */}
            <div className="p-3.5 rounded-2xl fk-well-3d space-y-2">
              <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                Storefront Background Wallpaper
              </label>
              <div className="flex gap-2">
                <label className="flex-1 h-10 px-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer hover:border-blue-500">
                  <Upload className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  {uploadingField === 'wallpapers' ? 'Uploading...' : 'Upload Wallpaper from Gallery'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      handleUpload(e.target.files?.[0], 'wallpapers', (url) =>
                        setDraftSettings((prev) => ({ ...prev, wallpaper_url: url }))
                      )
                    }
                    className="hidden"
                  />
                </label>
                {draftSettings.wallpaper_url && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraftSettings((prev) => ({ ...prev, wallpaper_url: '' }))
                    }
                    className="h-10 px-3 rounded-xl bg-rose-50 dark:bg-rose-950 text-rose-600 text-xs font-semibold"
                  >
                    Clear
                  </button>
                )}
              </div>
              {draftSettings.wallpaper_url && (
                <img
                  src={draftSettings.wallpaper_url}
                  alt="Wallpaper preview"
                  className="h-20 w-full object-cover rounded-xl border border-slate-200 dark:border-slate-700"
                />
              )}
            </div>

            {/* Store Background Audio / Music Upload */}
            <div className="p-3.5 rounded-2xl fk-well-3d space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                <Music className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                Background Music / Audio Player
              </label>
              <input
                type="text"
                placeholder="Track Title"
                value={draftSettings.audio_title || ''}
                onChange={(e) =>
                  setDraftSettings((prev) => ({ ...prev, audio_title: e.target.value }))
                }
                className={inputCls}
              />
              <div className="flex gap-2">
                <label className="flex-1 h-10 px-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer hover:border-blue-500">
                  <Upload className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  {uploadingField === 'audio' ? 'Uploading...' : 'Upload Audio from Gallery'}
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={(e) =>
                      handleUpload(
                        e.target.files?.[0],
                        'audio',
                        (url) => setDraftSettings((prev) => ({ ...prev, audio_url: url })),
                        'audio'
                      )
                    }
                    className="hidden"
                  />
                </label>
                {draftSettings.audio_url && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraftSettings((prev) => ({ ...prev, audio_url: '' }))
                    }
                    className="h-10 px-3 rounded-xl bg-rose-50 dark:bg-rose-950 text-rose-600 text-xs font-semibold"
                  >
                    Remove
                  </button>
                )}
              </div>
              {draftSettings.audio_url && (
                <ResolvedAudio src={draftSettings.audio_url} controls className="w-full h-9" />
              )}
            </div>

            {/* Live Screen Video (Deposit & App Buy Guide) */}
            <div className="p-3.5 rounded-2xl fk-well-3d space-y-2.5">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                <Video className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                Live Screen Tutorial Video (MP4 / Drive Link)
              </label>
              <input
                type="text"
                placeholder="Paste Google Drive link or upload MP4 from gallery..."
                value={draftSettings.live_screen_video_url || ''}
                onChange={(e) =>
                  setDraftSettings((prev) => ({
                    ...prev,
                    live_screen_video_url: e.target.value,
                  }))
                }
                className={inputCls}
              />
              <div className="flex gap-2">
                <label className="flex-1 h-10 px-3 rounded-xl fk-btn-violet-3d text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingField === 'live_screen_vid'
                    ? uploadProgress || 'Uploading Video...'
                    : 'Upload Video from Gallery (Max 100MB)'}
                  <input
                    type="file"
                    accept="video/*"
                    onChange={(e) =>
                      handleUpload(
                        e.target.files?.[0],
                        'live_screen_vid',
                        (url) =>
                          setDraftSettings((prev) => ({
                            ...prev,
                            live_screen_video_url: url,
                          })),
                        'video'
                      )
                    }
                    className="hidden"
                  />
                </label>
                {draftSettings.live_screen_video_url && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraftSettings((prev) => ({ ...prev, live_screen_video_url: '' }))
                    }
                    className="h-10 px-3 rounded-xl bg-rose-50 dark:bg-rose-950 text-rose-600 text-xs font-semibold"
                  >
                    Clear
                  </button>
                )}
              </div>
              {draftSettings.live_screen_video_url &&
                !draftSettings.live_screen_video_url.includes('drive.google.com') && (
                  <ResolvedVideo
                    src={draftSettings.live_screen_video_url}
                    controls
                    className="w-full max-h-44 rounded-xl bg-black object-contain"
                  />
                )}
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Upload an MP4 from gallery for 100% instant playback, or paste a Google Drive link shared as &ldquo;Anyone with the link&rdquo;.
              </p>
            </div>
          </div>

          <div className="fk-card-3d rounded-3xl p-5 space-y-3.5 h-fit">
            <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
              Brand Identity, Channels & Wallet Instructions
            </h3>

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
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {label}
                </label>
                <input
                  type="text"
                  value={String(draftSettings[key] ?? '')}
                  onChange={(e) =>
                    setDraftSettings((prev) => ({ ...prev, [key]: e.target.value }))
                  }
                  className={inputCls}
                />
              </div>
            ))}

            {/* Owner Support Contact Number Integration */}
            <div className="p-3.5 rounded-2xl fk-well-3d space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                  <Headphones className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  Owner Support Contact Integration
                </label>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                    isValidOwnerContactNumber(draftSettings.owner_contact_number)
                      ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {isValidOwnerContactNumber(draftSettings.owner_contact_number)
                    ? 'Active for Users'
                    : 'Disabled Until Configured'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="+92 300 1234567"
                  value={draftSettings.owner_contact_number || ''}
                  onChange={(e) =>
                    setDraftSettings((prev) => ({
                      ...prev,
                      owner_contact_number: e.target.value,
                    }))
                  }
                  className={inputCls}
                />
                <input
                  type="text"
                  placeholder="Owner Support Button Label"
                  value={draftSettings.owner_contact_label || ''}
                  onChange={(e) =>
                    setDraftSettings((prev) => ({
                      ...prev,
                      owner_contact_label: e.target.value,
                    }))
                  }
                  className={inputCls}
                />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                User &ldquo;Owner Support&rdquo; button remains disabled until a valid contact number (7–16 digits, e.g. +923001234567) is saved.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Deposit Instructions (EasyPaisa, JazzCash, USDT)
              </label>
              <textarea
                rows={3}
                value={draftSettings.deposit_instructions || ''}
                onChange={(e) =>
                  setDraftSettings((prev) => ({ ...prev, deposit_instructions: e.target.value }))
                }
                className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs outline-none"
              />
            </div>

            <div className="rounded-2xl fk-well-3d p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-[#F8E2A3] flex items-center gap-1.5">
                  <Store className="w-4 h-4 text-purple-500 dark:text-purple-300" />
                  Require Approval for Tool Manager Uploads
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  When ON, new tools added by Tool Managers stay in Pending Review until you approve them.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(draftSettings.require_tool_approval)}
                onClick={() =>
                  setDraftSettings((prev) => ({
                    ...prev,
                    require_tool_approval: !prev.require_tool_approval,
                  }))
                }
                className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                  draftSettings.require_tool_approval ? 'bg-purple-600' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    draftSettings.require_tool_approval ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <button
              type="button"
              onClick={async () => {
                await adminSaveStoreSettings(draftSettings);
                setFeedback('All FADI KING MD settings saved live to Firestore.');
              }}
              className="w-full h-11 rounded-xl fk-btn-gold-3d text-xs font-bold active:scale-[0.98]"
            >
              Save All Live Settings
            </button>
          </div>
        </div>
      )}
        </div>
      </div>
    </motion.div>
  );
};
