import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { db, UPLOADS_DIR, seedInitialData, generateId, generateLicenseKey } from './server/db.ts';
import {
  hashPassword,
  verifyPassword,
  verifyConstantTimeString,
  signAuthToken,
  verifyAuthToken,
  isSafeUrl,
  sanitizeText,
} from './server/auth.ts';
import type { AuthTokenPayload } from './server/auth.ts';
import {
  autoApproveDepositInFirestoreServer,
  dispatchFcmPush,
  isFcmServerConfigured,
  isVerifiedAdminUser,
  verifyFirebaseIdToken,
} from './server/fcm.ts';
import { streamGoogleDriveVideo, warmDriveVideoCache } from './server/driveVideo.ts';
import {
  canManualRefreshNow,
  fetchBrandMediaImageById,
  fetchLiveOgMeta,
  injectDynamicOgIntoHtml,
  invalidateOgMetaCache,
} from './server/ogMeta.ts';
import {
  DEPOSIT_COOLDOWN_MS,
  DEPOSIT_MAX_FAILED_ATTEMPTS,
  RECEIPT_MAX_BYTES,
  RECEIPT_MIN_BYTES,
  detectImageMagicMime,
  extractRequestIp,
  getTodayPktIso,
  scanReceiptWithGeminiVision,
  signVerificationToken,
  validateReceiptFields,
  verifyVerificationToken,
} from './server/receiptScanCore.ts';
import {
  getOrSynthesizeWelcomeVoice,
  getWelcomeVoicePublicStatus,
} from './server/welcomeVoiceCore.ts';

seedInitialData();

const app = express();
app.use(express.json({ limit: '35mb' }));

interface AuthenticatedRequest extends Request {
  auth?: AuthTokenPayload;
}

function parseBearerToken(req: Request): AuthTokenPayload | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return verifyAuthToken(header.slice(7).trim());
}

function attachOptionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  const token = parseBearerToken(req);
  if (token) req.auth = token;
  next();
}

function requireUserAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = parseBearerToken(req);
  if (!token || token.role !== 'user') {
    res.status(401).json({ error: 'Please sign in with your email first.' });
    return;
  }
  const userRow = db
    .prepare('SELECT id, username, is_banned FROM users WHERE id = ?')
    .get(token.sub) as { id: string; username: string; is_banned: number } | undefined;
  if (!userRow) {
    res.status(401).json({ error: 'Account session expired. Please sign in again.' });
    return;
  }
  if (userRow.is_banned) {
    res.status(403).json({ error: 'Your account has been suspended by an administrator.' });
    return;
  }
  req.auth = token;
  next();
}

function requireAdminAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = parseBearerToken(req);
  if (!token || token.role !== 'admin') {
    res.status(403).json({ error: 'Admin authorization required.' });
    return;
  }
  req.auth = token;
  next();
}

function getSiteSettings(): Record<string, string> {
  const rows = db.prepare('SELECT key, value FROM site_settings').all() as { key: string; value: string }[];
  const out: Record<string, string> = {};
  for (const r of rows) {
    if (r.key === 'admin_password_hash') continue;
    out[r.key] = r.value;
  }
  return out;
}

function getPublicProducts() {
  const rows = db
    .prepare(
      `SELECT id, title, image_url, media_type, media_size, price, category_slug, badge, tags,
              description, notice_text, purchase_mode, rating, sales_count, is_featured, created_at
       FROM products
       ORDER BY is_featured DESC, created_at DESC`
    )
    .all() as Record<string, unknown>[];
  return rows.map((r) => ({
    ...r,
    is_featured: Boolean(r.is_featured),
  }));
}

function getAdminProducts() {
  const rows = db
    .prepare(
      `SELECT id, title, image_url, media_type, media_size, price, delivery_url, license_key_template,
              category_slug, badge, tags, description, notice_text, purchase_mode,
              rating, sales_count, is_featured, created_at
       FROM products
       ORDER BY created_at DESC`
    )
    .all() as Record<string, unknown>[];
  return rows.map((r) => ({
    ...r,
    is_featured: Boolean(r.is_featured),
  }));
}

function formatUserRow(row: Record<string, unknown> | undefined) {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    wallet_balance: Number(row.wallet_balance || 0),
    role: row.role,
    is_banned: Boolean(row.is_banned),
    is_muted: Boolean(row.is_muted),
    is_chat_blocked: Boolean(row.is_chat_blocked),
    created_at: row.created_at,
  };
}

// ============================================================================
// Safe Media Upload & Static Upload Serving (Images, Videos, Audio, Wallpapers)
// ============================================================================
const ALLOWED_MIME_EXT: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'video/mp4': '.mp4',
  'video/x-m4v': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
  'video/3gpp': '.3gp',
  'video/x-matroska': '.mkv',
  'audio/mpeg': '.mp3',
  'audio/mp3': '.mp3',
  'audio/wav': '.wav',
  'audio/ogg': '.ogg',
  'audio/webm': '.weba',
  'audio/mp4': '.m4a',
  'audio/aac': '.aac',
};

app.post('/api/upload', attachOptionalAuth, (req: AuthenticatedRequest, res) => {
  if (!req.auth) {
    res.status(401).json({ error: 'Sign in required to upload media.' });
    return;
  }

  const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl.trim() : '';
  const match = dataUrl.match(/^data:([a-zA-Z0-9.+/-]+)(?:;[^;,]+)*;base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    res.status(400).json({ error: 'Invalid media payload.' });
    return;
  }

  const mime = match[1].toLowerCase();
  const ext = ALLOWED_MIME_EXT[mime];
  if (!ext) {
    res.status(400).json({ error: `Unsupported media format (${mime}).` });
    return;
  }

  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > 25 * 1024 * 1024) {
    res.status(400).json({ error: 'Media file must be under 25 MB.' });
    return;
  }

  const filename = `${crypto.randomBytes(12).toString('hex')}${ext}`;
  const targetPath = path.resolve(UPLOADS_DIR, filename);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
    res.status(400).json({ error: 'Invalid target path.' });
    return;
  }

  fs.writeFileSync(targetPath, buffer);
  const kind = mime.startsWith('video/')
    ? 'video'
    : mime.startsWith('audio/')
    ? 'audio'
    : 'image';

  res.status(201).json({
    url: `/uploads/${filename}`,
    kind,
  });
});

app.post('/api/media/upload', async (req, res) => {
  const authHeader = req.headers.authorization || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const fbUser = bearer ? await verifyFirebaseIdToken(bearer) : null;
  if (!fbUser) {
    res.status(401).json({ error: 'Sign in required to upload media.' });
    return;
  }

  const rawMime = String(req.headers['x-file-mime'] || req.headers['content-type'] || '')
    .split(';')[0]
    .trim()
    .toLowerCase();
  const ext = ALLOWED_MIME_EXT[rawMime];
  if (!ext) {
    res.status(400).json({ error: `Unsupported media format (${rawMime || 'unknown'}).` });
    return;
  }

  const MAX_BYTES = 105 * 1024 * 1024;
  const contentLen = Number(req.headers['content-length'] || 0);
  if (contentLen > MAX_BYTES) {
    res.status(400).json({ error: 'Media file must be 100 MB or smaller.' });
    return;
  }

  const filename = `${crypto.randomBytes(12).toString('hex')}${ext}`;
  const targetPath = path.resolve(UPLOADS_DIR, filename);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
    res.status(400).json({ error: 'Invalid target path.' });
    return;
  }

  let received = 0;
  let aborted = false;
  const writeStream = fs.createWriteStream(targetPath);

  const cleanup = () => {
    try {
      writeStream.destroy();
      if (fs.existsSync(targetPath)) fs.unlinkSync(targetPath);
    } catch {
      // ignore
    }
  };

  req.on('data', (chunk: Buffer) => {
    if (aborted) return;
    received += chunk.length;
    if (received > MAX_BYTES) {
      aborted = true;
      cleanup();
      if (!res.headersSent) {
        res.status(400).json({ error: 'Media file exceeds 100 MB limit.' });
      }
      req.destroy();
      return;
    }
    if (!writeStream.write(chunk)) {
      req.pause();
    }
  });

  writeStream.on('drain', () => {
    if (!aborted) req.resume();
  });

  req.on('end', () => {
    if (aborted) return;
    if (received === 0) {
      cleanup();
      if (!res.headersSent) res.status(400).json({ error: 'Empty media file.' });
      return;
    }
    writeStream.end(() => {
      if (res.headersSent) return;
      const kind = rawMime.startsWith('video/')
        ? 'video'
        : rawMime.startsWith('audio/')
        ? 'audio'
        : 'image';
      res.status(201).json({
        url: `/uploads/${filename}`,
        kind,
      });
    });
  });

  req.on('error', () => {
    aborted = true;
    cleanup();
    if (!res.headersSent) res.status(500).json({ error: 'Upload stream failed.' });
  });

  writeStream.on('error', () => {
    aborted = true;
    cleanup();
    if (!res.headersSent) res.status(500).json({ error: 'Could not save uploaded file.' });
  });
});

app.get('/uploads/:filename', (req, res) => {
  const rawName = sanitizeText(req.params.filename, 120);
  if (!/^[a-zA-Z0-9._-]+$/.test(rawName)) {
    res.status(400).end();
    return;
  }
  const resolved = path.resolve(UPLOADS_DIR, rawName);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).end();
    return;
  }
  res.sendFile(resolved);
});

app.get('/api/drive-video', async (req, res) => {
  const fileId = typeof req.query.id === 'string' ? req.query.id.trim() : '';
  await streamGoogleDriveVideo(fileId, req, res);
});

// ============================================================================
// WebSocket Setup for Real-Time Chat, Wallet, User Blocking & Notifications
// ============================================================================
const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });

server.on('upgrade', (req, socket, head) => {
  try {
    const pathname = new URL(req.url || '/', 'http://localhost').pathname;
    if (pathname === '/ws') {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    }
  } catch {
    // Ignore malformed upgrade URLs
  }
});

interface ClientMeta {
  ws: WebSocket;
  userId?: string;
  role?: 'user' | 'admin';
}

const clients = new Set<ClientMeta>();
const httpPresence = new Map<string, number>();
const HTTP_PRESENCE_TTL_MS = 45000;

function pruneHttpPresence(): boolean {
  const cutoff = Date.now() - HTTP_PRESENCE_TTL_MS;
  let removed = false;
  for (const [sid, ts] of httpPresence.entries()) {
    if (ts < cutoff) {
      httpPresence.delete(sid);
      removed = true;
    }
  }
  return removed;
}

function getLiveOnlineCount(): number {
  pruneHttpPresence();
  return Math.max(clients.size, httpPresence.size, 1);
}

function broadcastAll(event: string, payload: unknown): void {
  const msg = JSON.stringify({ event, payload });
  for (const client of clients) {
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(msg);
    }
  }
}

function broadcastToUser(userId: string, event: string, payload: unknown): void {
  const msg = JSON.stringify({ event, payload });
  for (const client of clients) {
    if (client.ws.readyState === WebSocket.OPEN && client.userId === userId) {
      client.ws.send(msg);
    }
  }
}

function broadcastPresence(): void {
  broadcastAll('presence:count', { count: getLiveOnlineCount() });
}

setInterval(() => {
  if (pruneHttpPresence()) {
    broadcastPresence();
  }
}, 15000);

app.post('/api/presence/ping', (req, res) => {
  const rawSid = typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : '';
  const sid = /^[a-zA-Z0-9_-]{4,80}$/.test(rawSid)
    ? rawSid
    : `anon_${crypto.randomBytes(6).toString('hex')}`;
  const hadSession = httpPresence.has(sid);
  httpPresence.set(sid, Date.now());
  const count = getLiveOnlineCount();
  if (!hadSession) {
    broadcastPresence();
  }
  res.json({ sessionId: sid, count });
});

app.get('/api/presence', (_req, res) => {
  res.json({ count: getLiveOnlineCount() });
});

wss.on('connection', (ws) => {
  const meta: ClientMeta = { ws };
  clients.add(meta);
  broadcastPresence();

  ws.on('message', (raw) => {
    try {
      const data = JSON.parse(raw.toString()) as { type?: string; token?: string };
      if (data.type === 'auth' && typeof data.token === 'string') {
        const verified = verifyAuthToken(data.token);
        if (verified) {
          meta.userId = verified.sub;
          meta.role = verified.role;
        }
      }
    } catch {
      // Ignore malformed WS payloads
    }
  });

  ws.on('close', () => {
    clients.delete(meta);
    broadcastPresence();
  });
});

// ============================================================================
// Public Storefront & One-Tap / Direct Email Auth Routes
// ============================================================================
app.get('/api/bootstrap', attachOptionalAuth, (req: AuthenticatedRequest, res) => {
  const categories = db.prepare('SELECT * FROM categories ORDER BY sort_order ASC').all();
  const products = getPublicProducts();
  const announcements = db
    .prepare('SELECT * FROM announcements WHERE is_active = 1 ORDER BY created_at DESC')
    .all()
    .map((a: Record<string, unknown>) => ({ ...a, is_active: Boolean(a.is_active) }));
  const banners = db
    .prepare('SELECT * FROM banners WHERE is_active = 1 ORDER BY sort_order ASC')
    .all()
    .map((b: Record<string, unknown>) => ({ ...b, is_active: Boolean(b.is_active) }));
  const channelPosts = db
    .prepare('SELECT * FROM channel_posts ORDER BY is_pinned DESC, created_at DESC')
    .all()
    .map((p: Record<string, unknown>) => ({ ...p, is_pinned: Boolean(p.is_pinned) }));

  let user: ReturnType<typeof formatUserRow> = null;
  let purchases: unknown[] = [];
  let depositRequests: unknown[] = [];
  let notifications: unknown[] = [];

  if (req.auth?.role === 'user') {
    const userRow = db
      .prepare(
        'SELECT id, username, email, wallet_balance, role, is_banned, is_muted, is_chat_blocked, created_at FROM users WHERE id = ?'
      )
      .get(req.auth.sub) as Record<string, unknown> | undefined;
    if (userRow && !userRow.is_banned) {
      user = formatUserRow(userRow);
      purchases = db
        .prepare('SELECT * FROM purchases WHERE user_id = ? ORDER BY created_at DESC')
        .all(req.auth.sub);
      depositRequests = db
        .prepare('SELECT * FROM deposit_requests WHERE user_id = ? ORDER BY created_at DESC')
        .all(req.auth.sub);
      notifications = db
        .prepare(
          'SELECT * FROM notifications WHERE user_id = ? OR user_id IS NULL ORDER BY created_at DESC LIMIT 40'
        )
        .all(req.auth.sub)
        .map((n: Record<string, unknown>) => ({ ...n, is_read: Boolean(n.is_read) }));
    }
  } else {
    notifications = db
      .prepare('SELECT * FROM notifications WHERE user_id IS NULL ORDER BY created_at DESC LIMIT 20')
      .all()
      .map((n: Record<string, unknown>) => ({ ...n, is_read: Boolean(n.is_read) }));
  }

  res.json({
    settings: getSiteSettings(),
    categories,
    products,
    announcements,
    banners,
    channelPosts,
    user,
    purchases,
    depositRequests,
    notifications,
    onlineClients: clients.size,
  });
});

