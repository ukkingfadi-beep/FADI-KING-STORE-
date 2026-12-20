import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';

type ReqWithExtras = IncomingMessage & {
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
};

const OWNER_EMAIL = 'fahdiking4@gmail.com';
const BOOTSTRAPPED_ADMIN_EMAILS = new Set([OWNER_EMAIL, 'ukkingfadi@gmail.com']);
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const HTTP_PRESENCE_TTL_MS = 60_000;

let certCache: { certs: Record<string, string>; expiresAt: number } | null = null;
const presenceSessions = new Map<string, number>();

function sendJson(
  res: ServerResponse,
  statusCode: number,
  payload: unknown,
  cacheControl?: string
): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  if (cacheControl) {
    res.setHeader('Cache-Control', cacheControl);
  }
  res.end(JSON.stringify(payload));
}

function readJsonBody(req: ReqWithExtras, maxBytes = 32_768): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return Promise.resolve(req.body as Record<string, unknown>);
  }
  if (typeof req.body === 'string') {
    try {
      const parsed = JSON.parse(req.body) as unknown;
      return Promise.resolve(
        parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {}
      );
    } catch {
      return Promise.resolve({});
    }
  }
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk: Buffer) => {
      if (raw.length < maxBytes) raw += chunk.toString('utf8');
    });
    req.on('end', () => {
      try {
        resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

function resolveAction(req: ReqWithExtras): 'summary' | 'visit' | 'ping' | '' {
  const rawQueryAction = req.query?.action;
  const queryAction = (
    Array.isArray(rawQueryAction) ? rawQueryAction[0] : rawQueryAction || ''
  )
    .trim()
    .toLowerCase();
  if (queryAction === 'summary' || queryAction === 'visit' || queryAction === 'ping') {
    return queryAction;
  }

  try {
    const parsed = new URL(req.url || '/', 'https://fadi-king-store11.vercel.app');
    const spAction = (parsed.searchParams.get('action') || '').trim().toLowerCase();
    if (spAction === 'summary' || spAction === 'visit' || spAction === 'ping') {
      return spAction;
    }
    const p = parsed.pathname.toLowerCase();
    if (p.endsWith('/summary')) return 'summary';
    if (p.endsWith('/visit')) return 'visit';
    if (p.endsWith('/ping') || p.includes('/presence')) return 'ping';
  } catch {
    // ignore malformed URL
  }
  return '';
}

function readFirebaseConfig(): { projectId: string; firestoreDatabaseId: string } {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {
        projectId?: string;
        firestoreDatabaseId?: string;
      };
      if (parsed.projectId && parsed.projectId !== 'remixed-project-id') {
        return {
          projectId: String(parsed.projectId).trim(),
          firestoreDatabaseId:
            String(parsed.firestoreDatabaseId || '(default)').trim() || '(default)',
        };
      }
    }
  } catch {
    // Fallback to environment variables
  }
  return {
    projectId: String(
      process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || ''
    ).trim(),
    firestoreDatabaseId:
      String(
        process.env.FIREBASE_DATABASE_ID || process.env.VITE_FIREBASE_DATABASE_ID || '(default)'
      ).trim() || '(default)',
  };
}

function decodeBase64UrlJson<T>(segment: string): T {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  return JSON.parse(Buffer.from(padded, 'base64').toString('utf8')) as T;
}

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (certCache && certCache.expiresAt > now) {
    return certCache.certs;
  }
  const res = await fetch(GOOGLE_CERTS_URL, { signal: AbortSignal.timeout(4000) });
  if (!res.ok) throw new Error('Failed to fetch Firebase public certificates.');
  const certs = (await res.json()) as Record<string, string>;
  const cc = res.headers.get('cache-control') || '';
  const maxAgeMatch = cc.match(/max-age=(\d+)/i);
  const ttlSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  certCache = { certs, expiresAt: now + Math.max(60, ttlSec) * 1000 };
  return certs;
}

