// The /next test copy has moved to the main app. This removes the old offline copy.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => /next/.test(k)).map(k => caches.delete(k)))).then(() => self.registration.unregister())); });
