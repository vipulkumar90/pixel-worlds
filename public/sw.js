// Offline cache. Navigations: network first (new deploys show up), fall back to cache.
// Hashed /assets/*, thumbs and icons: cache first. Bump VERSION to drop old caches.
const VERSION = 'pw-v1'
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  )
})
self.addEventListener('fetch', (e) => {
  const req = e.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== location.origin) return
  const store = (res) => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)) }
    return res
  }
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(store).catch(() => caches.match(req).then((r) => r || caches.match('/'))))
    return
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then(store)))
})
