// Suivi Forme — service worker : l'appli s'ouvre même sans réseau (salle de sport).
// Stratégie : réseau d'abord (pour recevoir les mises à jour), mais si le réseau
// ne répond pas en 2,5 s (mauvaise couverture), on sert tout de suite la copie en cache.
const CACHE = 'suivi-forme-v36';
const SHELL = ['./', 'index.html', 'styles.css?v=36', 'app.js?v=36', 'guide.js?v=36', 'manifest.webmanifest?v=36', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
const TIMEOUT = 2500;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const fromCache = req =>
  caches.match(req).then(r => r || caches.match(req, { ignoreSearch: true }))
    .then(r => r || (req.mode === 'navigate' ? caches.match('index.html') : undefined));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return; // Open Food Facts, etc. : pas de cache
  const network = fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  });
  e.respondWith(new Promise((resolve, reject) => {
    let done = false;
    const finish = r => { if (!done && r) { done = true; resolve(r); return true; } return false; };
    const timer = setTimeout(() => fromCache(req).then(finish), TIMEOUT);
    network.then(r => { clearTimeout(timer); finish(r); })
      .catch(() => { clearTimeout(timer); fromCache(req).then(r => finish(r) || done || reject(new TypeError('hors ligne'))); });
  }));
  e.waitUntil(network.catch(() => {}));
});
