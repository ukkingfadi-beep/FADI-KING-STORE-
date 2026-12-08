/* eslint-disable no-undef */
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js');

function readFirebaseSwConfig() {
  try {
    const params = new URL(self.location.href).searchParams;
    const raw = params.get('cfg');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.apiKey === 'string' &&
      parsed.apiKey &&
      typeof parsed.projectId === 'string' &&
      parsed.projectId &&
      typeof parsed.messagingSenderId === 'string' &&
      parsed.messagingSenderId &&
      typeof parsed.appId === 'string' &&
      parsed.appId
    ) {
      return {
        apiKey: parsed.apiKey,
        authDomain: parsed.authDomain || `${parsed.projectId}.firebaseapp.com`,
        projectId: parsed.projectId,
        storageBucket: parsed.storageBucket || `${parsed.projectId}.firebasestorage.app`,
        messagingSenderId: parsed.messagingSenderId,
        appId: parsed.appId,
      };
    }
    return null;
  } catch {
    return null;
  }
}

const swConfig = readFirebaseSwConfig();

if (swConfig) {
  if (!firebase.apps.length) {
    firebase.initializeApp(swConfig);
  }
  const messaging = firebase.messaging();

  messaging.onBackgroundMessage((payload) => {
    const notif = payload.notification || {};
    const data = payload.data || {};
    const title = notif.title || data.title || 'FADI KING MD';
    const body = notif.body || data.body || 'New storefront update available.';
    const highPriority = data.highPriority === '1' || data.type === 'deposit_alert';

    self.registration.showNotification(title, {
      body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag: data.tag || 'fkmd-push',
      renotify: true,
      requireInteraction: highPriority,
      vibrate: highPriority ? [220, 90, 220, 90, 260] : [140, 60, 140],
      data: {
        url: data.url || '/',
      },
    });
  });
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ('focus' in client) {
          client.navigate(targetUrl).catch(() => {});
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
