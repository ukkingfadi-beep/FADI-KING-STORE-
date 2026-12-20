import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId: string;
}

function readBundledAppletConfig(): Partial<FirebaseAppletConfig> {
  try {
    const raw = fs.readFileSync(
      path.resolve(process.cwd(), 'firebase-applet-config.json'),
      'utf8'
    );
    return JSON.parse(raw) as Partial<FirebaseAppletConfig>;
  } catch {
    return {};
  }
}

function getEnvProjectId(): string {
  return (
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.VITE_FIREBASE_PROJECT_ID?.trim() ||
    ''
  );
}

function getEnvDatabaseId(): string {
  return (
    process.env.FIREBASE_DATABASE_ID?.trim() ||
    process.env.VITE_FIREBASE_DATABASE_ID?.trim() ||
    ''
  );
}

function resolveServerFirebaseConfig(saProjectId?: string): FirebaseAppletConfig {
  const bundled = readBundledAppletConfig();
  const bundledProjectId = String(bundled.projectId || '').trim();
  const bundledDbId = String(bundled.firestoreDatabaseId || '').trim();

  if (bundledProjectId && bundledProjectId !== 'remixed-project-id') {
    return {
      projectId: (saProjectId ? saProjectId.trim() : '') || bundledProjectId,
      firestoreDatabaseId: bundledDbId || '(default)',
    };
  }

  const envProjectId = getEnvProjectId() || (saProjectId ? saProjectId.trim() : '');
  const envDatabaseId = getEnvDatabaseId();

  return {
    projectId: envProjectId,
    firestoreDatabaseId: envDatabaseId || '(default)',
  };
}

const OWNER_EMAIL = 'fahdiking4@gmail.com';
const BOOTSTRAPPED_ADMIN_EMAILS = new Set([OWNER_EMAIL, 'ukkingfadi@gmail.com']);
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

interface CertCache {
  certs: Record<string, string>;
  expiresAt: number;
}
let certCache: CertCache | null = null;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (certCache && certCache.expiresAt > now) {
    return certCache.certs;
  }

  const res = await fetch(GOOGLE_CERTS_URL);
  if (!res.ok) {
    throw new Error('Failed to fetch Firebase public certificates.');
  }
  const certs = (await res.json()) as Record<string, string>;
  const cc = res.headers.get('cache-control') || '';
  const maxAgeMatch = cc.match(/max-age=(\d+)/i);
  const ttlSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;

  certCache = {
    certs,
    expiresAt: now + Math.max(60, ttlSec) * 1000,
  };
  return certs;
}

export interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  return JSON.parse(Buffer.from(padded, 'base64').toString('utf8')) as T;
}

export async function verifyFirebaseIdToken(
  idToken: string
): Promise<VerifiedFirebaseUser | null> {
  try {
    const parts = idToken.split('.');
    if (parts.length !== 3) return null;

    const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(parts[0]);
    const payload = decodeBase64UrlJson<{
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
    }>(parts[1]);

    const sa = getServiceAccount();
    const cfg = resolveServerFirebaseConfig(sa?.project_id);
    if (!cfg.projectId) return null;

    if (header.alg !== 'RS256' || !header.kid) return null;
    if (payload.aud !== cfg.projectId) return null;
    if (payload.iss !== `https://securetoken.google.com/${cfg.projectId}`) {
      return null;
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.sub || !payload.exp || payload.exp <= nowSec) return null;

    const certs = await getGooglePublicCerts();
    const certPem = certs[header.kid];
    if (!certPem) return null;

    const sigNormalized = parts[2].replace(/-/g, '+').replace(/_/g, '/');
    const sigBuf = Buffer.from(
      sigNormalized + '='.repeat((4 - (sigNormalized.length % 4)) % 4),
      'base64'
    );

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();

    if (!verifier.verify(certPem, sigBuf)) {
      return null;
    }

    return {
      uid: payload.sub,
      email: String(payload.email || ''),
      emailVerified: Boolean(payload.email_verified),
    };
  } catch {
    return null;
  }
}

interface ServiceAccount {
  client_email: string;
  private_key: string;
  project_id?: string;
}