// Direct One-Tap Email Onboarding (Sign Up or Login seamlessly with device email)
app.post('/api/auth/email', (req, res) => {
  const email = sanitizeText(req.body?.email, 120).toLowerCase();
  const displayName = sanitizeText(req.body?.display_name, 32);

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }

  const existing = db
    .prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?)')
    .get(email) as Record<string, unknown> | undefined;

  if (existing) {
    if (existing.is_banned) {
      res.status(403).json({ error: 'This account has been suspended by an administrator.' });
      return;
    }
    const token = signAuthToken({
      sub: String(existing.id),
      username: String(existing.username),
      role: 'user',
    });
    res.json({ token, user: formatUserRow(existing), isNew: false });
    return;
  }

  // Create new account automatically for this device email
  const baseName = (displayName || email.split('@')[0] || 'member')
    .replace(/[^a-zA-Z0-9_.-]/g, '')
    .slice(0, 22) || 'member';
  let username = baseName;
  let suffix = 1;
  while (db.prepare('SELECT id FROM users WHERE LOWER(username) = LOWER(?)').get(username)) {
    username = `${baseName}${suffix++}`;
  }

  const id = generateId('usr');
  const now = new Date().toISOString();
  const internalHash = hashPassword(crypto.randomBytes(24).toString('hex'));

  db.prepare(
    `INSERT INTO users (id, username, email, password_hash, wallet_balance, role, is_banned, is_muted, is_chat_blocked, created_at)
     VALUES (?, ?, ?, ?, 0, 'user', 0, 0, 0, ?)`
  ).run(id, username, email, internalHash, now);

  db.prepare(
    'INSERT INTO notifications (id, user_id, title, body, type, is_read, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)'
  ).run(
    generateId('ntf'),
    id,
    'Welcome to VaultHub',
    'Signed in with your email. Visit Wallet to submit an EasyPaisa, JazzCash, or USDT deposit request.',
    'system',
    now
  );

  const token = signAuthToken({ sub: id, username, role: 'user' });
  const user = formatUserRow(
    db
      .prepare(
        'SELECT id, username, email, wallet_balance, role, is_banned, is_muted, is_chat_blocked, created_at FROM users WHERE id = ?'
      )
      .get(id) as Record<string, unknown>
  );

  broadcastAll('store:updated', { reason: 'user_registered' });
  res.status(201).json({ token, user, isNew: true });
});

app.post('/api/notifications/read', requireUserAuth, (req: AuthenticatedRequest, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.auth!.sub);
  res.json({ ok: true });
});

// ============================================================================
// Wallet Deposit Requests & Content-Locked Purchasing
// ============================================================================
app.post('/api/deposits', requireUserAuth, (req: AuthenticatedRequest, res) => {
  const amount = Number(req.body?.amount_submitted);
  const paymentMethod = sanitizeText(req.body?.payment_method, 60);
  const transactionRef = sanitizeText(req.body?.transaction_ref, 120);
  const proofNote = sanitizeText(req.body?.proof_note, 400);
  const proofImage = typeof req.body?.proof_image === 'string' ? req.body.proof_image.trim() : '';

  if (!Number.isFinite(amount) || amount <= 0 || amount > 10000000) {
    res.status(400).json({ error: 'Please enter a valid deposit amount.' });
    return;
  }
  if (!paymentMethod || !transactionRef) {
    res.status(400).json({ error: 'Payment method and Transaction ID / reference are required.' });
    return;
  }
  if (proofImage && !isSafeUrl(proofImage, true)) {
    res.status(400).json({ error: 'Invalid proof image format.' });
    return;
  }

  const id = generateId('dep');
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO deposit_requests (
      id, user_id, username, amount_submitted, payment_method, transaction_ref,
      proof_note, proof_image, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`
  ).run(
    id,
    req.auth!.sub,
    req.auth!.username,
    Math.round(amount * 100) / 100,
    paymentMethod,
    transactionRef,
    proofNote,
    proofImage,
    now
  );

  const created = db.prepare('SELECT * FROM deposit_requests WHERE id = ?').get(id);
  broadcastAll('admin:deposit_new', created);
  res.status(201).json({ deposit: created });
});

app.post('/api/products/:id/buy', requireUserAuth, (req: AuthenticatedRequest, res) => {
  const productId = sanitizeText(req.params.id, 64);
  const accessPassword = typeof req.body?.access_password === 'string' ? req.body.access_password : '';

  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(productId) as
    | Record<string, unknown>
    | undefined;
  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  if (product.purchase_mode === 'password') {
    const storedHash = product.access_password_hash ? String(product.access_password_hash) : '';
    if (!storedHash || !accessPassword || !verifyPassword(accessPassword, storedHash)) {
      res.status(403).json({
        error: 'Valid secret access key / password is required to unlock this product.',
        requiresPassword: true,
      });
      return;
    }
  }

  const price = Math.round(Number(product.price) * 100) / 100;
  const userId = req.auth!.sub;

  try {
    db.exec('BEGIN IMMEDIATE');
    const userRow = db
      .prepare('SELECT wallet_balance, is_banned FROM users WHERE id = ?')
      .get(userId) as { wallet_balance: number; is_banned: number } | undefined;

    if (!userRow || userRow.is_banned) {
      db.exec('ROLLBACK');
      res.status(403).json({ error: 'Account unavailable.' });
      return;
    }

    if (Number(userRow.wallet_balance) < price) {
      db.exec('ROLLBACK');
      res.status(400).json({
        error: `Insufficient wallet balance. Required: $${price.toFixed(2)}, Available: $${Number(userRow.wallet_balance).toFixed(2)}.`,
        insufficientBalance: true,
      });
      return;
    }

    const updateResult = db
      .prepare(
        'UPDATE users SET wallet_balance = ROUND(wallet_balance - ?, 2) WHERE id = ? AND wallet_balance >= ?'
      )
      .run(price, userId, price);

    if (updateResult.changes === 0) {
      db.exec('ROLLBACK');
      res.status(400).json({ error: 'Insufficient wallet balance.' });
      return;
    }

    db.prepare('UPDATE products SET sales_count = sales_count + 1 WHERE id = ?').run(productId);

    const purchaseId = generateId('pur');
    const now = new Date().toISOString();
    const licenseKey = generateLicenseKey(String(product.license_key_template || ''));

    db.prepare(
      `INSERT INTO purchases (
        id, user_id, product_id, product_title, product_image, price_paid,
        purchase_mode, delivery_url, license_key, notice_text, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      purchaseId,
      userId,
      productId,
      String(product.title),
      String(product.image_url),
      price,
      String(product.purchase_mode),
      String(product.delivery_url),
      licenseKey,
      String(product.notice_text || ''),
      now
    );

    const notifId = generateId('ntf');
    const notifTitle = `Unlocked: ${String(product.title)}`;
    const notifBody = `Your download link and license key (${licenseKey}) are ready in My Purchases.`;
    db.prepare(
      'INSERT INTO notifications (id, user_id, title, body, type, is_read, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)'
    ).run(notifId, userId, notifTitle, notifBody, 'purchase', now);

    db.exec('COMMIT');

    const updatedUser = db
      .prepare('SELECT wallet_balance FROM users WHERE id = ?')
      .get(userId) as { wallet_balance: number };
    const purchase = db.prepare('SELECT * FROM purchases WHERE id = ?').get(purchaseId);
    const notif = db.prepare('SELECT * FROM notifications WHERE id = ?').get(notifId);

    broadcastToUser(userId, 'wallet:updated', { wallet_balance: updatedUser.wallet_balance });
    broadcastToUser(userId, 'notification:new', { ...notif, is_read: false });
    broadcastAll('store:updated', { reason: 'product_purchased' });

    res.status(201).json({
      purchase,
      wallet_balance: updatedUser.wallet_balance,
    });
  } catch {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore
    }
    res.status(500).json({ error: 'Purchase could not be completed. Please try again.' });
  }
});

// ============================================================================
// Live Community Chat Room (Rich Media, Delete For Me / Everyone, Email Block)
// ============================================================================
app.get('/api/chat/messages', attachOptionalAuth, (req: AuthenticatedRequest, res) => {
  const viewerId = req.auth?.sub || '';
  const isAdminViewer = req.auth?.role === 'admin';

  if (req.auth?.role === 'user') {
    const userCheck = db
      .prepare('SELECT is_banned, is_chat_blocked FROM users WHERE id = ?')
      .get(req.auth.sub) as { is_banned: number; is_chat_blocked: number } | undefined;
    if (userCheck?.is_banned || userCheck?.is_chat_blocked) {
      res.status(403).json({
        error: 'Your email has been blocked from accessing the chat room.',
        chatBlocked: true,
      });
      return;
    }
  }

  const rows = db
    .prepare(
      `SELECT m.*, u.email as user_email
       FROM chat_messages m
       LEFT JOIN users u ON u.id = m.user_id
       WHERE m.id NOT IN (
         SELECT message_id FROM chat_hidden_messages WHERE user_id = ?
       )
       ORDER BY m.created_at ASC
       LIMIT 150`
    )
    .all(viewerId) as Record<string, unknown>[];

  res.json({
    messages: rows.map((m) => ({
      id: m.id,
      user_id: m.user_id,
      username: m.username,
      user_email: isAdminViewer ? m.user_email : undefined,
      is_admin: Boolean(m.is_admin),
      msg_type: m.msg_type || 'text',
      message: m.message,
      media_url: m.media_url || '',
      is_pinned: Boolean(m.is_pinned),
      created_at: m.created_at,
    })),
  });
});

