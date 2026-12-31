// Lets a test browser of any engine open a real address and get it from this computer: a folder of built files, answered
// the way Cloudflare Pages does, or a server. Nothing asked of such an address leaves the computer.
import { existsSync, mkdtempSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, normalize } from 'node:path'
import * as engines from 'playwright-core'

/** A browser of the engine: Playwright's own, or the Chrome of this computer where its Chromium was never fetched. */
const own = engine => (engine === 'chromium' && !existsSync(engines.chromium.executablePath()) ? { channel: 'chrome' } : {})
export const launch = engine => engines[engine].launch(own(engine))
/** The same with a folder of its own, as a person's browser has. Without one Safari keeps no pictures. */
export const launchWithFolder = (engine, options) => engines[engine].launchPersistentContext(mkdtempSync(join(tmpdir(), 'syntax-browser-')), { ...own(engine), ...options })

function fileIn(folder, path) {
  const file = normalize(join(folder, decodeURIComponent(path)))
  if (!file.startsWith(normalize(folder))) return null
  if (existsSync(file) && statSync(file).isFile()) return file
  return existsSync(`${file}.html`) ? `${file}.html` : null
}

/** A blob has the origin of the page that made it, and is no address to answer for. */
const at = origin => url => url.origin === origin && url.protocol !== 'blob:'

/** `places` is what answers for each origin: a folder, or the address of a server on this computer. */
export async function hostHere(context, places) {
  for (const [origin, place] of Object.entries(places)) {
    if (/^http:/.test(place)) {
      await context.route(at(origin), async route => {
        const url = new URL(route.request().url())
        const response = await route.fetch({ url: place + url.pathname + url.search, maxRedirects: 0 }).catch(() => null)
        // A page that goes away takes its questions with it.
        await (response ? route.fulfill({ response }) : route.abort()).catch(() => undefined)
      })
      await context.routeWebSocket(url => url.host === new URL(origin).host, socket => socket.close())
    } else {
      await context.route(at(origin), route => {
        const path = fileIn(place, new URL(route.request().url()).pathname) ?? join(place, 'index.html')
        return route.fulfill({ path }).catch(() => undefined)
      })
    }
  }
}