function getServiceAccount(): ServiceAccount | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ServiceAccount>;
    if (parsed.client_email && parsed.private_key) {
      const cfg = resolveServerFirebaseConfig(parsed.project_id);
      return {
        client_email: parsed.client_email,
        private_key: parsed.private_key.replace(/\\n/g, '\n'),
        project_id: parsed.project_id || cfg.projectId,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function isFcmServerConfigured(): boolean {
  return Boolean(getServiceAccount());
}

let oauthTokenCache: { accessToken: string; expiresAt: number } | null = null;

async function getGoogleAccessToken(sa: ServiceAccount): Promise<string> {
  const nowMs = Date.now();
  if (oauthTokenCache && oauthTokenCache.expiresAt > nowMs + 30000) {
    return oauthTokenCache.accessToken;
  }

  const nowSec = Math.floor(nowMs / 1000);
  const encodeSeg = (obj: unknown) =>
    Buffer.from(JSON.stringify(obj))
      .toString('base64')
      .replace(/=/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');

  const header = encodeSeg({ alg: 'RS256', typ: 'JWT' });
  const claim = encodeSeg({
    iss: sa.client_email,
    scope:
      'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token',
    iat: nowSec,
    exp: nowSec + 3600,
  });

  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${header}.${claim}`);
  signer.end();
  const signature = signer
    .sign(sa.private_key)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  const assertion = `${header}.${claim}.${signature}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });

  if (!tokenRes.ok) {
    throw new Error('Failed to obtain Google OAuth access token.');
  }

  const tokenData = (await tokenRes.json()) as {
    access_token: string;
    expires_in?: number;
  };
  oauthTokenCache = {
    accessToken: tokenData.access_token,
    expiresAt: nowMs + (tokenData.expires_in || 3500) * 1000,
  };
  return tokenData.access_token;
}

export async function isVerifiedAdminUser(
  user: VerifiedFirebaseUser
): Promise<boolean> {
  if (!user.emailVerified) return false;
  if (BOOTSTRAPPED_ADMIN_EMAILS.has(user.email.toLowerCase())) return true;

  const sa = getServiceAccount();
  if (!sa) return false;

  try {
    const accessToken = await getGoogleAccessToken(sa);
    const cfg = resolveServerFirebaseConfig(sa.project_id);
    if (!cfg.projectId) return false;
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      cfg.projectId
    )}/databases/${encodeURIComponent(
      cfg.firestoreDatabaseId
    )}/documents/admins/${encodeURIComponent(user.uid)}`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function fetchRegisteredFcmTokens(
  sa: ServiceAccount,
  accessToken: string,
  roleFilter?: 'admin' | 'user'
): Promise<string[]> {
  const cfg = resolveServerFirebaseConfig(sa.project_id);
  if (!cfg.projectId) return [];
  const baseUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    cfg.projectId
  )}/databases/${encodeURIComponent(cfg.firestoreDatabaseId)}/documents`;

  const structuredQuery: Record<string, unknown> = {
    from: [{ collectionId: 'fcm_tokens' }],
    limit: 500,
  };
  if (roleFilter) {
    structuredQuery.where = {
      fieldFilter: {
        field: { fieldPath: 'role' },
        op: 'EQUAL',
        value: { stringValue: roleFilter },
      },
    };
  }

  const res = await fetch(`${baseUrl}:runQuery`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ structuredQuery }),
  });

  if (!res.ok) return [];
  const rows = (await res.json()) as {
    document?: { fields?: { token?: { stringValue?: string } } };
  }[];

  const tokens = new Set<string>();
  for (const row of rows) {
    const tok = row.document?.fields?.token?.stringValue || '';
    if (tok && !tok.startsWith('local-sw-')) {
      tokens.add(tok);
    }
  }
  return Array.from(tokens);
}

export async function dispatchFcmPush(params: {
  roleFilter?: 'admin' | 'user';
  title: string;
  body: string;
  url: string;
  tag: string;
  type: 'deposit_alert' | 'broadcast' | 'release';
  highPriority: boolean;
}): Promise<{ dispatched: number; mode: 'fcm-v1' | 'realtime-firestore' }> {
  const sa = getServiceAccount();
  if (!sa) {
    return { dispatched: 0, mode: 'realtime-firestore' };
  }

  const accessToken = await getGoogleAccessToken(sa);
  const tokens = await fetchRegisteredFcmTokens(
    sa,
    accessToken,
    params.roleFilter
  );
  if (tokens.length === 0) {
    return { dispatched: 0, mode: 'fcm-v1' };
  }

  const cfg = resolveServerFirebaseConfig(sa.project_id);
  if (!cfg.projectId) {
    return { dispatched: 0, mode: 'realtime-firestore' };
  }
  const fcmEndpoint = `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(
    cfg.projectId
  )}/messages:send`;

  let sent = 0;
  await Promise.all(
    tokens.map(async (token) => {
      try {
        const res = await fetch(fcmEndpoint, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message: {
              token,
              notification: {
                title: params.title,
                body: params.body,
              },
              data: {
                title: params.title,
                body: params.body,
                url: params.url,
                tag: params.tag,
                type: params.type,
                highPriority: params.highPriority ? '1' : '0',
              },
              android: {
                priority: params.highPriority ? 'HIGH' : 'NORMAL',
                notification: {
                  sound: 'default',
                  channel_id: params.highPriority
                    ? 'deposit_alerts'
                    : 'store_updates',
                },
              },
              webpush: {
                headers: {
                  Urgency: params.highPriority ? 'high' : 'normal',
                },
                fcm_options: {
                  link: params.url,
                },
              },
            },
          }),
        });
        if (res.ok) sent += 1;
      } catch {
        // Ignore individual stale device tokens
      }
    })
  );

  return { dispatched: sent, mode: 'fcm-v1' };
}

