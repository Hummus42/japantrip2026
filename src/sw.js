// Offline shell. Trip data is never cached here: it lives in the app's own storage.
const CACHE = 'shell-__VERSION__'
const FILES = __FILES__
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())))
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('shell-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())))
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url)
  if (e.request.method === 'GET' && url.origin === 'https://raw.githubusercontent.com' && (url.pathname.startsWith('/PokeAPI/sprites/') || url.pathname.startsWith('/pkmn/smogon/') || url.pathname.startsWith('/smogon/sprites/')))
    return e.respondWith(caches.open('sprites').then(c => c.match(e.request, { ignoreVary: true }).then(hit => hit || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r }))))
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  if (e.request.mode === 'navigate')
    return e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put('./', copy)) } return r }).catch(() => caches.match('./', { ignoreVary: true })))
  e.respondWith(caches.match(e.request, { ignoreVary: true }).then(hit => hit || fetch(e.request)))
})
