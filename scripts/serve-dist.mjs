// Serves the built dist/ folder the way it will be hosted, to check it before it ships: `npm run preview`.
// With the GitHub address (address.ts) the website is under its base path and the app under <base>app/. With a domain,
// the website answers on the domain and the app on app.<domain>: point both names at this server (for example with
// Chrome's --host-resolver-rules) and it picks the folder by the name asked for.
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildAddresses } from '../address.ts'

const DIST = fileURLToPath(new URL('../dist', import.meta.url))
const PORT = Number(process.env.PORT ?? 5195)
const { websiteBase, app } = buildAddresses(process.env)
const appHost = app.startsWith('http') && websiteBase === '/' ? new URL(app).hostname : null

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
}

/** The commit a built page was made from. The website and the app each carry it. */
function commitOf(page) {
  const file = join(DIST, page)
  return existsSync(file) ? (/name="syntax-build" content="([^"]*)"/.exec(readFileSync(file, 'utf8'))?.[1] ?? 'unknown') : null
}

const NOT_BUILT = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="refresh" content="5">
<title>Syntax</title><body style="font:600 24px system-ui;display:grid;place-items:center;height:90vh;margin:0">Syntax Is Being Built. This Page Opens by Itself.</body>`

function fileFor(root, path) {
  const file = normalize(join(root, decodeURIComponent(path)))
  if (!file.startsWith(root)) return null
  if (existsSync(file) && statSync(file).isFile()) return file
  // As Cloudflare Pages does: /showcase answers with showcase.html.
  if (!path.endsWith('/') && existsSync(`${file}.html`)) return `${file}.html`
  const index = join(file, 'index.html')
  return existsSync(index) ? index : null
}

createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://local')
  const host = (req.headers.host ?? '').split(':')[0]
  let root = DIST
  let path = url.pathname
  const redirect = location => {
    res.writeHead(302, { location: location + url.search, 'cache-control': 'no-store' })
    res.end()
  }

  // Half a build is no build: it would show a new website beside an old app, or the other way round.
  if (!commitOf('index.html') || !commitOf('app/index.html')) {
    res.writeHead(503, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' })
    return res.end(NOT_BUILT)
  }
  if (appHost && host === appHost) root = join(DIST, 'app')
  // The app was once served from the top of this address, and its offline worker stays on a browser until the file it
  // came from says goodbye. That file is the website's sw.js, so it answers here too, whatever the base path is.
  else if (path === '/sw.js') path = '/sw.js'
  else if (/^\/app\/?$/.test(path) && (appHost || websiteBase !== '/')) return redirect(app.replace(/^https?:\/\/[^/]+(?=\/.)/, ''))
  else if (!path.startsWith(websiteBase)) return redirect(websiteBase)
  else path = `/${path.slice(websiteBase.length)}`

  // As GitHub Pages does: a folder's address ends in a slash. Without it the app looks for its files one folder up.
  const asked = normalize(join(root, decodeURIComponent(path)))
  if (!path.endsWith('/') && existsSync(asked) && statSync(asked).isDirectory()) return redirect(`${url.pathname}/`)

  const file = fileFor(root, path) ?? (root === DIST ? fileFor(DIST, '/404.html') : fileFor(root, '/index.html'))
  if (!file) {
    res.writeHead(404)
    return res.end('Not found')
  }
  res.writeHead(file.endsWith('404.html') ? 404 : 200, {
    'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
    // A file with its content in its name never changes. Everything else is asked for again, so no browser keeps an old page.
    'cache-control': /\/(assets|_astro)\//.test(file) ? 'public, max-age=31536000, immutable' : 'no-cache',
  })
  createReadStream(file).pipe(res)
}).listen(PORT, () => {
  const [site, inside] = [commitOf('index.html'), commitOf('app/index.html')]
  console.log(site && inside ? `The website was built from ${site} and the app from ${inside}.` : 'Nothing is built yet. Run npm run build.')
  console.log(`dist/ is on http://localhost:${PORT}${websiteBase}${appHost ? ` (the app answers as ${appHost})` : ''}`)
})
