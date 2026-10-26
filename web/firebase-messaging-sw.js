importScripts(
  'https://www.gstatic.com/firebasejs/12.19.0/firebase-app-compat.js',
);
importScripts(
  'https://www.gstatic.com/firebasejs/12.19.0/firebase-messaging-compat.js',
);

firebase.initializeApp({
  apiKey: 'AIzaSyCXyw86aozrpIioEwboW0a0yxBcVowQRmI',
  authDomain: 'fixnow-dd022.firebaseapp.com',
  projectId: 'fixnow-dd022',
  storageBucket: 'fixnow-dd022.firebasestorage.app',
  messagingSenderId: '1042678564340',
  appId: '1:1042678564340:web:420f2be2d9bcf98510e5a1',
  measurementId: 'G-L4KR04R11K',
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const notification = payload.notification;
  if (!notification) return;

  self.registration.showNotification(notification.title || 'FixNow', {
    body: notification.body || '',
    icon: '/icons/Icon-192.png',
    data: payload.data || {},
  });
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL('/', self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(
      (clients) => {
        for (const client of clients) {
          if (client.url.startsWith(self.location.origin) && 'focus' in client) {
            return client.focus();
          }
        }
        return self.clients.openWindow(target);
      },
    ),
  );
});