async function verifyIdToken(
  idToken: string,
  projectId: string
): Promise<{ uid: string; email: string; emailVerified: boolean } | null> {
  try {
    if (!projectId) return null;
    const parts = idToken.split('.');
    if (parts.length !== 3) return null;

    const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(parts[0]);
    const payload = decodeBase64UrlJson<{
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      email?: string;
      email_verified?: boolean;
    }>(parts[1]);

    if (header.alg !== 'RS256' || !header.kid) return null;
    if (payload.aud !== projectId) return null;
    if (payload.iss !== `https://securetoken.google.com/${projectId}`) return null;

    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.sub || !payload.exp || payload.exp <= nowSec) return null;

    const certs = await getGooglePublicCerts();
    const certPem = certs[header.kid];
    if (!certPem) return null;

    const sigNorm = parts[2].replace(/-/g, '+').replace(/_/g, '/');
    const sigBuf = Buffer.from(sigNorm + '='.repeat((4 - (sigNorm.length % 4)) % 4), 'base64');

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    if (!verifier.verify(certPem, sigBuf)) return null;

    return {
      uid: payload.sub,
      email: String(payload.email || ''),
      emailVerified: Boolean(payload.email_verified),
    };
  } catch {
    return null;
  }
}

async function verifyAdminAccess(
  user: { uid: string; email: string; emailVerified: boolean },
  bearer: string,
  cfg: { projectId: string; firestoreDatabaseId: string }
): Promise<boolean> {
  if (user.emailVerified && BOOTSTRAPPED_ADMIN_EMAILS.has(user.email.trim().toLowerCase())) {
    return true;
  }
  if (!user.emailVerified || !cfg.projectId) return false;
  try {
    const adminDocUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      cfg.projectId
    )}/databases/${encodeURIComponent(
      cfg.firestoreDatabaseId
    )}/documents/admins/${encodeURIComponent(user.uid)}`;
    const res = await fetch(adminDocUrl, {
      headers: { Authorization: `Bearer ${bearer}` },
      signal: AbortSignal.timeout(3000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

interface FirestoreDoc {
  name?: string;
  fields?: Record<string, { stringValue?: string; timestampValue?: string }>;
}

async function handleSummary(req: ReqWithExtras, res: ServerResponse): Promise<void> {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  const rawAuth = req.headers.authorization;
  const authHeader = Array.isArray(rawAuth) ? rawAuth[0] || '' : rawAuth || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const cfg = readFirebaseConfig();

  const fbUser = bearer ? await verifyIdToken(bearer, cfg.projectId) : null;
  if (!fbUser) {
    sendJson(res, 401, { error: 'Valid Firebase authentication required.' });
    return;
  }

  const adminOk = await verifyAdminAccess(fbUser, bearer, cfg);
  if (!adminOk) {
    sendJson(res, 403, { error: 'Admin role required to view analytics.' });
    return;
  }

  const baseDbUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    cfg.projectId
  )}/databases/${encodeURIComponent(cfg.firestoreDatabaseId)}/documents`;

  let visitsDocs: FirestoreDoc[] = [];
  let usersCount = 0;

  try {
    const [visitsRes, usersRes] = await Promise.all([
      fetch(`${baseDbUrl}/site_visits?pageSize=250`, {
        headers: { Authorization: `Bearer ${bearer}` },
        signal: AbortSignal.timeout(4500),
      }),
      fetch(`${baseDbUrl}/users?pageSize=250&mask.fieldPaths=createdAt`, {
        headers: { Authorization: `Bearer ${bearer}` },
        signal: AbortSignal.timeout(4500),
      }),
    ]);

    if (visitsRes.ok) {
      const visitsJson = (await visitsRes.json()) as { documents?: FirestoreDoc[] };
      visitsDocs = Array.isArray(visitsJson.documents) ? visitsJson.documents : [];
    }
    if (usersRes.ok) {
      const usersJson = (await usersRes.json()) as { documents?: FirestoreDoc[] };
      usersCount = Array.isArray(usersJson.documents) ? usersJson.documents.length : 0;
    }
  } catch {
    // Graceful fallback if Firestore REST is briefly unavailable
  }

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

  for (const docItem of visitsDocs) {
    const f = docItem.fields || {};
    const uid = f.userId?.stringValue || docItem.name || '';
    const dayKey = f.dayKey?.stringValue || '';
    const sourceKey = f.sourceKey?.stringValue || 'direct';
    const sourceLabel = f.sourceLabel?.stringValue || 'Direct / Bookmark';
    const sampleUrl = f.sampleUrl?.stringValue || '';
    const visitedAt = f.visitedAt?.timestampValue || new Date().toISOString();

    if (uid) uniqueUsers.add(uid);
    if (uid && dayKey === todayKey) todayUsers.add(uid);

    const prev = refMap.get(sourceKey);
    if (!prev) {
      refMap.set(sourceKey, {
        source_key: sourceKey,
        source_label: sourceLabel,
        sample_url: sampleUrl,
        visit_count: 1,
        visitors: new Set([uid || 'visitor']),
        last_visit_at: visitedAt,
      });
    } else {
      prev.visit_count += 1;
      if (uid) prev.visitors.add(uid);
      if (!prev.sample_url && sampleUrl) prev.sample_url = sampleUrl;
      if (visitedAt > prev.last_visit_at) prev.last_visit_at = visitedAt;
    }
  }

  const referrals = Array.from(refMap.values())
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

  const totalVisitors = Math.max(uniqueUsers.size, usersCount, 1);
  const totalVisits = Math.max(visitsDocs.length, uniqueUsers.size, usersCount, 1);
  const todayVisitors = Math.max(todayUsers.size, 1);

  sendJson(
    res,
    200,
    {
      totalVisitors,
      totalVisits,
      todayVisitors,
      activeUsers: 1,
      referrals,
      updatedAt: new Date().toISOString(),
    },
    'no-store'
  );
}

