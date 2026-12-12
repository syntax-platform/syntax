export interface SwGeneratorOptions {
  version: string
  precacheUrls: readonly string[]
}

export const SW_CACHE_PREFIX = 'syntax-shell-'

/**
 * Generates a small, versioned Service Worker for the Syntax app shell.
 * - Precaches the entry HTML, favicon, and entry JS/CSS assets on install.
 * - Cleans up older syntax-shell-* caches on activate.
 * - Serves navigation requests network-first with offline cache fallback to index.html.
 * - Serves hashed /assets/ files cache-first and caches visited chunks for offline use.
 * - Never intercepts cross-origin requests or sw.js itself.
 */
export function generateServiceWorkerSource({
  version,
  precacheUrls,
}: SwGeneratorOptions): string {
  const safeVersion = version.startsWith(SW_CACHE_PREFIX)
    ? version
    : `${SW_CACHE_PREFIX}${version}`
  const uniqueUrls = Array.from(new Set(['./', './index.html', ...precacheUrls]))

  return `// Syntax offline app-shell service worker (${safeVersion})
const CACHE_PREFIX = ${JSON.stringify(SW_CACHE_PREFIX)};
const CACHE_NAME = ${JSON.stringify(safeVersion)};
const PRECACHE_URLS = ${JSON.stringify(uniqueUrls)};

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      Promise.all(
        PRECACHE_URLS.map(url =>
          cache.add(url).catch(() => {
            // One missing file must not stop the rest of the shell from installing.
          }),
        ),
      ).then(() => self.skipWaiting()),
    ),
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches
      .keys()
      .then(keys =>
        Promise.all(
          keys
            .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map(key => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/sw.js')) return;

  const scopeUrl = new URL('./', self.registration.scope);
  if (!url.pathname.startsWith(scopeUrl.pathname)) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put('./index.html', copy));
          }
          return response;
        })
        .catch(() =>
          caches.open(CACHE_NAME).then(cache =>
            cache.match('./index.html').then(hit => hit || cache.match('./') || offlinePage()),
          ),
        ),
    );
    return;
  }

  if (url.pathname.includes('/assets/')) {
    event.respondWith(
      caches.open(CACHE_NAME).then(cache =>
        cache.match(request).then(cached => {
          if (cached) return cached;
          return fetch(request)
            .then(response => {
              if (response && response.ok) {
                cache.put(request, response.clone());
              }
              return response;
            })
            .catch(() => offlinePage());
        }),
      ),
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then(response => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request).then(hit => hit || offlinePage())),
  );
});

function offlinePage() {
  return new Response(
    "<!doctype html><title>You're offline</title><p>You're offline. Reconnect, then reload this page.</p>",
    { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}
`
}
