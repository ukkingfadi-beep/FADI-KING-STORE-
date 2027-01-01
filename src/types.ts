export type PurchaseMode = 'direct' | 'password';
export type MediaType = 'image' | 'video';
export type CurrencyMode = 'USD' | 'PKR' | 'BOTH';
export type ChatRole = 'owner' | 'admin' | 'user';
export type IconShape = 'circle' | 'square' | 'rect';
export type IconFit = 'cover' | 'contain';
export type ToolApprovalStatus = 'approved' | 'pending' | 'rejected';
export type AdminActivityAction = 'added' | 'edited' | 'deleted' | 'approved' | 'rejected' | 'dismissed';

export interface ProductAddedBy {
  userId: string;
  name: string;
  email: string;
  role: 'owner' | 'admin' | 'tool_manager';
}

export interface ToolManagerRecord {
  uid: string;
  name: string;
  email: string;
  granted_by: string;
  created_at: string;
}

export interface AdminActivityLog {
  id: string;
  manager_id: string;
  manager_name: string;
  manager_email: string;
  action: AdminActivityAction;
  tool_id: string;
  tool_title: string;
  details: string;
  created_at: string;
}

export interface UserProfile {
  id: string;
  username: string;
  email: string;
  wallet_balance: number;
  role: 'user' | 'admin';
  is_owner?: boolean;
  avatar_url?: string;
  username_changed?: boolean;
  is_banned: boolean;
  is_muted: boolean;
  is_chat_blocked: boolean;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  icon: string;
  custom_icon_url?: string;
  icon_shape?: IconShape;
  icon_fit?: IconFit;
  sort_order: number;
}

export interface Product {
  id: string;
  title: string;
  image_url: string;
  media_type: MediaType;
  media_size: 'cover' | 'contain';
  media_height?: number;
  price: number;
  price_pkr?: number;
  category_slug: string;
  badge: string;
  tags: string;
  description: string;
  notice_text: string;
  purchase_mode: PurchaseMode;
  rating: number;
  sales_count: number;
  is_featured: boolean;
  created_at: string;
  added_by?: ProductAddedBy;
  approval_status?: ToolApprovalStatus;
  // Admin-only fields (stored in protected /product_deliverables/{id})
  delivery_url?: string;
  license_key_template?: string;
}

export interface PurchaseRecord {
  id: string;
  user_id: string;
  product_id: string;
  product_title: string;
  product_image: string;
  price_paid: number;
  purchase_mode: PurchaseMode;
  delivery_url: string;
  license_key: string;
  notice_text: string;
  vendor_id?: string;
  vendor_name?: string;
  vendor_email?: string;
  buyer_name?: string;
  buyer_email?: string;
  created_at: string;
}

export interface DepositRequest {
  id: string;
  user_id: string;
  username: string;
  user_email?: string;
  amount_submitted: number;
  amount_approved: number | null;
  payment_method: string;
  transaction_ref: string;
  proof_note: string;
  proof_image: string;
  status: 'pending' | 'approved' | 'rejected';
  admin_note: string;
  created_at: string;
  reviewed_at: string | null;
}

export interface Announcement {
  id: string;
  text: string;
  link_url: string;
  is_active: boolean;
  created_at: string;
}

export interface Banner {
  id: string;
  kicker: string;
  title: string;
  highlight: string;
  subtitle: string;
  cta_label: string;
  cta_target: 'catalog' | 'channel' | 'wallet' | 'chat' | 'product';
  product_id?: string;
  image_url: string;
  media_type: MediaType;
  banner_height: number;
  placement: 'hero' | 'secondary';
  is_active: boolean;
  sort_order: number;
}

export interface ChannelPost {
  id: string;
  title: string;
  content: string;
  tag: string;
  link_url: string;
  link_label: string;
  is_pinned: boolean;
  created_at: string;
}

export interface ChatMessage {
  id: string;
  user_id: string;
  username: string;
  user_email?: string;
  is_admin: boolean;
  sender_role?: ChatRole;
  sender_avatar?: string;
  msg_type: 'text' | 'image' | 'video' | 'audio';
  message: string;
  media_url: string;
  is_pinned: boolean;
  created_at: string;
}

export interface ChatProfile {
  uid: string;
  username: string;
  avatar_url: string;
  role: ChatRole;
  is_online?: boolean;
  last_seen_at: string;
  updated_at: string;
}

export type PrivateChatStatus = 'pending' | 'accepted' | 'declined' | 'blocked';

export interface PrivateChatParticipantMeta {
  username: string;
  avatarUrl: string;
  role: ChatRole;
}

export interface PrivateChatThread {
  id: string;
  participants: string[];
  initiator_id: string;
  recipient_id: string;
  initial_message_id: string;
  initiator_msg_count: number;
  status: PrivateChatStatus;
  last_message: string;
  last_msg_type: 'text' | 'image' | 'video' | 'audio';
  last_sender_id: string;
  last_message_at: string;
  unread_by: Record<string, number>;
  blocked_by: string;
  participant_meta: Record<string, PrivateChatParticipantMeta>;
  created_at: string;
  updated_at: string;
}

export interface PrivateChatMessage {
  id: string;
  sender_id: string;
  msg_type: 'text' | 'image' | 'video' | 'audio';
  message: string;
  media_url: string;
  created_at: string;
}

export interface AppNotification {
  id: string;
  user_id: string | null;
  title: string;
  body: string;
  audio_url?: string;
  type: 'deposit' | 'purchase' | 'sale' | 'release' | 'system';
  product_id?: string;
  is_read: boolean;
  created_at: string;
}

export interface SiteSettings {
  site_name: string;
  site_tagline: string;
  currency_symbol: string;
  currency_mode: CurrencyMode;
  usd_to_pkr_rate: string;
  wallpaper_url: string;
  audio_url: string;
  audio_title: string;
  hero_auto_slide_seconds: number;
  default_dark_mode: boolean;
  telegram_channel_url: string;
  discord_channel_url: string;
  whatsapp_channel_url: string;
  owner_contact_number?: string;
  owner_contact_label?: string;
  live_screen_video_url?: string;
  link_preview_image_url?: string;
  store_logo_url?: string;
  link_preview_title?: string;
  link_preview_description?: string;
  deposit_instructions: string;
  require_tool_approval?: boolean;
  promo_banner_enabled?: boolean;
  promo_banner_eyebrow?: string;
  promo_banner_title?: string;
  promo_banner_subtitle?: string;
  promo_banner_cta?: string;
  promo_banner_category?: string;
  promo_banner_left_img?: string;
  promo_banner_right_img?: string;
}

export interface AdminStats {
  total_users: number;
  total_products: number;
  total_purchases: number;
  total_revenue: number;
  pending_deposits: number;
  online_clients: number;
}

export type BanAppealStatus = 'pending' | 'unbanned' | 'maintained';

export interface BanAppeal {
  id: string;
  user_id: string;
  username: string;
  user_email: string;
  reason: string;
  status: BanAppealStatus;
  admin_note: string;
  reviewed_by: string;
  created_at: string;
  updated_at: string;
}

export interface ReferralStat {
  source_key: string;
  source_label: string;
  sample_url: string;
  visit_count: number;
  unique_visitors: number;
  last_visit_at: string;
}

export interface SiteAnalyticsSummary {
  totalVisitors: number;
  totalVisits: number;
  todayVisitors: number;
  activeUsers: number;
  referrals: ReferralStat[];
  updatedAt: string;
}

