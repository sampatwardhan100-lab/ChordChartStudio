// Chord Chart Studio service worker: the app opens offline after the first visit; Firebase/API traffic is never cached.
const V = 'ccs-v11-2-0-next4-backup';
const SHELL = ['./', 'index.html', 'app.js', 'app.css', 'firebase.js', 'fonts/PetalumaScript.woff2', 'fonts/MuseJazzText.woff2', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'chordchartstudio_logo_concept_1790526518580.jpg', 'privacy.html', 'terms.html', 'vendor/pdf.min.mjs', 'vendor/pdf.worker.min.mjs'];
const LIBHOST = /(^|\.)(cdnjs\.cloudflare\.com|unpkg\.com|www\.gstatic\.com)$/;
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// The page tells us which library files it loaded, so they are saved on the first visit (not only the second).
self.addEventListener('message', e => {
  const urls = e.data && e.data.warm; if (!Array.isArray(urls)) return;
  e.waitUntil(caches.open(V).then(c => Promise.all(urls.map(async u => {
    try { if (!LIBHOST.test(new URL(u).hostname) || await c.match(u, { ignoreVary: true })) return; const r = await fetch(u, { mode: 'cors' }); if (r.ok) await c.put(u, r); } catch (err) {}
  }))));
});
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  const own = u.origin === location.origin;
  if (!own && !LIBHOST.test(u.hostname)) return;                    // Firebase / Google APIs: straight to network
  if (own && /\/(__\/)/.test(u.pathname)) return;                   // Firebase auth helper pages
  if (r.mode === 'navigate' || (own && /\.(js|css|html)$/.test(u.pathname))) {
    // network first so updates arrive; cached copy when offline
    e.respondWith(fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(V).then(x => x.put(r, c)); } return res; }).catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || caches.match('index.html'))));
    return;
  }
  e.respondWith(caches.match(r, { ignoreVary: true }).then(m => m || fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(V).then(x => x.put(r, c)); } return res; })));
});