app.post('/api/chat/messages', attachOptionalAuth, (req: AuthenticatedRequest, res) => {
  if (!req.auth) {
    res.status(401).json({ error: 'Sign in with your email to send messages.' });
    return;
  }

  const msgType = ['text', 'image', 'video', 'audio'].includes(req.body?.msg_type)
    ? (req.body.msg_type as 'text' | 'image' | 'video' | 'audio')
    : 'text';
  const text = sanitizeText(req.body?.message, 800);
  const mediaUrl = typeof req.body?.media_url === 'string' ? req.body.media_url.trim() : '';

  if (msgType === 'text' && !text) {
    res.status(400).json({ error: 'Message cannot be empty.' });
    return;
  }
  if (msgType !== 'text' && (!mediaUrl || !isSafeUrl(mediaUrl, true))) {
    res.status(400).json({ error: 'Valid media attachment is required.' });
    return;
  }

  const isAdmin = req.auth.role === 'admin';
  let username = req.auth.username;

  if (!isAdmin) {
    const userRow = db
      .prepare('SELECT username, is_banned, is_muted, is_chat_blocked FROM users WHERE id = ?')
      .get(req.auth.sub) as
      | { username: string; is_banned: number; is_muted: number; is_chat_blocked: number }
      | undefined;
    if (!userRow || userRow.is_banned) {
      res.status(403).json({ error: 'Your account is suspended.' });
      return;
    }
    if (userRow.is_chat_blocked) {
      res.status(403).json({ error: 'Your email has been blocked from the chat room.' });
      return;
    }
    if (userRow.is_muted) {
      res.status(403).json({ error: 'You are currently muted in the community chat.' });
      return;
    }
    username = userRow.username;
  } else {
    username = 'Admin';
  }

  const id = generateId('msg');
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO chat_messages (id, user_id, username, is_admin, msg_type, message, media_url, is_pinned, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`
  ).run(id, req.auth.sub, username, isAdmin ? 1 : 0, msgType, text, mediaUrl, now);

  const msg = {
    id,
    user_id: req.auth.sub,
    username,
    is_admin: isAdmin,
    msg_type: msgType,
    message: text,
    media_url: mediaUrl,
    is_pinned: false,
    created_at: now,
  };

  broadcastAll('chat:message', msg);
  res.status(201).json({ message: msg });
});

// Delete message "For Me"
app.post('/api/chat/messages/:id/hide', attachOptionalAuth, (req: AuthenticatedRequest, res) => {
  if (!req.auth) {
    res.status(401).json({ error: 'Sign in required.' });
    return;
  }
  const msgId = sanitizeText(req.params.id, 64);
  db.prepare('INSERT OR IGNORE INTO chat_hidden_messages (user_id, message_id) VALUES (?, ?)').run(
    req.auth.sub,
    msgId
  );
  res.json({ ok: true });
});

// Delete message "For Everyone" (Message Owner OR Admin)
app.delete('/api/chat/messages/:id', attachOptionalAuth, (req: AuthenticatedRequest, res) => {
  if (!req.auth) {
    res.status(401).json({ error: 'Sign in required.' });
    return;
  }
  const msgId = sanitizeText(req.params.id, 64);
  const existing = db.prepare('SELECT id, user_id FROM chat_messages WHERE id = ?').get(msgId) as
    | { id: string; user_id: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Message not found.' });
    return;
  }
  if (req.auth.role !== 'admin' && existing.user_id !== req.auth.sub) {
    res.status(403).json({ error: 'You can only delete your own messages for everyone.' });
    return;
  }
  db.prepare('DELETE FROM chat_messages WHERE id = ?').run(msgId);
  db.prepare('DELETE FROM chat_hidden_messages WHERE message_id = ?').run(msgId);
  broadcastAll('chat:deleted', { id: msgId });
  res.json({ ok: true });
});

// ============================================================================
// Admin Authentication (First-Run Claim or Server Env Passcode)
// ============================================================================
function getAdminConfigState() {
  const envPass = process.env.ADMIN_PASSWORD?.trim() || '';
  const storedRow = db
    .prepare("SELECT value FROM site_settings WHERE key = 'admin_password_hash'")
    .get() as { value: string } | undefined;
  return {
    envConfigured: envPass.length > 0,
    isClaimed: Boolean(storedRow?.value),
    envPass,
    storedHash: storedRow?.value || '',
  };
}

app.get('/api/admin/status', (_req, res) => {
  const state = getAdminConfigState();
  res.json({
    envConfigured: state.envConfigured,
    isClaimed: state.isClaimed,
  });
});

app.post('/api/admin/claim', (req, res) => {
  const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
  if (password.length < 6) {
    res.status(400).json({ error: 'Admin passcode must be at least 6 characters.' });
    return;
  }

  const state = getAdminConfigState();
  if (state.envConfigured || state.isClaimed) {
    res.status(409).json({ error: 'Admin passcode is already configured. Please sign in.' });
    return;
  }

  const hashed = hashPassword(password);
  const insertResult = db
    .prepare("INSERT OR IGNORE INTO site_settings (key, value) VALUES ('admin_password_hash', ?)")
    .run(hashed);

  if (insertResult.changes === 0) {
    res.status(409).json({ error: 'Admin passcode was already claimed.' });
    return;
  }

  const token = signAuthToken({ sub: 'admin_root', username: 'Admin', role: 'admin' });
  res.status(201).json({ token });
});

app.post('/api/admin/login', (req, res) => {
  const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
  if (!password) {
    res.status(400).json({ error: 'Please enter the Admin Panel password.' });
    return;
  }

  const state = getAdminConfigState();
  if (!state.envConfigured && !state.isClaimed) {
    res.status(409).json({ error: 'Admin passcode has not been initialized yet.', needsClaim: true });
    return;
  }

  let valid = false;
  if (state.envConfigured) {
    valid = verifyConstantTimeString(password, state.envPass);
  } else if (state.storedHash) {
    valid = verifyPassword(password, state.storedHash);
  }

  if (!valid) {
    res.status(401).json({ error: 'Incorrect Admin Panel password.' });
    return;
  }

  const token = signAuthToken({ sub: 'admin_root', username: 'Admin', role: 'admin' });
  res.json({ token });
});

app.post('/api/admin/change-password', requireAdminAuth, (req, res) => {
  const state = getAdminConfigState();
  if (state.envConfigured) {
    res.status(400).json({ error: 'Admin password is managed via environment secrets.' });
    return;
  }
  const newPassword = typeof req.body?.new_password === 'string' ? req.body.new_password.trim() : '';
  if (newPassword.length < 6) {
    res.status(400).json({ error: 'New passcode must be at least 6 characters.' });
    return;
  }
  const hashed = hashPassword(newPassword);
  db.prepare("INSERT OR REPLACE INTO site_settings (key, value) VALUES ('admin_password_hash', ?)").run(
    hashed
  );
  res.json({ ok: true });
});

// ============================================================================
// Admin Full-Control Management Routes
// ============================================================================
app.get('/api/admin/overview', requireAdminAuth, (_req, res) => {
  const users = (
    db
      .prepare(
        'SELECT id, username, email, wallet_balance, role, is_banned, is_muted, is_chat_blocked, created_at FROM users ORDER BY created_at DESC'
      )
      .all() as Record<string, unknown>[]
  ).map(formatUserRow);

  const deposits = db
    .prepare(
      `SELECT d.*, u.email as user_email
       FROM deposit_requests d
       LEFT JOIN users u ON u.id = d.user_id
       ORDER BY d.created_at DESC`
    )
    .all();
  const products = getAdminProducts();
  const purchases = db.prepare('SELECT * FROM purchases ORDER BY created_at DESC LIMIT 100').all();
  const announcements = db
    .prepare('SELECT * FROM announcements ORDER BY created_at DESC')
    .all()
    .map((a: Record<string, unknown>) => ({ ...a, is_active: Boolean(a.is_active) }));
  const banners = db
    .prepare('SELECT * FROM banners ORDER BY sort_order ASC')
    .all()
    .map((b: Record<string, unknown>) => ({ ...b, is_active: Boolean(b.is_active) }));
  const categories = db.prepare('SELECT * FROM categories ORDER BY sort_order ASC').all();
  const channelPosts = db
    .prepare('SELECT * FROM channel_posts ORDER BY is_pinned DESC, created_at DESC')
    .all()
    .map((p: Record<string, unknown>) => ({ ...p, is_pinned: Boolean(p.is_pinned) }));

  const revRow = db.prepare('SELECT COALESCE(SUM(price_paid), 0) as total FROM purchases').get() as {
    total: number;
  };
  const pendingRow = db
    .prepare("SELECT COUNT(*) as c FROM deposit_requests WHERE status = 'pending'")
    .get() as { c: number };

  res.json({
    stats: {
      total_users: users.length,
      total_products: products.length,
      total_purchases: purchases.length,
      total_revenue: Number(revRow.total || 0),
      pending_deposits: pendingRow.c,
      online_clients: clients.size,
    },
    users,
    deposits,
    products,
    purchases,
    announcements,
    banners,
    categories,
    channelPosts,
    settings: getSiteSettings(),
  });
});

// Users management (email chat block/unblock, ban, mute, wallet adjust)
app.patch('/api/admin/users/:id', requireAdminAuth, (req, res) => {
  const userId = sanitizeText(req.params.id, 64);
  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as
    | Record<string, unknown>
    | undefined;
  if (!userRow) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  if (typeof req.body?.is_banned === 'boolean') {
    db.prepare('UPDATE users SET is_banned = ? WHERE id = ?').run(req.body.is_banned ? 1 : 0, userId);
  }
  if (typeof req.body?.is_muted === 'boolean') {
    db.prepare('UPDATE users SET is_muted = ? WHERE id = ?').run(req.body.is_muted ? 1 : 0, userId);
    broadcastAll('chat:user_moderated', { user_id: userId, is_muted: req.body.is_muted });
  }
  if (typeof req.body?.is_chat_blocked === 'boolean') {
    db.prepare('UPDATE users SET is_chat_blocked = ? WHERE id = ?').run(
      req.body.is_chat_blocked ? 1 : 0,
      userId
    );
    broadcastToUser(userId, 'chat:user_blocked', {
      user_id: userId,
      email: String(userRow.email),
      is_chat_blocked: req.body.is_chat_blocked,
    });
    broadcastAll('store:updated', { reason: 'chat_access_changed' });
  }

  if (typeof req.body?.wallet_delta === 'number' && Number.isFinite(req.body.wallet_delta)) {
    const delta = Math.round(req.body.wallet_delta * 100) / 100;
    const nextBalance = Math.max(0, Math.round((Number(userRow.wallet_balance) + delta) * 100) / 100);
    db.prepare('UPDATE users SET wallet_balance = ? WHERE id = ?').run(nextBalance, userId);

    const now = new Date().toISOString();
    const ntfId = generateId('ntf');
    const title = delta >= 0 ? 'Wallet Credited by Admin' : 'Wallet Adjusted by Admin';
    const body =
      delta >= 0
        ? `+$${delta.toFixed(2)} was added to your wallet balance.`
        : `-$${Math.abs(delta).toFixed(2)} was deducted from your wallet balance.`;
    db.prepare(
      'INSERT INTO notifications (id, user_id, title, body, type, is_read, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)'
    ).run(ntfId, userId, title, body, 'deposit', now);

    broadcastToUser(userId, 'wallet:updated', { wallet_balance: nextBalance });
    broadcastToUser(userId, 'notification:new', {
      id: ntfId,
      user_id: userId,
      title,
      body,
      type: 'deposit',
      is_read: false,
      created_at: now,
    });
  }

  const updated = formatUserRow(
    db
      .prepare(
        'SELECT id, username, email, wallet_balance, role, is_banned, is_muted, is_chat_blocked, created_at FROM users WHERE id = ?'
      )
      .get(userId) as Record<string, unknown>
  );
  res.json({ user: updated });
});

// Deposit verification & approval
app.post('/api/admin/deposits/:id/approve', requireAdminAuth, (req, res) => {
  const depId = sanitizeText(req.params.id, 64);
  const amountApproved = Number(req.body?.amount_approved);
  const adminNote = sanitizeText(req.body?.admin_note, 300);

  if (!Number.isFinite(amountApproved) || amountApproved <= 0 || amountApproved > 10000000) {
    res.status(400).json({ error: 'Enter a valid approved credit amount greater than 0.' });
    return;
  }

  const credit = Math.round(amountApproved * 100) / 100;
  const now = new Date().toISOString();

  try {
    db.exec('BEGIN IMMEDIATE');
    const dep = db.prepare('SELECT * FROM deposit_requests WHERE id = ?').get(depId) as
      | Record<string, unknown>
      | undefined;
    if (!dep) {
      db.exec('ROLLBACK');
      res.status(404).json({ error: 'Deposit request not found.' });
      return;
    }
    if (dep.status !== 'pending') {
      db.exec('ROLLBACK');
      res.status(409).json({ error: 'Deposit request has already been processed.' });
      return;
    }

    db.prepare(
      `UPDATE deposit_requests
       SET status = 'approved', amount_approved = ?, admin_note = ?, reviewed_at = ?
       WHERE id = ?`
    ).run(credit, adminNote, now, depId);

    const targetUserId = String(dep.user_id);
    db.prepare('UPDATE users SET wallet_balance = ROUND(wallet_balance + ?, 2) WHERE id = ?').run(
      credit,
      targetUserId
    );

    const ntfId = generateId('ntf');
    const ntfTitle = `Deposit Approved (+$${credit.toFixed(2)})`;
    const ntfBody = `Your ${String(dep.payment_method)} deposit (${String(dep.transaction_ref)}) has been credited to your wallet.`;
    db.prepare(
      'INSERT INTO notifications (id, user_id, title, body, type, is_read, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)'
    ).run(ntfId, targetUserId, ntfTitle, ntfBody, 'deposit', now);

    db.exec('COMMIT');

    const userBal = db
      .prepare('SELECT wallet_balance FROM users WHERE id = ?')
      .get(targetUserId) as { wallet_balance: number };
    const updatedDep = db.prepare('SELECT * FROM deposit_requests WHERE id = ?').get(depId);

    broadcastToUser(targetUserId, 'wallet:updated', { wallet_balance: userBal.wallet_balance });
    broadcastToUser(targetUserId, 'notification:new', {
      id: ntfId,
      user_id: targetUserId,
      title: ntfTitle,
      body: ntfBody,
      type: 'deposit',
      is_read: false,
      created_at: now,
    });
    broadcastAll('store:updated', { reason: 'deposit_approved' });

    res.json({ deposit: updatedDep, wallet_balance: userBal.wallet_balance });
  } catch {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore
    }
    res.status(500).json({ error: 'Failed to approve deposit.' });
  }
});

app.post('/api/admin/deposits/:id/reject', requireAdminAuth, (req, res) => {
  const depId = sanitizeText(req.params.id, 64);
  const adminNote = sanitizeText(req.body?.admin_note, 300) || 'Payment verification failed.';
  const now = new Date().toISOString();

  const dep = db.prepare('SELECT * FROM deposit_requests WHERE id = ?').get(depId) as
    | Record<string, unknown>
    | undefined;
  if (!dep) {
    res.status(404).json({ error: 'Deposit request not found.' });
    return;
  }
  if (dep.status !== 'pending') {
    res.status(409).json({ error: 'Deposit request has already been processed.' });
    return;
  }

  db.prepare(
    "UPDATE deposit_requests SET status = 'rejected', admin_note = ?, reviewed_at = ? WHERE id = ?"
  ).run(adminNote, now, depId);

  const targetUserId = String(dep.user_id);
  const ntfId = generateId('ntf');
  db.prepare(
    'INSERT INTO notifications (id, user_id, title, body, type, is_read, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)'
  ).run(ntfId, targetUserId, 'Deposit Request Rejected', adminNote, 'deposit', now);

  broadcastToUser(targetUserId, 'notification:new', {
    id: ntfId,
    user_id: targetUserId,
    title: 'Deposit Request Rejected',
    body: adminNote,
    type: 'deposit',
    is_read: false,
    created_at: now,
  });

  res.json({ deposit: db.prepare('SELECT * FROM deposit_requests WHERE id = ?').get(depId) });
});

// Products CRUD (supports Photo/Video, Media Size, Tags, Dual Currency base price)
app.post('/api/admin/products', requireAdminAuth, (req, res) => {
  const title = sanitizeText(req.body?.title, 120);
  const imageUrl = typeof req.body?.image_url === 'string' ? req.body.image_url.trim() : '';
  const mediaType = req.body?.media_type === 'video' ? 'video' : 'image';
  const mediaSize = req.body?.media_size === 'contain' ? 'contain' : 'cover';
  const price = Number(req.body?.price);
  const deliveryUrl = typeof req.body?.delivery_url === 'string' ? req.body.delivery_url.trim() : '';
  const licenseKeyTemplate = sanitizeText(req.body?.license_key_template, 80);
  const categorySlug = sanitizeText(req.body?.category_slug, 60) || 'security-tools';
  const badge = sanitizeText(req.body?.badge, 24) || 'NEW';
  const tags = sanitizeText(req.body?.tags, 140);
  const description = sanitizeText(req.body?.description, 1000);
  const noticeText = sanitizeText(req.body?.notice_text, 400);
  const purchaseMode = req.body?.purchase_mode === 'password' ? 'password' : 'direct';
  const accessPassword = typeof req.body?.access_password === 'string' ? req.body.access_password.trim() : '';
  const isFeatured = req.body?.is_featured !== false ? 1 : 0;

  if (!title || !deliveryUrl || !description) {
    res.status(400).json({ error: 'Title, description, and delivery URL are required.' });
    return;
  }
  if (!Number.isFinite(price) || price < 0) {
    res.status(400).json({ error: 'Price must be 0 or greater.' });
    return;
  }
  if (!isSafeUrl(deliveryUrl, false)) {
    res.status(400).json({ error: 'Delivery URL must be a valid http(s) link.' });
    return;
  }
  const finalImage = imageUrl || '/src/assets/images/tool_network_scanner_1796652854179.jpg';
  if (!isSafeUrl(finalImage, true)) {
    res.status(400).json({ error: 'Invalid product media URL.' });
    return;
  }
  if (purchaseMode === 'password' && accessPassword.length < 3) {
    res.status(400).json({ error: 'Password-protected products require a secret key (min 3 chars).' });
    return;
  }

  const id = generateId('prod');
  const now = new Date().toISOString();
  const passwordHash = purchaseMode === 'password' ? hashPassword(accessPassword) : null;

  db.prepare(
    `INSERT INTO products (
      id, title, image_url, media_type, media_size, price, delivery_url, license_key_template,
      category_slug, badge, tags, description, notice_text, purchase_mode,
      access_password_hash, rating, sales_count, is_featured, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 4.9, 0, ?, ?)`
  ).run(
    id,
    title,
    finalImage,
    mediaType,
    mediaSize,
    Math.round(price * 100) / 100,
    deliveryUrl,
    licenseKeyTemplate,
    categorySlug,
    badge.toUpperCase(),
    tags,
    description,
    noticeText,
    purchaseMode,
    passwordHash,
    isFeatured,
    now
  );

  const ntfId = generateId('ntf');
  db.prepare(
    'INSERT INTO notifications (id, user_id, title, body, type, is_read, created_at) VALUES (?, NULL, ?, ?, ?, 0, ?)'
  ).run(ntfId, `New Release: ${title}`, `${badge.toUpperCase()} · Available now for $${price.toFixed(2)}.`, 'release', now);

  broadcastAll('notification:new', {
    id: ntfId,
    user_id: null,
    title: `New Release: ${title}`,
    body: `${badge.toUpperCase()} · Available now for $${price.toFixed(2)}.`,
    type: 'release',
    is_read: false,
    created_at: now,
  });
  broadcastAll('store:updated', { reason: 'product_created' });

  res.status(201).json({ ok: true, id });
});

app.put('/api/admin/products/:id', requireAdminAuth, (req, res) => {
  const id = sanitizeText(req.params.id, 64);
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  const title = sanitizeText(req.body?.title, 120) || String(existing.title);
  const imageUrl =
    typeof req.body?.image_url === 'string' && req.body.image_url.trim()
      ? req.body.image_url.trim()
      : String(existing.image_url);
  const mediaType = req.body?.media_type === 'video' ? 'video' : 'image';
  const mediaSize = req.body?.media_size === 'contain' ? 'contain' : 'cover';
  const price =
    req.body?.price !== undefined ? Number(req.body.price) : Number(existing.price);
  const deliveryUrl =
    typeof req.body?.delivery_url === 'string' && req.body.delivery_url.trim()
      ? req.body.delivery_url.trim()
      : String(existing.delivery_url);
  const licenseKeyTemplate =
    req.body?.license_key_template !== undefined
      ? sanitizeText(req.body.license_key_template, 80)
      : String(existing.license_key_template);
  const categorySlug =
    sanitizeText(req.body?.category_slug, 60) || String(existing.category_slug);
  const badge = sanitizeText(req.body?.badge, 24) || String(existing.badge);
  const tags =
    req.body?.tags !== undefined ? sanitizeText(req.body.tags, 140) : String(existing.tags || '');
  const description = sanitizeText(req.body?.description, 1000) || String(existing.description);
  const noticeText =
    req.body?.notice_text !== undefined
      ? sanitizeText(req.body.notice_text, 400)
      : String(existing.notice_text);
  const purchaseMode = req.body?.purchase_mode === 'password' ? 'password' : 'direct';
  const accessPassword =
    typeof req.body?.access_password === 'string' ? req.body.access_password.trim() : '';
  const isFeatured =
    req.body?.is_featured !== undefined ? (req.body.is_featured ? 1 : 0) : Number(existing.is_featured);

  if (!Number.isFinite(price) || price < 0) {
    res.status(400).json({ error: 'Invalid price.' });
    return;
  }
  if (!isSafeUrl(deliveryUrl, false) || !isSafeUrl(imageUrl, true)) {
    res.status(400).json({ error: 'Invalid media or delivery URL.' });
    return;
  }

  let nextPasswordHash: string | null = existing.access_password_hash
    ? String(existing.access_password_hash)
    : null;
  if (purchaseMode === 'direct') {
    nextPasswordHash = null;
  } else if (accessPassword.length > 0) {
    if (accessPassword.length < 3) {
      res.status(400).json({ error: 'Access key must be at least 3 characters.' });
      return;
    }
    nextPasswordHash = hashPassword(accessPassword);
  } else if (!nextPasswordHash) {
    res.status(400).json({ error: 'Enter a secret access key for Password-Protected mode.' });
    return;
  }

  db.prepare(
    `UPDATE products SET
      title = ?, image_url = ?, media_type = ?, media_size = ?, price = ?, delivery_url = ?,
      license_key_template = ?, category_slug = ?, badge = ?, tags = ?, description = ?,
      notice_text = ?, purchase_mode = ?, access_password_hash = ?, is_featured = ?
     WHERE id = ?`
  ).run(
    title,
    imageUrl,
    mediaType,
    mediaSize,
    Math.round(price * 100) / 100,
    deliveryUrl,
    licenseKeyTemplate,
    categorySlug,
    badge.toUpperCase(),
    tags,
    description,
    noticeText,
    purchaseMode,
    nextPasswordHash,
    isFeatured,
    id
  );

  broadcastAll('store:updated', { reason: 'product_updated' });
  res.json({ ok: true });
});

app.delete('/api/admin/products/:id', requireAdminAuth, (req, res) => {
  db.prepare('DELETE FROM products WHERE id = ?').run(sanitizeText(req.params.id, 64));
  broadcastAll('store:updated', { reason: 'product_deleted' });
  res.json({ ok: true });
});

// Categories CRUD (supports custom uploaded category icon image)
app.post('/api/admin/categories', requireAdminAuth, (req, res) => {
  const name = sanitizeText(req.body?.name, 40);
  const icon = sanitizeText(req.body?.icon, 30) || 'Layers';
  const customIconUrl =
    typeof req.body?.custom_icon_url === 'string' ? req.body.custom_icon_url.trim() : '';
  if (!name) {
    res.status(400).json({ error: 'Category name is required.' });
    return;
  }
  if (customIconUrl && !isSafeUrl(customIconUrl, true)) {
    res.status(400).json({ error: 'Invalid category icon URL.' });
    return;
  }
  const slug =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || generateId('cat');
  const id = generateId('cat');
  const maxOrder = (db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM categories').get() as { m: number }).m;
  db.prepare(
    'INSERT INTO categories (id, name, slug, icon, custom_icon_url, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(id, name, slug, icon, customIconUrl, maxOrder + 1);
  broadcastAll('store:updated', { reason: 'category_created' });
  res.status(201).json({ ok: true });
});

app.patch('/api/admin/categories/:id', requireAdminAuth, (req, res) => {
  const id = sanitizeText(req.params.id, 64);
  const customIconUrl =
    typeof req.body?.custom_icon_url === 'string' ? req.body.custom_icon_url.trim() : undefined;
  if (customIconUrl !== undefined) {
    if (customIconUrl && !isSafeUrl(customIconUrl, true)) {
      res.status(400).json({ error: 'Invalid category icon URL.' });
      return;
    }
    db.prepare('UPDATE categories SET custom_icon_url = ? WHERE id = ?').run(customIconUrl, id);
  }
  broadcastAll('store:updated', { reason: 'category_updated' });
  res.json({ ok: true });
});

app.delete('/api/admin/categories/:id', requireAdminAuth, (req, res) => {
  db.prepare('DELETE FROM categories WHERE id = ?').run(sanitizeText(req.params.id, 64));
  broadcastAll('store:updated', { reason: 'category_deleted' });
  res.json({ ok: true });
});

// Announcements CRUD
app.post('/api/admin/announcements', requireAdminAuth, (req, res) => {
  const text = sanitizeText(req.body?.text, 220);
  const linkUrl = typeof req.body?.link_url === 'string' ? req.body.link_url.trim() : '';
  if (!text || !isSafeUrl(linkUrl, false)) {
    res.status(400).json({ error: 'Valid announcement text and link URL are required.' });
    return;
  }
  const id = generateId('ann');
  const now = new Date().toISOString();
  db.prepare('INSERT INTO announcements (id, text, link_url, is_active, created_at) VALUES (?, ?, ?, 1, ?)').run(
    id,
    text,
    linkUrl,
    now
  );
  broadcastAll('store:updated', { reason: 'announcement_created' });
  res.status(201).json({ ok: true });
});

app.delete('/api/admin/announcements/:id', requireAdminAuth, (req, res) => {
  db.prepare('DELETE FROM announcements WHERE id = ?').run(sanitizeText(req.params.id, 64));
  broadcastAll('store:updated', { reason: 'announcement_deleted' });
  res.json({ ok: true });
});

// Banners CRUD (supports Image/Video + Resizable Height)
app.post('/api/admin/banners', requireAdminAuth, (req, res) => {
  const kicker = sanitizeText(req.body?.kicker, 40) || 'FEATURED';
  const title = sanitizeText(req.body?.title, 80);
  const highlight = sanitizeText(req.body?.highlight, 80);
  const subtitle = sanitizeText(req.body?.subtitle, 240);
  const ctaLabel = sanitizeText(req.body?.cta_label, 30) || 'EXPLORE';
  const ctaTarget = ['catalog', 'channel', 'wallet', 'chat'].includes(req.body?.cta_target)
    ? req.body.cta_target
    : 'catalog';
  const placement = req.body?.placement === 'secondary' ? 'secondary' : 'hero';
  const mediaType = req.body?.media_type === 'video' ? 'video' : 'image';
  const bannerHeight = Math.min(480, Math.max(160, Number(req.body?.banner_height) || 250));
  const imageUrl =
    typeof req.body?.image_url === 'string' && req.body.image_url.trim()
      ? req.body.image_url.trim()
      : '/src/assets/images/hero_toolkit_banner_1796652854962.jpg';

  if (!title || !isSafeUrl(imageUrl, true)) {
    res.status(400).json({ error: 'Banner title and valid media URL are required.' });
    return;
  }

  const id = generateId('ban');
  const maxOrder = (db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM banners').get() as { m: number }).m;
  db.prepare(
    `INSERT INTO banners (id, kicker, title, highlight, subtitle, cta_label, cta_target, image_url, media_type, banner_height, placement, is_active, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
  ).run(id, kicker, title, highlight, subtitle, ctaLabel, ctaTarget, imageUrl, mediaType, bannerHeight, placement, maxOrder + 1);

  broadcastAll('store:updated', { reason: 'banner_created' });
  res.status(201).json({ ok: true });
});

app.patch('/api/admin/banners/:id', requireAdminAuth, (req, res) => {
  const id = sanitizeText(req.params.id, 64);
  if (req.body?.banner_height !== undefined) {
    const h = Math.min(480, Math.max(160, Number(req.body.banner_height) || 250));
    db.prepare('UPDATE banners SET banner_height = ? WHERE id = ?').run(h, id);
  }
  broadcastAll('store:updated', { reason: 'banner_updated' });
  res.json({ ok: true });
});

app.delete('/api/admin/banners/:id', requireAdminAuth, (req, res) => {
  db.prepare('DELETE FROM banners WHERE id = ?').run(sanitizeText(req.params.id, 64));
  broadcastAll('store:updated', { reason: 'banner_deleted' });
  res.json({ ok: true });
});

// Official Channel Posts CRUD
app.post('/api/admin/channel-posts', requireAdminAuth, (req, res) => {
  const title = sanitizeText(req.body?.title, 120);
  const content = sanitizeText(req.body?.content, 1200);
  const tag = sanitizeText(req.body?.tag, 30) || 'VIP UPDATE';
  const linkUrl = typeof req.body?.link_url === 'string' ? req.body.link_url.trim() : '';
  const linkLabel = sanitizeText(req.body?.link_label, 40);
  const isPinned = req.body?.is_pinned ? 1 : 0;

  if (!title || !content || !isSafeUrl(linkUrl, false)) {
    res.status(400).json({ error: 'Post title, content, and valid optional link URL are required.' });
    return;
  }

  const id = generateId('post');
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO channel_posts (id, title, content, tag, link_url, link_label, is_pinned, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, title, content, tag.toUpperCase(), linkUrl, linkLabel, isPinned, now);

  const ntfId = generateId('ntf');
  db.prepare(
    'INSERT INTO notifications (id, user_id, title, body, type, is_read, created_at) VALUES (?, NULL, ?, ?, ?, 0, ?)'
  ).run(ntfId, `Channel Update: ${title}`, content.slice(0, 120), 'release', now);

  broadcastAll('notification:new', {
    id: ntfId,
    user_id: null,
    title: `Channel Update: ${title}`,
    body: content.slice(0, 120),
    type: 'release',
    is_read: false,
    created_at: now,
  });
  broadcastAll('store:updated', { reason: 'channel_post_created' });
  res.status(201).json({ ok: true });
});

app.delete('/api/admin/channel-posts/:id', requireAdminAuth, (req, res) => {
  db.prepare('DELETE FROM channel_posts WHERE id = ?').run(sanitizeText(req.params.id, 64));
  broadcastAll('store:updated', { reason: 'channel_post_deleted' });
  res.json({ ok: true });
});

// Chat Pin & Delete (Admin)
app.patch('/api/admin/chat/:id/pin', requireAdminAuth, (req, res) => {
  const id = sanitizeText(req.params.id, 64);
  const row = db.prepare('SELECT is_pinned FROM chat_messages WHERE id = ?').get(id) as
    | { is_pinned: number }
    | undefined;
  if (!row) {
    res.status(404).json({ error: 'Message not found.' });
    return;
  }
  const nextPin = row.is_pinned ? 0 : 1;
  db.prepare('UPDATE chat_messages SET is_pinned = ? WHERE id = ?').run(nextPin, id);
  broadcastAll('chat:pinned', { id, is_pinned: Boolean(nextPin) });
  res.json({ ok: true, is_pinned: Boolean(nextPin) });
});

app.delete('/api/admin/chat/:id', requireAdminAuth, (req, res) => {
  const id = sanitizeText(req.params.id, 64);
  db.prepare('DELETE FROM chat_messages WHERE id = ?').run(id);
  db.prepare('DELETE FROM chat_hidden_messages WHERE message_id = ?').run(id);
  broadcastAll('chat:deleted', { id });
  res.json({ ok: true });
});

// Site Settings (including Multi-Currency, Wallpaper, Background Audio) & Broadcast
app.put('/api/admin/settings', requireAdminAuth, (req, res) => {
  const allowedKeys = [
    'site_name',
    'site_tagline',
    'currency_symbol',
    'currency_mode',
    'usd_to_pkr_rate',
    'wallpaper_url',
    'audio_url',
    'audio_title',
    'telegram_channel_url',
    'discord_channel_url',
    'whatsapp_channel_url',
    'deposit_instructions',
  ];
  const upsert = db.prepare('INSERT OR REPLACE INTO site_settings (key, value) VALUES (?, ?)');
  for (const key of allowedKeys) {
    if (typeof req.body?.[key] === 'string') {
      const val = req.body[key].trim();
      if ((key.endsWith('_url') || key === 'wallpaper_url' || key === 'audio_url') && val && !isSafeUrl(val, true)) {
        res.status(400).json({ error: `Invalid URL for ${key}.` });
        return;
      }
      upsert.run(key, val.slice(0, 600));
    }
  }
  broadcastAll('store:updated', { reason: 'settings_updated' });
  res.json({ settings: getSiteSettings() });
});

app.post('/api/admin/notifications/broadcast', requireAdminAuth, (req, res) => {
  const title = sanitizeText(req.body?.title, 100);
  const body = sanitizeText(req.body?.body, 300);
  if (!title || !body) {
    res.status(400).json({ error: 'Title and message are required.' });
    return;
  }
  const id = generateId('ntf');
  const now = new Date().toISOString();
  db.prepare(
    'INSERT INTO notifications (id, user_id, title, body, type, is_read, created_at) VALUES (?, NULL, ?, ?, ?, 0, ?)'
  ).run(id, title, body, 'system', now);
  broadcastAll('notification:new', {
    id,
    user_id: null,
    title,
    body,
    type: 'system',
    is_read: false,
    created_at: now,
  });
  res.status(201).json({ ok: true });
});

// ============================================================================
// Firebase Cloud Messaging (FCM) Push Notification Dispatch Routes
// ============================================================================
app.get('/api/push/status', (_req, res) => {
  res.json({
    fcmServerConfigured: isFcmServerConfigured(),
  });
});

app.post('/api/push/deposit-alert', async (req, res) => {
  const authHeader = req.headers.authorization || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const fbUser = bearer ? await verifyFirebaseIdToken(bearer) : null;
  if (!fbUser) {
    res.status(401).json({ error: 'Valid Firebase authentication required.' });
    return;
  }

  const amount = Number(req.body?.amountSubmitted);
  const paymentMethod = sanitizeText(req.body?.paymentMethod, 60);
  const transactionRef = sanitizeText(req.body?.transactionRef, 120);
  const username = sanitizeText(req.body?.username, 40) || fbUser.email.split('@')[0] || 'User';

  if (!Number.isFinite(amount) || amount <= 0 || !paymentMethod || !transactionRef) {
    res.status(400).json({ error: 'Invalid deposit alert payload.' });
    return;
  }

  try {
    const result = await dispatchFcmPush({
      roleFilter: 'admin',
      title: `New Deposit Request: $${amount.toFixed(2)}`,
      body: `@${username} submitted ${paymentMethod} (TID: ${transactionRef}). Tap to verify.`,
      url: '/?tab=admin',
      tag: `deposit-${Date.now()}`,
      type: 'deposit_alert',
      highPriority: true,
    });
    res.json({ ok: true, ...result });
  } catch {
    res.json({ ok: true, dispatched: 0, mode: 'realtime-firestore' });
  }
});

app.post('/api/push/broadcast', async (req, res) => {
  const authHeader = req.headers.authorization || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const fbUser = bearer ? await verifyFirebaseIdToken(bearer) : null;
  if (!fbUser) {
    res.status(401).json({ error: 'Valid Firebase authentication required.' });
    return;
  }

  const adminOk = await isVerifiedAdminUser(fbUser);
  if (!adminOk) {
    res.status(403).json({ error: 'Admin role required to send push broadcasts.' });
    return;
  }

  const title = sanitizeText(req.body?.title, 100);
  const body = sanitizeText(req.body?.body, 300);
  const url = typeof req.body?.url === 'string' && req.body.url.startsWith('/') ? req.body.url : '/';
  const type = req.body?.type === 'release' ? 'release' : 'broadcast';

  if (!title || !body) {
    res.status(400).json({ error: 'Broadcast title and body are required.' });
    return;
  }

  try {
    const result = await dispatchFcmPush({
      title,
      body,
      url,
      tag: `broadcast-${Date.now()}`,
      type,
      highPriority: type === 'release',
    });
    res.json({ ok: true, ...result });
  } catch {
    res.json({ ok: true, dispatched: 0, mode: 'realtime-firestore' });
  }
});

// ============================================================================
// Live Visitor, Active User & Referral Analytics Routes (Zero Firestore Writes)
// ============================================================================
function readBundledFirebaseMeta(): { projectId: string; firestoreDatabaseId: string } {
  try {
    const raw = fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf8');
    const parsed = JSON.parse(raw) as { projectId?: string; firestoreDatabaseId?: string };
    return {
      projectId: String(parsed.projectId || '').trim(),
      firestoreDatabaseId: String(parsed.firestoreDatabaseId || '(default)').trim() || '(default)',
    };
  } catch {
    return { projectId: '', firestoreDatabaseId: '(default)' };
  }
}

async function verifyAdminWithBearerFallback(
  fbUser: NonNullable<Awaited<ReturnType<typeof verifyFirebaseIdToken>>>,
  bearer: string
): Promise<boolean> {
  if (await isVerifiedAdminUser(fbUser)) return true;
  if (!fbUser.emailVerified) return false;
  const cfg = readBundledFirebaseMeta();
  if (!cfg.projectId) return false;
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      cfg.projectId
    )}/databases/${encodeURIComponent(
      cfg.firestoreDatabaseId
    )}/documents/admins/${encodeURIComponent(fbUser.uid)}`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${bearer}` },
    });
    return res.ok;
  } catch {
    return false;
  }
}

