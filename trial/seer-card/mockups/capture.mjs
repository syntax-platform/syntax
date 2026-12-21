// Captures every board at desk and phone size, light and dark, plus a short recording of pages arriving.
// Run from the repository root: node trial/seer-card/mockups/capture.mjs
// The pictures land in trial/seer-card/captures/, which is never committed.
import http from 'node:http'
import fs from 'node:fs/promises'
import { existsSync, readdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const outDir = path.resolve(rootDir, 'trial/seer-card/captures')
await fs.mkdir(outDir, { recursive: true })

// The first browser found wins: a path in CHROME_PATH, then Chrome or Chromium where each system keeps it,
// then the Chromium that Playwright downloads.
function findBrowser() {
  const home = os.homedir()
  const fixed = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    path.join(home, 'Applications/Google Chrome.app/Contents/MacOS/Google Chrome'),
    '/home/tjninja/.local/bin/google-chrome',
    path.join(home, '.local/bin/google-chrome'),
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean)
  for (const candidate of fixed) if (existsSync(candidate)) return candidate
  const caches = [path.join(home, 'Library/Caches/ms-playwright'), path.join(home, '.cache/ms-playwright')]
  for (const cache of caches) {
    if (!existsSync(cache)) continue
    for (const dir of readdirSync(cache).filter(d => d.startsWith('chromium')).sort().reverse()) {
      const inside = [
        'chrome-mac/Chromium.app/Contents/MacOS/Chromium',
        'chrome-mac-arm64/Chromium.app/Contents/MacOS/Chromium',
        'chrome-linux/chrome',
        'chrome-linux64/chrome',
      ]
      for (const rel of inside) {
        const full = path.join(cache, dir, rel)
        if (existsSync(full)) return full
      }
    }
  }
  return null
}
const executablePath = findBrowser()
if (!executablePath) {
  console.error('No Chrome or Chromium found. Install Google Chrome, or set CHROME_PATH to a Chromium-based browser.')
  process.exit(1)
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
}

const server = http.createServer(async (req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0])
  const filePath = path.join(rootDir, urlPath)
  if (!filePath.startsWith(rootDir)) {
    res.writeHead(403)
    return res.end()
  }
  try {
    const data = await fs.readFile(filePath)
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' })
    res.end(data)
  } catch {
    res.writeHead(404)
    res.end('Not found')
  }
})

await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const { port } = server.address()
const baseUrl = `http://127.0.0.1:${port}/trial/seer-card/mockups/index.html`

const boards = [
  '01-writing',
  '02-finished',
  '03-playing',
  '04-side-panel',
  '05-fullscreen',
  '06-publish',
  '07-edit-and-versions',
  '08-check-and-trouble',
]

const profiles = [
  { name: 'desk-light', width: 1440, height: 900, theme: 'light' },
  { name: 'desk-dark', width: 1440, height: 900, theme: 'dark' },
  { name: 'phone-light', width: 390, height: 844, theme: 'light' },
  { name: 'phone-dark', width: 390, height: 844, theme: 'dark' },
]

const only = process.argv[2] // optional: one board name, for a quick look
const browser = await chromium.launch({ executablePath, headless: true })
console.log('Using', executablePath)

try {
  for (const profile of profiles) {
    const context = await browser.newContext({
      viewport: { width: profile.width, height: profile.height },
      deviceScaleFactor: 2,
      colorScheme: profile.theme,
    })
    const page = await context.newPage()
    page.on('pageerror', err => console.error(`[${profile.name}]`, err.message))
    for (const board of boards) {
      if (only && only !== board) continue
      await page.goto(`${baseUrl}?board=${board}&theme=${profile.theme}`, { waitUntil: 'networkidle' })
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(150)
      await page.screenshot({ path: path.join(outDir, `${board}-${profile.name}.png`), fullPage: true })
    }
    await context.close()
  }

  if (!only) {
    const videoCtx = await browser.newContext({
      viewport: { width: 800, height: 760 },
      recordVideo: { dir: outDir, size: { width: 800, height: 760 } },
    })
    const vPage = await videoCtx.newPage()
    await vPage.goto(`${baseUrl}?board=demo&theme=light`, { waitUntil: 'networkidle' })
    await vPage.waitForTimeout(10500)
    const video = vPage.video()
    await videoCtx.close()
    if (video) await fs.rename(await video.path(), path.join(outDir, 'following-to-playing.webm'))
    console.log(`Captured ${boards.length * profiles.length} screenshots and following-to-playing.webm in`, outDir)
  } else {
    console.log('Captured', only, 'in', outDir)
  }
} finally {
  await browser.close()
  server.close()
}
