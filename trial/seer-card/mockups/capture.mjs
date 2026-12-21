import http from 'node:http'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const outDir = path.resolve(rootDir, 'trial/seer-card/captures')
await fs.mkdir(outDir, { recursive: true })

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0]
  const filePath = path.join(rootDir, decodeURIComponent(urlPath))
  try {
    const data = await fs.readFile(filePath)
    const ext = path.extname(filePath)
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' })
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
  '01-inline-player',
  '02-inplace-edit',
  '03-versions-and-tools',
  '04-side-panel',
  '05-fullscreen-preview',
  '06-publish-lifecycle',
  '07-errors-and-skills',
]

const profiles = [
  { name: 'desk-light', width: 1440, height: 900, theme: 'light' },
  { name: 'desk-dark', width: 1440, height: 900, theme: 'dark' },
  { name: 'phone-light', width: 390, height: 844, theme: 'light' },
  { name: 'phone-dark', width: 390, height: 844, theme: 'dark' },
]

const browser = await chromium.launch({
  executablePath: '/home/tjninja/.local/bin/google-chrome',
  headless: true,
})

try {
  for (const profile of profiles) {
    const context = await browser.newContext({
      viewport: { width: profile.width, height: profile.height },
      deviceScaleFactor: 2,
    })
    const page = await context.newPage()
    for (const board of boards) {
      await page.goto(`${baseUrl}?board=${board}&theme=${profile.theme}`, { waitUntil: 'networkidle' })
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(120)
      const file = path.join(outDir, `${board}-${profile.name}.png`)
      await page.screenshot({ path: file, fullPage: true })
    }
    await context.close()
  }

  // Record short WebM video of the pixelize-in animation
  const videoCtx = await browser.newContext({
    viewport: { width: 820, height: 560 },
    recordVideo: { dir: outDir, size: { width: 820, height: 560 } },
  })
  const vPage = await videoCtx.newPage()
  await vPage.goto(`${baseUrl}?board=pixelize-demo&theme=light`, { waitUntil: 'networkidle' })
  await vPage.evaluate(() => document.fonts.ready)
  await vPage.waitForTimeout(4800)
  const video = vPage.video()
  await videoCtx.close()
  if (video) {
    const rawPath = await video.path()
    const target = path.join(outDir, 'pixelize-in-demo.webm')
    await fs.rename(rawPath, target)
  }

  console.log('Captured all 28 screenshots + pixelize-in-demo.webm in', outDir)
} finally {
  await browser.close()
  server.close()
}
