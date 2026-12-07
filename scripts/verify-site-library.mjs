import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'

const CHROME_PATH = process.env.CHROME_PATH || '/home/tjninja/.local/bin/google-chrome'
const OUT_DIR = process.env.SCREENSHOT_DIR || '/home/tjninja/syntax-web-work/S3/screenshots'
mkdirSync(OUT_DIR, { recursive: true })

function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now()
  return new Promise((resolve, reject) => {
    async function poll() {
      try {
        const res = await fetch(url)
        if (res.ok) return resolve()
      } catch {
        // retry
      }
      if (Date.now() - start > timeoutMs) {
        return reject(new Error(`Timed out waiting for ${url}`))
      }
      setTimeout(poll, 250)
    }
    poll()
  })
}

async function startVite(channel, port) {
  const viteBin = path.resolve(process.cwd(), 'node_modules/vite/bin/vite.js')
  const child = spawn(
    process.execPath,
    [viteBin, '--port', String(port), '--strictPort', '--host', '127.0.0.1'],
    {
      cwd: process.cwd(),
      env: { ...process.env, VITE_SYNTAX_CHANNEL: channel },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  )
  let logs = ''
  child.stdout.on('data', d => {
    logs += d.toString()
  })
  child.stderr.on('data', d => {
    logs += d.toString()
  })
  const url = `http://127.0.0.1:${port}/`
  try {
    await waitForServer(url)
  } catch (err) {
    child.kill('SIGTERM')
    throw new Error(`${err.message}\n${logs}`)
  }
  return {
    url,
    stop: () =>
      new Promise(resolve => {
        child.once('exit', () => resolve())
        child.kill('SIGTERM')
        setTimeout(() => {
          child.kill('SIGKILL')
          resolve()
        }, 3000)
      }),
  }
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`)
  }
}

async function configurePage(page, { theme, previewMode, lastCount }) {
  await page.evaluate(
    ({ m, pm, lc }) => {
      localStorage.setItem('syntax.color-mode.v1', m)
      localStorage.setItem('mpm2d-brilliant-theme-v1', m)
      localStorage.removeItem('syntax.library.order.v1')
      if (lc !== undefined) {
        localStorage.setItem('syntax.library.last-count.v1', String(lc))
      }
      if (pm) {
        sessionStorage.setItem('syntax.library.preview-mode', pm)
      } else {
        sessionStorage.removeItem('syntax.library.preview-mode')
      }
      document.documentElement.dataset.theme = m
      document.documentElement.style.colorScheme = m
    },
    { m: theme, pm: previewMode, lc: lastCount },
  )
}

async function measureFirstCover(page) {
  return page.locator('[data-testid="library-course-card"] .sx-lib-cover').first().boundingBox()
}

async function run() {
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  })

  const screenshots = []
  const devServer = await startVite('dev', 5194)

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
        await page.goto(`${devServer.url}#/library`, { waitUntil: 'networkidle' })

        // 1. 3 courses
        await configurePage(page, { theme, previewMode: '3' })
        await page.goto(`${devServer.url}#/library`, { waitUntil: 'networkidle' })
        await page.reload({ waitUntil: 'networkidle' })
        await page.waitForSelector('[data-testid="library-grid"]')
        await page.waitForTimeout(260)

        assert(
          (await page.locator('[data-testid="library-strip"]').count()) === 0,
          'Expected no strip for 3 courses',
        )
        assert(
          (await page.locator('[data-testid="library-view-menu"]').count()) === 0,
          'Expected no view menu for 3 courses',
        )
        const cover3 = await measureFirstCover(page)
        assert(cover3 && cover3.width > 120, 'Expected visible 3-course cover')
        assert(
          Math.abs(cover3.width / cover3.height - 4 / 3) < 0.06,
          `Expected 4:3 cover ratio at 3 courses, got ${cover3.width}x${cover3.height}`,
        )

        const f3 = path.join(OUT_DIR, `${vp.key}-library-3-courses-${theme}.png`)
        await page.screenshot({ path: f3 })
        screenshots.push(f3)

        // 2. 40 courses
        await configurePage(page, { theme, previewMode: '40' })
        await page.goto(`${devServer.url}#/library`, { waitUntil: 'networkidle' })
        await page.reload({ waitUntil: 'networkidle' })
        await page.waitForSelector('[data-testid="library-strip"]')
        await page.waitForTimeout(280)

        const cover40 = await measureFirstCover(page)
        assert(cover40, 'Expected visible 40-course cover')
        assert(
          Math.abs(cover3.width - cover40.width) <= 2 &&
            Math.abs(cover3.height - cover40.height) <= 2,
          `Card size drifted between 3 and 40 courses on ${vp.key}: ${JSON.stringify(cover3)} vs ${JSON.stringify(cover40)}`,
        )

        // Verify no horizontal page overflow
        const pageOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth + 1,
        )
        assert(!pageOverflow, `Unexpected horizontal page overflow on ${vp.key}`)

        // Verify frosted glass arrow CSS uses backdrop-filter blur
        const arrowBackdrop = await page
          .locator('[data-testid="library-strip-next"]')
          .evaluate(el => {
            const s = getComputedStyle(el)
            return s.backdropFilter || s.webkitBackdropFilter || ''
          })
        assert(
          arrowBackdrop.includes('blur'),
          `Expected frosted glass backdrop-filter blur on strip arrow, got "${arrowBackdrop}"`,
        )

        const f40 = path.join(OUT_DIR, `${vp.key}-library-40-courses-${theme}.png`)
        await page.screenshot({ path: f40 })
        screenshots.push(f40)

        // 3. Narrowed grid (click "In progress" on strip, verify URL + reload + back on light desk)
        await page.click('[data-strip-state="in-progress"]')
        await page.waitForTimeout(320)
        assert(
          page.url().includes('show=in-progress'),
          `Expected URL to contain show=in-progress, got ${page.url()}`,
        )

        const fNarrow = path.join(OUT_DIR, `${vp.key}-library-narrowed-${theme}.png`)
        await page.screenshot({ path: fNarrow })
        screenshots.push(fNarrow)

        if (!vp.isPhone && theme === 'light') {
          // Reload keeps the chosen strip state
          await page.reload({ waitUntil: 'networkidle' })
          await page.waitForSelector('[data-strip-state="in-progress"][aria-selected="true"]')

          // Back undoes the chosen strip state
          await page.goBack({ waitUntil: 'networkidle' })
          await page.waitForSelector('[data-strip-state="all"][aria-selected="true"]')

          // Keyboard order menu + Escape check
          const trigger = page.locator('[data-testid="library-menu-trigger"]')
          await trigger.focus()
          await page.keyboard.press('Enter')
          await page.waitForSelector('[data-testid="library-menu-dropdown"]')
          await page.keyboard.press('Escape')
          assert(
            (await page.locator('[data-testid="library-menu-dropdown"]').count()) === 0,
            'Expected Escape to close order menu',
          )

          // Verify 400 courses keep identical cover size
          await configurePage(page, { theme, previewMode: '400' })
          await page.reload({ waitUntil: 'networkidle' })
          await page.waitForSelector('[data-testid="library-grid"]')
          const cover400 = await measureFirstCover(page)
          assert(
            cover400 &&
              Math.abs(cover400.width - cover40.width) <= 2 &&
              Math.abs(cover400.height - cover40.height) <= 2,
            `Card size drifted at 400 courses: ${JSON.stringify(cover400)} vs ${JSON.stringify(cover40)}`,
          )

          // Restore 40-course mode for nothing-found screenshot
          await configurePage(page, { theme, previewMode: '40' })
          await page.goto(`${devServer.url}#/library`, { waitUntil: 'networkidle' })
          await page.reload({ waitUntil: 'networkidle' })
          await page.waitForSelector('[data-testid="library-grid"]')
        } else {
          // Return to All before typing nothing-found query
          await page.click('[data-strip-state="all"]')
          await page.waitForTimeout(260)
        }

        // 4. Nothing found (search "trigonometry" in place)
        const searchSelector = vp.isPhone
          ? '[data-testid="phone-top-bar"] input[type="search"]'
          : '[data-testid="desktop-bar"] input[type="search"]'
        await page.fill(searchSelector, 'trigonometry')
        await page.waitForSelector('[data-testid="library-state-nothing-found"]')
        await page.waitForTimeout(200)

        const fNothing = path.join(OUT_DIR, `${vp.key}-library-nothing-found-${theme}.png`)
        await page.screenshot({ path: fNothing })
        screenshots.push(fNothing)

        // 5. Empty Library
        await configurePage(page, { theme, previewMode: 'empty' })
        await page.goto(`${devServer.url}#/library`, { waitUntil: 'networkidle' })
        await page.reload({ waitUntil: 'networkidle' })
        await page.waitForSelector('[data-testid="library-state-empty"]')
        await page.waitForTimeout(200)

        assert(
          (await page.locator('[data-testid="library-add-course"]').count()) === 0,
          'Expected no duplicate Add a course button in empty Library title row',
        )

        const fEmpty = path.join(OUT_DIR, `${vp.key}-library-empty-${theme}.png`)
        await page.screenshot({ path: fEmpty })
        screenshots.push(fEmpty)

        // 6. Loading state (with lastKnownCount=12 so strip + 2 rows of still shapes appear)
        await configurePage(page, { theme, previewMode: 'loading', lastCount: 12 })
        await page.goto(`${devServer.url}#/library`, { waitUntil: 'networkidle' })
        await page.reload({ waitUntil: 'networkidle' })
        await page.waitForSelector('[data-testid="library-state-loading"]')
        await page.waitForTimeout(160)

        const fLoading = path.join(OUT_DIR, `${vp.key}-library-loading-${theme}.png`)
        await page.screenshot({ path: fLoading })
        screenshots.push(fLoading)

        await context.close()
      }
    }

    // 7. Real default data check: clicking Analytic Geometry opens its real Course page
    {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        colorScheme: 'light',
      })
      const page = await context.newPage()
      await page.goto(`${devServer.url}#/library`, { waitUntil: 'networkidle' })
      await page.waitForSelector('[data-course-id="mpm2d-analytic-geometry"]')
      await page.click('[data-course-id="mpm2d-analytic-geometry"]')
      await page.waitForTimeout(300)
      assert(
        page.url().includes('#/course/mpm2d-analytic-geometry'),
        `Expected clicking card to open real Course page, got ${page.url()}`,
      )
      await context.close()
    }

    console.log('ALL PLAYWRIGHT LIBRARY CHECKS PASSED')
    console.log('SCREENSHOTS:')
    for (const file of screenshots) {
      console.log(`  ${file}`)
    }
  } finally {
    await browser.close()
    await devServer.stop()
  }
}

run().catch(err => {
  console.error(err)
  process.exit(1)
})
