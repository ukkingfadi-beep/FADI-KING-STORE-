import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'vault.db');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    wallet_balance REAL NOT NULL DEFAULT 0,
    role TEXT NOT NULL DEFAULT 'user',
    is_banned INTEGER NOT NULL DEFAULT 0,
    is_muted INTEGER NOT NULL DEFAULT 0,
    is_chat_blocked INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    icon TEXT NOT NULL,
    custom_icon_url TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    image_url TEXT NOT NULL,
    media_type TEXT NOT NULL DEFAULT 'image',
    media_size TEXT NOT NULL DEFAULT 'cover',
    price REAL NOT NULL,
    delivery_url TEXT NOT NULL,
    license_key_template TEXT NOT NULL DEFAULT '',
    category_slug TEXT NOT NULL,
    badge TEXT NOT NULL DEFAULT 'POPULAR',
    tags TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL,
    notice_text TEXT NOT NULL DEFAULT '',
    purchase_mode TEXT NOT NULL DEFAULT 'direct',
    access_password_hash TEXT DEFAULT NULL,
    rating REAL NOT NULL DEFAULT 4.8,
    sales_count INTEGER NOT NULL DEFAULT 0,
    is_featured INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS purchases (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    product_id TEXT NOT NULL,
    product_title TEXT NOT NULL,
    product_image TEXT NOT NULL,
    price_paid REAL NOT NULL,
    purchase_mode TEXT NOT NULL,
    delivery_url TEXT NOT NULL,
    license_key TEXT NOT NULL,
    notice_text TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS deposit_requests (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    username TEXT NOT NULL,
    amount_submitted REAL NOT NULL,
    amount_approved REAL DEFAULT NULL,
    payment_method TEXT NOT NULL,
    transaction_ref TEXT NOT NULL,
    proof_note TEXT NOT NULL DEFAULT '',
    proof_image TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending',
    admin_note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    reviewed_at TEXT DEFAULT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS announcements (
    id TEXT PRIMARY KEY,
    text TEXT NOT NULL,
    link_url TEXT NOT NULL DEFAULT '',
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS banners (
    id TEXT PRIMARY KEY,
    kicker TEXT NOT NULL,
    title TEXT NOT NULL,
    highlight TEXT NOT NULL,
    subtitle TEXT NOT NULL,
    cta_label TEXT NOT NULL,
    cta_target TEXT NOT NULL DEFAULT 'catalog',
    image_url TEXT NOT NULL,
    media_type TEXT NOT NULL DEFAULT 'image',
    banner_height INTEGER NOT NULL DEFAULT 250,
    placement TEXT NOT NULL DEFAULT 'hero',
    is_active INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS channel_posts (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    tag TEXT NOT NULL DEFAULT 'VIP UPDATE',
    link_url TEXT NOT NULL DEFAULT '',
    link_label TEXT NOT NULL DEFAULT '',
    is_pinned INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS chat_messages (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    username TEXT NOT NULL,
    is_admin INTEGER NOT NULL DEFAULT 0,
    msg_type TEXT NOT NULL DEFAULT 'text',
    message TEXT NOT NULL,
    media_url TEXT NOT NULL DEFAULT '',
    is_pinned INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS chat_hidden_messages (
    user_id TEXT NOT NULL,
    message_id TEXT NOT NULL,
    PRIMARY KEY (user_id, message_id)
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    user_id TEXT DEFAULT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'info',
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS site_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS analytics_visitors (
    visitor_id TEXT PRIMARY KEY,
    first_referrer_source TEXT NOT NULL DEFAULT 'Direct / Bookmark',
    first_referrer_url TEXT NOT NULL DEFAULT '',
    last_referrer_source TEXT NOT NULL DEFAULT 'Direct / Bookmark',
    last_referrer_url TEXT NOT NULL DEFAULT '',
    visit_count INTEGER NOT NULL DEFAULT 1,
    first_seen_at TEXT NOT NULL,
    last_seen_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS analytics_referrals (
    source_key TEXT PRIMARY KEY,
    source_label TEXT NOT NULL,
    sample_url TEXT NOT NULL DEFAULT '',
    visit_count INTEGER NOT NULL DEFAULT 0,
    unique_visitors INTEGER NOT NULL DEFAULT 0,
    last_visit_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS analytics_visitor_sources (
    visitor_id TEXT NOT NULL,
    source_key TEXT NOT NULL,
    PRIMARY KEY (visitor_id, source_key)
  );

  CREATE TABLE IF NOT EXISTS deposit_used_tids (
    tid TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    deposit_id TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS deposit_guard (
    scope_key TEXT PRIMARY KEY,
    failed_attempts INTEGER NOT NULL DEFAULT 0,
    cooldown_until INTEGER NOT NULL DEFAULT 0,
    last_reason TEXT NOT NULL DEFAULT '',
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS deposit_audit_logs (
    id TEXT PRIMARY KEY,
    deposit_id TEXT NOT NULL DEFAULT '',
    user_id TEXT NOT NULL DEFAULT '',
    username TEXT NOT NULL DEFAULT '',
    user_email TEXT NOT NULL DEFAULT '',
    tid TEXT NOT NULL DEFAULT '',
    amount_pkr REAL NOT NULL DEFAULT 0,
    amount_usd REAL NOT NULL DEFAULT 0,
    payment_method TEXT NOT NULL DEFAULT '',
    detected_provider TEXT NOT NULL DEFAULT '',
    scanned_date_iso TEXT NOT NULL DEFAULT '',
    expected_date_pkt TEXT NOT NULL DEFAULT '',
    scanned_tid TEXT NOT NULL DEFAULT '',
    scanned_amount_pkr REAL NOT NULL DEFAULT 0,
    scanned_sender_raw TEXT NOT NULL DEFAULT '',
    sender_mobile TEXT NOT NULL DEFAULT '',
    sender_name TEXT NOT NULL DEFAULT '',
    date_match INTEGER NOT NULL DEFAULT 0,
    tid_match INTEGER NOT NULL DEFAULT 0,
    tid_unique INTEGER NOT NULL DEFAULT 0,
    sender_match_status TEXT NOT NULL DEFAULT 'NOT_VISIBLE',
    amount_match INTEGER NOT NULL DEFAULT 0,
    ai_status TEXT NOT NULL DEFAULT 'UNVERIFIED',
    decision TEXT NOT NULL DEFAULT 'FLAGGED_MANUAL',
    reason TEXT NOT NULL DEFAULT '',
    actor_email TEXT NOT NULL DEFAULT 'system',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS deposit_pipeline_config (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT NOT NULL DEFAULT 'system'
  );
`);

function ensureColumn(table: string, column: string, definition: string): void {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

ensureColumn('users', 'is_chat_blocked', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('categories', 'custom_icon_url', "TEXT NOT NULL DEFAULT ''");
ensureColumn('products', 'media_type', "TEXT NOT NULL DEFAULT 'image'");
ensureColumn('products', 'media_size', "TEXT NOT NULL DEFAULT 'cover'");
ensureColumn('products', 'tags', "TEXT NOT NULL DEFAULT ''");
ensureColumn('banners', 'media_type', "TEXT NOT NULL DEFAULT 'image'");
ensureColumn('banners', 'banner_height', 'INTEGER NOT NULL DEFAULT 250');
ensureColumn('chat_messages', 'msg_type', "TEXT NOT NULL DEFAULT 'text'");
ensureColumn('chat_messages', 'media_url', "TEXT NOT NULL DEFAULT ''");
ensureColumn('deposit_used_tids', 'status', "TEXT NOT NULL DEFAULT 'pending'");

export function seedInitialData(): void {
  const now = new Date().toISOString();

  const settingsDefaults: Record<string, string> = {
    site_name: 'VAULTHUB',
    site_tagline: 'TOOLKIT. UNLOCKED.',
    currency_symbol: '$',
    currency_mode: 'BOTH',
    usd_to_pkr_rate: '278.5',
    wallpaper_url: '',
    audio_url: '',
    audio_title: 'VaultHub Ambient Track',
    telegram_channel_url: 'https://t.me/vaulthub_official',
    discord_channel_url: 'https://discord.gg/vaulthub',
    whatsapp_channel_url: 'https://whatsapp.com/channel/vaulthub',
    deposit_instructions:
      'Send funds via EasyPaisa, JazzCash, USDT (TRC20), or Binance Pay, then submit the exact amount and your Transaction ID below for manual verification.',
  };

  const upsertSetting = db.prepare(
    'INSERT OR IGNORE INTO site_settings (key, value) VALUES (?, ?)'
  );
  for (const [key, value] of Object.entries(settingsDefaults)) {
    upsertSetting.run(key, value);
  }

  const catCount = (db.prepare('SELECT COUNT(*) as c FROM categories').get() as { c: number }).c;
  if (catCount === 0) {
    const insertCat = db.prepare(
      'INSERT INTO categories (id, name, slug, icon, custom_icon_url, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
    );
    const categories = [
      ['cat_apps', 'Premium Apps', 'premium-apps', 'Smartphone', '', 1],
      ['cat_sec', 'Security Tools', 'security-tools', 'Shield', '', 2],
      ['cat_scripts', 'Scripts', 'scripts', 'Terminal', '', 3],
      ['cat_osint', 'OSINT & Recon', 'osint-recon', 'Radar', '', 4],
      ['cat_keys', 'VIP Keys', 'vip-keys', 'Key', '', 5],
      ['cat_dev', 'Dev Utilities', 'dev-utilities', 'Cpu', '', 6],
    ];
    for (const [id, name, slug, icon, customIcon, order] of categories) {
      insertCat.run(id, name, slug, icon, customIcon, order);
    }
  }

  const prodCount = (db.prepare('SELECT COUNT(*) as c FROM products').get() as { c: number }).c;
  if (prodCount === 0) {
    const insertProd = db.prepare(`
      INSERT INTO products (
        id, title, image_url, media_type, media_size, price, delivery_url, license_key_template,
        category_slug, badge, tags, description, notice_text, purchase_mode,
        access_password_hash, rating, sales_count, is_featured, created_at
      ) VALUES (?, ?, ?, 'image', 'cover', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const seededProducts = [
      [
        'prod_netprobe',
        'NetProbe Enterprise Suite',
        '/src/assets/images/tool_network_scanner_1796652854179.jpg',
        39.0,
        'https://releases.vaulthub.example/netprobe-suite-v4.2.zip',
        'NP-PRO-{RAND}',
        'security-tools',
        'TRENDING',
        'Security, Pentest, Network',
        'Automated subnet mapper, port auditor, and TLS posture analyzer built for authorized security audits.',
        'Instant ZIP bundle, SHA-256 checksum, and CLI docs unlock immediately in My Purchases.',
        'direct',
        null,
        4.9,
        1240,
        1,
        now,
      ],
      [
        'prod_ciphervault',
        'CipherVault Pro License',
        '/src/assets/images/tool_premium_suite_1796652854114.jpg',
        24.5,
        'https://releases.vaulthub.example/ciphervault-pro-installer',
        'CV-KEY-{RAND}',
        'premium-apps',
        'BESTSELLER',
        'Premium App, Encryption, Keys',
        'Zero-knowledge credential, API token, and SSH key manager with hardware-backed local encryption.',
        'Includes lifetime pro license key plus Windows, macOS, Linux, and Android builds.',
        'direct',
        null,
        4.8,
        980,
        1,
        now,
      ],
      [
        'prod_autorecon',
        'AutoRecon Workflow Pack',
        '/src/assets/images/tool_automation_script_1796652854811.jpg',
        19.99,
        'https://releases.vaulthub.example/autorecon-workflows.tar.gz',
        'AR-GIT-{RAND}',
        'scripts',
        'POPULAR',
        'Python, Bash, Automation',
        'Modular Python and Bash automation scripts for subdomain mapping, header checks, and JSON/HTML reporting.',
        'Verified repository archive with Docker Compose setup and step-by-step guide.',
        'direct',
        null,
        4.7,
        743,
        1,
        now,
      ],
      [
        'prod_osintprism',
        'OSINT Prism Intelligence',
        '/src/assets/images/tool_osint_radar_1796652854641.jpg',
        49.0,
        'https://releases.vaulthub.example/osint-prism-toolkit',
        'OP-VIP-{RAND}',
        'osint-recon',
        'VIP',
        'OSINT, Recon, Domain',
        'Multi-source domain intelligence, DNS history correlator, and metadata extraction workbench.',
        'Requires wallet balance. Admins can also lock VIP drops behind an access key.',
        'direct',
        null,
        4.9,
        512,
        1,
        now,
      ],
      [
        'prod_proxymesh',
        'ProxyMesh Tunnel Pro',
        '/src/assets/images/tool_network_scanner_1796652854179.jpg',
        14.99,
        'https://releases.vaulthub.example/proxymesh-client',
        'PM-TUN-{RAND}',
        'premium-apps',
        'PRO',
        'Privacy, VPN, Routing',
        'Split-tunnel encrypted routing utility with DNS leak protection and fast profile switching.',
        'Cross-platform app package and WireGuard/SOCKS5 profile generator included.',
        'direct',
        null,
        4.6,
        615,
        1,
        now,
      ],
      [
        'prod_payloadforge',
        'AuditSandbox CLI Kit',
        '/src/assets/images/tool_automation_script_1796652854811.jpg',
        34.0,
        'https://releases.vaulthub.example/auditsandbox-cli',
        'AS-KIT-{RAND}',
        'dev-utilities',
        'NEW',
        'Lab, Security Education, WAF',
        'Isolated local lab orchestrator for testing WAF rules, rate limits, and API schema validation.',
        'Includes containerized lab templates and automated benchmark scripts.',
        'direct',
        null,
        4.8,
        390,
        1,
        now,
      ],
    ];

    for (const row of seededProducts) {
      insertProd.run(...row);
    }
  }

  const bannerCount = (db.prepare('SELECT COUNT(*) as c FROM banners').get() as { c: number }).c;
  if (bannerCount === 0) {
    const insertBanner = db.prepare(`
      INSERT INTO banners (
        id, kicker, title, highlight, subtitle, cta_label, cta_target,
        image_url, media_type, banner_height, placement, is_active, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'image', 250, ?, 1, ?)
    `);

    insertBanner.run(
      'ban_hero_1',
      'NEW RELEASES',
      'PRO TOOLKIT.',
      'BUILT FOR SPEED.',
      'Verified security utilities, automation scripts, and pro apps delivered straight to your vault.',
      'EXPLORE TOOLS',
      'catalog',
      '/src/assets/images/hero_toolkit_banner_1796652854962.jpg',
      'hero',
      1
    );
    insertBanner.run(
      'ban_hero_2',
      'WALLET & VIP ACCESS',
      'TOP UP ONCE.',
      'UNLOCK INSTANTLY.',
      'Submit EasyPaisa, JazzCash, or USDT deposits for quick admin verification and instant 1-tap digital downloads.',
      'OPEN WALLET',
      'wallet',
      '/src/assets/images/promo_channel_banner_1796652854251.jpg',
      'hero',
      2
    );
    insertBanner.run(
      'ban_sec_1',
      'OFFICIAL CHANNEL',
      'UPGRADE YOUR ARSENAL',
      'JOIN CHANNEL',
      'Get real-time release alerts, VIP access keys, and security toolkit drops.',
      'VIEW UPDATES',
      'channel',
      '/src/assets/images/promo_channel_banner_1796652854251.jpg',
      'secondary',
      1
    );
  }

  const annCount = (db.prepare('SELECT COUNT(*) as c FROM announcements').get() as { c: number }).c;
  if (annCount === 0) {
    const insertAnn = db.prepare(
      'INSERT INTO announcements (id, text, link_url, is_active, created_at) VALUES (?, ?, ?, ?, ?)'
    );
    insertAnn.run(
      'ann_1',
      'Welcome to VaultHub — Instant digital toolkit delivery via your Wallet Balance (PKR & USD)',
      '',
      1,
      now
    );
    insertAnn.run(
      'ann_2',
      'EasyPaisa, JazzCash & USDT deposits verified fast — Check Official Channel for VIP drops',
      '',
      1,
      now
    );
  }

  const postCount = (db.prepare('SELECT COUNT(*) as c FROM channel_posts').get() as { c: number }).c;
  if (postCount === 0) {
    const insertPost = db.prepare(`
      INSERT INTO channel_posts (id, title, content, tag, link_url, link_label, is_pinned, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertPost.run(
      'post_1',
      'Official VaultHub Channel & VIP Drops',
      'All verified releases, tool updates, and private access keys are announced here first. Join our Telegram and Discord channels to stay ahead of every drop.',
      'PINNED',
      'https://t.me/vaulthub_official',
      'Join Telegram Channel',
      1,
      now
    );
    insertPost.run(
      'post_2',
      'NetProbe Enterprise Suite v4.2 Released',
      'Updated TLS posture scanner, faster asynchronous subnet discovery, and clean JSON export templates are now live in the store.',
      'NEW RELEASE',
      '',
      '',
      0,
      now
    );
  }

  const notifCount = (db.prepare('SELECT COUNT(*) as c FROM notifications').get() as { c: number }).c;
  if (notifCount === 0) {
    db.prepare(
      'INSERT INTO notifications (id, user_id, title, body, type, is_read, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(
      'notif_welcome',
      null,
      'VaultHub Storefront Online',
      'Browse premium apps, security utilities, and scripts. Top up your wallet for instant delivery.',
      'release',
      0,
      now
    );
  }

  const chatCount = (db.prepare('SELECT COUNT(*) as c FROM chat_messages').get() as { c: number }).c;
  if (chatCount === 0) {
    db.prepare(
      "INSERT INTO chat_messages (id, user_id, username, is_admin, msg_type, message, media_url, is_pinned, created_at) VALUES (?, ?, ?, ?, 'text', ?, '', ?, ?)"
    ).run(
      'msg_welcome',
      'system',
      'VaultHub Admin',
      1,
      'Welcome to the VaultHub Live Community Chat! Share text, photos, videos, or voice notes and get live support here.',
      1,
      now
    );
  }
}

export function generateId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

export function generateLicenseKey(template: string): string {
  const rand = crypto.randomBytes(4).toString('hex').toUpperCase();
  if (!template || !template.trim()) {
    return `VH-${rand}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  }
  return template.replace(/\{RAND\}/g, rand);
}
