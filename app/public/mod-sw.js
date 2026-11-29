const scope = new URL(self.registration.scope)
const prefix = scope.pathname + '__mods/'
let database

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()))
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))

function openDatabase() {
  database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('syntax.mod-v3:' + scope.pathname, 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore('records')
      request.result.createObjectStore('assets')
    }
    request.onsuccess = () => {
      request.result.onversionchange = () => {
        request.result.close()
        database = undefined
      }
      resolve(request.result)
    }
    request.onerror = () => {
      database = undefined
      reject(request.error)
    }
  })
  return database
}

async function readAsset(revision, path) {
  const db = await openDatabase()
  return new Promise((resolve, reject) => {
    const request = db.transaction('assets').objectStore('assets').get([revision, path])
    request.onsuccess = () => resolve(request.result?.blob)
    request.onerror = () => reject(request.error)
  })
}

async function assetResponse(request, revision, path) {
  const blob = await readAsset(revision, path)
  if (!blob) return new Response('Mod asset not found.', { status: 404 })
  const headers = new Headers({
    'Content-Type': blob.type,
    'Content-Length': String(blob.size),
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-store',
  })
  const rawRange = request.headers.get('Range')
  if (!rawRange) return new Response(request.method === 'HEAD' ? null : blob, { headers })

  const range = /^bytes=(\d*)-(\d*)$/.exec(rawRange)
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, blob.size - Number(range[2]))
    const end = range[1] && range[2] ? Math.min(Number(range[2]), blob.size - 1) : blob.size - 1
    if (Number.isSafeInteger(start) && Number.isSafeInteger(end) && start <= end) {
      headers.set('Content-Length', String(end - start + 1))
      headers.set('Content-Range', `bytes ${start}-${end}/${blob.size}`)
      return new Response(request.method === 'HEAD' ? null : blob.slice(start, end + 1), { status: 206, headers })
    }
  }
  return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${blob.size}` } })
}

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url)
  if (url.origin !== scope.origin || !url.pathname.startsWith(prefix)) return
  const tail = url.pathname.slice(prefix.length)
  const slash = tail.indexOf('/')
  const revision = tail.slice(0, slash)
  const path = tail.slice(slash + 1)
  if (!/^[\da-f-]{36}$/.test(revision) || !path || slash < 0) {
    event.respondWith(new Response('Mod asset not found.', { status: 404 }))
    return
  }
  if (event.request.method !== 'GET' && event.request.method !== 'HEAD') {
    event.respondWith(new Response(null, { status: 405 }))
    return
  }
  event.respondWith(assetResponse(event.request, revision, path).catch(() => new Response('Mod assets unavailable.', { status: 500 })))
})
