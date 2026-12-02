/* Bundle version and asset URLs are inserted by Vite. */
const scope = self.registration.scope
const prefix = 'photobingo:' + scope + ':'
const cacheName = prefix + 'BUILD_VERSION'
const files = PRECACHE_FILES
const index = new URL('index.html', scope).href
const urls = new Set(files.map((file) => new URL(file, scope).href))

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(cacheName).then((cache) =>
      cache.addAll([...urls].map((url) => new Request(url, { cache: 'reload' }))),
    ),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    await Promise.all(names
      .filter((name) => name.startsWith(prefix) && name !== cacheName)
      .map((name) => caches.delete(name)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return

  const url = new URL(request.url)
  url.search = ''
  const entry = request.mode === 'navigate' && (url.href === scope || url.href === index)
    ? index
    : url.href
  if (!urls.has(entry)) return

  event.respondWith(caches.match(entry, { cacheName }).then((cached) => cached ?? fetch(request)))
})
