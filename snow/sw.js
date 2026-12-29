// SNOW scoped service worker — strictly scoped to /snow/ only.
const CACHE = "snow-shell-v1";
const SHELL = ["./", "index.html", "snow.css", "snow.js", "mind.js", "worker.js", "launcher.js"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", e => {
  e.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith("/snow/")) return;
  if (url.pathname.endsWith("/corpus.json")) {
    e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
    return;
  }
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request)));
});
