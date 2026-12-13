// Syntax offline app-shell service worker (syntax-shell-904a40008cfc)
const CACHE_PREFIX = "syntax-shell-";
const CACHE_NAME = "syntax-shell-904a40008cfc";
const PRECACHE_URLS = ["./","./index.html","./favicon.svg","./assets/index-DR0g0Anu.css","./assets/ProfilePage-AV5lHTQ1.css","./assets/settings-CZzFQ8aS.css","./assets/CourseRemakePage-CJzj98S4.css","./assets/DevSemaPage-DcFA4Gjz.css","./assets/UiKitPage-C4vGLmc6.css","./assets/Lane-BtnFycfg.css","./assets/playSound-EUo_jN9N.css","./assets/dialog-C4hU654Q.css","./assets/DevPlanetsPage-WQxIsx9m.css","./assets/CourseFlow-DL6g0m-Z.css","./assets/DevPartsPage-CFZkhly4.css","./assets/pages-BbMLxi5u.css","./assets/key-DyIYrkJv.css","./assets/demoMods-C3mQ10dE.css","./assets/Sheet-yy4Af36s.css","./assets/index-BTvvEF7p.js"];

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
  if (/^(api|oauth|\.well-known)(\/|$)/.test(path)) return;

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

  // Only the build's public files are safe to serve by URL alone.
  if (PRECACHE_URLS.some(file => new URL(file, scopeUrl).href === url.href)) {
    event.respondWith(caches.match(request).then(hit => hit || fetch(request)));
  }
});

function offlinePage() {
  return new Response("<!doctype html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>You're offline</title>\n<style>\n  :root { color-scheme: light; --bg: #ffffff; --ink: #111318; --muted: #525866; --btn: #111318; --btn-ink: #ffffff; }\n  @media (prefers-color-scheme: dark) {\n    :root { color-scheme: dark; --bg: #111215; --ink: #f4f5f7; --muted: #a0a7b5; --btn: #f4f5f7; --btn-ink: #111215; }\n  }\n  html, body { height: 100%; margin: 0; }\n  body {\n    display: flex; align-items: center; justify-content: center;\n    box-sizing: border-box; padding: 32px 24px;\n    background: var(--bg); color: var(--ink); text-align: center;\n    font-family: \"Plus Jakarta Sans Variable\", system-ui, -apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif;\n  }\n  main { display: flex; flex-direction: column; align-items: center; gap: 12px; max-width: 28rem; }\n  .sema { width: 100px; height: 100px; image-rendering: pixelated; }\n  h1 { margin: 0; font-size: 1.375rem; font-weight: 400; line-height: 1.35; }\n  p { margin: 0; max-width: 36ch; font-size: 0.9375rem; font-weight: 400; line-height: 1.5; color: var(--muted); }\n  button {\n    margin-top: 4px; font: inherit; font-size: 0.9375rem; font-weight: 500;\n    height: 40px; padding: 0 16px; border: 0; border-radius: 14px;\n    background: var(--btn); color: var(--btn-ink); cursor: pointer;\n  }\n  button:focus-visible { outline: 2px solid #1d55ee; outline-offset: 3px; }\n</style>\n</head>\n<body>\n<main>\n  <img class=\"sema\" alt=\"\" width=\"100\" height=\"100\" src=\"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGQAAABkCAYAAABw4pVUAAADmUlEQVR4nOydMWgUQRSGx6CoKCiCKEQkSFA8UVG8SkQLr1BEBQnIYWErFlYKBqwEBa0t7CwkjZUiZ3EWWp8EVLiQQ0TFVDYRFJQUCczlBW64ye7s7sz8Q/6veclmN5D88/FmNrObEUWgGFEECgYCBgMBg4GAwUDAYCBgMBAwGAgYDAQMBgIGAwGDgYDBQMBgIGAwEDDWq8RoNJ4tupzfbl9fpxKChoCRzOgRM8YuXsh1/q/uD13/fvmkayqm0BAw4EfN5RvT2oydtb2qDN9evdYV3RQaAgbsaBEzqkJ6iYBqCg0BA26UmGacvFJTVdCb+aOr9BIBzRQaAgbM6BAzbk0ec7ruw+x/p/PFFAFt9kVDwIg+KoqaYZLXFNMQAcUUGgJGtLu9VZlRFXKPrKH698ximUJDwAhuSJYZZ/YMv+7dTxWE2KbQEDCCGSJm2FbeRc1wXYfkJZYpNAQM76mbZpw4sFFVQVEzbOsQG7VTm3Wdat7RtdN94vV3RkPASG7XSSgzhPdPZ3XdPlrvH+gqr9AQMLwZYptVyQh37SWhzTA5/3hC1/lmR/9cvnoJDQEjWg+xmeJrXVGW1u0XKgQ0BIzosyxfRpTtHbLzMTQ0BIzk1iFZVDWrigUNASN5Q6o2IlbvEGgIGN4Mkb20vZn+rvX9B7eqKihqxNuH14YeP3v3+arXmXuCfUNDwAjWQ8yRndcY87qiI134OvdG132j5waOx+4dAg0BI9osq+zsyDbSs8hrhtk75uc6KgQ0BIxk1yGuZpg9Bs0MgYaAkZwheWdTNmxmnP7e63+wYVP/vB27dW0vG9KceqSr7D7xBQ0Bw/u+LNc3MAj3f38eevzetsPKhaz1xYoZy7QW/ula3zWma3t68C+F3Je1xoDtIXlNkJV71izq48tJXY9eeqCrzKZaxvcTM4RQvUOgIWAEe/ZBesmW8SP687LvLhHEBDHAxvihq6t+3TRDkB7iu3cINASM4M/RmaYINmPK3oXN+nsGihkCDQEj2jPZNlOKkmWCeU+qcXxi6HmxzBBoCBjR3+Tg+pZRV2w9wiS2GQINAQPmbUD12s0BU1aeWDLPyzni84JihkBDwIB7o5xpioltdpSX0HdvXaEhYMC/tzfLGFfQjDChIWAk9Z8D1gI0BAwGAgYDAYOBgMFAwGAgYDAQMBgIGAwEDAYCBgMBg4GAwUDAYCBgMBAwGAgYDAQMBgIGAwGDgYDBQMBYAgAA//8MyK1JAAAABklEQVQDAMQ5QDMrXuIzAAAAAElFTkSuQmCC\">\n  <h1>You're offline</h1>\n  <p>Reconnect, then reload this page.</p>\n  <button type=\"button\" onclick=\"location.reload()\">Reload</button>\n</main>\n</body>\n</html>", {
    status: 503,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
