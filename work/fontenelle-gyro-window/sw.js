// Minimal service worker for Fontenelle Gyro Window PWA
const CACHE = 'gyro-window-v1';
const ASSETS = [
  '/work/fontenelle-gyro-window/',
  '/work/fontenelle-gyro-window/index.html',
  '/work/fontenelle-gyro-window/manifest.json',
  '/work/fontenelle-gyro-window/icon-180.png',
  '/work/fontenelle-gyro-window/icon-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then((cached) => cached || fetch(e.request).catch(() => cached))
  );
});