function mapSourceToken(token: string): { sourceKey: string; sourceLabel: string } | null {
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

function classifyReferralSource(params: {
  rawReferrer: string;
  rawRef: string;
  rawUtmSource: string;
  requestHost: string;
}): { sourceKey: string; sourceLabel: string; sampleUrl: string } {
  const explicit = params.rawRef || params.rawUtmSource;
  if (explicit) {
    const mapped = mapSourceToken(explicit);
    if (mapped) {
      return {
        ...mapped,
        sampleUrl: params.rawReferrer && isSafeUrl(params.rawReferrer, false)
          ? params.rawReferrer.slice(0, 240)
          : '',
      };
    }
  }

  const refUrlStr = params.rawReferrer.trim();
  if (refUrlStr && isSafeUrl(refUrlStr, false)) {
    try {
      const parsed = new URL(refUrlStr);
      const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
      const reqHostOnly = params.requestHost.split(':')[0].toLowerCase().replace(/^www\./, '');
      if (host && host !== reqHostOnly) {
        if (host.includes('google.')) {
          return { sourceKey: 'google', sourceLabel: 'Google Search', sampleUrl: refUrlStr.slice(0, 240) };
        }
        if (host === 't.me' || host.endsWith('telegram.org')) {
          return { sourceKey: 'telegram', sourceLabel: 'Telegram', sampleUrl: refUrlStr.slice(0, 240) };
        }
        if (host === 'wa.me' || host.endsWith('whatsapp.com')) {
          return { sourceKey: 'whatsapp', sourceLabel: 'WhatsApp', sampleUrl: refUrlStr.slice(0, 240) };
        }
        if (host.endsWith('facebook.com') || host === 'fb.com') {
          return { sourceKey: 'facebook', sourceLabel: 'Facebook', sampleUrl: refUrlStr.slice(0, 240) };
        }
        if (host.endsWith('instagram.com')) {
          return { sourceKey: 'instagram', sourceLabel: 'Instagram', sampleUrl: refUrlStr.slice(0, 240) };
        }
        if (host.endsWith('youtube.com') || host === 'youtu.be') {
          return { sourceKey: 'youtube', sourceLabel: 'YouTube', sampleUrl: refUrlStr.slice(0, 240) };
        }
        if (host.endsWith('discord.com') || host === 'discord.gg') {
          return { sourceKey: 'discord', sourceLabel: 'Discord', sampleUrl: refUrlStr.slice(0, 240) };
        }
        if (host.endsWith('tiktok.com')) {
          return { sourceKey: 'tiktok', sourceLabel: 'TikTok', sampleUrl: refUrlStr.slice(0, 240) };
        }
        if (host === 't.co' || host.endsWith('twitter.com') || host === 'x.com') {
          return { sourceKey: 'x-twitter', sourceLabel: 'X / Twitter', sampleUrl: refUrlStr.slice(0, 240) };
        }
        if (host.endsWith('bing.com')) {
          return { sourceKey: 'bing', sourceLabel: 'Bing Search', sampleUrl: refUrlStr.slice(0, 240) };
        }
        return {
          sourceKey: host.slice(0, 80),
          sourceLabel: host.slice(0, 80),
          sampleUrl: refUrlStr.slice(0, 240),
        };
      }
    } catch {
      // Fall back to direct
    }
  }

  return { sourceKey: 'direct', sourceLabel: 'Direct / Bookmark', sampleUrl: '' };
}

app.post('/api/analytics/visit', (req, res) => {
  const rawVisitorId = typeof req.body?.visitorId === 'string' ? req.body.visitorId.trim() : '';
  const visitorId = /^[a-zA-Z0-9_-]{4,80}$/.test(rawVisitorId)
    ? rawVisitorId
    : `vis_${crypto.randomBytes(8).toString('hex')}`;
  const rawReferrer = typeof req.body?.referrer === 'string' ? req.body.referrer.trim().slice(0, 300) : '';
  const rawRef = sanitizeText(req.body?.ref, 60);
  const rawUtmSource = sanitizeText(req.body?.utmSource, 60);
  const requestHost = String(req.headers.host || '');

  const classified = classifyReferralSource({
    rawReferrer,
    rawRef,
    rawUtmSource,
    requestHost,
  });

  const now = new Date().toISOString();

  const existingVisitor = db
    .prepare('SELECT visitor_id FROM analytics_visitors WHERE visitor_id = ?')
    .get(visitorId) as { visitor_id: string } | undefined;

  if (!existingVisitor) {
    db.prepare(
      `INSERT INTO analytics_visitors (
        visitor_id, first_referrer_source, first_referrer_url,
        last_referrer_source, last_referrer_url, visit_count, first_seen_at, last_seen_at
      ) VALUES (?, ?, ?, ?, ?, 1, ?, ?)`
    ).run(
      visitorId,
      classified.sourceLabel,
      classified.sampleUrl,
      classified.sourceLabel,
      classified.sampleUrl,
      now,
      now
    );
  } else {
    db.prepare(
      `UPDATE analytics_visitors
       SET last_referrer_source = ?, last_referrer_url = ?, visit_count = visit_count + 1, last_seen_at = ?
       WHERE visitor_id = ?`
    ).run(classified.sourceLabel, classified.sampleUrl, now, visitorId);
  }

  const seenSource = db
    .prepare('SELECT 1 as ok FROM analytics_visitor_sources WHERE visitor_id = ? AND source_key = ?')
    .get(visitorId, classified.sourceKey) as { ok: number } | undefined;

  if (!seenSource) {
    db.prepare('INSERT INTO analytics_visitor_sources (visitor_id, source_key) VALUES (?, ?)').run(
      visitorId,
      classified.sourceKey
    );
  }

  const existingRef = db
    .prepare('SELECT source_key, sample_url FROM analytics_referrals WHERE source_key = ?')
    .get(classified.sourceKey) as { source_key: string; sample_url: string } | undefined;

  if (!existingRef) {
    db.prepare(
      `INSERT INTO analytics_referrals (source_key, source_label, sample_url, visit_count, unique_visitors, last_visit_at)
       VALUES (?, ?, ?, 1, 1, ?)`
    ).run(classified.sourceKey, classified.sourceLabel, classified.sampleUrl, now);
  } else {
    const nextSample = classified.sampleUrl || existingRef.sample_url || '';
    db.prepare(
      `UPDATE analytics_referrals
       SET visit_count = visit_count + 1,
           unique_visitors = unique_visitors + ?,
           sample_url = ?,
           last_visit_at = ?
       WHERE source_key = ?`
    ).run(seenSource ? 0 : 1, nextSample, now, classified.sourceKey);
  }

  const totalVisitors = (
    db.prepare('SELECT COUNT(*) as c FROM analytics_visitors').get() as { c: number }
  ).c;

  res.json({
    ok: true,
    visitorId,
    totalVisitors,
    activeUsers: getLiveOnlineCount(),
  });
});

app.get('/api/analytics/summary', async (req, res) => {
  const authHeader = req.headers.authorization || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const fbUser = bearer ? await verifyFirebaseIdToken(bearer) : null;
  if (!fbUser) {
    res.status(401).json({ error: 'Valid Firebase authentication required.' });
    return;
  }

  const adminOk = await verifyAdminWithBearerFallback(fbUser, bearer);
  if (!adminOk) {
    res.status(403).json({ error: 'Admin role required to view analytics.' });
    return;
  }

  const totalVisitors = (
    db.prepare('SELECT COUNT(*) as c FROM analytics_visitors').get() as { c: number }
  ).c;
  const totalVisits = (
    db.prepare('SELECT COALESCE(SUM(visit_count), 0) as s FROM analytics_visitors').get() as {
      s: number;
    }
  ).s;
  const todayStart = new Date();
  todayStart.setUTCHours(0, 0, 0, 0);
  const todayVisitors = (
    db
      .prepare('SELECT COUNT(*) as c FROM analytics_visitors WHERE last_seen_at >= ?')
      .get(todayStart.toISOString()) as { c: number }
  ).c;

  const referrals = db
    .prepare(
      `SELECT source_key, source_label, sample_url, visit_count, unique_visitors, last_visit_at
       FROM analytics_referrals
       ORDER BY unique_visitors DESC, visit_count DESC
       LIMIT 50`
    )
    .all() as {
    source_key: string;
    source_label: string;
    sample_url: string;
    visit_count: number;
    unique_visitors: number;
    last_visit_at: string;
  }[];

  res.json({
    totalVisitors,
    totalVisits,
    todayVisitors,
    activeUsers: getLiveOnlineCount(),
    referrals,
    updatedAt: new Date().toISOString(),
  });
});

// ============================================================================
// Secure Manual Deposit Verification & Anti-Fraud Endpoints
// ============================================================================
const ALLOWED_RECEIPT_EXT_RE = /\.(jpe?g|png)$/i;

// Purge any legacy cross-user ip:/dev: cooldown entries so shared networks/devices never block other accounts
try {
  db.prepare("DELETE FROM deposit_guard WHERE scope_key LIKE 'ip:%' OR scope_key LIKE 'dev:%'").run();
} catch {
  // Ignore if table not initialized yet
}

function getUserCooldownScope(uid: string): string {
  const cleanUid = String(uid || '').trim().slice(0, 128);
  return `user:${cleanUid}`;
}

function clearDepositCooldownForUser(uid: string): boolean {
  const cleanUid = String(uid || '').trim();
  if (!cleanUid) return false;
  const scope = getUserCooldownScope(cleanUid);
  const result = db
    .prepare(
      `INSERT INTO deposit_guard (scope_key, failed_attempts, cooldown_until, last_reason, updated_at)
       VALUES (?, 0, 0, '', ?)
       ON CONFLICT(scope_key) DO UPDATE SET
         failed_attempts = 0,
         cooldown_until = 0,
         last_reason = '',
         updated_at = excluded.updated_at`
    )
    .run(scope, Date.now());
  return Number(result.changes || 0) > 0;
}

function getActiveDepositCooldown(uid: string): {
  cooldownUntil: number;
  expiresAt: number;
  failedAttempts: number;
  attemptsRemaining: number;
  reason: string;
} {
  const now = Date.now();
  const scope = getUserCooldownScope(uid);

  const row = db
    .prepare(
      'SELECT failed_attempts, cooldown_until, last_reason FROM deposit_guard WHERE scope_key = ?'
    )
    .get(scope) as
    | { failed_attempts: number; cooldown_until: number; last_reason: string }
    | undefined;

  if (!row) {
    return {
      cooldownUntil: 0,
      expiresAt: 0,
      failedAttempts: 0,
      attemptsRemaining: DEPOSIT_MAX_FAILED_ATTEMPTS,
      reason: '',
    };
  }

  if (row.cooldown_until > 0 && row.cooldown_until <= now) {
    // Cooldown window elapsed; reset expired counter cleanly
    db.prepare(
      'UPDATE deposit_guard SET failed_attempts = 0, cooldown_until = 0, last_reason = ?, updated_at = ? WHERE scope_key = ?'
    ).run('', now, scope);
    return {
      cooldownUntil: 0,
      expiresAt: 0,
      failedAttempts: 0,
      attemptsRemaining: DEPOSIT_MAX_FAILED_ATTEMPTS,
      reason: '',
    };
  }

  const activeUntil = row.cooldown_until > now ? row.cooldown_until : 0;
  const attempts = Math.max(0, Number(row.failed_attempts || 0));

  return {
    cooldownUntil: activeUntil,
    expiresAt: activeUntil,
    failedAttempts: attempts,
    attemptsRemaining: Math.max(0, DEPOSIT_MAX_FAILED_ATTEMPTS - attempts),
    reason: activeUntil ? row.last_reason || 'Temporary deposit cooldown is active.' : '',
  };
}

function recordDepositFailedAttempt(
  uid: string,
  reason: string,
  options?: { immediateCooldown?: boolean }
): {
  cooldownUntil: number;
  expiresAt: number;
  failedAttempts: number;
  attemptsRemaining: number;
  reason: string;
} {
  const now = Date.now();
  const scope = getUserCooldownScope(uid);
  const safeReason = reason.slice(0, 220);

  const row = db
    .prepare('SELECT failed_attempts, cooldown_until FROM deposit_guard WHERE scope_key = ?')
    .get(scope) as { failed_attempts: number; cooldown_until: number } | undefined;

  const prevAttempts =
    row && !(row.cooldown_until > 0 && row.cooldown_until <= now)
      ? Math.max(0, Number(row.failed_attempts || 0))
      : 0;
  const nextAttempts = prevAttempts + 1;
  let nextCooldown = row && row.cooldown_until > now ? row.cooldown_until : 0;

  if (options?.immediateCooldown || nextAttempts >= DEPOSIT_MAX_FAILED_ATTEMPTS) {
    nextCooldown = Math.max(nextCooldown, now + DEPOSIT_COOLDOWN_MS);
  }

  const lockReason =
    nextCooldown > now
      ? options?.immediateCooldown && nextAttempts < DEPOSIT_MAX_FAILED_ATTEMPTS
        ? `${safeReason} Temporary 25-minute cooldown applied to your account.`
        : 'Too many invalid deposit attempts (3/3). Please wait 25 minutes before trying again.'
      : safeReason;

  db.prepare(`
    INSERT INTO deposit_guard (scope_key, failed_attempts, cooldown_until, last_reason, updated_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(scope_key) DO UPDATE SET
      failed_attempts = excluded.failed_attempts,
      cooldown_until = excluded.cooldown_until,
      last_reason = excluded.last_reason,
      updated_at = excluded.updated_at
  `).run(scope, nextAttempts, nextCooldown, lockReason, now);

  return {
    cooldownUntil: nextCooldown,
    expiresAt: nextCooldown,
    failedAttempts: nextAttempts,
    attemptsRemaining: Math.max(0, DEPOSIT_MAX_FAILED_ATTEMPTS - nextAttempts),
    reason: lockReason,
  };
}

function recordDepositUsedTid(tid: string, uid: string, depositId: string): void {
  const nowIso = new Date().toISOString();
  if (tid) {
    db.prepare(
      'INSERT OR IGNORE INTO deposit_used_tids (tid, user_id, deposit_id, created_at) VALUES (?, ?, ?, ?)'
    ).run(tid, uid, depositId.slice(0, 120), nowIso);
  }
  // Valid submission clears any stale failed-attempt counter / cooldown for this specific user
  clearDepositCooldownForUser(uid);
}

async function requireFirebaseUser(req: Request, res: Response) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Please sign in with your Google email first.' });
    return null;
  }
  const token = header.slice(7).trim();
  const verified = await verifyFirebaseIdToken(token);
  if (!verified) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return null;
  }
  return verified;
}

