// Chord Chart Studio (facelift) service worker: lets the app open without a connection.
// Songs themselves still come from Firebase; offline you get the app, your on-device draft, and anything already loaded.
const CACHE = 'ccsfl-v11';
const EXTRA = /^https:\/\/(cdnjs\.cloudflare\.com|www\.gstatic\.com)\//; // icon font + Firebase code, kept after first load
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    try {
      const r = await fetch('index.html', { cache: 'no-store' }); const html = await r.clone().text(); await c.put('index.html', r);
      const files = new Set(['./']); (html.match(/(?:src|href)="[^":]+?\.(?:js|css|png|webmanifest|mjs)[^"]*"/g) || []).forEach(m => files.add(m.replace(/^(src|href)="/, '').replace(/"$/, '')));
      await Promise.all([...files].map(f => c.add(f).catch(() => {})));
    } catch (err) {}
    self.skipWaiting();
  })());
});
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return; const url = new URL(req.url);
  const same = url.origin === self.location.origin;
  if (url.searchParams.has('nocache')) return; // version check goes straight to the network
  if (!same && !EXTRA.test(req.url)) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => { if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put('index.html', cp)); } return res; }).catch(() => caches.match('index.html')));
    return;
  }
  e.respondWith(caches.match(req).then(hit => {
    const net = fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(req, cp)); } return res; }).catch(() => hit);
    return hit || net;
  }));
});
