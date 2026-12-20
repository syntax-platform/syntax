import http from 'node:http'
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'

const CHROME_PATH =
  process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const DIST_DIR = path.resolve(process.cwd(), process.env.DIST_DIR || 'dist/app')
const OUT_DIR =
  process.env.SCREENSHOT_DIR || 'C:/Users/thetj/syntax-next-planning/scratch/S6'

mkdirSync(OUT_DIR, { recursive: true })

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
}

function startStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const rawUrl = (req.url || '/').split('?')[0]
      let relPath = decodeURIComponent(rawUrl).replace(/^\/+/, '')
      if (!relPath) relPath = 'index.html'
      let filePath = path.resolve(rootDir, relPath)
      if (!filePath.startsWith(rootDir)) {
        res.statusCode = 403
        res.end('Forbidden')
        return
      }
      if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
        filePath = path.join(rootDir, 'index.html')
      }
      const ext = path.extname(filePath).toLowerCase()
      res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream')
      createReadStream(filePath).pipe(res)
    })
    server.on('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address()
      const port = typeof addr === 'object' && addr ? addr.port : 0
      resolve({
        url: `http://127.0.0.1:${port}/`,
        stop: () => new Promise(done => server.close(() => done())),
      })
    })
  })
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`)
  }
}

async function setTheme(page, theme) {
  await page.evaluate(m => {
    localStorage.setItem('syntax.color-mode.v1', m)
    localStorage.setItem('mpm2d-brilliant-theme-v1', m)
    document.documentElement.dataset.theme = m
    document.documentElement.style.colorScheme = m
  }, theme)
}

async function assertNoHorizontalOverflow(page, label) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  assert(overflow <= 1, `Horizontal overflow of ${overflow}px on ${label}`)
}

async function run() {
  if (!existsSync(path.join(DIST_DIR, 'index.html'))) {
    throw new Error(`Built dist folder not found at ${DIST_DIR}. Run npm run build first.`)
  }

  const server = await startStaticServer(DIST_DIR)
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  })

  const screenshots = []

  try {
    const viewports = [
      { key: 'desk-1280x800', width: 1280, height: 800, isPhone: false },
      { key: 'phone-390x844', width: 390, height: 844, isPhone: true },
    ]

    for (const vp of viewports) {
      for (const theme of ['light', 'dark']) {
        const context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          colorScheme: theme,
        })
        const page = await context.newPage()

        // 1. Settings
        await page.goto(`${server.url}#/settings`, { waitUntil: 'networkidle' })
        await setTheme(page, theme)
        await page.reload({ waitUntil: 'networkidle' })
        await page.waitForSelector('[data-testid="page-settings"]')
        await page.waitForTimeout(260)

        const semaCount = await page.locator('[data-testid="settings-sema"] svg.sema-svg').count()
        assert(semaCount === 1, `Expected live Sema SVG on Settings (${vp.key} ${theme})`)
        await assertNoHorizontalOverflow(page, `${vp.key}-settings-${theme}`)

        const fSettings = path.join(OUT_DIR, `${vp.key}-settings-${theme}.png`)
        await page.screenshot({ path: fSettings, fullPage: false })
        screenshots.push(fSettings)

        // 2. Extensions (populated)
        await page.goto(`${server.url}#/settings/extensions`, { waitUntil: 'networkidle' })
        await page.waitForSelector('[data-testid="page-extensions"]')
        await page.waitForTimeout(240)
        await assertNoHorizontalOverflow(page, `${vp.key}-extensions-${theme}`)

        const fExtensions = path.join(OUT_DIR, `${vp.key}-extensions-${theme}.png`)
        await page.screenshot({ path: fExtensions, fullPage: false })
        screenshots.push(fExtensions)

        // 3. Extensions (empty state)
        await page.evaluate(() => {
          sessionStorage.setItem('syntax.settings.preview-mode', 'ext-empty')
        })
        await page.reload({ waitUntil: 'networkidle' })
        await page.waitForSelector('[data-testid="extensions-state-empty"]')
        await page.waitForTimeout(220)
        await assertNoHorizontalOverflow(page, `${vp.key}-extensions-empty-${theme}`)

        const fExtEmpty = path.join(OUT_DIR, `${vp.key}-extensions-empty-${theme}.png`)
        await page.screenshot({ path: fExtEmpty, fullPage: false })
        screenshots.push(fExtEmpty)

        // Clear preview mode before Add
        await page.evaluate(() => {
          sessionStorage.removeItem('syntax.settings.preview-mode')
        })

        // 4. Add
        await page.goto(`${server.url}#/add`, { waitUntil: 'networkidle' })
        await page.waitForSelector('[data-testid="page-add"]')
        await page.waitForTimeout(240)
        await assertNoHorizontalOverflow(page, `${vp.key}-add-${theme}`)

        const fAdd = path.join(OUT_DIR, `${vp.key}-add-${theme}.png`)
        await page.screenshot({ path: fAdd, fullPage: false })
        screenshots.push(fAdd)

        await context.close()
      }
    }

    // End-to-end interactive check in real Chrome (desktop light)
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      colorScheme: 'light',
    })
    const page = await context.newPage()
    await page.goto(`${server.url}#/settings`, { waitUntil: 'networkidle' })
    await page.waitForSelector('[data-testid="page-settings"]')

    // Change Sound to Off and Sema shape to Cloud, reload, verify persisted
    await page.locator('[data-testid="settings-sound"] button', { hasText: 'Off' }).click()
    await page.locator('[data-testid="settings-sema-shape"] button', { hasText: 'Cloud' }).click()
    await page.reload({ waitUntil: 'networkidle' })
    await page.waitForSelector('[data-testid="page-settings"]')
    const soundPressed = await page
      .locator('[data-testid="settings-sound"] button', { hasText: 'Off' })
      .getAttribute('aria-pressed')
    assert(soundPressed === 'true', 'Expected Sound=Off to persist across browser reload')

    // Reset all settings asks first, then resets
    await page.click('[data-testid="settings-reset-all"]')
    await page.waitForSelector('[data-testid="settings-reset-dialog"]')
    await page.click('[data-testid="settings-reset-dialog-confirm"]')
    const soundOnAfterReset = await page
      .locator('[data-testid="settings-sound"] button', { hasText: 'On' })
      .getAttribute('aria-pressed')
    assert(soundOnAfterReset === 'true', 'Expected Sound=On after Reset all settings')

    // Add narrows in place, marks Added, and opens Library with outline
    await page.goto(`${server.url}#/add`, { waitUntil: 'networkidle' })
    await page.waitForSelector('[data-testid="add-catalog-list"]')
    const searchInput = page.locator('[data-testid="desktop-bar"] input[type="search"]')
    await searchInput.fill('scientific')
    await page.waitForTimeout(120)
    const popoverCount = await page.locator('[data-testid="search-results-panel"]').count()
    assert(popoverCount === 0, 'Search popover must not open over Add when narrowing in place')

    const firstAction = page.locator('[data-testid^="add-action-"]').first()
    await firstAction.click()
    assert((await firstAction.innerText()).trim() === 'Added', 'Expected button to read Added')
    await firstAction.click()
    await page.waitForSelector('[data-testid="page-library"]')
    const justAddedCount = await page.locator('.sx-lib-cover.is-just-added').count()
    assert(justAddedCount === 1, 'Expected newly added course cover to be outlined on Library')

    await context.close()

    console.log(
      JSON.stringify(
        {
          ok: true,
          screenshots,
        },
        null,
        2,
      ),
    )
  } finally {
    await browser.close()
    await server.stop()
  }
}

run().catch(err => {
  console.error(err)
  process.exit(1)
})
