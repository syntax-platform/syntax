// Serves the built dist/ folder the way it will be hosted, to check it before it ships: `npm run preview`.
// With the GitHub address (address.ts) the website is under its base path and the app under <base>app/. With a domain,
// the website answers on the domain and the app on app.<domain>: point both names at this server (for example with
// Chrome's --host-resolver-rules) and it picks the folder by the name asked for.
import { createReadStream, existsSync, statSync } from 'node:fs'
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

function fileFor(root, path) {
  const file = normalize(join(root, decodeURIComponent(path)))
  if (!file.startsWith(root)) return null
  if (existsSync(file) && statSync(file).isFile()) return file
  const index = join(file, 'index.html')
  return existsSync(index) ? index : null
}

createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://local')
  const host = (req.headers.host ?? '').split(':')[0]
  let root = DIST
  let path = url.pathname
  if (appHost && host === appHost) root = join(DIST, 'app')
  else if (!path.startsWith(websiteBase)) {
    res.writeHead(302, { location: websiteBase })
    return res.end()
  } else path = `/${path.slice(websiteBase.length)}`

  const file = fileFor(root, path) ?? (root === DIST ? fileFor(DIST, '/404.html') : fileFor(root, '/index.html'))
  if (!file) {
    res.writeHead(404)
    return res.end('Not found')
  }
  res.writeHead(file.endsWith('404.html') ? 404 : 200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
  createReadStream(file).pipe(res)
}).listen(PORT, () => {
  console.log(`dist/ is on http://localhost:${PORT}${websiteBase}${appHost ? ` (the app answers as ${appHost})` : ''}`)
})
