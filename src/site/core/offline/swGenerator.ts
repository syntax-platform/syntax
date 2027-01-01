export interface SwGeneratorOptions {
  version: string
  precacheUrls: readonly string[]
}

export const SW_CACHE_PREFIX = 'syntax-shell-'
/** The languages a lesson runs. They are large and change seldom, so a release does not take them away. */
export const LANGUAGE_CACHE = 'syntax-languages-v1'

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
    box-sizing: border-box; padding: 32px 24px;
    background: var(--bg); color: var(--ink); text-align: center;
    font-family: "Plus Jakarta Sans Variable", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }
  main { display: flex; flex-direction: column; align-items: center; gap: 12px; max-width: 28rem; }
  .sema { width: 100px; height: 100px; image-rendering: pixelated; }
  h1 { margin: 0; font-size: 1.375rem; font-weight: 400; line-height: 1.35; }
  p { margin: 0; max-width: 36ch; font-size: 0.9375rem; font-weight: 400; line-height: 1.5; color: var(--muted); }
  button {
    margin-top: 4px; font: inherit; font-size: 0.9375rem; font-weight: 500;
    height: 40px; padding: 0 16px; border: 0; border-radius: 14px;
    background: var(--btn); color: var(--btn-ink); cursor: pointer;
  }
  button:focus-visible { outline: 2px solid #1d55ee; outline-offset: 3px; }
</style>
</head>
<body>
<main>
  <img class="sema" alt="" width="100" height="100" src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGQAAABkCAYAAABw4pVUAAADmUlEQVR4nOydMWgUQRSGx6CoKCiCKEQkSFA8UVG8SkQLr1BEBQnIYWErFlYKBqwEBa0t7CwkjZUiZ3EWWp8EVLiQQ0TFVDYRFJQUCczlBW64ye7s7sz8Q/6veclmN5D88/FmNrObEUWgGFEECgYCBgMBg4GAwUDAYCBgMBAwGAgYDAQMBgIGAwGDgYDBQMBgIGAwEDDWq8RoNJ4tupzfbl9fpxKChoCRzOgRM8YuXsh1/q/uD13/fvmkayqm0BAw4EfN5RvT2oydtb2qDN9evdYV3RQaAgbsaBEzqkJ6iYBqCg0BA26UmGacvFJTVdCb+aOr9BIBzRQaAgbM6BAzbk0ec7ruw+x/p/PFFAFt9kVDwIg+KoqaYZLXFNMQAcUUGgJGtLu9VZlRFXKPrKH698ximUJDwAhuSJYZZ/YMv+7dTxWE2KbQEDCCGSJm2FbeRc1wXYfkJZYpNAQM76mbZpw4sFFVQVEzbOsQG7VTm3Wdat7RtdN94vV3RkPASG7XSSgzhPdPZ3XdPlrvH+gqr9AQMLwZYptVyQh37SWhzTA5/3hC1/lmR/9cvnoJDQEjWg+xmeJrXVGW1u0XKgQ0BIzosyxfRpTtHbLzMTQ0BIzk1iFZVDWrigUNASN5Q6o2IlbvEGgIGN4Mkb20vZn+rvX9B7eqKihqxNuH14YeP3v3+arXmXuCfUNDwAjWQ8yRndcY87qiI134OvdG132j5waOx+4dAg0BI9osq+zsyDbSs8hrhtk75uc6KgQ0BIxk1yGuZpg9Bs0MgYaAkZwheWdTNmxmnP7e63+wYVP/vB27dW0vG9KceqSr7D7xBQ0Bw/u+LNc3MAj3f38eevzetsPKhaz1xYoZy7QW/ula3zWma3t68C+F3Je1xoDtIXlNkJV71izq48tJXY9eeqCrzKZaxvcTM4RQvUOgIWAEe/ZBesmW8SP687LvLhHEBDHAxvihq6t+3TRDkB7iu3cINASM4M/RmaYINmPK3oXN+nsGihkCDQEj2jPZNlOKkmWCeU+qcXxi6HmxzBBoCBjR3+Tg+pZRV2w9wiS2GQINAQPmbUD12s0BU1aeWDLPyzni84JihkBDwIB7o5xpioltdpSX0HdvXaEhYMC/tzfLGFfQjDChIWAk9Z8D1gI0BAwGAgYDAYOBgMFAwGAgYDAQMBgIGAwEDAYCBgMBg4GAwUDAYCBgMBAwGAgYDAQMBgIGAwGDgYDBQMBYAgAA//8MyK1JAAAABklEQVQDAMQ5QDMrXuIzAAAAAElFTkSuQmCC">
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
const LANGUAGE_CACHE = ${JSON.stringify(LANGUAGE_CACHE)};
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

  // A private reply must never become another person's offline page.
  if (request.headers?.has('authorization')) return;
  const path = url.pathname.slice(scopeUrl.pathname.length);
  if (/^(api|oauth|\\.well-known)(\\/|$)/.test(path)) return;
  // A page in a frame of a lesson. Kept as a page of Syntax, it would open in Syntax's place.
  if (/^simulations\\//.test(path)) return;

  if (request.mode === 'navigate') {
    // The pages beside Syntax keep their own copy, so none of them is ever shown in Syntax's place.
    const beside = /^(showcase)(\\.html)?$/.exec(path);
    const page = beside ? './' + beside[1] + '.html' : './index.html';
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(page, copy));
          }
          return response;
        })
        .catch(() =>
          caches.open(CACHE_NAME).then(cache =>
            cache.match(page).then(hit => hit || cache.match('./index.html')).then(hit => {
              if (hit) return hit;
              return cache.match('./').then(root => root || offlinePage());
            }),
          ),
        ),
    );
    return;
  }

  // A language stays from release to release. A newer file takes the place of the one with the same name.
  const language = /\\/assets\\/(.+)-[\\w-]{8}(\\.(?:wasm|bin|whl|zip|mjs))$/.exec(url.pathname);
  if (language) {
    event.respondWith(
      caches.open(LANGUAGE_CACHE).then(cache =>
        cache.match(request).then(cached => cached || fetch(request).then(response => {
          if (!response || !response.ok) return response;
          const copy = response.clone();
          event.waitUntil(cache.keys().then(kept => Promise.all(kept
            .filter(old => old.url !== request.url && old.url.replace(/-[\\w-]{8}(\\.\\w+)$/, '$1').endsWith('/assets/' + language[1] + language[2]))
            .map(old => cache.delete(old)))).then(() => cache.put(request, copy)));
          return response;
        })),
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

  // Only the build's public files are safe to serve by URL alone.
  if (PRECACHE_URLS.some(file => new URL(file, scopeUrl).href === url.href)) {
    event.respondWith(caches.match(request).then(hit => hit || fetch(request)));
  }
});

function offlinePage() {
  return new Response(${JSON.stringify(OFFLINE_HTML)}, {
    status: 503,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
`
}
