import type { User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import heroBannerImg from '../assets/images/hero_toolkit_banner_1796652854962.jpg';
import promoBannerImg from '../assets/images/promo_channel_banner_1796652854251.jpg';
import netProbeImg from '../assets/images/tool_network_scanner_1796652854179.jpg';
import suiteProImg from '../assets/images/tool_premium_suite_1796652854114.jpg';
import autoScriptImg from '../assets/images/tool_automation_script_1796652854811.jpg';
import osintRadarImg from '../assets/images/tool_osint_radar_1796652854641.jpg';
import type {
  AdminActivityAction,
  AdminActivityLog,
  Announcement,
  AppNotification,
  BanAppeal,
  BanAppealStatus,
  Banner,
  Category,
  ChannelPost,
  ChatMessage,
  ChatProfile,
  ChatRole,
  CurrencyMode,
  DepositRequest,
  MediaType,
  PrivateChatMessage,
  PrivateChatParticipantMeta,
  PrivateChatStatus,
  PrivateChatThread,
  Product,
  ProductAddedBy,
  PurchaseMode,
  PurchaseRecord,
  ReferralStat,
  SiteAnalyticsSummary,
  SiteSettings,
  ToolApprovalStatus,
  ToolManagerRecord,
  UserProfile,
} from '../types';
import {
  db,
  handleFirestoreError,
  OperationType,
  sha256Hex,
  toIsoString,
} from './firebase';

export const OWNER_EMAIL = 'fahdiking4@gmail.com';
export const BOOTSTRAPPED_ADMIN_EMAIL = OWNER_EMAIL;
export const SECONDARY_ADMIN_EMAIL = 'ukkingfadi@gmail.com';

export function isOwnerEmail(email?: string | null): boolean {
  return (email || '').trim().toLowerCase() === OWNER_EMAIL;
}

export function isBootstrappedAdminEmail(email?: string | null): boolean {
  const normalized = (email || '').trim().toLowerCase();
  return normalized === OWNER_EMAIL || normalized === SECONDARY_ADMIN_EMAIL;
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  site_name: 'FADI KING STORE',
  site_tagline: 'THE ULTIMATE VIP DIGITAL STORE • EST. 2024',
  currency_symbol: '$',
  currency_mode: 'PKR',
  usd_to_pkr_rate: '278.5',
  wallpaper_url: '',
  audio_url: '',
  audio_title: '',
  hero_auto_slide_seconds: 5,
  default_dark_mode: false,
  telegram_channel_url: 'https://t.me/fadikingmd_official',
  discord_channel_url: 'https://discord.gg/fadikingmd',
  whatsapp_channel_url: 'https://whatsapp.com/channel/fadikingmd',
  owner_contact_number: '',
  owner_contact_label: 'Owner Direct Support',
  live_screen_video_url: '/fadi-king-store-promo.mp4?v=2',
  link_preview_image_url: '/brand-dp.jpg',
  store_logo_url: '/brand-dp.jpg',
  link_preview_title: 'Fadi King MD Digital Store — Official Fadi King Store & VIP Toolkit',
  link_preview_description:
    'Fadi King MD Digital Store (Fadi King Store, Fahad King Store & Mr Fadi King Store) — Official FADI KING MD VIP digital toolkit, pro apps, security utilities, and instant wallet delivery.',
  deposit_instructions:
    'Send via EasyPaisa (0300-0000000), JazzCash (0301-0000000), or USDT TRC20, then submit your TID below for manual verification.',
  require_tool_approval: false,
  promo_banner_enabled: true,
  promo_banner_eyebrow: 'EXCLUSIVE ACCESS',
  promo_banner_title: 'VIP TOOL BUNDLE',
  promo_banner_subtitle: 'Instant Delivery On VIP Tools',
  promo_banner_cta: 'ORDER NOW',
  promo_banner_category: 'all',
  promo_banner_left_img: '/assets/aistudio/offer_vault_safe.png',
  promo_banner_right_img: '/assets/aistudio/offer_vip_boxes.png',
};

export const STARTER_CATEGORIES: Category[] = [
  { id: 'cat_apps', name: 'Pro Apps', slug: 'pro-apps', icon: 'Smartphone', custom_icon_url: '', sort_order: 1 },
  { id: 'cat_security', name: 'Security', slug: 'security-tools', icon: 'Shield', custom_icon_url: '', sort_order: 2 },
  { id: 'cat_scripts', name: 'Scripts', slug: 'scripts', icon: 'Terminal', custom_icon_url: '', sort_order: 3 },
  { id: 'cat_osint', name: 'OSINT', slug: 'osint', icon: 'Radar', custom_icon_url: '', sort_order: 4 },
  { id: 'cat_keys', name: 'VIP Keys', slug: 'vip-keys', icon: 'Key', custom_icon_url: '', sort_order: 5 },
  { id: 'cat_dev', name: 'Dev Kits', slug: 'dev-kits', icon: 'Cpu', custom_icon_url: '', sort_order: 6 },
];

export const STARTER_BANNERS: Banner[] = [
  {
    id: 'ban_hero_1',
    kicker: 'FEATURED TOOLKIT',
    title: 'NETPROBE AUDITOR',
    highlight: 'PRO EDITION V4',
    subtitle: 'Verified security suite with instant wallet unlock and offline license key.',
    cta_label: 'BUY NOW',
    cta_target: 'product',
    product_id: 'prod_netprobe',
    image_url: netProbeImg,
    media_type: 'image',
    banner_height: 255,
    placement: 'hero',
    is_active: true,
    sort_order: 1,
  },
  {
    id: 'ban_hero_2',
    kicker: 'TRENDING BUNDLE',
    title: 'APEX MOBILE PRO',
    highlight: 'INSTANT UNLOCK',
    subtitle: 'Curated mobile utility suite with instant wallet checkout & download.',
    cta_label: 'BUY NOW',
    cta_target: 'product',
    product_id: 'prod_suite',
    image_url: suiteProImg,
    media_type: 'image',
    banner_height: 255,
    placement: 'hero',
    is_active: true,
    sort_order: 2,
  },
  {
    id: 'ban_sec_1',
    kicker: 'SPECIAL OFFER',
    title: 'UPGRADE YOUR DIGITAL ARSENAL',
    highlight: 'INSTANT UNLOCK',
    subtitle: 'Top up via EasyPaisa, JazzCash, or USDT and unlock verified tools directly in your vault.',
    cta_label: 'ADD FUNDS',
    cta_target: 'wallet',
    image_url: promoBannerImg,
    media_type: 'image',
    banner_height: 195,
    placement: 'secondary',
    is_active: true,
    sort_order: 3,
  },
];

export const STARTER_ANNOUNCEMENTS: Announcement[] = [
  {
    id: 'ann_1',
    text: 'Welcome to FADI KING MD — Instant digital toolkit delivery & verified wallet top-ups.',
    link_url: '',
    is_active: true,
    created_at: new Date().toISOString(),
  },
  {
    id: 'ann_2',
    text: 'EasyPaisa, JazzCash & USDT TRC20 deposits verified fast by Admin.',
    link_url: '',
    is_active: true,
    created_at: new Date().toISOString(),
  },
];

export const STARTER_CHANNEL_POSTS: ChannelPost[] = [
  {
    id: 'post_welcome',
    title: 'FADI KING MD Official Storefront Live on Firebase',
    content:
      'All pro toolkits, ethical pentest labs, automation packs, and license keys are now synced in real time with protected download delivery.',
    tag: 'OFFICIAL',
    link_url: '',
    link_label: '',
    is_pinned: true,
    created_at: new Date().toISOString(),
  },
];

export const STARTER_PRODUCTS: (Product & { delivery_url: string; license_key_template: string })[] = [
  {
    id: 'prod_netprobe',
    title: 'NetProbe Auditor Pro v4',
    image_url: netProbeImg,
    media_type: 'image',
    media_size: 'cover',
    price: 19.99,
    category_slug: 'security-tools',
    badge: 'BESTSELLER',
    tags: 'Security, Pentest, Audit',
    description:
      'Authorized port mapping, TLS cipher auditing, and DNS hygiene diagnostics built for security researchers.',
    notice_text: 'Instant encrypted archive + offline license key unlocked after purchase.',
    purchase_mode: 'direct',
    rating: 4.9,
    sales_count: 142,
    is_featured: true,
    created_at: new Date().toISOString(),
    delivery_url: 'https://releases.fadikingmd.example/netprobe-auditor-v4.zip',
    license_key_template: 'FKMD-NET-{RAND}',
  },
  {
    id: 'prod_suite',
    title: 'Apex Mobile Pro App Bundle',
    image_url: suiteProImg,
    media_type: 'image',
    media_size: 'cover',
    price: 14.5,
    category_slug: 'pro-apps',
    badge: 'TRENDING',
    tags: 'Android, Pro Apps, Utility',
    description:
      'Curated mobile productivity suite featuring ad-free media tools, firewall controller, and device tuner.',
    notice_text: 'Includes APK pack + verification checksum inside Purchases Vault.',
    purchase_mode: 'direct',
    rating: 4.8,
    sales_count: 215,
    is_featured: true,
    created_at: new Date().toISOString(),
    delivery_url: 'https://releases.fadikingmd.example/apex-mobile-bundle.zip',
    license_key_template: 'FKMD-APP-{RAND}',
  },
  {
    id: 'prod_scripts',
    title: 'PyRecon & DevOps Script Kit',
    image_url: autoScriptImg,
    media_type: 'image',
    media_size: 'cover',
    price: 24.0,
    category_slug: 'scripts',
    badge: 'POPULAR',
    tags: 'Python, Automation, CLI',
    description:
      '45+ modular Python & Bash workflow scripts for automated recon labs, log parsing, and API testing.',
    notice_text: 'Full source repository ZIP + CLI setup guide.',
    purchase_mode: 'direct',
    rating: 4.9,
    sales_count: 98,
    is_featured: true,
    created_at: new Date().toISOString(),
    delivery_url: 'https://releases.fadikingmd.example/pyrecon-script-kit.zip',
    license_key_template: 'FKMD-PY-{RAND}',
  },
  {
    id: 'prod_osint',
    title: 'Sentinel OSINT Radar Edition',
    image_url: osintRadarImg,
    media_type: 'image',
    media_size: 'cover',
    price: 34.99,
    category_slug: 'osint',
    badge: 'VIP',
    tags: 'OSINT, Threat Intel, VIP',
    description:
      'Multi-source open intelligence collector for domain enrichment, breach monitoring, and threat reports.',
    notice_text: 'Requires valid VIP access key or contact Admin in Live Chat.',
    purchase_mode: 'direct',
    rating: 5.0,
    sales_count: 64,
    is_featured: true,
    created_at: new Date().toISOString(),
    delivery_url: 'https://releases.fadikingmd.example/sentinel-osint-vip.zip',
    license_key_template: 'FKMD-VIP-{RAND}',
  },
];

// -----------------------------------------------------------------------------
// Document Mappers (Strict adherence to firebase-blueprint.json & constraints)
// -----------------------------------------------------------------------------

const clip = (val: string | undefined, max: number) => (val || '').trim().slice(0, max);

export function mapUserProfile(id: string, data: Record<string, unknown>, isAdminRole = false): UserProfile {
  const email = String(data.email || '');
  const ownerFlag = isOwnerEmail(email);
  return {
    id,
    username: String(data.username || 'Member'),
    email,
    wallet_balance: Number(data.walletBalance ?? 0),
    role: ownerFlag || isAdminRole ? 'admin' : 'user',
    is_owner: ownerFlag,
    avatar_url: String(data.avatarUrl || ''),
    username_changed: Boolean(data.usernameChanged),
    is_banned: Boolean(data.isBanned),
    is_muted: Boolean(data.isMuted),
    is_chat_blocked: Boolean(data.isChatBlocked),
    created_at: toIsoString(data.createdAt),
  };
}

export function mapCategory(id: string, data: Record<string, unknown>): Category {
  const shape = data.iconShape === 'square' || data.iconShape === 'rect' ? data.iconShape : 'circle';
  const fit = data.iconFit === 'contain' ? 'contain' : 'cover';
  return {
    id,
    name: String(data.name || ''),
    slug: String(data.slug || id),
    icon: String(data.icon || 'Shield'),
    custom_icon_url: String(data.customIconUrl || ''),
    icon_shape: shape,
    icon_fit: fit,
    sort_order: Number(data.sortOrder ?? 0),
  };
}

export function mapProduct(id: string, data: Record<string, unknown>): Product {
  const rawAdded = data.addedBy as Record<string, unknown> | undefined;
  const added_by: ProductAddedBy | undefined =
    rawAdded && typeof rawAdded === 'object' && typeof rawAdded.userId === 'string'
      ? {
          userId: String(rawAdded.userId),
          name: String(rawAdded.name || 'Vendor'),
          email: String(rawAdded.email || ''),
          role:
            rawAdded.role === 'tool_manager' || rawAdded.role === 'owner' || rawAdded.role === 'admin'
              ? rawAdded.role
              : 'tool_manager',
        }
      : undefined;
  const rawStatus = data.approvalStatus;
  const approval_status: ToolApprovalStatus =
    rawStatus === 'pending' || rawStatus === 'rejected' ? rawStatus : 'approved';

  return {
    id,
    title: String(data.title || ''),
    image_url: String(data.mediaUrl || ''),
    media_type: data.mediaType === 'video' ? 'video' : 'image',
    media_size: data.mediaSize === 'contain' ? 'contain' : 'cover',
    media_height: Number(data.mediaHeight ?? 0) || undefined,
    price: Number(data.price ?? 0),
    price_pkr:
      data.pricePkr !== undefined && data.pricePkr !== null
        ? Number(data.pricePkr)
        : undefined,
    category_slug: String(data.categorySlug || 'security-tools'),
    badge: String(data.badge || 'TOOL'),
    tags: String(data.tags || ''),
    description: String(data.description || ''),
    notice_text: String(data.noticeText || ''),
    purchase_mode: data.purchaseMode === 'password' ? 'password' : 'direct',
    rating: Number(data.rating ?? 4.8),
    sales_count: Number(data.salesCount ?? 0),
    is_featured: Boolean(data.isFeatured),
    created_at: toIsoString(data.createdAt),
    added_by,
    approval_status,
  };
}

export function mapBanner(id: string, data: Record<string, unknown>): Banner {
  return {
    id,
    kicker: String(data.kicker || ''),
    title: String(data.title || ''),
    highlight: String(data.highlight || ''),
    subtitle: String(data.subtitle || ''),
    cta_label: String(data.ctaLabel || 'BUY NOW'),
    cta_target: (data.ctaTarget as Banner['cta_target']) || 'catalog',
    product_id: String(data.productId || ''),
    image_url: String(data.mediaUrl || ''),
    media_type: data.mediaType === 'video' ? 'video' : 'image',
    banner_height: Number(data.bannerHeight ?? 250),
    placement: data.placement === 'secondary' ? 'secondary' : 'hero',
    is_active: data.isActive !== false,
    sort_order: Number(data.sortOrder ?? 0),
  };
}

export function mapAnnouncement(id: string, data: Record<string, unknown>): Announcement {
  return {
    id,
    text: String(data.text || ''),
    link_url: String(data.linkUrl || ''),
    is_active: data.isActive !== false,
    created_at: toIsoString(data.createdAt),
  };
}

export function mapChannelPost(id: string, data: Record<string, unknown>): ChannelPost {
  return {
    id,
    title: String(data.title || ''),
    content: String(data.content || ''),
    tag: String(data.tag || 'UPDATE'),
    link_url: String(data.linkUrl || ''),
    link_label: String(data.linkLabel || ''),
    is_pinned: Boolean(data.isPinned),
    created_at: toIsoString(data.createdAt),
  };
}

export function mapChatMessage(id: string, data: Record<string, unknown>): ChatMessage {
  const rawRole = data.senderRole;
  const senderRole: ChatMessage['sender_role'] =
    rawRole === 'owner' || rawRole === 'admin' || rawRole === 'user'
      ? rawRole
      : data.isAdminMsg
      ? 'admin'
      : 'user';
  return {
    id,
    user_id: String(data.userId || ''),
    username: String(data.username || 'Member'),
    is_admin: Boolean(data.isAdminMsg) || senderRole === 'owner' || senderRole === 'admin',
    sender_role: senderRole,
    sender_avatar: String(data.senderAvatar || ''),
    msg_type: (data.msgType as ChatMessage['msg_type']) || 'text',
    message: String(data.message || ''),
    media_url: String(data.mediaUrl || ''),
    is_pinned: Boolean(data.isPinned),
    created_at: toIsoString(data.createdAt),
  };
}

export function mapNotification(id: string, data: Record<string, unknown>): AppNotification {
  return {
    id,
    user_id: data.userId === 'ALL' ? null : String(data.userId || ''),
    title: String(data.title || ''),
    body: String(data.body || ''),
    audio_url: String(data.audioUrl || ''),
    type: (data.type as AppNotification['type']) || 'system',
    product_id: data.productId ? String(data.productId) : undefined,
    is_read: Boolean(data.isRead),
    created_at: toIsoString(data.createdAt),
  };
}

export function mapDepositRequest(id: string, data: Record<string, unknown>): DepositRequest {
  return {
    id,
    user_id: String(data.userId || ''),
    username: String(data.username || ''),
    user_email: String(data.userEmail || ''),
    amount_submitted: Number(data.amountSubmitted ?? 0),
    amount_approved: data.amountApproved === null || data.amountApproved === undefined ? null : Number(data.amountApproved),
    payment_method: String(data.paymentMethod || ''),
    transaction_ref: String(data.transactionRef || ''),
    proof_note: String(data.proofNote || ''),
    proof_image: String(data.proofImageUrl || ''),
    status: (data.status as DepositRequest['status']) || 'pending',
    admin_note: String(data.adminNote || ''),
    created_at: toIsoString(data.createdAt),
    reviewed_at: data.reviewedAt ? toIsoString(data.reviewedAt) : null,
  };
}

export function mapBanAppeal(id: string, data: Record<string, unknown>): BanAppeal {
  const rawStatus = data.status;
  const status: BanAppealStatus =
    rawStatus === 'unbanned' || rawStatus === 'maintained' ? rawStatus : 'pending';
  return {
    id,
    user_id: String(data.userId || ''),
    username: String(data.username || 'Member'),
    user_email: String(data.userEmail || ''),
    reason: String(data.reason || ''),
    status,
    admin_note: String(data.adminNote || ''),
    reviewed_by: String(data.reviewedBy || ''),
    created_at: toIsoString(data.createdAt),
    updated_at: toIsoString(data.updatedAt),
  };
}

export function mapPurchaseRecord(
  id: string,
  data: Record<string, unknown>,
  deliveryUrl = ''
): PurchaseRecord {
  return {
    id,
    user_id: String(data.userId || ''),
    product_id: String(data.productId || ''),
    product_title: String(data.productTitle || ''),
    product_image: String(data.productImage || ''),
    price_paid: Number(data.pricePaid ?? 0),
    purchase_mode: data.purchaseMode === 'password' ? 'password' : 'direct',
    delivery_url: deliveryUrl,
    license_key: String(data.licenseKey || ''),
    notice_text: String(data.noticeText || ''),
    vendor_id: data.vendorId ? String(data.vendorId) : undefined,
    vendor_name: data.vendorName ? String(data.vendorName) : undefined,
    vendor_email: data.vendorEmail ? String(data.vendorEmail) : undefined,
    buyer_name: data.buyerName ? String(data.buyerName) : undefined,
    buyer_email: data.buyerEmail ? String(data.buyerEmail) : undefined,
    created_at: toIsoString(data.createdAt),
  };
}

export function mapStoreSettings(data: Record<string, unknown> | undefined): SiteSettings {
  if (!data) return DEFAULT_SITE_SETTINGS;
  return {
    site_name: String(data.siteName || DEFAULT_SITE_SETTINGS.site_name),
    site_tagline: String(data.siteTagline || DEFAULT_SITE_SETTINGS.site_tagline),
    currency_symbol: String(data.currencySymbol || '$'),
    currency_mode: (data.currencyMode as CurrencyMode) || 'PKR',
    usd_to_pkr_rate: String(data.usdToPkrRate || '278.5'),
    wallpaper_url: String(data.wallpaperUrl || ''),
    audio_url: String(data.audioUrl || ''),
    audio_title: String(data.audioTitle || ''),
    hero_auto_slide_seconds: Number(data.heroAutoSlideSeconds ?? 5),
    default_dark_mode: Boolean(data.defaultDarkMode),
    telegram_channel_url: String(data.telegramUrl || ''),
    discord_channel_url: String(data.discordUrl || ''),
    whatsapp_channel_url: String(data.whatsappUrl || ''),
    owner_contact_number: String(data.ownerContactNumber || ''),
    owner_contact_label: String(data.ownerContactLabel || 'Owner Direct Support'),
    live_screen_video_url: (() => {
      const raw = String(data.liveScreenVideoUrl ?? '').trim();
      if (!raw || raw.includes('1DJ0buO4g3sQI_8J7tXgjyaZDcQ2f2CZ8')) {
        return DEFAULT_SITE_SETTINGS.live_screen_video_url || '/fadi-king-store-promo.mp4?v=2';
      }
      return raw;
    })(),
    link_preview_image_url:
      String(data.linkPreviewImageUrl || '').trim() ||
      DEFAULT_SITE_SETTINGS.link_preview_image_url ||
      '/brand-dp.jpg',
    store_logo_url:
      String(data.storeLogoUrl || '').trim() ||
      DEFAULT_SITE_SETTINGS.store_logo_url ||
      '/brand-dp.jpg',
    link_preview_title: String(
      data.linkPreviewTitle || DEFAULT_SITE_SETTINGS.link_preview_title || ''
    ),
    link_preview_description: String(
      data.linkPreviewDescription || DEFAULT_SITE_SETTINGS.link_preview_description || ''
    ),
    deposit_instructions: String(data.depositInstructions || DEFAULT_SITE_SETTINGS.deposit_instructions),
    require_tool_approval: Boolean(data.requireToolApproval),
    promo_banner_enabled: data.promoBannerEnabled !== false,
    promo_banner_eyebrow: String(
      data.promoBannerEyebrow ?? DEFAULT_SITE_SETTINGS.promo_banner_eyebrow ?? 'EXCLUSIVE ACCESS'
    ),
    promo_banner_title: String(
      data.promoBannerTitle ?? DEFAULT_SITE_SETTINGS.promo_banner_title ?? 'VIP TOOL BUNDLE'
    ),
    promo_banner_subtitle: String(
      data.promoBannerSubtitle ??
        DEFAULT_SITE_SETTINGS.promo_banner_subtitle ??
        'Instant Delivery On VIP Tools'
    ),
    promo_banner_cta: String(
      data.promoBannerCta ?? DEFAULT_SITE_SETTINGS.promo_banner_cta ?? 'ORDER NOW'
    ),
    promo_banner_category: String(
      data.promoBannerCategory ?? DEFAULT_SITE_SETTINGS.promo_banner_category ?? 'all'
    ),
    promo_banner_left_img:
      String(data.promoBannerLeftImg || '').trim() ||
      DEFAULT_SITE_SETTINGS.promo_banner_left_img ||
      '/assets/aistudio/offer_vault_safe.png',
    promo_banner_right_img:
      String(data.promoBannerRightImg || '').trim() ||
      DEFAULT_SITE_SETTINGS.promo_banner_right_img ||
      '/assets/aistudio/offer_vip_boxes.png',
  };
}

export function mapToolManagerRecord(id: string, data: Record<string, unknown>): ToolManagerRecord {
  return {
    uid: String(data.uid || id),
    name: String(data.name || 'Tool Manager'),
    email: String(data.email || ''),
    granted_by: String(data.grantedBy || ''),
    created_at: toIsoString(data.createdAt),
  };
}

export function mapAdminActivityLog(id: string, data: Record<string, unknown>): AdminActivityLog {
  const rawAction = data.action;
  const action: AdminActivityAction =
    rawAction === 'added' ||
    rawAction === 'edited' ||
    rawAction === 'deleted' ||
    rawAction === 'approved' ||
    rawAction === 'rejected' ||
    rawAction === 'dismissed'
      ? rawAction
      : 'edited';
  return {
    id,
    manager_id: String(data.managerId || ''),
    manager_name: String(data.managerName || 'Tool Manager'),
    manager_email: String(data.managerEmail || ''),
    action,
    tool_id: String(data.toolId || ''),
    tool_title: String(data.toolTitle || ''),
    details: String(data.details || ''),
    created_at: toIsoString(data.createdAt),
  };
}

// -----------------------------------------------------------------------------
// Auth & Admin Identity Helpers
// -----------------------------------------------------------------------------

export async function checkIsAdminUser(fbUser: FirebaseUser | null): Promise<boolean> {
  if (!fbUser) return false;
  if (fbUser.emailVerified && isBootstrappedAdminEmail(fbUser.email)) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'admins', fbUser.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function checkIsToolManagerUser(fbUser: FirebaseUser | null): Promise<boolean> {
  if (!fbUser || !fbUser.emailVerified) return false;
  try {
    const snap = await getDoc(doc(db, 'tool_managers', fbUser.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function ensureUserProfile(fbUser: FirebaseUser): Promise<UserProfile> {
  const userPath = `users/${fbUser.uid}`;
  const isAdminRole = await checkIsAdminUser(fbUser);
  const ownerFlag = isOwnerEmail(fbUser.email);
  const userRef = doc(db, 'users', fbUser.uid);

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const profile = mapUserProfile(snap.id, snap.data(), isAdminRole);
      void syncChatProfile(profile, isAdminRole);
      return profile;
    }

    const fallbackName = (fbUser.displayName || fbUser.email?.split('@')[0] || 'Member')
      .replace(/[^a-zA-Z0-9_.\-\s]/g, '')
      .trim()
      .slice(0, 40) || 'Member';

    const payload = {
      uid: fbUser.uid,
      username: fallbackName,
      email: clip(fbUser.email || '', 120),
      walletBalance: 0,
      avatarUrl: '',
      usernameChanged: false,
      isBanned: false,
      isMuted: false,
      isChatBlocked: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(userRef, payload);
    const createdSnap = await getDoc(userRef);
    if (createdSnap.exists()) {
      const profile = mapUserProfile(createdSnap.id, createdSnap.data(), isAdminRole);
      void syncChatProfile(profile, isAdminRole);
      return profile;
    }
    const fallbackProfile: UserProfile = {
      id: fbUser.uid,
      username: fallbackName,
      email: fbUser.email || '',
      wallet_balance: 0,
      role: ownerFlag || isAdminRole ? 'admin' : 'user',
      is_owner: ownerFlag,
      avatar_url: '',
      username_changed: false,
      is_banned: false,
      is_muted: false,
      is_chat_blocked: false,
      created_at: new Date().toISOString(),
    };
    void syncChatProfile(fallbackProfile, isAdminRole);
    return fallbackProfile;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, userPath);
  }
}

export async function updateUserProfileSelf(params: {
  user: UserProfile;
  newUsername?: string;
  newAvatarUrl?: string;
}): Promise<void> {
  const { user, newUsername, newAvatarUrl } = params;
  const userRef = doc(db, 'users', user.id);
  const updates: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (newAvatarUrl !== undefined) {
    updates.avatarUrl = clip(newAvatarUrl, 150000);
  }

  if (newUsername !== undefined) {
    const cleaned = clip(newUsername, 40);
    if (cleaned && cleaned !== user.username) {
      if (user.username_changed) {
        throw new Error('Username can only be changed one time and is now locked.');
      }
      if (cleaned.length < 2) {
        throw new Error('Username must be at least 2 characters.');
      }
      updates.username = cleaned;
      updates.usernameChanged = true;
    }
  }

  try {
    await updateDoc(userRef, updates);
    void syncChatProfile(
      {
        ...user,
        username: typeof updates.username === 'string' ? updates.username : user.username,
        avatar_url: typeof updates.avatarUrl === 'string' ? updates.avatarUrl : user.avatar_url,
      },
      user.role === 'admin'
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${user.id}`);
  }
}

// -----------------------------------------------------------------------------
// Idempotent One-Time Seeding (Never wipes live customer data on redeploy)
// -----------------------------------------------------------------------------

export async function initializeStarterCatalogOnce(adminUid: string): Promise<boolean> {
  const SENTINEL_KEY = 'fkmd_bootstrap_verified';
  if (typeof window !== 'undefined' && window.localStorage.getItem(SENTINEL_KEY) === '1') {
    return false;
  }
  const metaRef = doc(db, 'meta', 'bootstrap');
  try {
    const metaSnap = await getDoc(metaRef);
    if (metaSnap.exists()) {
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(SENTINEL_KEY, '1');
        } catch {
          // ignore
        }
      }
      return false;
    }

    const existingProds = await getDocs(query(collection(db, 'products'), limit(1)));
    const batch = writeBatch(db);

    if (existingProds.empty) {
      for (const cat of STARTER_CATEGORIES) {
        batch.set(doc(db, 'categories', cat.id), {
          name: cat.name,
          slug: cat.slug,
          icon: cat.icon,
          customIconUrl: cat.custom_icon_url || '',
          sortOrder: cat.sort_order,
        });
      }

      for (const prod of STARTER_PRODUCTS) {
        batch.set(doc(db, 'products', prod.id), {
          title: prod.title,
          mediaUrl: prod.image_url,
          mediaType: prod.media_type,
          mediaSize: prod.media_size,
          price: prod.price,
          categorySlug: prod.category_slug,
          badge: prod.badge,
          tags: prod.tags,
          description: prod.description,
          noticeText: prod.notice_text,
          purchaseMode: prod.purchase_mode,
          rating: prod.rating,
          salesCount: prod.sales_count,
          isFeatured: prod.is_featured,
          createdAt: serverTimestamp(),
        });
        batch.set(doc(db, 'product_deliverables', prod.id), {
          productId: prod.id,
          deliveryUrl: prod.delivery_url,
          licenseKeyTemplate: prod.license_key_template,
          updatedAt: serverTimestamp(),
        });
      }

      for (const ban of STARTER_BANNERS) {
        batch.set(doc(db, 'banners', ban.id), {
          kicker: ban.kicker,
          title: ban.title,
          highlight: ban.highlight,
          subtitle: ban.subtitle,
          ctaLabel: ban.cta_label,
          ctaTarget: ban.cta_target,
          productId: ban.product_id || '',
          mediaUrl: ban.image_url,
          mediaType: ban.media_type,
          bannerHeight: ban.banner_height,
          placement: ban.placement,
          isActive: ban.is_active,
          sortOrder: ban.sort_order,
        });
      }

      for (const ann of STARTER_ANNOUNCEMENTS) {
        batch.set(doc(db, 'announcements', ann.id), {
          text: ann.text,
          linkUrl: ann.link_url,
          isActive: ann.is_active,
          createdAt: serverTimestamp(),
        });
      }

      for (const post of STARTER_CHANNEL_POSTS) {
        batch.set(doc(db, 'channel_posts', post.id), {
          title: post.title,
          content: post.content,
          tag: post.tag,
          linkUrl: post.link_url,
          linkLabel: post.link_label,
          isPinned: post.is_pinned,
          createdAt: serverTimestamp(),
        });
      }

      batch.set(doc(db, 'settings', 'store'), {
        siteName: DEFAULT_SITE_SETTINGS.site_name,
        siteTagline: DEFAULT_SITE_SETTINGS.site_tagline,
        currencySymbol: DEFAULT_SITE_SETTINGS.currency_symbol,
        currencyMode: DEFAULT_SITE_SETTINGS.currency_mode,
        usdToPkrRate: DEFAULT_SITE_SETTINGS.usd_to_pkr_rate,
        wallpaperUrl: '',
        audioUrl: '',
        audioTitle: '',
        heroAutoSlideSeconds: DEFAULT_SITE_SETTINGS.hero_auto_slide_seconds,
        defaultDarkMode: DEFAULT_SITE_SETTINGS.default_dark_mode,
        telegramUrl: DEFAULT_SITE_SETTINGS.telegram_channel_url,
        discordUrl: DEFAULT_SITE_SETTINGS.discord_channel_url,
        whatsappUrl: DEFAULT_SITE_SETTINGS.whatsapp_channel_url,
        depositInstructions: DEFAULT_SITE_SETTINGS.deposit_instructions,
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(metaRef, {
      seededBy: adminUid,
      seededAt: serverTimestamp(),
    });

    await batch.commit();
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(SENTINEL_KEY, '1');
      } catch {
        // ignore
      }
    }
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'meta/bootstrap');
  }
}

// -----------------------------------------------------------------------------
// Content-Locked Purchase Flow (Atomic Batch)
// -----------------------------------------------------------------------------

export async function fetchDeliverableForOwnedProduct(productId: string): Promise<string> {
  const path = `product_deliverables/${productId}`;
  try {
    const snap = await getDoc(doc(db, 'product_deliverables', productId));
    if (!snap.exists()) return '';
    return String(snap.data().deliveryUrl || '');
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function purchaseProductAtomic(params: {
  user: UserProfile;
  product: Product;
  accessPassword?: string;
}): Promise<{ purchase: PurchaseRecord; newBalance: number }> {
  const { user, product, accessPassword } = params;

  if (user.is_banned) {
    throw new Error('Your account is currently suspended.');
  }
  if (user.wallet_balance < product.price) {
    throw new Error('Insufficient wallet balance. Please top up your wallet first.');
  }
  if (product.purchase_mode === 'password' && !(accessPassword || '').trim()) {
    throw new Error('Please enter the secret access key for this product.');
  }

  const purchaseId = `${user.id}_${product.id}`;
  const purchaseRef = doc(db, 'purchases', purchaseId);

  const existingSnap = await getDoc(purchaseRef).catch(() => null);
  if (existingSnap && existingSnap.exists()) {
    const delivUrl = await fetchDeliverableForOwnedProduct(product.id);
    return {
      purchase: mapPurchaseRecord(existingSnap.id, existingSnap.data(), delivUrl),
      newBalance: user.wallet_balance,
    };
  }

  const accessKeyHash =
    product.purchase_mode === 'password'
      ? await sha256Hex(`fkmd:${product.id}:${(accessPassword || '').trim()}`)
      : '';

  const randCode = Math.random().toString(36).slice(2, 8).toUpperCase();
  const licenseKey = `FKMD-${randCode}-${Date.now().toString(36).toUpperCase().slice(-4)}`;
  const newBalance = Math.max(0, Number((user.wallet_balance - product.price).toFixed(4)));
  const notifId = `pur_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const vendor = product.added_by;
  const isToolManagerSale = Boolean(vendor && vendor.userId && vendor.role === 'tool_manager');

  const purchasePayload: Record<string, unknown> = {
    userId: user.id,
    productId: product.id,
    productTitle: clip(product.title, 120),
    productImage: clip(product.image_url, 150000),
    pricePaid: Number(product.price),
    purchaseMode: product.purchase_mode,
    accessKeyHash,
    licenseKey: clip(licenseKey, 80),
    noticeText: clip(product.notice_text, 400),
    buyerName: clip(user.username || 'Member', 60),
    buyerEmail: clip(user.email || '', 120),
    createdAt: serverTimestamp(),
  };

  if (vendor?.userId) {
    purchasePayload.vendorId = vendor.userId;
    purchasePayload.vendorName = clip(vendor.name || 'Tool Manager', 60);
    purchasePayload.vendorEmail = clip(vendor.email || '', 120);
  }

  const batch = writeBatch(db);
  batch.set(purchaseRef, purchasePayload);

  batch.update(doc(db, 'users', user.id), {
    walletBalance: newBalance,
    lastPurchaseProductId: product.id,
    updatedAt: serverTimestamp(),
  });

  batch.update(doc(db, 'products', product.id), {
    salesCount: increment(1),
  });

  batch.set(doc(db, 'notifications', notifId), {
    userId: user.id,
    title: 'Tool Unlocked',
    body: clip(`Unlocked "${product.title}". Access link & license key are in My Purchases.`, 300),
    type: 'purchase',
    isRead: false,
    createdAt: serverTimestamp(),
  });

  if (isToolManagerSale && vendor) {
    const saleNotifId = `sale_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    batch.set(doc(db, 'notifications', saleNotifId), {
      userId: vendor.userId,
      productId: product.id,
      title: 'New Tool Sale!',
      body: clip(
        `"${product.title}" sold to ${user.username || user.email} for $${Number(product.price).toFixed(2)}.`,
        300
      ),
      type: 'sale',
      isRead: false,
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (product.purchase_mode === 'password' && msg.toLowerCase().includes('permission')) {
      throw new Error('Incorrect secret access key or wallet verification failed.');
    }
    handleFirestoreError(err, OperationType.WRITE, `purchases/${purchaseId}`);
  }

  const deliveryUrl = await fetchDeliverableForOwnedProduct(product.id);
  return {
    purchase: {
      id: purchaseId,
      user_id: user.id,
      product_id: product.id,
      product_title: product.title,
      product_image: product.image_url,
      price_paid: product.price,
      purchase_mode: product.purchase_mode,
      delivery_url: deliveryUrl,
      license_key: licenseKey,
      notice_text: product.notice_text,
      vendor_id: vendor?.userId,
      vendor_name: vendor?.name,
      vendor_email: vendor?.email,
      buyer_name: user.username,
      buyer_email: user.email,
      created_at: new Date().toISOString(),
    },
    newBalance,
  };
}

// -----------------------------------------------------------------------------
// Manual Wallet & Deposit Requests
// -----------------------------------------------------------------------------

export async function submitDepositRequest(params: {
  user: UserProfile;
  amountSubmitted: number;
  paymentMethod: string;
  transactionRef: string;
  proofNote: string;
  proofImageUrl: string;
}): Promise<DepositRequest> {
  const { user, amountSubmitted, paymentMethod, transactionRef, proofNote, proofImageUrl } = params;
  const depId = `dep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `deposit_requests/${depId}`;

  const payload = {
    userId: user.id,
    username: clip(user.username, 40),
    userEmail: clip(user.email, 120),
    amountSubmitted: Number(amountSubmitted),
    amountApproved: null,
    paymentMethod: clip(paymentMethod, 60),
    transactionRef: clip(transactionRef, 120),
    proofNote: clip(proofNote, 400),
    proofImageUrl: clip(proofImageUrl, 150000),
    status: 'pending' as const,
    adminNote: '',
    createdAt: serverTimestamp(),
    reviewedAt: null,
  };

  try {
    await setDoc(doc(db, 'deposit_requests', depId), payload);
    return {
      id: depId,
      user_id: user.id,
      username: payload.username,
      user_email: payload.userEmail,
      amount_submitted: payload.amountSubmitted,
      amount_approved: null,
      payment_method: payload.paymentMethod,
      transaction_ref: payload.transactionRef,
      proof_note: payload.proofNote,
      proof_image: payload.proofImageUrl,
      status: 'pending',
      admin_note: '',
      created_at: new Date().toISOString(),
      reviewed_at: null,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function approveDepositAtomic(params: {
  deposit: DepositRequest;
  amountApproved: number;
  adminNote: string;
  notificationTitle?: string;
}): Promise<void> {
  const { deposit, amountApproved, adminNote, notificationTitle } = params;
  const safeCredit = Math.max(0, Number(amountApproved));
  const depRef = doc(db, 'deposit_requests', deposit.id);
  const userRef = doc(db, 'users', deposit.user_id);
  const notifRef = doc(db, 'notifications', `dep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);

  try {
    const userSnap = await getDoc(userRef);
    const currentBal = userSnap.exists() ? Number(userSnap.data().walletBalance ?? 0) : 0;
    const nextBal = Number((currentBal + safeCredit).toFixed(4));

    const batch = writeBatch(db);
    batch.update(depRef, {
      status: 'approved',
      amountApproved: safeCredit,
      adminNote: clip(adminNote, 300),
      reviewedAt: serverTimestamp(),
    });
    batch.update(userRef, {
      walletBalance: nextBal,
      updatedAt: serverTimestamp(),
    });
    batch.set(notifRef, {
      userId: deposit.user_id,
      title: clip(notificationTitle || 'Wallet Top-Up Approved', 100),
      body: clip(`$${safeCredit.toFixed(2)} credited to your wallet (${deposit.payment_method}).`, 300),
      type: 'deposit',
      isRead: false,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `deposit_requests/${deposit.id}`);
  }
}

export async function rejectDepositRequest(depositId: string, adminNote: string, userId: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'deposit_requests', depositId), {
      status: 'rejected',
      amountApproved: null,
      adminNote: clip(adminNote || 'Payment could not be verified.', 300),
      reviewedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'notifications', `depr_${Date.now()}`), {
      userId,
      title: 'Deposit Request Rejected',
      body: clip(adminNote || 'Your deposit proof could not be verified.', 300),
      type: 'deposit',
      isRead: false,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `deposit_requests/${depositId}`);
  }
}

export async function refundDepositAtomic(params: {
  deposit: DepositRequest;
  adminNote: string;
}): Promise<number> {
  const { deposit, adminNote } = params;
  const deductAmount = Math.max(0, Number(deposit.amount_approved ?? deposit.amount_submitted ?? 0));
  const depRef = doc(db, 'deposit_requests', deposit.id);
  const userRef = doc(db, 'users', deposit.user_id);
  const notifRef = doc(db, 'notifications', `depref_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);

  try {
    const userSnap = await getDoc(userRef);
    const currentBal = userSnap.exists() ? Number(userSnap.data().walletBalance ?? 0) : 0;
    const actualDeduct = Math.min(currentBal, deductAmount);
    const nextBal = Number(Math.max(0, currentBal - actualDeduct).toFixed(4));
    const safeNote = clip(
      adminNote ? `REFUNDED: ${adminNote}` : 'REFUNDED: Emergency deposit reversal by Admin.',
      300
    );

    const batch = writeBatch(db);
    batch.update(depRef, {
      status: 'rejected',
      amountApproved: 0,
      adminNote: safeNote,
      reviewedAt: serverTimestamp(),
    });
    batch.update(userRef, {
      walletBalance: nextBal,
      updatedAt: serverTimestamp(),
    });
    batch.set(notifRef, {
      userId: deposit.user_id,
      title: 'Deposit Reversed / Refunded',
      body: clip(
        `$${actualDeduct.toFixed(2)} reversed from your wallet (TID: ${deposit.transaction_ref}). ${adminNote || ''}`,
        300
      ),
      type: 'deposit',
      isRead: false,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return actualDeduct;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `deposit_requests/${deposit.id}`);
  }
}

// -----------------------------------------------------------------------------
// Chat Operations (Rich Messaging, Delete for Me / Everyone, Pin, Moderation)
// -----------------------------------------------------------------------------

export async function sendChatMessage(params: {
  user: UserProfile;
  isAdmin: boolean;
  msgType: 'text' | 'image' | 'video' | 'audio';
  message: string;
  mediaUrl?: string;
}): Promise<void> {
  const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `chat_messages/${msgId}`;
  const ownerFlag = Boolean(params.user.is_owner || isOwnerEmail(params.user.email));
  const senderRole: 'owner' | 'admin' | 'user' = ownerFlag
    ? 'owner'
    : params.isAdmin
    ? 'admin'
    : 'user';

  try {
    await setDoc(doc(db, 'chat_messages', msgId), {
      userId: params.user.id,
      username: clip(params.user.username, 40),
      isAdminMsg: senderRole === 'owner' || senderRole === 'admin',
      senderRole,
      senderAvatar: clip(params.user.avatar_url || '', 150000),
      msgType: params.msgType,
      message: clip(params.message, 800),
      mediaUrl: clip(params.mediaUrl || '', 150000),
      isPinned: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function hideChatMessageForMe(userId: string, messageId: string): Promise<void> {
  const path = `users/${userId}/hidden_messages/${messageId}`;
  try {
    await setDoc(doc(db, 'users', userId, 'hidden_messages', messageId), {
      messageId,
      hiddenAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteChatMessageForEveryone(messageId: string): Promise<void> {
  const path = `chat_messages/${messageId}`;
  try {
    await deleteDoc(doc(db, 'chat_messages', messageId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function togglePinChatMessage(messageId: string, nextPinned: boolean): Promise<void> {
  const path = `chat_messages/${messageId}`;
  try {
    await updateDoc(doc(db, 'chat_messages', messageId), {
      isPinned: nextPinned,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// -----------------------------------------------------------------------------
// Notifications
// -----------------------------------------------------------------------------

export async function markUserNotificationsRead(notifications: AppNotification[], uid: string): Promise<void> {
  const unreadMine = notifications.filter((n) => !n.is_read && n.user_id === uid);
  if (unreadMine.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const n of unreadMine.slice(0, 25)) {
      batch.update(doc(db, 'notifications', n.id), { isRead: true });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'notifications');
  }
}

export async function deleteNotificationItem(params: {
  notif: AppNotification;
  uid?: string | null;
  isAdmin?: boolean;
}): Promise<void> {
  const { notif, uid, isAdmin } = params;
  try {
    if (isAdmin || (uid && notif.user_id === uid)) {
      await deleteDoc(doc(db, 'notifications', notif.id));
      return;
    }
    if (uid) {
      await setDoc(doc(db, 'users', uid, 'hidden_notifications', notif.id), {
        notifId: notif.id,
        hiddenAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `notifications/${notif.id}`);
  }
}

export async function clearAllNotificationsForUser(params: {
  notifications: AppNotification[];
  uid?: string | null;
  isAdmin?: boolean;
}): Promise<void> {
  const { notifications, uid, isAdmin } = params;
  if (notifications.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const n of notifications.slice(0, 50)) {
      if (isAdmin || (uid && n.user_id === uid)) {
        batch.delete(doc(db, 'notifications', n.id));
      } else if (uid) {
        batch.set(doc(db, 'users', uid, 'hidden_notifications', n.id), {
          notifId: n.id,
          hiddenAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, 'notifications');
  }
}

// -----------------------------------------------------------------------------
// Admin CRUD Operations
// -----------------------------------------------------------------------------

export async function adminAdjustUserDoc(params: {
  targetUser: UserProfile;
  walletDelta?: number;
  isChatBlocked?: boolean;
  isBanned?: boolean;
  isMuted?: boolean;
}): Promise<void> {
  const { targetUser, walletDelta, isChatBlocked, isBanned, isMuted } = params;
  const path = `users/${targetUser.id}`;
  try {
    const updates: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (walletDelta !== undefined && Number.isFinite(walletDelta) && walletDelta !== 0) {
      updates.walletBalance = Math.max(0, Number((targetUser.wallet_balance + walletDelta).toFixed(4)));
    }
    if (isChatBlocked !== undefined) updates.isChatBlocked = isChatBlocked;
    if (isBanned !== undefined) updates.isBanned = isBanned;
    if (isMuted !== undefined) updates.isMuted = isMuted;

    await updateDoc(doc(db, 'users', targetUser.id), updates);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function adminSaveProduct(params: {
  editingId: string | null;
  title: string;
  mediaUrl: string;
  mediaType: MediaType;
  mediaSize: 'cover' | 'contain';
  mediaHeight?: number;
  price: number;
  pricePkr?: number;
  deliveryUrl: string;
  licenseKeyTemplate: string;
  categorySlug: string;
  badge: string;
  tags: string;
  description: string;
  noticeText: string;
  purchaseMode: PurchaseMode;
  accessPassword?: string;
}): Promise<string> {
  const productId = params.editingId || `prod_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const batch = writeBatch(db);
  const clampedHeight = Math.min(560, Math.max(0, Number(params.mediaHeight) || 0));

  const productData: Record<string, unknown> = {
    title: clip(params.title, 120),
    mediaUrl: clip(params.mediaUrl, 150000),
    mediaType: params.mediaType,
    mediaSize: params.mediaSize,
    mediaHeight: clampedHeight,
    price: Math.max(0, Number(Number(params.price).toFixed(4))),
    ...(params.pricePkr !== undefined && Number.isFinite(params.pricePkr)
      ? { pricePkr: Math.max(0, Math.round(params.pricePkr)) }
      : {}),
    categorySlug: clip(params.categorySlug || 'security-tools', 60),
    badge: clip(params.badge || 'NEW', 24),
    tags: clip(params.tags, 140),
    description: clip(params.description, 1000),
    noticeText: clip(params.noticeText, 400),
    purchaseMode: params.purchaseMode,
    rating: 4.9,
    isFeatured: true,
  };

  try {
    if (params.editingId) {
      batch.update(doc(db, 'products', productId), productData);
      batch.set(
        doc(db, 'product_deliverables', productId),
        {
          productId,
          deliveryUrl: clip(params.deliveryUrl, 2000),
          licenseKeyTemplate: clip(params.licenseKeyTemplate || 'FKMD-{RAND}', 80),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } else {
      batch.set(doc(db, 'products', productId), {
        ...productData,
        approvalStatus: 'approved',
        salesCount: 0,
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'product_deliverables', productId), {
        productId,
        deliveryUrl: clip(params.deliveryUrl, 2000),
        licenseKeyTemplate: clip(params.licenseKeyTemplate || 'FKMD-{RAND}', 80),
        updatedAt: serverTimestamp(),
      });
    }

    if (params.purchaseMode === 'password' && (params.accessPassword || '').trim()) {
      const keyHash = await sha256Hex(`fkmd:${productId}:${params.accessPassword!.trim()}`);
      batch.set(doc(db, 'product_keys', productId), {
        productId,
        keyHash,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return productId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `products/${productId}`);
  }
}

export async function adminFetchProductDeliverable(productId: string): Promise<{
  delivery_url: string;
  license_key_template: string;
}> {
  try {
    const snap = await getDoc(doc(db, 'product_deliverables', productId));
    if (!snap.exists()) return { delivery_url: '', license_key_template: 'FKMD-{RAND}' };
    const d = snap.data();
    return {
      delivery_url: String(d.deliveryUrl || ''),
      license_key_template: String(d.licenseKeyTemplate || 'FKMD-{RAND}'),
    };
  } catch {
    return { delivery_url: '', license_key_template: 'FKMD-{RAND}' };
  }
}

export async function adminDeleteProduct(productId: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'products', productId));
    batch.delete(doc(db, 'product_deliverables', productId));
    batch.delete(doc(db, 'product_keys', productId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `products/${productId}`);
  }
}

export async function adminAddChannelPost(params: {
  title: string;
  content: string;
  tag: string;
  linkUrl: string;
  linkLabel: string;
  isPinned: boolean;
}): Promise<void> {
  const id = `post_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'channel_posts', id), {
      title: clip(params.title, 120),
      content: clip(params.content, 1200),
      tag: clip(params.tag || 'VIP UPDATE', 30),
      linkUrl: clip(params.linkUrl, 2000),
      linkLabel: clip(params.linkLabel, 40),
      isPinned: Boolean(params.isPinned),
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'notifications', `rel_${Date.now()}`), {
      userId: 'ALL',
      title: clip(params.title, 100),
      body: clip(params.content, 300),
      type: 'release',
      isRead: false,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `channel_posts/${id}`);
  }
}

export async function adminDeleteChannelPost(postId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'channel_posts', postId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `channel_posts/${postId}`);
  }
}

export async function adminAddAnnouncement(text: string, linkUrl: string): Promise<void> {
  const id = `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  try {
    await setDoc(doc(db, 'announcements', id), {
      text: clip(text, 220),
      linkUrl: clip(linkUrl, 2000),
      isActive: true,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `announcements/${id}`);
  }
}

export async function adminDeleteAnnouncement(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'announcements', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `announcements/${id}`);
  }
}

export async function adminBroadcastNotification(
  title: string,
  body: string,
  type: 'system' | 'release' = 'system',
  audioUrl = ''
): Promise<void> {
  const id = `sys_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  try {
    await setDoc(doc(db, 'notifications', id), {
      userId: 'ALL',
      title: clip(title, 100),
      body: clip(body, 300),
      ...(audioUrl ? { audioUrl: clip(audioUrl, 150000) } : {}),
      type,
      isRead: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `notifications/${id}`);
  }
}

export async function adminFetchAllNotifications(): Promise<AppNotification[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(100))
    );
    return snap.docs.map((d) => mapNotification(d.id, d.data()));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'notifications');
  }
}

export async function adminUpdateNotification(params: {
  id: string;
  title: string;
  body: string;
  audioUrl?: string;
  type: AppNotification['type'];
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', params.id), {
      title: clip(params.title, 100),
      body: clip(params.body, 300),
      audioUrl: clip(params.audioUrl || '', 150000),
      type: params.type,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${params.id}`);
  }
}

export async function adminDeleteNotification(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'notifications', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `notifications/${id}`);
  }
}

export async function adminCountPushDevices(): Promise<{ total: number; admins: number }> {
  try {
    const snap = await getDocs(query(collection(db, 'fcm_tokens'), limit(500)));
    let admins = 0;
    snap.forEach((d) => {
      if (d.data().role === 'admin') admins += 1;
    });
    return { total: snap.size, admins };
  } catch {
    return { total: 0, admins: 0 };
  }
}

export async function adminAddBanner(params: {
  kicker: string;
  title: string;
  highlight: string;
  subtitle: string;
  ctaLabel: string;
  ctaTarget: 'catalog' | 'channel' | 'wallet' | 'chat' | 'product';
  productId?: string;
  placement: 'hero' | 'secondary';
  mediaUrl: string;
  mediaType: MediaType;
  bannerHeight: number;
  sortOrder: number;
}): Promise<void> {
  const id = `ban_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  try {
    await setDoc(doc(db, 'banners', id), {
      kicker: clip(params.kicker, 40),
      title: clip(params.title, 80),
      highlight: clip(params.highlight, 80),
      subtitle: clip(params.subtitle, 240),
      ctaLabel: clip(params.ctaLabel || 'BUY NOW', 30),
      ctaTarget: params.ctaTarget,
      productId: clip(params.productId || '', 128),
      mediaUrl: clip(params.mediaUrl, 150000),
      mediaType: params.mediaType,
      bannerHeight: Math.min(600, Math.max(140, Number(params.bannerHeight) || 250)),
      placement: params.placement,
      isActive: true,
      sortOrder: Number(params.sortOrder || 0),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `banners/${id}`);
  }
}

export async function adminUpdateBanner(
  bannerId: string,
  params: {
    kicker: string;
    title: string;
    highlight: string;
    subtitle: string;
    ctaLabel: string;
    ctaTarget: 'catalog' | 'channel' | 'wallet' | 'chat' | 'product';
    productId?: string;
    placement: 'hero' | 'secondary';
    mediaUrl: string;
    mediaType: MediaType;
    bannerHeight: number;
    sortOrder: number;
  }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'banners', bannerId), {
      kicker: clip(params.kicker, 40),
      title: clip(params.title, 80),
      highlight: clip(params.highlight, 80),
      subtitle: clip(params.subtitle, 240),
      ctaLabel: clip(params.ctaLabel || 'BUY NOW', 30),
      ctaTarget: params.ctaTarget,
      productId: clip(params.productId || '', 128),
      mediaUrl: clip(params.mediaUrl, 150000),
      mediaType: params.mediaType,
      bannerHeight: Math.min(600, Math.max(140, Number(params.bannerHeight) || 250)),
      placement: params.placement,
      sortOrder: Number(params.sortOrder || 0),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `banners/${bannerId}`);
  }
}

export async function adminUpdateBannerHeight(banner: Banner, bannerHeight: number): Promise<void> {
  try {
    await updateDoc(doc(db, 'banners', banner.id), {
      bannerHeight: Math.min(600, Math.max(140, Number(bannerHeight) || 250)),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `banners/${banner.id}`);
  }
}

export async function adminDeleteBanner(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'banners', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `banners/${id}`);
  }
}

export async function adminAddCategory(params: {
  name: string;
  icon: string;
  customIconUrl: string;
  iconShape?: 'circle' | 'square' | 'rect';
  iconFit?: 'cover' | 'contain';
  sortOrder: number;
}): Promise<void> {
  const slug =
    params.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 50) || `cat-${Date.now()}`;
  const id = `cat_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
  try {
    await setDoc(doc(db, 'categories', id), {
      name: clip(params.name, 40),
      slug,
      icon: clip(params.icon || 'Shield', 30),
      customIconUrl: clip(params.customIconUrl, 150000),
      iconShape: params.iconShape || 'circle',
      iconFit: params.iconFit || 'cover',
      sortOrder: Number(params.sortOrder || 10),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `categories/${id}`);
  }
}

export async function adminUpdateCategoryIcon(categoryId: string, customIconUrl: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'categories', categoryId), {
      customIconUrl: clip(customIconUrl, 150000),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `categories/${categoryId}`);
  }
}

export async function adminUpdateCategoryStyle(
  categoryId: string,
  iconShape: 'circle' | 'square' | 'rect',
  iconFit: 'cover' | 'contain'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'categories', categoryId), {
      iconShape,
      iconFit,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `categories/${categoryId}`);
  }
}

export async function adminDeleteCategory(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `categories/${id}`);
  }
}

export async function adminSaveStoreSettings(settings: SiteSettings): Promise<void> {
  try {
    await setDoc(doc(db, 'settings', 'store'), {
      siteName: clip(settings.site_name || 'FADI KING MD', 40),
      siteTagline: clip(settings.site_tagline || 'VIP TOOLKIT. UNLOCKED.', 60),
      currencySymbol: clip(settings.currency_symbol || '$', 6),
      currencyMode: settings.currency_mode || 'PKR',
      usdToPkrRate: clip(settings.usd_to_pkr_rate || '278.5', 16),
      wallpaperUrl: clip(settings.wallpaper_url, 150000),
      audioUrl: clip(settings.audio_url, 150000),
      audioTitle: clip(settings.audio_title, 80),
      heroAutoSlideSeconds: Math.min(60, Math.max(2, Number(settings.hero_auto_slide_seconds) || 5)),
      defaultDarkMode: Boolean(settings.default_dark_mode),
      telegramUrl: clip(settings.telegram_channel_url, 300),
      discordUrl: clip(settings.discord_channel_url, 300),
      whatsappUrl: clip(settings.whatsapp_channel_url, 300),
      ownerContactNumber: clip(settings.owner_contact_number || '', 30),
      ownerContactLabel: clip(settings.owner_contact_label || 'Owner Direct Support', 60),
      liveScreenVideoUrl: clip(settings.live_screen_video_url || '', 2000),
      linkPreviewImageUrl: clip(settings.link_preview_image_url || '', 2000),
      storeLogoUrl: clip(settings.store_logo_url || '', 2000),
      linkPreviewTitle: clip(settings.link_preview_title || '', 120),
      linkPreviewDescription: clip(settings.link_preview_description || '', 300),
      depositInstructions: clip(settings.deposit_instructions, 600),
      requireToolApproval: Boolean(settings.require_tool_approval),
      promoBannerEnabled: settings.promo_banner_enabled !== false,
      promoBannerEyebrow: clip(settings.promo_banner_eyebrow ?? 'EXCLUSIVE ACCESS', 60),
      promoBannerTitle: clip(settings.promo_banner_title ?? 'VIP TOOL BUNDLE', 80),
      promoBannerSubtitle: clip(settings.promo_banner_subtitle ?? 'Instant Delivery On VIP Tools', 140),
      promoBannerCta: clip(settings.promo_banner_cta ?? 'ORDER NOW', 32),
      promoBannerCategory: clip(settings.promo_banner_category ?? 'all', 60),
      promoBannerLeftImg: clip(settings.promo_banner_left_img ?? '/assets/aistudio/offer_vault_safe.png', 150000),
      promoBannerRightImg: clip(settings.promo_banner_right_img ?? '/assets/aistudio/offer_vip_boxes.png', 150000),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'settings/store');
  }
}

export async function adminGrantRole(uid: string, email: string): Promise<void> {
  try {
    await setDoc(doc(db, 'admins', uid), {
      uid,
      email: clip(email, 120),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `admins/${uid}`);
  }
}

export async function adminRevokeRole(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'admins', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `admins/${uid}`);
  }
}

export async function adminFetchStatsAndAllPurchases(): Promise<{
  totalPurchases: number;
  totalRevenue: number;
  purchases: PurchaseRecord[];
}> {
  try {
    const snap = await getDocs(query(collection(db, 'purchases'), limit(500)));
    let revenue = 0;
    const list: PurchaseRecord[] = [];
    snap.forEach((d) => {
      const data = d.data();
      revenue += Number(data.pricePaid ?? 0);
      list.push(mapPurchaseRecord(d.id, data));
    });
    return {
      totalPurchases: snap.size,
      totalRevenue: Number(revenue.toFixed(2)),
      purchases: sortByCreatedDesc(list),
    };
  } catch {
    return { totalPurchases: 0, totalRevenue: 0, purchases: [] };
  }
}

export async function adminFetchAllUsers(): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(200)));
    return snap.docs.map((d) => mapUserProfile(d.id, d.data()));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function adminFetchAllDeposits(): Promise<DepositRequest[]> {
  try {
    const snap = await getDocs(query(collection(db, 'deposit_requests'), orderBy('createdAt', 'desc'), limit(150)));
    return snap.docs.map((d) => mapDepositRequest(d.id, d.data()));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'deposit_requests');
  }
}

export function sortByCreatedDesc<T extends { created_at: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

export function checkHasPasswordKey(productId: string): Promise<boolean> {
  return getDoc(doc(db, 'product_keys', productId))
    .then((s) => s.exists())
    .catch(() => false);
}

export function isValidWhereId(id: string | undefined | null): id is string {
  return Boolean(id && /^[a-zA-Z0-9_-]{1,128}$/.test(id));
}

// -----------------------------------------------------------------------------
// Global Site Ban Verification & Banned User Appeal System
// -----------------------------------------------------------------------------

export async function verifyGlobalBanStatusOnLoad(uid: string): Promise<boolean> {
  if (!isValidWhereId(uid)) return false;
  try {
    const snap = await getDocFromServer(doc(db, 'users', uid));
    if (snap.exists()) {
      return Boolean(snap.data().isBanned);
    }
    return false;
  } catch {
    try {
      const snap = await getDoc(doc(db, 'users', uid));
      return snap.exists() ? Boolean(snap.data().isBanned) : false;
    } catch {
      return false;
    }
  }
}

export async function submitBanAppeal(params: {
  user: UserProfile;
  reason: string;
}): Promise<BanAppeal> {
  const cleanedReason = clip(params.reason, 1000);
  if (cleanedReason.length < 5) {
    throw new Error('Please enter at least 5 characters explaining your appeal request.');
  }
  const appealId = `appeal_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `ban_appeals/${appealId}`;
  try {
    await setDoc(doc(db, 'ban_appeals', appealId), {
      userId: params.user.id,
      username: clip(params.user.username || 'Member', 40) || 'Member',
      userEmail: clip(params.user.email, 120),
      reason: cleanedReason,
      status: 'pending',
      adminNote: '',
      reviewedBy: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = new Date().toISOString();
    return {
      id: appealId,
      user_id: params.user.id,
      username: clip(params.user.username || 'Member', 40) || 'Member',
      user_email: clip(params.user.email, 120),
      reason: cleanedReason,
      status: 'pending',
      admin_note: '',
      reviewed_by: '',
      created_at: now,
      updated_at: now,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchUserBanAppeals(uid: string): Promise<BanAppeal[]> {
  if (!isValidWhereId(uid)) return [];
  try {
    const snap = await getDocs(
      query(collection(db, 'ban_appeals'), where('userId', '==', uid), limit(20))
    );
    return sortByCreatedDesc(snap.docs.map((d) => mapBanAppeal(d.id, d.data())));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'ban_appeals');
  }
}

export async function adminFetchAllBanAppeals(): Promise<BanAppeal[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'ban_appeals'), orderBy('createdAt', 'desc'), limit(150))
    );
    return snap.docs.map((d) => mapBanAppeal(d.id, d.data()));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'ban_appeals');
  }
}

export async function adminReviewBanAppeal(params: {
  appeal: BanAppeal;
  decision: 'unban' | 'maintain';
  adminNote?: string;
  adminEmail: string;
}): Promise<void> {
  const { appeal, decision, adminNote, adminEmail } = params;
  const nextStatus: BanAppealStatus = decision === 'unban' ? 'unbanned' : 'maintained';
  const batch = writeBatch(db);
  batch.update(doc(db, 'ban_appeals', appeal.id), {
    status: nextStatus,
    adminNote: clip(adminNote || '', 300),
    reviewedBy: clip(adminEmail, 120),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'users', appeal.user_id), {
    isBanned: decision === 'maintain',
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `ban_appeals/${appeal.id}`);
  }
}

function mapClientSourceToken(token: string): { sourceKey: string; sourceLabel: string } | null {
  const clean = token.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
  if (!clean) return null;
  if (clean === 'google' || clean.startsWith('google.')) {
    return { sourceKey: 'google', sourceLabel: 'Google Search' };
  }
  if (clean === 'telegram' || clean === 'tg' || clean === 't.me') {
    return { sourceKey: 'telegram', sourceLabel: 'Telegram' };
  }
  if (clean === 'whatsapp' || clean === 'wa' || clean === 'wa.me') {
    return { sourceKey: 'whatsapp', sourceLabel: 'WhatsApp' };
  }
  if (clean === 'facebook' || clean === 'fb') {
    return { sourceKey: 'facebook', sourceLabel: 'Facebook' };
  }
  if (clean === 'instagram' || clean === 'ig') {
    return { sourceKey: 'instagram', sourceLabel: 'Instagram' };
  }
  if (clean === 'youtube' || clean === 'yt' || clean === 'youtu.be') {
    return { sourceKey: 'youtube', sourceLabel: 'YouTube' };
  }
  if (clean === 'discord') {
    return { sourceKey: 'discord', sourceLabel: 'Discord' };
  }
  if (clean === 'tiktok') {
    return { sourceKey: 'tiktok', sourceLabel: 'TikTok' };
  }
  if (clean === 'twitter' || clean === 'x' || clean === 't.co') {
    return { sourceKey: 'x-twitter', sourceLabel: 'X / Twitter' };
  }
  if (clean === 'bing') {
    return { sourceKey: 'bing', sourceLabel: 'Bing Search' };
  }
  return { sourceKey: `ref_${clean.slice(0, 48)}`, sourceLabel: `Ref: ${clean.slice(0, 48)}` };
}

export function classifyClientReferralSource(params: {
  rawReferrer: string;
  rawRef: string;
  rawUtmSource: string;
  requestHost: string;
}): { sourceKey: string; sourceLabel: string; sampleUrl: string } {
  const explicit = (params.rawRef || params.rawUtmSource || '').trim();
  const safeSample =
    /^https?:\/\//i.test(params.rawReferrer) ? params.rawReferrer.slice(0, 240) : '';
  if (explicit) {
    const mapped = mapClientSourceToken(explicit);
    if (mapped) {
      return { ...mapped, sampleUrl: safeSample };
    }
  }
  const refUrlStr = params.rawReferrer.trim();
  if (refUrlStr && /^https?:\/\//i.test(refUrlStr)) {
    try {
      const parsed = new URL(refUrlStr);
      const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
      const reqHostOnly = params.requestHost.split(':')[0].toLowerCase().replace(/^www\./, '');
      if (host && host !== reqHostOnly) {
        if (host.includes('google.')) {
          return { sourceKey: 'google', sourceLabel: 'Google Search', sampleUrl: safeSample };
        }
        if (host === 't.me' || host.endsWith('telegram.org')) {
          return { sourceKey: 'telegram', sourceLabel: 'Telegram', sampleUrl: safeSample };
        }
        if (host === 'wa.me' || host.endsWith('whatsapp.com')) {
          return { sourceKey: 'whatsapp', sourceLabel: 'WhatsApp', sampleUrl: safeSample };
        }
        if (host.endsWith('facebook.com') || host === 'fb.com') {
          return { sourceKey: 'facebook', sourceLabel: 'Facebook', sampleUrl: safeSample };
        }
        if (host.endsWith('instagram.com')) {
          return { sourceKey: 'instagram', sourceLabel: 'Instagram', sampleUrl: safeSample };
        }
        if (host.endsWith('youtube.com') || host === 'youtu.be') {
          return { sourceKey: 'youtube', sourceLabel: 'YouTube', sampleUrl: safeSample };
        }
        if (host.endsWith('discord.com') || host === 'discord.gg') {
          return { sourceKey: 'discord', sourceLabel: 'Discord', sampleUrl: safeSample };
        }
        if (host.endsWith('tiktok.com')) {
          return { sourceKey: 'tiktok', sourceLabel: 'TikTok', sampleUrl: safeSample };
        }
        if (host === 't.co' || host.endsWith('twitter.com') || host === 'x.com') {
          return { sourceKey: 'x-twitter', sourceLabel: 'X / Twitter', sampleUrl: safeSample };
        }
        if (host.endsWith('bing.com')) {
          return { sourceKey: 'bing', sourceLabel: 'Bing Search', sampleUrl: safeSample };
        }
        return {
          sourceKey: host.slice(0, 80),
          sourceLabel: host.slice(0, 80),
          sampleUrl: safeSample,
        };
      }
    } catch {
      // Fall back to direct
    }
  }
  return { sourceKey: 'direct', sourceLabel: 'Direct / Bookmark', sampleUrl: '' };
}

export async function recordQuotaSafeSiteVisit(params: {
  uid: string;
  visitorId: string;
  referrer: string;
  ref: string;
  utmSource: string;
  host: string;
}): Promise<void> {
  if (!isValidWhereId(params.uid)) return;
  const dayKey = new Date().toISOString().slice(0, 10);
  const storageKey = `fkmd_fs_visit_${params.uid}_${dayKey}`;
  try {
    if (typeof window !== 'undefined' && window.localStorage.getItem(storageKey) === '1') {
      return;
    }
  } catch {
    // Ignore storage restrictions
  }

  const visitId = `${params.uid}_${dayKey}`;
  const cleanVisitor = /^[a-zA-Z0-9_-]{4,80}$/.test(params.visitorId)
    ? params.visitorId
    : `vis_${params.uid.slice(0, 20)}`;
  const classified = classifyClientReferralSource({
    rawReferrer: params.referrer,
    rawRef: params.ref,
    rawUtmSource: params.utmSource,
    requestHost: params.host,
  });

  try {
    const visitRef = doc(db, 'site_visits', visitId);
    const existing = await getDoc(visitRef);
    if (!existing.exists()) {
      await setDoc(visitRef, {
        userId: params.uid,
        visitorId: cleanVisitor,
        dayKey,
        sourceKey: clip(classified.sourceKey, 80) || 'direct',
        sourceLabel: clip(classified.sourceLabel, 80) || 'Direct / Bookmark',
        sampleUrl: clip(classified.sampleUrl, 240),
        visitedAt: serverTimestamp(),
      });
    }
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(storageKey, '1');
      }
    } catch {
      // Ignore storage restrictions
    }
  } catch {
    // Non-critical telemetry failure should never break user storefront session
  }
}

export async function adminFetchAnalyticsSummaryFromFirestore(
  activeUsersCount = 1
): Promise<SiteAnalyticsSummary> {
  try {
    const [visitsSnap, usersSnap] = await Promise.all([
      getDocs(query(collection(db, 'site_visits'), orderBy('visitedAt', 'desc'), limit(250))),
      getDocs(query(collection(db, 'users'), limit(250))),
    ]);

    const todayKey = new Date().toISOString().slice(0, 10);
    const uniqueUsers = new Set<string>();
    const todayUsers = new Set<string>();
    const refMap = new Map<
      string,
      {
        source_key: string;
        source_label: string;
        sample_url: string;
        visit_count: number;
        visitors: Set<string>;
        last_visit_at: string;
      }
    >();

    for (const d of visitsSnap.docs) {
      const data = d.data();
      const uid = typeof data.userId === 'string' ? data.userId : d.id;
      const dayKey = typeof data.dayKey === 'string' ? data.dayKey : '';
      const sourceKey = typeof data.sourceKey === 'string' && data.sourceKey ? data.sourceKey : 'direct';
      const sourceLabel =
        typeof data.sourceLabel === 'string' && data.sourceLabel
          ? data.sourceLabel
          : 'Direct / Bookmark';
      const sampleUrl = typeof data.sampleUrl === 'string' ? data.sampleUrl : '';
      const visitedIso = toIsoString(data.visitedAt);

      uniqueUsers.add(uid);
      if (dayKey === todayKey) {
        todayUsers.add(uid);
      }

      const prev = refMap.get(sourceKey);
      if (!prev) {
        refMap.set(sourceKey, {
          source_key: sourceKey,
          source_label: sourceLabel,
          sample_url: sampleUrl,
          visit_count: 1,
          visitors: new Set([uid]),
          last_visit_at: visitedIso,
        });
      } else {
        prev.visit_count += 1;
        prev.visitors.add(uid);
        if (!prev.sample_url && sampleUrl) prev.sample_url = sampleUrl;
        if (visitedIso > prev.last_visit_at) prev.last_visit_at = visitedIso;
      }
    }

    const referrals: ReferralStat[] = Array.from(refMap.values())
      .map((r) => ({
        source_key: r.source_key,
        source_label: r.source_label,
        sample_url: r.sample_url,
        visit_count: r.visit_count,
        unique_visitors: r.visitors.size,
        last_visit_at: r.last_visit_at,
      }))
      .sort((a, b) => b.unique_visitors - a.unique_visitors || b.visit_count - a.visit_count)
      .slice(0, 50);

    const registeredUsers = usersSnap.docs.length;
    const totalVisitors = Math.max(uniqueUsers.size, registeredUsers, 1);
    const totalVisits = Math.max(visitsSnap.docs.length, uniqueUsers.size, registeredUsers, 1);
    const todayVisitors = Math.max(todayUsers.size, 1);

    return {
      totalVisitors,
      totalVisits,
      todayVisitors,
      activeUsers: Math.max(1, activeUsersCount),
      referrals,
      updatedAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'site_visits');
  }
}

// -----------------------------------------------------------------------------
// Tool Manager (Sub-Admin Vendor) RBAC, Activity Logs & Isolated Tool CRUD
// -----------------------------------------------------------------------------

export async function adminFetchToolManagers(): Promise<ToolManagerRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'tool_managers'), limit(200)));
    return sortByCreatedDesc(snap.docs.map((d) => mapToolManagerRecord(d.id, d.data())));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'tool_managers');
  }
}

export async function adminPromoteToolManager(
  targetUser: UserProfile,
  grantedByEmail: string
): Promise<void> {
  if (isBootstrappedAdminEmail(targetUser.email)) {
    throw new Error('Owner / Super Admin accounts cannot be downgraded to Tool Manager.');
  }
  try {
    const adminRef = doc(db, 'admins', targetUser.id);
    const adminSnap = await getDoc(adminRef);
    const batch = writeBatch(db);
    batch.set(doc(db, 'tool_managers', targetUser.id), {
      uid: targetUser.id,
      name: clip(targetUser.username || targetUser.email.split('@')[0] || 'Tool Manager', 60),
      email: clip(targetUser.email, 120),
      grantedBy: clip(grantedByEmail || OWNER_EMAIL, 120),
      createdAt: serverTimestamp(),
    });
    // Guarantee mutual exclusion: Tool Managers must NEVER hold full Admin rights.
    if (adminSnap.exists()) {
      batch.delete(adminRef);
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `tool_managers/${targetUser.id}`);
  }
}

export async function adminFetchAdminIds(): Promise<string[]> {
  try {
    const snap = await getDocs(query(collection(db, 'admins'), limit(200)));
    return snap.docs.map((d) => d.id);
  } catch {
    return [];
  }
}

export async function adminRevokeToolManager(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'tool_managers', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `tool_managers/${uid}`);
  }
}

export async function adminDismissElevatedAccess(
  targetUser: UserProfile,
  adminUser: UserProfile,
  previousRoleLabel = 'Tool Manager'
): Promise<void> {
  if (isBootstrappedAdminEmail(targetUser.email)) {
    throw new Error('Owner / Super Admin accounts cannot be dismissed.');
  }
  try {
    const tmRef = doc(db, 'tool_managers', targetUser.id);
    const adminRef = doc(db, 'admins', targetUser.id);
    const [tmSnap, adminSnap] = await Promise.all([getDoc(tmRef), getDoc(adminRef)]);
    if (tmSnap.exists() || adminSnap.exists()) {
      const batch = writeBatch(db);
      if (tmSnap.exists()) {
        batch.delete(tmRef);
      }
      if (adminSnap.exists()) {
        batch.delete(adminRef);
      }
      await batch.commit();
    }

    await writeAdminActivityLog({
      managerId: adminUser.id,
      managerName: adminUser.username || 'Owner',
      managerEmail: adminUser.email,
      action: 'dismissed',
      toolId: targetUser.id,
      toolTitle: targetUser.email,
      details: `Dismissed ${previousRoleLabel} (${targetUser.username}) back to normal user. All past sales and tools preserved.`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `tool_managers/${targetUser.id}`);
  }
}

export async function writeAdminActivityLog(params: {
  managerId: string;
  managerName: string;
  managerEmail: string;
  action: AdminActivityAction;
  toolId: string;
  toolTitle: string;
  details?: string;
}): Promise<void> {
  const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  try {
    await setDoc(doc(db, 'admin_activity_logs', logId), {
      managerId: params.managerId,
      managerName: clip(params.managerName || 'Tool Manager', 60),
      managerEmail: clip(params.managerEmail || 'unknown@local', 120),
      action: params.action,
      toolId: params.toolId,
      toolTitle: clip(params.toolTitle || 'Untitled Tool', 120),
      details: clip(params.details || '', 300),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Do not block primary action if audit write fails transiently
  }
}

export async function adminFetchActivityLogs(): Promise<AdminActivityLog[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'admin_activity_logs'), orderBy('createdAt', 'desc'), limit(200))
    );
    return snap.docs.map((d) => mapAdminActivityLog(d.id, d.data()));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'admin_activity_logs');
  }
}

export async function adminSetProductApprovalStatus(params: {
  product: Product;
  status: ToolApprovalStatus;
  adminUser: UserProfile;
}): Promise<void> {
  const { product, status, adminUser } = params;
  try {
    await updateDoc(doc(db, 'products', product.id), {
      approvalStatus: status,
    });
    await writeAdminActivityLog({
      managerId: adminUser.id,
      managerName: adminUser.username || 'Owner',
      managerEmail: adminUser.email,
      action: status === 'approved' ? 'approved' : 'rejected',
      toolId: product.id,
      toolTitle: product.title,
      details:
        status === 'approved'
          ? `Approved tool from ${product.added_by?.email || 'Tool Manager'} for live storefront.`
          : `Rejected tool from ${product.added_by?.email || 'Tool Manager'}.`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `products/${product.id}`);
  }
}

export async function managerSaveProduct(params: {
  manager: UserProfile;
  requireApproval: boolean;
  editingProduct: Product | null;
  title: string;
  mediaUrl: string;
  mediaType: MediaType;
  mediaSize: 'cover' | 'contain';
  mediaHeight?: number;
  price: number;
  pricePkr?: number;
  deliveryUrl: string;
  licenseKeyTemplate: string;
  categorySlug: string;
  badge: string;
  tags: string;
  description: string;
  noticeText: string;
  purchaseMode: PurchaseMode;
  accessPassword?: string;
}): Promise<{ productId: string; approvalStatus: ToolApprovalStatus }> {
  const { manager, editingProduct } = params;
  const productId =
    editingProduct?.id || `prod_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const clampedHeight = Math.min(560, Math.max(0, Number(params.mediaHeight) || 0));
  const nextApprovalStatus: ToolApprovalStatus = editingProduct
    ? editingProduct.approval_status || 'approved'
    : params.requireApproval
    ? 'pending'
    : 'approved';

  const editableFields: Record<string, unknown> = {
    title: clip(params.title, 120),
    mediaUrl: clip(params.mediaUrl, 150000),
    mediaType: params.mediaType,
    mediaSize: params.mediaSize,
    mediaHeight: clampedHeight,
    price: Math.max(0, Number(Number(params.price).toFixed(4))),
    ...(params.pricePkr !== undefined && Number.isFinite(params.pricePkr)
      ? { pricePkr: Math.max(0, Math.round(params.pricePkr)) }
      : {}),
    categorySlug: clip(params.categorySlug || 'security-tools', 60),
    badge: clip(params.badge || 'NEW', 24),
    tags: clip(params.tags, 140),
    description: clip(params.description, 1000),
    noticeText: clip(params.noticeText, 400),
    purchaseMode: params.purchaseMode,
    isFeatured: true,
  };

  const batch = writeBatch(db);

  try {
    if (editingProduct) {
      batch.update(doc(db, 'products', productId), editableFields);
      batch.set(
        doc(db, 'product_deliverables', productId),
        {
          productId,
          deliveryUrl: clip(params.deliveryUrl, 2000),
          licenseKeyTemplate: clip(params.licenseKeyTemplate || 'FKMD-{RAND}', 80),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } else {
      batch.set(doc(db, 'products', productId), {
        ...editableFields,
        rating: 4.9,
        salesCount: 0,
        addedBy: {
          userId: manager.id,
          name: clip(manager.username || manager.email.split('@')[0] || 'Tool Manager', 60),
          email: clip(manager.email, 120),
          role: 'tool_manager',
        },
        approvalStatus: nextApprovalStatus,
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'product_deliverables', productId), {
        productId,
        deliveryUrl: clip(params.deliveryUrl, 2000),
        licenseKeyTemplate: clip(params.licenseKeyTemplate || 'FKMD-{RAND}', 80),
        updatedAt: serverTimestamp(),
      });
    }

    if (params.purchaseMode === 'password' && (params.accessPassword || '').trim()) {
      const keyHash = await sha256Hex(`fkmd:${productId}:${params.accessPassword!.trim()}`);
      batch.set(doc(db, 'product_keys', productId), {
        productId,
        keyHash,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();

    await writeAdminActivityLog({
      managerId: manager.id,
      managerName: manager.username || 'Tool Manager',
      managerEmail: manager.email,
      action: editingProduct ? 'edited' : 'added',
      toolId: productId,
      toolTitle: params.title,
      details: editingProduct
        ? `Updated tool listing (price $${Number(params.price).toFixed(2)}).`
        : nextApprovalStatus === 'pending'
        ? 'Submitted new tool for Owner review (Pending Approval).'
        : `Published new tool live ($${Number(params.price).toFixed(2)}).`,
    });

    return { productId, approvalStatus: nextApprovalStatus };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `products/${productId}`);
  }
}

export async function managerDeleteProduct(product: Product, manager: UserProfile): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'products', product.id));
    batch.delete(doc(db, 'product_deliverables', product.id));
    batch.delete(doc(db, 'product_keys', product.id));
    await batch.commit();

    await writeAdminActivityLog({
      managerId: manager.id,
      managerName: manager.username || 'Tool Manager',
      managerEmail: manager.email,
      action: 'deleted',
      toolId: product.id,
      toolTitle: product.title,
      details: 'Deleted own tool listing.',
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `products/${product.id}`);
  }
}

// -----------------------------------------------------------------------------
// Chat Profile Directory (NO Email/PII) & Private Chats (IB) with 1-Msg Gate
// -----------------------------------------------------------------------------

export function getPrivateThreadId(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join('_');
}

export function resolveChatRole(user: Pick<UserProfile, 'email' | 'role' | 'is_owner'> | null | undefined, isAdminFlag = false): ChatRole {
  if (!user) return 'user';
  if (user.is_owner || isOwnerEmail(user.email)) return 'owner';
  if (isAdminFlag || user.role === 'admin') return 'admin';
  return 'user';
}

export function mapChatProfile(id: string, data: Record<string, unknown>): ChatProfile {
  const rawRole = data.role;
  const role: ChatRole = rawRole === 'owner' || rawRole === 'admin' ? rawRole : 'user';
  return {
    uid: String(data.uid || id),
    username: String(data.username || 'Member'),
    avatar_url: String(data.avatarUrl || ''),
    role,
    is_online: data.isOnline !== false,
    last_seen_at: toIsoString(data.lastSeenAt),
    updated_at: toIsoString(data.updatedAt),
  };
}

export function mapPrivateChatThread(id: string, data: Record<string, unknown>): PrivateChatThread {
  const rawStatus = data.status;
  const status: PrivateChatStatus =
    rawStatus === 'accepted' || rawStatus === 'declined' || rawStatus === 'blocked'
      ? rawStatus
      : 'pending';
  const rawType = data.lastMsgType;
  const last_msg_type: PrivateChatThread['last_msg_type'] =
    rawType === 'image' || rawType === 'video' || rawType === 'audio' ? rawType : 'text';
  const participants = Array.isArray(data.participants)
    ? data.participants.map(String)
    : [];
  const rawUnread = (data.unreadBy && typeof data.unreadBy === 'object' ? data.unreadBy : {}) as Record<string, unknown>;
  const unread_by: Record<string, number> = {};
  for (const [k, v] of Object.entries(rawUnread)) {
    unread_by[k] = Number(v ?? 0) || 0;
  }
  const rawMeta = (data.participantMeta && typeof data.participantMeta === 'object' ? data.participantMeta : {}) as Record<string, unknown>;
  const participant_meta: Record<string, PrivateChatParticipantMeta> = {};
  for (const [k, v] of Object.entries(rawMeta)) {
    const entry = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
    const r = entry.role;
    participant_meta[k] = {
      username: String(entry.username || 'Member'),
      avatarUrl: String(entry.avatarUrl || ''),
      role: r === 'owner' || r === 'admin' ? r : 'user',
    };
  }

  return {
    id,
    participants,
    initiator_id: String(data.initiatorId || ''),
    recipient_id: String(data.recipientId || ''),
    initial_message_id: String(data.initialMessageId || ''),
    initiator_msg_count: Number(data.initiatorMsgCount ?? 1),
    status,
    last_message: String(data.lastMessage || ''),
    last_msg_type,
    last_sender_id: String(data.lastSenderId || ''),
    last_message_at: toIsoString(data.lastMessageAt),
    unread_by,
    blocked_by: String(data.blockedBy || ''),
    participant_meta,
    created_at: toIsoString(data.createdAt),
    updated_at: toIsoString(data.updatedAt),
  };
}

export function mapPrivateChatMessage(id: string, data: Record<string, unknown>): PrivateChatMessage {
  const rawType = data.msgType;
  const msg_type: PrivateChatMessage['msg_type'] =
    rawType === 'image' || rawType === 'video' || rawType === 'audio' ? rawType : 'text';
  return {
    id,
    sender_id: String(data.senderId || ''),
    msg_type,
    message: String(data.message || ''),
    media_url: String(data.mediaUrl || ''),
    created_at: toIsoString(data.createdAt),
  };
}

export async function syncChatProfile(user: UserProfile, isAdminFlag = false): Promise<void> {
  if (!user?.id || !isValidWhereId(user.id)) return;
  const role = resolveChatRole(user, isAdminFlag);
  const ref = doc(db, 'chat_profiles', user.id);
  try {
    await setDoc(
      ref,
      {
        uid: user.id,
        username: clip(user.username || 'Member', 40) || 'Member',
        avatarUrl: clip(user.avatar_url || '', 150000),
        role,
        isOnline: true,
        lastSeenAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch {
    // Non-blocking directory sync
  }
}

export function subscribeChatProfiles(
  onNext: (profiles: ChatProfile[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(collection(db, 'chat_profiles'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapChatProfile(d.id, d.data()))
        .sort((a, b) => {
          const rank = (r: ChatRole) => (r === 'owner' ? 0 : r === 'admin' ? 1 : 2);
          const diff = rank(a.role) - rank(b.role);
          return diff !== 0 ? diff : a.username.localeCompare(b.username);
        });
      onNext(list);
    },
    (err) => {
      onError?.(err);
    }
  );
}

export function subscribeUserPrivateChats(
  uid: string,
  onNext: (threads: PrivateChatThread[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, 'private_chats'),
    where('participants', 'array-contains', uid),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapPrivateChatThread(d.id, d.data()))
        .sort(
          (a, b) =>
            new Date(b.last_message_at || b.updated_at).getTime() -
            new Date(a.last_message_at || a.updated_at).getTime()
        );
      onNext(list);
    },
    (err) => {
      onError?.(err);
    }
  );
}

export function subscribePrivateChatMessages(
  threadId: string,
  onNext: (messages: PrivateChatMessage[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, 'private_chats', threadId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(200)
  );
  return onSnapshot(
    q,
    (snap) => {
      onNext(snap.docs.map((d) => mapPrivateChatMessage(d.id, d.data())));
    },
    (err) => {
      onError?.(err);
    }
  );
}

function summarizeLastMessage(msgType: 'text' | 'image' | 'video' | 'audio', message: string): string {
  const cleaned = clip(message, 280);
  if (cleaned) return cleaned;
  if (msgType === 'image') return 'Photo';
  if (msgType === 'video') return 'Video';
  if (msgType === 'audio') return 'Voice note';
  return 'New message';
}

export async function sendInitialPrivateChatRequest(params: {
  sender: UserProfile;
  isSenderAdmin: boolean;
  recipient: ChatProfile;
  msgType: 'text' | 'image' | 'video' | 'audio';
  message: string;
  mediaUrl?: string;
}): Promise<string> {
  const { sender, isSenderAdmin, recipient, msgType, message, mediaUrl } = params;
  if (!sender.id || !recipient.uid || sender.id === recipient.uid) {
    throw new Error('Cannot start a private chat with yourself.');
  }
  const threadId = getPrivateThreadId(sender.id, recipient.uid);
  const participants = [sender.id, recipient.uid].sort();
  const initialMsgId = `pm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const senderRole = resolveChatRole(sender, isSenderAdmin);

  const threadRef = doc(db, 'private_chats', threadId);
  const msgRef = doc(db, 'private_chats', threadId, 'messages', initialMsgId);

  const batch = writeBatch(db);
  batch.set(threadRef, {
    threadId,
    participants,
    initiatorId: sender.id,
    recipientId: recipient.uid,
    initialMessageId: initialMsgId,
    initiatorMsgCount: 1,
    status: 'pending',
    lastMessage: summarizeLastMessage(msgType, message),
    lastMsgType: msgType,
    lastSenderId: sender.id,
    lastMessageAt: serverTimestamp(),
    unreadBy: {
      [sender.id]: 0,
      [recipient.uid]: 1,
    },
    blockedBy: '',
    participantMeta: {
      [sender.id]: {
        username: clip(sender.username || 'Member', 40) || 'Member',
        avatarUrl: clip(sender.avatar_url || '', 150000),
        role: senderRole,
      },
      [recipient.uid]: {
        username: clip(recipient.username || 'Member', 40) || 'Member',
        avatarUrl: clip(recipient.avatar_url || '', 150000),
        role: recipient.role || 'user',
      },
    },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(msgRef, {
    senderId: sender.id,
    msgType,
    message: clip(message, 800),
    mediaUrl: clip(mediaUrl || '', 150000),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return threadId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `private_chats/${threadId}`);
  }
}

export async function respondToPrivateChatRequest(params: {
  thread: PrivateChatThread;
  userId: string;
  action: 'accepted' | 'declined' | 'blocked';
}): Promise<void> {
  const { thread, userId, action } = params;
  const ref = doc(db, 'private_chats', thread.id);
  const nextUnread = {
    ...thread.unread_by,
    [userId]: 0,
  };
  try {
    await updateDoc(ref, {
      status: action,
      blockedBy: action === 'blocked' ? userId : '',
      unreadBy: nextUnread,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `private_chats/${thread.id}`);
  }
}

export async function sendAcceptedPrivateChatMessage(params: {
  thread: PrivateChatThread;
  sender: UserProfile;
  isSenderAdmin: boolean;
  msgType: 'text' | 'image' | 'video' | 'audio';
  message: string;
  mediaUrl?: string;
}): Promise<void> {
  const { thread, sender, isSenderAdmin, msgType, message, mediaUrl } = params;
  if (thread.status !== 'accepted') {
    throw new Error('This chat is not approved yet.');
  }
  const peerId = thread.participants.find((id) => id !== sender.id) || '';
  const msgId = `pm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const senderRole = resolveChatRole(sender, isSenderAdmin);
  const nextUnread: Record<string, number> = {
    ...thread.unread_by,
    [sender.id]: 0,
    ...(peerId ? { [peerId]: Math.max(0, Number(thread.unread_by?.[peerId] ?? 0)) + 1 } : {}),
  };
  const nextMeta = {
    ...thread.participant_meta,
    [sender.id]: {
      username: clip(sender.username || 'Member', 40) || 'Member',
      avatarUrl: clip(sender.avatar_url || '', 150000),
      role: senderRole,
    },
  };

  const batch = writeBatch(db);
  batch.set(doc(db, 'private_chats', thread.id, 'messages', msgId), {
    senderId: sender.id,
    msgType,
    message: clip(message, 800),
    mediaUrl: clip(mediaUrl || '', 150000),
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, 'private_chats', thread.id), {
    lastMessage: summarizeLastMessage(msgType, message),
    lastMsgType: msgType,
    lastSenderId: sender.id,
    lastMessageAt: serverTimestamp(),
    unreadBy: nextUnread,
    initiatorMsgCount:
      sender.id === thread.initiator_id
        ? Math.max(1, thread.initiator_msg_count) + 1
        : Math.max(1, thread.initiator_msg_count),
    participantMeta: nextMeta,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `private_chats/${thread.id}`);
  }
}

export async function markPrivateChatRead(thread: PrivateChatThread, userId: string): Promise<void> {
  const current = Number(thread.unread_by?.[userId] ?? 0);
  if (current <= 0) return;
  try {
    await updateDoc(doc(db, 'private_chats', thread.id), {
      unreadBy: {
        ...thread.unread_by,
        [userId]: 0,
      },
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-critical unread clear
  }
}

export async function toggleBlockPrivateChat(
  thread: PrivateChatThread,
  userId: string,
  block: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'private_chats', thread.id), {
      status: block ? 'blocked' : 'accepted',
      blockedBy: block ? userId : '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `private_chats/${thread.id}`);
  }
}