app.get('/api/deposits/cooldown', async (req, res) => {
  const fbUser = await requireFirebaseUser(req, res);
  if (!fbUser) return;
  const state = getActiveDepositCooldown(fbUser.uid);
  res.setHeader('Cache-Control', 'no-store');
  res.json({ ...state, userId: fbUser.uid, serverNow: Date.now() });
});

app.post('/api/deposits/verify-receipt', async (req, res) => {
  const fbUser = await requireFirebaseUser(req, res);
  if (!fbUser) return;

  const active = getActiveDepositCooldown(fbUser.uid);
  if (active.expiresAt > Date.now()) {
    res.status(429).json({
      ok: false,
      aiStatus: 'UNVERIFIED',
      reason: active.reason || 'Deposit cooldown is active. Please wait before trying again.',
      cooldownUntil: active.expiresAt,
      expiresAt: active.expiresAt,
      failedAttempts: active.failedAttempts,
      attemptsRemaining: 0,
      cooldownReason: active.reason,
    });
    return;
  }

  const body = (req.body || {}) as {
    tid?: unknown;
    amountPkr?: unknown;
    senderName?: unknown;
    senderMobile?: unknown;
    paymentMethod?: unknown;
    receiptBase64?: unknown;
    fileName?: unknown;
    fileMime?: unknown;
  };

  const tid = String(body.tid ?? '').trim();
  const amountPkr = Number(body.amountPkr);
  const senderName = String(body.senderName ?? '').trim();
  const senderMobile = String(body.senderMobile ?? '').trim();
  const paymentMethod = String(body.paymentMethod ?? '').trim();
  const fileName = String(body.fileName ?? '').trim();
  const fileMime = String(body.fileMime ?? '').trim().toLowerCase();
  const rawBase64 = String(body.receiptBase64 ?? '').trim();

  const fieldError = validateReceiptFields({
    tid,
    amountPkr,
    senderName,
    senderMobile,
    paymentMethod,
  });
  if (fieldError) {
    writeDepositAuditLog({
      userId: fbUser.uid,
      username: senderName || fbUser.email.split('@')[0] || 'User',
      userEmail: fbUser.email,
      tid,
      amountPkr: Number.isFinite(amountPkr) ? amountPkr : 0,
      amountUsd: 0,
      paymentMethod,
      detectedProvider: '',
      scannedDateIso: '',
      expectedDatePkt: getTodayPktIso(),
      scannedTid: '',
      scannedAmountPkr: 0,
      scannedSenderRaw: '',
      senderMobile,
      senderName,
      dateMatch: 0,
      tidMatch: 0,
      tidUnique: 1,
      senderMatchStatus: 'NOT_VISIBLE',
      amountMatch: 0,
      aiStatus: 'UNVERIFIED',
      decision: 'BLOCKED_INVALID',
      reason: fieldError,
      actorEmail: fbUser.email,
    });
    const updated = recordDepositFailedAttempt(fbUser.uid, fieldError);
    res.status(400).json({
      ok: false,
      aiStatus: 'UNVERIFIED',
      ...updated,
      cooldownReason: updated.reason,
    });
    return;
  }

  if (!ALLOWED_RECEIPT_EXT_RE.test(fileName) || !['image/jpeg', 'image/jpg', 'image/png'].includes(fileMime)) {
    const msg = 'Only JPG, JPEG, and PNG payment receipt images are accepted.';
    const updated = recordDepositFailedAttempt(fbUser.uid, msg);
    res.status(400).json({
      ok: false,
      aiStatus: 'UNVERIFIED',
      ...updated,
      cooldownReason: updated.reason,
    });
    return;
  }

  const strippedBase64 = rawBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
  if (!strippedBase64) {
    const msg = 'Payment receipt image is required.';
    const updated = recordDepositFailedAttempt(fbUser.uid, msg);
    res.status(400).json({
      ok: false,
      aiStatus: 'UNVERIFIED',
      ...updated,
      cooldownReason: updated.reason,
    });
    return;
  }

  const buffer = Buffer.from(strippedBase64, 'base64');
  if (buffer.length < RECEIPT_MIN_BYTES) {
    const msg = `Receipt image is too small (${Math.round(buffer.length / 1024)} KB). Minimum allowed size is 100 KB.`;
    const updated = recordDepositFailedAttempt(fbUser.uid, msg);
    res.status(400).json({ ok: false, aiStatus: 'UNVERIFIED', ...updated, cooldownReason: updated.reason });
    return;
  }
  if (buffer.length > RECEIPT_MAX_BYTES) {
    const msg = `Receipt image is too large (${(buffer.length / (1024 * 1024)).toFixed(1)} MB). Maximum allowed size is 5 MB.`;
    const updated = recordDepositFailedAttempt(fbUser.uid, msg);
    res.status(400).json({ ok: false, aiStatus: 'UNVERIFIED', ...updated, cooldownReason: updated.reason });
    return;
  }

  const magicMime = detectImageMagicMime(buffer);
  if (!magicMime) {
    const msg = 'Invalid image file signature. Upload a real, uncorrupted JPG or PNG receipt screenshot.';
    const updated = recordDepositFailedAttempt(fbUser.uid, msg);
    res.status(400).json({ ok: false, aiStatus: 'UNVERIFIED', ...updated, cooldownReason: updated.reason });
    return;
  }

  // Enforce global TID uniqueness across ALL statuses (approved, auto_approved, pending, rejected, refunded)
  const existingUsed = db
    .prepare('SELECT tid, status FROM deposit_used_tids WHERE tid = ?')
    .get(tid) as { tid: string; status?: string } | undefined;
  const existingLegacy = db
    .prepare('SELECT id, status FROM deposit_requests WHERE transaction_ref = ? LIMIT 1')
    .get(tid) as { id: string; status?: string } | undefined;
  if (existingUsed || existingLegacy) {
    const priorStatus = existingUsed?.status || existingLegacy?.status || 'used';
    const msg = `Duplicate TID blocked: Transaction ID "${tid}" was already used (${priorStatus}).`;
    writeDepositAuditLog({
      userId: fbUser.uid,
      username: senderName || fbUser.email.split('@')[0] || 'User',
      userEmail: fbUser.email,
      tid,
      amountPkr: Number.isFinite(amountPkr) ? amountPkr : 0,
      amountUsd: 0,
      paymentMethod,
      detectedProvider: '',
      scannedDateIso: '',
      expectedDatePkt: getTodayPktIso(),
      scannedTid: '',
      scannedAmountPkr: 0,
      scannedSenderRaw: '',
      senderMobile,
      senderName,
      dateMatch: 0,
      tidMatch: 0,
      tidUnique: 0,
      senderMatchStatus: 'NOT_VISIBLE',
      amountMatch: 0,
      aiStatus: 'MISMATCH',
      decision: 'BLOCKED_DUPLICATE',
      reason: msg,
      actorEmail: fbUser.email,
    });
    const updated = recordDepositFailedAttempt(fbUser.uid, msg, { immediateCooldown: false });
    res.status(409).json({
      ok: false,
      autoApproveEligible: false,
      flaggedForManualReview: false,
      aiStatus: 'MISMATCH',
      isGenuineReceipt: false,
      isReadable: false,
      detectedProvider: '',
      scannedTid: '',
      scannedAmountPkr: 0,
      scannedDateIso: '',
      scannedDateRaw: '',
      expectedDatePkt: getTodayPktIso(),
      scannedSenderRaw: '',
      confidence: 'high',
      dateMatches: false,
      tidMatches: false,
      tidUnique: false,
      senderMatchStatus: 'NOT_VISIBLE',
      amountMatches: false,
      mismatchReasons: [msg],
      ...updated,
      cooldownReason: updated.reason,
    });
    return;
  }

  try {
    const expectedDatePkt = getTodayPktIso();
    const scanResult = await scanReceiptWithGeminiVision({
      imageBase64: strippedBase64,
      mimeType: magicMime,
      expectedTid: tid,
      expectedAmountPkr: amountPkr,
      expectedSenderMobile: senderMobile,
      paymentMethod,
      expectedDatePkt,
    });

    const auditId = `aud_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const autoApproveEnabled = isAutoApproveEnabled();
    const effectiveEligible = scanResult.ok && scanResult.autoApproveEligible && autoApproveEnabled;

    if (!scanResult.ok) {
      writeDepositAuditLog({
        id: auditId,
        userId: fbUser.uid,
        username: String(body.senderName ?? fbUser.email.split('@')[0] ?? '').slice(0, 40),
        userEmail: fbUser.email,
        tid,
        amountPkr,
        amountUsd: 0,
        paymentMethod,
        detectedProvider: scanResult.detectedProvider,
        scannedDateIso: scanResult.scannedDateIso,
        expectedDatePkt,
        scannedTid: scanResult.scannedTid,
        scannedAmountPkr: scanResult.scannedAmountPkr,
        scannedSenderRaw: scanResult.scannedSenderRaw,
        senderMobile,
        senderName,
        dateMatch: scanResult.dateMatches ? 1 : 0,
        tidMatch: scanResult.tidMatches ? 1 : 0,
        tidUnique: 1,
        senderMatchStatus: scanResult.senderMatchStatus,
        amountMatch: scanResult.amountMatches ? 1 : 0,
        aiStatus: scanResult.aiStatus,
        decision: 'BLOCKED_INVALID',
        reason: scanResult.reason,
        actorEmail: fbUser.email,
      });
      const updated = recordDepositFailedAttempt(fbUser.uid, scanResult.reason);
      res.status(400).json({
        ...scanResult,
        auditId,
        ...updated,
        cooldownReason: updated.reason,
      });
      return;
    }

    const decisionReason = !scanResult.autoApproveEligible
      ? scanResult.reason
      : !autoApproveEnabled
      ? 'All receipt checks passed, but Auto-Approve is currently PAUSED by Admin kill switch. Queued for manual review.'
      : scanResult.reason;

    writeDepositAuditLog({
      id: auditId,
      userId: fbUser.uid,
      username: senderName.slice(0, 40),
      userEmail: fbUser.email,
      tid,
      amountPkr,
      amountUsd: 0,
      paymentMethod,
      detectedProvider: scanResult.detectedProvider,
      scannedDateIso: scanResult.scannedDateIso,
      expectedDatePkt,
      scannedTid: scanResult.scannedTid,
      scannedAmountPkr: scanResult.scannedAmountPkr,
      scannedSenderRaw: scanResult.scannedSenderRaw,
      senderMobile,
      senderName,
      dateMatch: scanResult.dateMatches ? 1 : 0,
      tidMatch: scanResult.tidMatches ? 1 : 0,
      tidUnique: 1,
      senderMatchStatus: scanResult.senderMatchStatus,
      amountMatch: scanResult.amountMatches ? 1 : 0,
      aiStatus: scanResult.aiStatus,
      decision: effectiveEligible ? 'AUTO_ELIGIBLE_QUEUED' : 'FLAGGED_MANUAL',
      reason: decisionReason,
      actorEmail: 'ai-scanner',
    });

    const verificationToken = signVerificationToken({
      uid: fbUser.uid,
      tid,
      amountPkr: Math.round(amountPkr),
      aiStatus: scanResult.aiStatus,
      autoApproveEligible: effectiveEligible,
      auditId,
      issuedAt: Date.now(),
    });

    res.status(200).json({
      ...scanResult,
      autoApproveEligible: effectiveEligible,
      flaggedForManualReview: !effectiveEligible,
      autoApproveEnabled,
      reason: decisionReason,
      auditId,
      verificationToken,
    });
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'ReceiptScanTimeoutError';
    console.error('[deposit verify-receipt] AI scan error:', err);
    res.status(isTimeout ? 504 : 503).json({
      ok: false,
      aiStatus: 'UNVERIFIED',
      fallbackPendingAllowed: true,
      error: isTimeout
        ? 'AI receipt scanner timed out.'
        : 'Automated receipt scanner is temporarily unavailable.',
      reason: isTimeout
        ? 'AI receipt scanner timed out. Your receipt can still be submitted as Pending for manual Admin review.'
        : 'Automated receipt scanner is temporarily unavailable. Your receipt can still be submitted as Pending for manual Admin review.',
    });
  }
});

app.post('/api/deposits/record-pending', async (req, res) => {
  const fbUser = await requireFirebaseUser(req, res);
  if (!fbUser) return;

  const body = (req.body || {}) as {
    verificationToken?: unknown;
    tid?: unknown;
    depositId?: unknown;
    amountUsd?: unknown;
    paymentMethod?: unknown;
  };
  const verificationToken = String(body.verificationToken ?? '').trim();
  const tid = String(body.tid ?? '').trim();
  const depositId = String(body.depositId ?? '').trim();
  const amountUsd = Number(body.amountUsd ?? 0);
  const paymentMethod = String(body.paymentMethod ?? '').trim();

  const verifiedPayload = verifyVerificationToken(verificationToken);
  if (
    !verifiedPayload ||
    verifiedPayload.uid !== fbUser.uid ||
    verifiedPayload.tid !== tid ||
    Date.now() - verifiedPayload.issuedAt > 10 * 60 * 1000
  ) {
    res.status(403).json({ error: 'Invalid or expired receipt verification token.' });
    return;
  }

  const existing = db
    .prepare('SELECT tid FROM deposit_used_tids WHERE tid = ?')
    .get(tid) as { tid: string } | undefined;
  if (existing) {
    res.status(409).json({ error: 'This Transaction ID (TID) is already registered.' });
    return;
  }

  // Permanently lock the TID globally and clear this user's failed attempt/cooldown state
  recordDepositUsedTid(tid, fbUser.uid, depositId);

  // Attach deposit_id & USD amount to the matching audit log entry
  if (verifiedPayload.auditId) {
    db.prepare(
      'UPDATE deposit_audit_logs SET deposit_id = ?, amount_usd = ? WHERE id = ?'
    ).run(depositId.slice(0, 120), Number.isFinite(amountUsd) ? amountUsd : 0, verifiedPayload.auditId);
  }

  // If ALL checks passed AND Admin kill-switch is ON AND server service account is available,
  // execute atomic Firestore auto-approval immediately right here!
  let autoApprovedOnServer = false;
  if (
    verifiedPayload.autoApproveEligible &&
    isAutoApproveEnabled() &&
    isFcmServerConfigured() &&
    depositId &&
    Number.isFinite(amountUsd) &&
    amountUsd > 0
  ) {
    try {
      const autoRes = await autoApproveDepositInFirestoreServer({
        depositId,
        userId: fbUser.uid,
        amountApprovedUsd: amountUsd,
        paymentMethod: paymentMethod || 'Verified Receipt',
        tid,
        adminNote: `AUTO-APPROVED: Date, TID, Sender & Amount matched (PKT ${getTodayPktIso()}).`,
      });
      if (autoRes.applied) {
        autoApprovedOnServer = true;
        db.prepare('UPDATE deposit_used_tids SET status = ? WHERE tid = ?').run('auto_approved', tid);
        clearDepositCooldownForUser(fbUser.uid);
        if (verifiedPayload.auditId) {
          db.prepare(
            'UPDATE deposit_audit_logs SET decision = ?, actor_email = ?, reason = ? WHERE id = ?'
          ).run(
            'AUTO_APPROVED',
            'auto-pipeline',
            `Auto-approved & credited $${amountUsd.toFixed(2)} automatically after all receipt checks passed.`,
            verifiedPayload.auditId
          );
        }
      }
    } catch (autoErr) {
      console.error('[deposit record-pending] auto-approve error:', autoErr);
    }
  }

  res.status(200).json({
    ok: true,
    cooldownUntil: 0,
    expiresAt: 0,
    autoApprovedOnServer,
    autoApproveEligible: verifiedPayload.autoApproveEligible && isAutoApproveEnabled(),
    reason: autoApprovedOnServer
      ? 'All checks passed! Your deposit was Auto-Approved and credited to your wallet.'
      : 'Deposit submitted to the verification pipeline.',
  });
});

// ============================================================================
// Admin Auto-Approval Pipeline, Audit Logs & Emergency Override Endpoints
// ============================================================================
function isAutoApproveEnabled(): boolean {
  const row = db
    .prepare('SELECT value FROM deposit_pipeline_config WHERE key = ?')
    .get('auto_approve_enabled') as { value: string } | undefined;
  return row ? row.value === '1' : true; // Enabled by default with emergency kill-switch
}

function setAutoApproveEnabled(enabled: boolean, adminEmail: string): void {
  const nowIso = new Date().toISOString();
  db.prepare(`
    INSERT INTO deposit_pipeline_config (key, value, updated_at, updated_by)
    VALUES ('auto_approve_enabled', ?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET
      value = excluded.value,
      updated_at = excluded.updated_at,
      updated_by = excluded.updated_by
  `).run(enabled ? '1' : '0', nowIso, adminEmail.slice(0, 120));
}

function writeDepositAuditLog(entry: {
  id?: string;
  depositId?: string;
  userId: string;
  username: string;
  userEmail: string;
  tid: string;
  amountPkr: number;
  amountUsd: number;
  paymentMethod: string;
  detectedProvider: string;
  scannedDateIso: string;
  expectedDatePkt: string;
  scannedTid: string;
  scannedAmountPkr: number;
  scannedSenderRaw: string;
  senderMobile: string;
  senderName: string;
  dateMatch: number;
  tidMatch: number;
  tidUnique: number;
  senderMatchStatus: string;
  amountMatch: number;
  aiStatus: string;
  decision: string;
  reason: string;
  actorEmail: string;
}): string {
  const id = entry.id || `aud_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  db.prepare(`
    INSERT OR REPLACE INTO deposit_audit_logs (
      id, deposit_id, user_id, username, user_email, tid, amount_pkr, amount_usd,
      payment_method, detected_provider, scanned_date_iso, expected_date_pkt,
      scanned_tid, scanned_amount_pkr, scanned_sender_raw, sender_mobile, sender_name,
      date_match, tid_match, tid_unique, sender_match_status, amount_match,
      ai_status, decision, reason, actor_email, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    (entry.depositId || '').slice(0, 120),
    entry.userId.slice(0, 120),
    entry.username.slice(0, 60),
    entry.userEmail.slice(0, 120),
    entry.tid.slice(0, 40),
    Number.isFinite(entry.amountPkr) ? entry.amountPkr : 0,
    Number.isFinite(entry.amountUsd) ? entry.amountUsd : 0,
    entry.paymentMethod.slice(0, 60),
    entry.detectedProvider.slice(0, 40),
    entry.scannedDateIso.slice(0, 20),
    entry.expectedDatePkt.slice(0, 20),
    entry.scannedTid.slice(0, 30),
    Number.isFinite(entry.scannedAmountPkr) ? entry.scannedAmountPkr : 0,
    entry.scannedSenderRaw.slice(0, 60),
    entry.senderMobile.slice(0, 20),
    entry.senderName.slice(0, 60),
    entry.dateMatch ? 1 : 0,
    entry.tidMatch ? 1 : 0,
    entry.tidUnique ? 1 : 0,
    entry.senderMatchStatus.slice(0, 20),
    entry.amountMatch ? 1 : 0,
    entry.aiStatus.slice(0, 20),
    entry.decision.slice(0, 30),
    entry.reason.slice(0, 400),
    entry.actorEmail.slice(0, 120),
    new Date().toISOString()
  );
  return id;
}

async function requireFirebaseAdmin(req: Request, res: Response) {
  const fbUser = await requireFirebaseUser(req, res);
  if (!fbUser) return null;
  const isAdmin = await isVerifiedAdminUser(fbUser);
  if (!isAdmin) {
    res.status(403).json({ error: 'Admin access required.' });
    return null;
  }
  return fbUser;
}

app.get('/api/deposits/admin/pipeline', async (req, res) => {
  const adminUser = await requireFirebaseAdmin(req, res);
  if (!adminUser) return;

  const auditLogs = db
    .prepare('SELECT * FROM deposit_audit_logs ORDER BY created_at DESC LIMIT 120')
    .all() as Record<string, unknown>[];

  const eligibleRows = db
    .prepare(
      "SELECT deposit_id, tid, user_id, amount_usd, payment_method, expected_date_pkt, reason FROM deposit_audit_logs WHERE decision = 'AUTO_ELIGIBLE_QUEUED' AND deposit_id != ''"
    )
    .all() as {
    deposit_id: string;
    tid: string;
    user_id: string;
    amount_usd: number;
    payment_method: string;
    expected_date_pkt: string;
    reason: string;
  }[];

  const usedTidsCount = (
    db.prepare('SELECT COUNT(*) as c FROM deposit_used_tids').get() as { c: number }
  ).c;

  const countByDecision = (decision: string) =>
    (
      db
        .prepare('SELECT COUNT(*) as c FROM deposit_audit_logs WHERE decision = ?')
        .get(decision) as { c: number }
    ).c;

  const nowMs = Date.now();
  const activeCooldownRows = db
    .prepare(
      "SELECT scope_key, failed_attempts, cooldown_until, last_reason FROM deposit_guard WHERE scope_key LIKE 'user:%' AND cooldown_until > ? ORDER BY cooldown_until DESC"
    )
    .all(nowMs) as {
    scope_key: string;
    failed_attempts: number;
    cooldown_until: number;
    last_reason: string;
  }[];

  const lookupUserStmt = db.prepare(
    'SELECT username, user_email FROM deposit_audit_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 1'
  );
  const activeCooldowns = activeCooldownRows.map((row) => {
    const userId = row.scope_key.slice(5);
    const info = lookupUserStmt.get(userId) as
      | { username?: string; user_email?: string }
      | undefined;
    return {
      userId,
      username: info?.username || '',
      userEmail: info?.user_email || '',
      failedAttempts: row.failed_attempts,
      expiresAt: row.cooldown_until,
      reason: row.last_reason || 'Temporary cooldown active.',
    };
  });

  res.setHeader('Cache-Control', 'no-store');
  res.json({
    autoApproveEnabled: isAutoApproveEnabled(),
    serverAutoCreditReady: isFcmServerConfigured(),
    todayPkt: getTodayPktIso(),
    eligibleDeposits: eligibleRows,
    auditLogs,
    activeCooldowns,
    usedTidsCount,
    serverNow: nowMs,
    stats: {
      autoApproved: countByDecision('AUTO_APPROVED'),
      flaggedManual: countByDecision('FLAGGED_MANUAL'),
      blockedDuplicates: countByDecision('BLOCKED_DUPLICATE'),
      blockedInvalid: countByDecision('BLOCKED_INVALID'),
      adminOverrides:
        countByDecision('ADMIN_APPROVED') +
        countByDecision('ADMIN_REJECTED') +
        countByDecision('ADMIN_REFUNDED'),
    },
  });
});

app.post('/api/deposits/admin/auto-approve-toggle', async (req, res) => {
  const adminUser = await requireFirebaseAdmin(req, res);
  if (!adminUser) return;

  const enabled = Boolean((req.body as { enabled?: unknown } | undefined)?.enabled);
  setAutoApproveEnabled(enabled, adminUser.email);

  writeDepositAuditLog({
    userId: adminUser.uid,
    username: adminUser.email.split('@')[0] || 'Admin',
    userEmail: adminUser.email,
    tid: '',
    amountPkr: 0,
    amountUsd: 0,
    paymentMethod: 'SYSTEM',
    detectedProvider: 'SYSTEM',
    scannedDateIso: '',
    expectedDatePkt: getTodayPktIso(),
    scannedTid: '',
    scannedAmountPkr: 0,
    scannedSenderRaw: '',
    senderMobile: '',
    senderName: '',
    dateMatch: 0,
    tidMatch: 0,
    tidUnique: 1,
    senderMatchStatus: 'NOT_VISIBLE',
    amountMatch: 0,
    aiStatus: 'VERIFIED',
    decision: enabled ? 'ADMIN_APPROVED' : 'ADMIN_REJECTED',
    reason: enabled
      ? `Emergency Kill-Switch OFF: Auto-Approve Pipeline RESUMED by ${adminUser.email}.`
      : `Emergency Kill-Switch ON: Auto-Approve Pipeline PAUSED by ${adminUser.email}. All incoming deposits require manual review.`,
    actorEmail: adminUser.email,
  });

  res.json({ ok: true, autoApproveEnabled: enabled });
});

app.post('/api/deposits/admin/record-action', async (req, res) => {
  const adminUser = await requireFirebaseAdmin(req, res);
  if (!adminUser) return;

  const body = (req.body || {}) as {
    depositId?: unknown;
    userId?: unknown;
    username?: unknown;
    userEmail?: unknown;
    tid?: unknown;
    amountUsd?: unknown;
    amountPkr?: unknown;
    paymentMethod?: unknown;
    decision?: unknown;
    reason?: unknown;
  };

  const depositId = String(body.depositId ?? '').trim();
  const tid = String(body.tid ?? '').trim();
  const decision = String(body.decision ?? '').trim();
  const allowedDecisions = new Set([
    'AUTO_APPROVED',
    'ADMIN_APPROVED',
    'ADMIN_REJECTED',
    'ADMIN_REFUNDED',
  ]);
  if (!allowedDecisions.has(decision)) {
    res.status(400).json({ error: 'Invalid audit decision.' });
    return;
  }

  const tidStatusMap: Record<string, string> = {
    AUTO_APPROVED: 'auto_approved',
    ADMIN_APPROVED: 'approved',
    ADMIN_REJECTED: 'rejected',
    ADMIN_REFUNDED: 'refunded',
  };

  // Update deposit_used_tids status so TID remains PERMANENTLY blocked across approved/rejected/refunded!
  if (tid) {
    db.prepare(`
      INSERT INTO deposit_used_tids (tid, user_id, deposit_id, status, created_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(tid) DO UPDATE SET status = excluded.status, deposit_id = excluded.deposit_id
    `).run(
      tid.slice(0, 40),
      String(body.userId ?? '').slice(0, 120),
      depositId.slice(0, 120),
      tidStatusMap[decision] || 'used',
      new Date().toISOString()
    );
  }

  // Immediately clear this specific user's cooldown when a deposit is Auto-Approved or Admin-Approved/Rejected
  const targetUserId = String(body.userId ?? '').trim();
  if (
    targetUserId &&
    ['AUTO_APPROVED', 'ADMIN_APPROVED', 'ADMIN_REJECTED'].includes(decision)
  ) {
    clearDepositCooldownForUser(targetUserId);
  }

  // If transitioning a queued auto-eligible record to AUTO_APPROVED, update that row in place so pipeline won't re-run it
  if (decision === 'AUTO_APPROVED' && depositId) {
    const existingQueued = db
      .prepare(
        "SELECT id FROM deposit_audit_logs WHERE deposit_id = ? AND decision = 'AUTO_ELIGIBLE_QUEUED' LIMIT 1"
      )
      .get(depositId) as { id: string } | undefined;
    if (existingQueued) {
      db.prepare(
        'UPDATE deposit_audit_logs SET decision = ?, actor_email = ?, reason = ? WHERE id = ?'
      ).run(
        'AUTO_APPROVED',
        adminUser.email.slice(0, 120),
        String(body.reason ?? 'Auto-Approved inside Admin Pipeline (all checks passed).').slice(0, 400),
        existingQueued.id
      );
      res.json({ ok: true, id: existingQueued.id });
      return;
    }
  }

  const id = writeDepositAuditLog({
    depositId,
    userId: targetUserId,
    username: String(body.username ?? ''),
    userEmail: String(body.userEmail ?? ''),
    tid,
    amountPkr: Number(body.amountPkr ?? 0),
    amountUsd: Number(body.amountUsd ?? 0),
    paymentMethod: String(body.paymentMethod ?? ''),
    detectedProvider: String(body.paymentMethod ?? ''),
    scannedDateIso: '',
    expectedDatePkt: getTodayPktIso(),
    scannedTid: tid,
    scannedAmountPkr: Number(body.amountPkr ?? 0),
    scannedSenderRaw: '',
    senderMobile: '',
    senderName: '',
    dateMatch: decision === 'AUTO_APPROVED' ? 1 : 0,
    tidMatch: decision === 'AUTO_APPROVED' ? 1 : 0,
    tidUnique: 1,
    senderMatchStatus: decision === 'AUTO_APPROVED' ? 'MATCHED' : 'NOT_VISIBLE',
    amountMatch: decision === 'AUTO_APPROVED' ? 1 : 0,
    aiStatus: decision === 'AUTO_APPROVED' ? 'VERIFIED' : 'UNVERIFIED',
    decision,
    reason: String(body.reason ?? `${decision} by ${adminUser.email}`).slice(0, 400),
    actorEmail: adminUser.email,
  });

  res.json({ ok: true, id });
});

app.post('/api/deposits/admin/clear-cooldown', async (req, res) => {
  const adminUser = await requireFirebaseAdmin(req, res);
  if (!adminUser) return;

  const body = (req.body || {}) as { userId?: unknown; userEmail?: unknown };
  const rawUserId = String(body.userId ?? '').trim();
  const rawEmail = String(body.userEmail ?? '').trim().toLowerCase();

  let targetUserId = rawUserId;
  if (!targetUserId && rawEmail) {
    const matched = db
      .prepare(
        'SELECT user_id FROM deposit_audit_logs WHERE LOWER(user_email) = ? ORDER BY created_at DESC LIMIT 1'
      )
      .get(rawEmail) as { user_id?: string } | undefined;
    if (matched?.user_id) {
      targetUserId = matched.user_id;
    }
  }

  if (!targetUserId) {
    res.status(400).json({ error: 'Valid userId or known email is required to clear cooldown.' });
    return;
  }

  clearDepositCooldownForUser(targetUserId);

  writeDepositAuditLog({
    userId: targetUserId,
    username: '',
    userEmail: rawEmail,
    tid: '',
    amountPkr: 0,
    amountUsd: 0,
    paymentMethod: 'SYSTEM',
    detectedProvider: 'SYSTEM',
    scannedDateIso: '',
    expectedDatePkt: getTodayPktIso(),
    scannedTid: '',
    scannedAmountPkr: 0,
    scannedSenderRaw: '',
    senderMobile: '',
    senderName: '',
    dateMatch: 0,
    tidMatch: 0,
    tidUnique: 1,
    senderMatchStatus: 'NOT_VISIBLE',
    amountMatch: 0,
    aiStatus: 'VERIFIED',
    decision: 'ADMIN_APPROVED',
    reason: `Cooldown manually cleared for user ${targetUserId} by ${adminUser.email}.`,
    actorEmail: adminUser.email,
  });

  res.json({ ok: true, userId: targetUserId, cleared: true });
});

// ============================================================================
// Dynamic Social Link Preview & Store Logo Meta Endpoints (/api/meta, /api/og/refresh)
// ============================================================================
app.get('/api/meta', async (_req, res) => {
  const meta = await fetchLiveOgMeta();
  res.setHeader('Cache-Control', 'no-store');
  res.json(meta);
});

app.get('/api/brand-image', async (req, res) => {
  const assetId = typeof req.query.id === 'string' ? req.query.id.trim() : '';
  if (!/^[a-zA-Z0-9_-]{3,80}$/.test(assetId)) {
    res.status(400).json({ error: 'Invalid brand image ID.' });
    return;
  }
  const media = await fetchBrandMediaImageById(assetId);
  if (!media) {
    res.status(404).json({ error: 'Brand image not found.' });
    return;
  }
  res.setHeader('Content-Type', media.contentType);
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.setHeader('Content-Length', String(media.buffer.length));
  res.status(200).send(media.buffer);
});

app.post('/api/og/refresh', async (_req, res) => {
  invalidateOgMetaCache();
  const meta = await fetchLiveOgMeta(canManualRefreshNow());
  res.json({ ok: true, meta });
});

app.get('/api/welcome-voice', async (req, res) => {
  try {
    const action = typeof req.query.action === 'string' ? req.query.action.trim().toLowerCase() : '';
    if (action === 'status') {
      res.setHeader('Cache-Control', 'no-store');
      res.json({ ok: true, ...getWelcomeVoicePublicStatus() });
      return;
    }

    const result = await getOrSynthesizeWelcomeVoice();
    if (!result.ok) {
      res.setHeader('Cache-Control', 'no-store');
      res.status(result.status).json({
        ok: false,
        configured: result.configured,
        errorCode: result.errorCode,
        error: result.error,
      });
      return;
    }

    res.setHeader('Content-Type', result.contentType);
    res.setHeader('Content-Length', String(result.buffer.length));
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=21600');
    res.setHeader('X-Voice-Cache', result.fromCache ? 'HIT' : 'MISS');
    res.status(200).send(result.buffer);
  } catch (err) {
    console.error('[express /api/welcome-voice] error:', err);
    res.status(500).json({
      ok: false,
      configured: false,
      error: 'Temporary welcome voice error.',
    });
  }
});

// Guarantee any error on /api/* (including malformed JSON or oversized payload) returns valid JSON
app.use(
  '/api',
  (
    err: Error & { status?: number; statusCode?: number; type?: string },
    _req: Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    if (res.headersSent) return;
    const statusCode =
      err?.type === 'entity.too.large'
        ? 413
        : typeof err?.status === 'number'
        ? err.status
        : typeof err?.statusCode === 'number'
        ? err.statusCode
        : 500;
    const message =
      err?.type === 'entity.too.large'
        ? 'Uploaded file or request body is too large.'
        : statusCode === 400
        ? 'Malformed JSON request body.'
        : 'Temporary server error. Please try again.';
    console.error('[express /api error]', statusCode, err?.message || err);
    res.status(statusCode).json({
      ok: false,
      aiStatus: 'UNVERIFIED',
      fallbackPendingAllowed: statusCode >= 500,
      error: message,
      reason: message,
    });
  }
);

function isDynamicHtmlRequest(req: Request): boolean {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;
  const reqPath = req.path || '/';
  if (
    reqPath.startsWith('/api/') ||
    reqPath.startsWith('/uploads/') ||
    reqPath.startsWith('/assets/') ||
    reqPath.startsWith('/src/') ||
    reqPath.startsWith('/@') ||
    reqPath.startsWith('/node_modules/')
  ) {
    return false;
  }
  if (reqPath !== '/' && reqPath !== '/index.html' && path.posix.basename(reqPath).includes('.')) {
    return false;
  }
  const accept = String(req.headers.accept || '').toLowerCase();
  const ua = String(req.headers['user-agent'] || '').toLowerCase();
  const isSocialCrawler =
    /whatsapp|facebookexternalhit|facebot|twitterbot|telegrambot|discordbot|slackbot|linkedinbot|googlebot|bingbot/i.test(
      ua
    );
  return isSocialCrawler || accept.includes('text/html') || accept === '*/*' || accept === '';
}

function getRequestOriginUrl(req: Request): string | undefined {
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').trim();
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https')
    .split(',')[0]
    .trim();
  if (!host || host.startsWith('localhost') || host.startsWith('127.0.0.1') || host.startsWith('0.0.0.0')) {
    return undefined;
  }
  return `${proto === 'http' ? 'http' : 'https'}://${host}`;
}

// ============================================================================
// Vite Dev Middleware / Static Prod Serving
// ============================================================================
const PORT = Number(process.env.PORT) || 3000;

async function startServer(): Promise<void> {
  if (process.env.NODE_ENV !== 'production') {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    if (hmrDisabled) {
      app.get('/@vite/client', (_req, res) => {
        res.type('application/javascript').send(
          'export class ErrorOverlay {}\n' +
            'export function createHotContext() { return { accept() {}, prune() {}, dispose() {}, decline() {}, invalidate() {}, on() {}, off() {}, send() {}, data: {} }; }\n' +
            'export function updateStyle(id, css) { let s = document.querySelector(`style[data-vite-dev-id="${id}"]`); if (!s) { s = document.createElement("style"); s.setAttribute("data-vite-dev-id", id); document.head.appendChild(s); } s.textContent = css; }\n' +
            'export function removeStyle(id) { document.querySelectorAll(`style[data-vite-dev-id="${id}"]`).forEach((el) => el.remove()); }\n' +
            'export function injectQuery(url) { return url; }\n'
        );
      });
    }
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: hmrDisabled ? false : { server },
        ws: hmrDisabled ? false : { server },
      },
      appType: 'spa',
    });

    app.use(async (req, res, next) => {
      if (!isDynamicHtmlRequest(req)) {
        next();
        return;
      }
      try {
        const indexPath = path.resolve(process.cwd(), 'index.html');
        const rawHtml = fs.readFileSync(indexPath, 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        const meta = await fetchLiveOgMeta();
        const injected = injectDynamicOgIntoHtml(transformed, meta, getRequestOriginUrl(req));
        res
          .status(200)
          .set({
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-cache, no-store, must-revalidate',
          })
          .end(req.method === 'HEAD' ? undefined : injected);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const distIndexPath = path.join(distDir, 'index.html');

    app.use(async (req, res, next) => {
      if (!isDynamicHtmlRequest(req) || !fs.existsSync(distIndexPath)) {
        next();
        return;
      }
      try {
        const rawHtml = fs.readFileSync(distIndexPath, 'utf8');
        const meta = await fetchLiveOgMeta();
        const injected = injectDynamicOgIntoHtml(rawHtml, meta, getRequestOriginUrl(req));
        res
          .status(200)
          .set({
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-cache, no-store, must-revalidate',
          })
          .end(req.method === 'HEAD' ? undefined : injected);
      } catch (err) {
        next(err);
      }
    });

    app.use(express.static(distDir, { index: false }));
    app.get('*', async (req, res) => {
      if (!fs.existsSync(distIndexPath)) {
        res.status(404).end();
        return;
      }
      const rawHtml = fs.readFileSync(distIndexPath, 'utf8');
      const meta = await fetchLiveOgMeta();
      const injected = injectDynamicOgIntoHtml(rawHtml, meta, getRequestOriginUrl(req));
      res
        .status(200)
        .set({
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-cache, no-store, must-revalidate',
        })
        .end(injected);
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`VaultHub server running on http://0.0.0.0:${PORT}`);
    // Pre-warm first 2 MiB of default Live Screen tutorial video for instant-start playback
    void warmDriveVideoCache('1DJ0buO4g3sQI_8J7tXgjyaZDcQ2f2CZ8');
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
