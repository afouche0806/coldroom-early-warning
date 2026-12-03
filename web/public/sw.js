const CACHE = 'coldroom-v1';
const SHELL = ['/', '/index.html', '/manifest.webmanifest', '/icon-192.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        return response;
      })
      .catch(() => caches.match(event.request).then((cached) => cached || caches.match('/index.html')))
  );
});

self.addEventListener('push', (event) => {
  let data = { title: 'Coldroom alert', message: 'Check the dashboard.', severity: 'warning', tag: 'coldroom' };
  try {
    if (event.data) data = { ...data, ...event.data.json() };
  } catch (_error) {
    if (event.data) data.message = event.data.text();
  }

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.message,
      tag: data.tag || 'coldroom',
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      data: { url: '/' }
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      const target = clients.find((client) => client.url.includes(self.location.origin));
      return target ? target.focus() : self.clients.openWindow('/');
    })
  );
});
