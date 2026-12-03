/* AgroControl Service Worker — actualización segura y modo sin conexión. */
const CACHE = 'agrocontrol-v10';
const ARCHIVOS = [
  './', './index.html', './manifest.json', './css/styles.css', './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './images/splash-agrocontrol.webp',
  './js/utils.js', './js/icons.js', './js/store.js', './js/rate.js', './js/calc.js', './js/feed.js', './js/notifications.js',
  './js/share.js', './js/ui.js', './js/app.js', './js/views/shell.js', './js/views/panel.js', './js/views/registro.js',
  './js/views/inventario.js', './js/views/lotes.js', './js/views/ciclos.js', './js/views/modals.js'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('agrocontrol-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  // HTML y archivos estáticos: red primero, caché como respaldo offline.
  event.respondWith(fetch(request, { cache: 'no-cache' }).then(response => {
    if (response && response.ok) { const copy = response.clone(); caches.open(CACHE).then(cache => cache.put(request, copy)); }
    return response;
  }).catch(() => caches.match(request).then(hit => hit || (request.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clients => {
    for (const client of clients) if ('focus' in client) return client.focus();
    return self.clients.openWindow('./index.html');
  }));
});