/**
 * Executes an atomic server-side Firestore auto-approval commit when
 * FIREBASE_SERVICE_ACCOUNT_JSON is configured on the server.
 * Safely returns { applied: false } if service account is unavailable.
 */
export async function autoApproveDepositInFirestoreServer(params: {
  depositId: string;
  userId: string;
  amountApprovedUsd: number;
  paymentMethod: string;
  tid: string;
  adminNote: string;
}): Promise<{ applied: boolean; newBalance?: number; error?: string }> {
  const sa = getServiceAccount();
  if (!sa) return { applied: false };

  const cfg = resolveServerFirebaseConfig(sa.project_id);
  if (!cfg.projectId) return { applied: false };

  try {
    const accessToken = await getGoogleAccessToken(sa);
    const dbRoot = `projects/${encodeURIComponent(cfg.projectId)}/databases/${encodeURIComponent(
      cfg.firestoreDatabaseId
    )}/documents`;
    const baseUrl = `https://firestore.googleapis.com/v1/${dbRoot}`;

    const depRes = await fetch(`${baseUrl}/deposit_requests/${encodeURIComponent(params.depositId)}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!depRes.ok) {
      return { applied: false, error: 'Deposit document not found for auto-approval.' };
    }
    const depDoc = (await depRes.json()) as {
      fields?: {
        status?: { stringValue?: string };
        userId?: { stringValue?: string };
        transactionRef?: { stringValue?: string };
        amountSubmitted?: { doubleValue?: number; integerValue?: string };
      };
    };
    if (depDoc.fields?.status?.stringValue !== 'pending') {
      return { applied: false, error: 'Deposit is no longer pending.' };
    }
    if (depDoc.fields?.userId?.stringValue !== params.userId) {
      return { applied: false, error: 'Deposit ownership mismatch.' };
    }
    if (depDoc.fields?.transactionRef?.stringValue !== params.tid) {
      return { applied: false, error: 'Deposit TID mismatch.' };
    }
    const authoritativeAmount = Number(
      depDoc.fields?.amountSubmitted?.doubleValue ??
        depDoc.fields?.amountSubmitted?.integerValue ??
        0
    );
    if (
      !Number.isFinite(authoritativeAmount) ||
      authoritativeAmount <= 0 ||
      Math.abs(authoritativeAmount - Number(params.amountApprovedUsd)) > 0.01
    ) {
      return { applied: false, error: 'Deposit amount mismatch.' };
    }

    const userRes = await fetch(`${baseUrl}/users/${encodeURIComponent(params.userId)}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!userRes.ok) {
      return { applied: false, error: 'User profile not found.' };
    }
    const userDoc = (await userRes.json()) as {
      fields?: { walletBalance?: { doubleValue?: number; integerValue?: string } };
    };
    const rawBal =
      userDoc.fields?.walletBalance?.doubleValue ??
      Number(userDoc.fields?.walletBalance?.integerValue ?? 0);
    const safeCredit = Math.max(0, authoritativeAmount);
    const nextBalance = Number((Number(rawBal || 0) + safeCredit).toFixed(4));
    const nowIso = new Date().toISOString();
    const notifId = `depauto_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    const commitRes = await fetch(`${baseUrl}:commit`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        writes: [
          {
            update: {
              name: `${dbRoot}/deposit_requests/${params.depositId}`,
              fields: {
                status: { stringValue: 'approved' },
                amountApproved: { doubleValue: safeCredit },
                adminNote: { stringValue: params.adminNote.slice(0, 300) },
                reviewedAt: { timestampValue: nowIso },
              },
            },
            updateMask: {
              fieldPaths: ['status', 'amountApproved', 'adminNote', 'reviewedAt'],
            },
          },
          {
            update: {
              name: `${dbRoot}/users/${params.userId}`,
              fields: {
                walletBalance: { doubleValue: nextBalance },
                updatedAt: { timestampValue: nowIso },
              },
            },
            updateMask: {
              fieldPaths: ['walletBalance', 'updatedAt'],
            },
          },
          {
            update: {
              name: `${dbRoot}/notifications/${notifId}`,
              fields: {
                userId: { stringValue: params.userId },
                title: { stringValue: 'Wallet Top-Up Auto-Approved' },
                body: {
                  stringValue: `$${safeCredit.toFixed(2)} auto-credited after passing all receipt checks (${params.paymentMethod}, TID: ${params.tid}).`.slice(
                    0,
                    300
                  ),
                },
                type: { stringValue: 'deposit' },
                isRead: { booleanValue: false },
                createdAt: { timestampValue: nowIso },
              },
            },
          },
        ],
      }),
    });

    if (!commitRes.ok) {
      return { applied: false, error: 'Failed to commit auto-approval transaction.' };
    }
    return { applied: true, newBalance: nextBalance };
  } catch (err) {
    return {
      applied: false,
      error: err instanceof Error ? err.message : 'Auto-approval commit failed.',
    };
  }
}
