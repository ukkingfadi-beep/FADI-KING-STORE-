import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { getMessaging, getToken, isSupported, onMessage } from 'firebase/messaging';
import { activeFirebaseConfig, app, auth, db } from './firebase';
import { playAlertChime } from './sound';
import type { UserProfile } from '../types';

const DEVICE_ID_STORAGE_KEY = 'fkmd_push_device_id';
const PUSH_ENABLED_STORAGE_KEY = 'fkmd_push_enabled';

function getOrCreateDeviceId(): string {
  if (typeof window === 'undefined') return 'server';
  const existing = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY);
  if (existing && /^[a-zA-Z0-9_-]{6,40}$/.test(existing)) {
    return existing;
  }
  const created = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, created);
  return created;
}

export function getNotificationPermissionState(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export function isPushPreferenceEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.localStorage.getItem(PUSH_ENABLED_STORAGE_KEY) === 'true' &&
    getNotificationPermissionState() === 'granted'
  );
}

export interface RegisterPushResult {
  granted: boolean;
  hasFcmToken: boolean;
  token: string;
  error?: string;
}

export async function registerPushDevice(
  user: UserProfile | null,
  isAdmin: boolean
): Promise<RegisterPushResult> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return {
      granted: false,
      hasFcmToken: false,
      token: '',
      error: 'Push notifications are not supported on this browser.',
    };
  }

  let permission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }

  if (permission !== 'granted') {
    window.localStorage.setItem(PUSH_ENABLED_STORAGE_KEY, 'false');
    return {
      granted: false,
      hasFcmToken: false,
      token: '',
      error: 'Notification permission was blocked. Allow notifications in browser settings.',
    };
  }

  window.localStorage.setItem(PUSH_ENABLED_STORAGE_KEY, 'true');

  let swReg: ServiceWorkerRegistration | undefined;
  if ('serviceWorker' in navigator) {
    try {
      const swPayload = encodeURIComponent(
        JSON.stringify({
          apiKey: activeFirebaseConfig.apiKey,
          authDomain: activeFirebaseConfig.authDomain,
          projectId: activeFirebaseConfig.projectId,
          storageBucket: activeFirebaseConfig.storageBucket,
          messagingSenderId: activeFirebaseConfig.messagingSenderId,
          appId: activeFirebaseConfig.appId,
        })
      );
      swReg = await navigator.serviceWorker.register(
        `/firebase-messaging-sw.js?cfg=${swPayload}`
      );
    } catch {
      // Service worker optional fallback
    }
  }

  let fcmToken = '';
  const vapidKey = (import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined)?.trim() || '';

  if (vapidKey) {
    try {
      const supported = await isSupported();
      if (supported) {
        const messaging = getMessaging(app);
        fcmToken = await getToken(messaging, {
          vapidKey,
          serviceWorkerRegistration: swReg,
        });
      }
    } catch {
      // Fallback to real-time Service Worker OS notifications
    }
  }

  const deviceId = getOrCreateDeviceId();
  const storedToken = fcmToken || `local-sw-${deviceId}`;

  if (user && auth.currentUser) {
    const tokenId = `${user.id}_${deviceId}`.slice(0, 120);
    const roleStr = isAdmin ? 'admin' : 'user';
    const syncSig = `${tokenId}|${storedToken}|${roleStr}`;
    const SYNC_CACHE_KEY = 'fkmd_fcm_sync_meta';
    const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

    let shouldWrite = true;
    try {
      const raw = window.localStorage.getItem(SYNC_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { sig?: string; ts?: number };
        if (
          parsed.sig === syncSig &&
          typeof parsed.ts === 'number' &&
          Date.now() - parsed.ts < ONE_WEEK_MS
        ) {
          shouldWrite = false;
        }
      }
    } catch {
      shouldWrite = true;
    }

    if (shouldWrite) {
      try {
        await setDoc(doc(db, 'fcm_tokens', tokenId), {
          tokenId,
          userId: user.id,
          email: (user.email || '').slice(0, 120),
          role: roleStr,
          token: storedToken.slice(0, 512),
          platform: 'web',
          updatedAt: serverTimestamp(),
        });
        try {
          window.localStorage.setItem(
            SYNC_CACHE_KEY,
            JSON.stringify({ sig: syncSig, ts: Date.now() })
          );
        } catch {
          // ignore storage errors
        }
      } catch {
        // Do not fail notification registration if offline or quota exhausted
      }
    }
  }

  return {
    granted: true,
    hasFcmToken: Boolean(fcmToken),
    token: storedToken,
  };
}

export async function triggerLocalOSPushNotification(params: {
  title: string;
  body: string;
  tag?: string;
  url?: string;
  highPriority?: boolean;
}): Promise<void> {
  playAlertChime(Boolean(params.highPriority));

  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const options: NotificationOptions = {
    body: params.body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: params.tag || 'fkmd-alert',
    requireInteraction: Boolean(params.highPriority),
    data: { url: params.url || '/' },
  };

  if ('serviceWorker' in navigator) {
    try {
      const regs = await navigator.serviceWorker.getRegistrations();
      const fcmReg = regs.find((r) =>
        [r.active?.scriptURL, r.waiting?.scriptURL, r.installing?.scriptURL].some(
          (u) => Boolean(u && u.includes('firebase-messaging-sw.js'))
        )
      );
      const reg =
        fcmReg ||
        (await Promise.race([
          navigator.serviceWorker.ready,
          new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), 900)),
        ]));
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(params.title, options);
        return;
      }
    } catch {
      // Fallback to window Notification below
    }
  }

  try {
    const n = new Notification(params.title, options);
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch {
    // Some mobile browsers require ServiceWorkerRegistration.showNotification only
  }
}

export async function listenForegroundFcm(
  onPayload: (payload: { title: string; body: string; url?: string; highPriority?: boolean }) => void
): Promise<() => void> {
  if (typeof window === 'undefined') return () => {};
  try {
    const supported = await isSupported();
    if (!supported) return () => {};
    const messaging = getMessaging(app);
    return onMessage(messaging, (payload) => {
      const title = payload.notification?.title || payload.data?.title || 'FADI KING MD';
      const body = payload.notification?.body || payload.data?.body || '';
      const url = payload.data?.url || '/';
      const highPriority =
        payload.data?.highPriority === '1' || payload.data?.type === 'deposit_alert';
      onPayload({ title, body, url, highPriority });
    });
  } catch {
    return () => {};
  }
}

export async function sendPushNotificationViaServer(
  endpoint: '/api/push/deposit-alert' | '/api/push/broadcast',
  payload: Record<string, unknown>
): Promise<{ ok: boolean; dispatched?: number; mode?: string }> {
  try {
    const idToken = await auth.currentUser?.getIdToken();
    if (!idToken) return { ok: false, dispatched: 0 };

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) return { ok: false, dispatched: 0 };
    return (await res.json()) as { ok: boolean; dispatched?: number; mode?: string };
  } catch {
    return { ok: false, dispatched: 0 };
  }
}

export async function fetchPushServerStatus(): Promise<{
  fcmServerConfigured: boolean;
  fcmVapidConfigured: boolean;
}> {
  const fcmVapidConfigured = Boolean(
    (import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined)?.trim()
  );
  try {
    const res = await fetch('/api/push/status');
    if (!res.ok) return { fcmServerConfigured: false, fcmVapidConfigured };
    const data = (await res.json()) as { fcmServerConfigured?: boolean };
    return {
      fcmServerConfigured: Boolean(data.fcmServerConfigured),
      fcmVapidConfigured,
    };
  } catch {
    return { fcmServerConfigured: false, fcmVapidConfigured };
  }
}
