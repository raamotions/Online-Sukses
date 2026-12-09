/* Service worker Online & Sukses: bisa dipakai offline, tapi selalu mengambil versi terbaru bila online */
const CACHE = 'os-v16';
const SHELL = ['./', 'index.html', 'style.css', 'script.js', 'engine.js', 'nip.js', 'nip-data.js', 'fire.js', 'theme.js', 'store.js', 'exporter.js',
  'seed-data.js', 'firebase-config.js', 'manifest.webmanifest', 'icons/gear.svg', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== 'os-badge').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  const same = url.origin === location.origin;
  if (!same && url.hostname !== 'www.gstatic.com') return;            // jangan ganggu API Firebase

  if (same) {                                                          // file aplikasi: online dulu, cadangan dari cache
    e.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then(r => { if (r && r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); } return r; })
        .catch(() => caches.match(req).then(hit => hit || (req.mode === 'navigate' ? caches.match('index.html') : Response.error())))
    );
    return;
  }
  e.respondWith(caches.match(req).then(hit => {                        // SDK Firebase: cache dulu
    const net = fetch(req).then(r => { if (r && r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); } return r; }).catch(() => hit);
    return hit || net;
  }));
});

/* ---------- klik notifikasi: buka / fokuskan aplikasi ---------- */
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || './?tab=chat';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    const w = ws.find(c => 'focus' in c);
    if (w) { w.postMessage({ type: 'open-chat' }); return w.focus(); }
    return self.clients.openWindow(url);
  }));
});