async function handleVisit(req: ReqWithExtras, res: ServerResponse): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  const body = await readJsonBody(req, 32_768);
  const rawVisitorId = typeof body.visitorId === 'string' ? body.visitorId.trim() : '';
  const visitorId = /^[a-zA-Z0-9_-]{4,80}$/.test(rawVisitorId)
    ? rawVisitorId
    : `vis_${crypto.randomBytes(8).toString('hex')}`;

  sendJson(
    res,
    200,
    {
      ok: true,
      visitorId,
      totalVisitors: 1,
      activeUsers: 1,
    },
    'no-store'
  );
}

async function handlePing(req: ReqWithExtras, res: ServerResponse): Promise<void> {
  if (req.method !== 'POST' && req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  const now = Date.now();
  const cutoff = now - HTTP_PRESENCE_TTL_MS;
  for (const [sid, ts] of presenceSessions.entries()) {
    if (ts < cutoff) presenceSessions.delete(sid);
  }

  const body = req.method === 'POST' ? await readJsonBody(req, 16_384) : {};
  const rawSid = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
  const sid = /^[a-zA-Z0-9_-]{4,80}$/.test(rawSid)
    ? rawSid
    : `anon_${crypto.randomBytes(6).toString('hex')}`;

  presenceSessions.set(sid, now);
  const count = Math.max(presenceSessions.size, 1);

  sendJson(res, 200, { sessionId: sid, count }, 'no-store');
}

export default async function handler(req: ReqWithExtras, res: ServerResponse): Promise<void> {
  const action = resolveAction(req);
  if (action === 'summary') {
    await handleSummary(req, res);
    return;
  }
  if (action === 'visit') {
    await handleVisit(req, res);
    return;
  }
  if (action === 'ping') {
    await handlePing(req, res);
    return;
  }
  sendJson(res, 404, { error: 'Unknown analytics action. Use summary, visit, or ping.' });
}
