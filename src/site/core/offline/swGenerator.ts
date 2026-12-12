export interface SwGeneratorOptions {
  version: string
  precacheUrls: readonly string[]
}

export const SW_CACHE_PREFIX = 'syntax-shell-'

const OFFLINE_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>You're offline</title>
<style>
  :root { color-scheme: light; --bg: #ffffff; --ink: #111318; --muted: #525866; --btn: #111318; --btn-ink: #ffffff; }
  @media (prefers-color-scheme: dark) {
    :root { color-scheme: dark; --bg: #111215; --ink: #f4f5f7; --muted: #a0a7b5; --btn: #f4f5f7; --btn-ink: #111215; }
  }
  html, body { height: 100%; margin: 0; }
  body {
    display: flex; align-items: center; justify-content: center;
    box-sizing: border-box; padding: 24px;
    background: var(--bg); color: var(--ink); text-align: center;
    font-family: "Plus Jakarta Sans Variable", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }
  main { max-width: 28rem; }
  h1 { margin: 0 0 8px; font-size: 1.75rem; font-weight: 600; line-height: 1.2; }
  p { margin: 0 0 20px; font-size: 0.9375rem; font-weight: 400; line-height: 1.5; color: var(--muted); }
  button {
    font: inherit; font-size: 0.9375rem; font-weight: 500;
    height: 40px; padding: 0 16px; border: 0; border-radius: 14px;
    background: var(--btn); color: var(--btn-ink); cursor: pointer;
  }
</style>
</head>
<body>
<main>
  <h1>You're offline</h1>
  <p>Reconnect, then reload this page.</p>
  <button type="button" onclick="location.reload()">Reload</button>
</main>
</body>
</html>`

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
    caches
      .open(CACHE_NAME)
      .then(cache => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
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
            cache.match('./index.html').then(hit => {
              if (hit) return hit;
              return cache.match('./').then(root => root || offlinePage());
            }),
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
          return fetch(request).then(response => {
            if (response && response.ok) {
              cache.put(request, response.clone());
            }
            return response;
          });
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
      .catch(() => caches.match(request)),
  );
});

function offlinePage() {
  return new Response(${JSON.stringify(OFFLINE_HTML)}, {
    status: 503,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
`
}
