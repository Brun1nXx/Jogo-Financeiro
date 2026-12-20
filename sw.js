/* InvestQuest — service worker: cache-first para funcionar offline */
const CACHE = 'investquest-v2';
const ARQUIVOS = [
  './',
  'index.html',
  'styles.css',
  'manifest.json',
  'js/config.js',
  'js/assets.js',
  'js/state.js',
  'js/market.js',
  'js/ui.js',
  'js/main.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
  'icons/favicon-48.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  e.respondWith(
    caches.match(e.request).then((cached) => cached || fetch(e.request).then((resp) => {
      const clone = resp.clone();
      caches.open(CACHE).then((c) => c.put(e.request, clone)).catch(() => {});
      return resp;
    }).catch(() => caches.match('index.html')))
  );
});
