import { sanitizeText } from '../../server/auth';
import {
  dispatchFcmPush,
  isVerifiedAdminUser,
  verifyFirebaseIdToken,
} from '../../server/fcm';

interface VercelLikeRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: Record<string, unknown>;
}

interface VercelLikeResponse {
  status: (code: number) => VercelLikeResponse;
  json: (data: unknown) => void;
}

export default async function handler(
  req: VercelLikeRequest,
  res: VercelLikeResponse
): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  const rawAuth = req.headers.authorization;
  const authHeader = Array.isArray(rawAuth) ? rawAuth[0] || '' : rawAuth || '';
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
  const url =
    typeof req.body?.url === 'string' && req.body.url.startsWith('/') ? req.body.url : '/';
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
    res.status(200).json({ ok: true, ...result });
  } catch {
    res.status(200).json({ ok: true, dispatched: 0, mode: 'realtime-firestore' });
  }
}
