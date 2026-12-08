const CACHE_NAME = 'syntax-ext-v1'

self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SYNTAX_EXT_CLAIM') {
    event.waitUntil(
      self.clients.claim().then(() => {
        if (event.ports && event.ports[0]) {
          event.ports[0].postMessage({ ok: true })
        }
      }),
    )
  }
})

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url)
  const scopePath = new URL(self.registration.scope).pathname
  const extPrefix = scopePath.endsWith('/') ? `${scopePath}ext/` : `${scopePath}/ext/`
  if (!url.pathname.startsWith(extPrefix)) return

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME)
      const cached = await cache.match(url.href)
      if (!cached) {
        return new Response('Extension file not found', { status: 404 })
      }

      const rangeHeader = event.request.headers.get('range')
      if (!rangeHeader) return cached

      const match = /^bytes=(\d+)-(\d*)$/.exec(rangeHeader)
      if (!match) return cached

      const buf = await cached.arrayBuffer()
      const start = Number(match[1])
      const end = match[2] ? Math.min(Number(match[2]), buf.byteLength - 1) : buf.byteLength - 1
      if (start >= buf.byteLength || start > end) {
        return new Response(null, {
          status: 416,
          headers: { 'Content-Range': `bytes */${buf.byteLength}` },
        })
      }

      const slice = buf.slice(start, end + 1)
      const headers = new Headers(cached.headers)
      headers.set('Content-Range', `bytes ${start}-${end}/${buf.byteLength}`)
      headers.set('Content-Length', String(slice.byteLength))
      return new Response(slice, { status: 206, headers })
    })(),
  )
})
