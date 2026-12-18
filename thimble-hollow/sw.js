// Thimble Hollow offline cache: after the first visit the app opens with no internet.
// Bump VERSION whenever index.html changes so phones pick up the new copy.
const VERSION = 'thimble-hollow-b09b5fc604';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'three.min.js', 'pets.js', 'pets_b.js', 'pets_c.js', 'packs.js', 'props.js', 'shop.js', 'loot.js', 'game.js', 'baloo-2.woff2', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('thimble-hollow-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// only this app's old copies are removed: other apps on sequesteredyeti.art keep their own offline caches
// network first (so updates arrive), falling back to the cached copy when offline,
// and when the signal is too weak to answer within WAIT ms (one bar, a lift, a car park) the cached copy opens instead of a blank screen;
// the network answer still lands in the cache when it arrives, so the next launch is up to date
const WAIT = 3000;
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // a settings address (?set=, ?key=, ...) is the same page: keep one offline copy per file, not one per address
  const u = new URL(e.request.url), key = u.search ? u.origin + u.pathname : e.request;
  const net = fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(VERSION).then(c => c.put(key, copy))); } return r; });   // never keep an error page as the offline copy
  e.waitUntil(net.catch(() => {}));
  const cached = () => caches.match(key).then(r => r || caches.match('index.html'));
  e.respondWith(new Promise(give => { let done = false; const send = r => { if (r && !done) { done = true; give(r); } };
    const t = setTimeout(() => cached().then(send), WAIT);
    net.then(r => { clearTimeout(t); send(r); }, () => { clearTimeout(t); cached().then(r => r ? send(r) : (done = true, give(Response.error()))); }); }));
});
