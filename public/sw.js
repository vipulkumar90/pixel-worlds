// Offline cache. Navigations: network first (new deploys show up), stored under one key so query strings do not
// multiply entries. Hashed assets, thumbs and icons: cache first, but never store an HTML response for a
// non-navigation request (an SPA fallback for a removed chunk would poison the cache).
const VERSION = 'pw-v2'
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
  const put = (key, res) => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(key, copy)) }
    return res
  }
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((res) => put('/', res)).catch(() => caches.match('/')))
    return
  }
  e.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => ((res.headers.get('content-type') || '').includes('text/html') ? res : put(req, res))),
    ),
  )
})
