import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'

const CHROME_PATH = process.env.CHROME_PATH || '/home/tjninja/.local/bin/google-chrome'
const OUT_DIR = process.env.SCREENSHOT_DIR || '/home/tjninja/syntax-web-work/S5'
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

async function setTheme(page, theme) {
  await page.evaluate(m => {
    localStorage.setItem('syntax.color-mode.v1', m)
    localStorage.setItem('mpm2d-brilliant-theme-v1', m)
    document.documentElement.dataset.theme = m
    document.documentElement.style.colorScheme = m
  }, theme)
}

async function run() {
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  })

  const screenshots = []
  const devServer = await startVite('dev', 5195)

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
        await page.goto(`${devServer.url}#/`, { waitUntil: 'networkidle' })
        await setTheme(page, theme)
        await page.reload({ waitUntil: 'networkidle' })
        await page.waitForSelector('[data-testid="page-home"]')

        const searchSelector = vp.isPhone
          ? '[data-testid="phone-top-bar"] input[type="search"]'
          : '[data-testid="desktop-bar"] input[type="search"]'
        const panelSelector = vp.isPhone
          ? '[data-testid="phone-top-bar"] [data-testid="search-results-panel"]'
          : '[data-testid="desktop-bar"] [data-testid="search-results-panel"]'

        // 1. Search with results
        await page.click(searchSelector)
        await page.fill(searchSelector, 'geo')
        await page.waitForSelector(panelSelector)
        await page.waitForTimeout(240)

        assert(
          (await page.locator('[data-testid="page-home"]').count()) === 1,
          'Page behind search panel must remain mounted',
        )
        const panelBox = await page.locator(panelSelector).boundingBox()
        assert(panelBox && panelBox.height > 150, `Expected visible search panel on ${vp.key}`)
        if (vp.isPhone) {
          assert(
            panelBox.y >= 54 && panelBox.y <= 58 && panelBox.height >= 700,
            `Expected phone search panel to fill under top bar, got ${JSON.stringify(panelBox)}`,
          )
        }

        const fResults = path.join(OUT_DIR, `${vp.key}-search-results-${theme}.png`)
        await page.screenshot({ path: fResults })
        screenshots.push(fResults)

        // Keyboard movement & Escape verification on desktop light
        if (!vp.isPhone && theme === 'light') {
          await page.keyboard.press('ArrowDown')
          const secondActive = await page
            .locator(`${panelSelector} [role="option"]`)
            .nth(1)
            .getAttribute('data-active')
          assert(secondActive === 'true', 'Expected ArrowDown to move active row to index 1')

          await page.keyboard.press('Escape')
          const clearedVal = await page.inputValue(searchSelector)
          assert(clearedVal === '', 'First Escape should empty search field')
          assert(
            (await page.locator(panelSelector).count()) === 1,
            'First Escape should keep panel open',
          )

          await page.keyboard.press('Escape')
          assert(
            (await page.locator(panelSelector).count()) === 0,
            'Second Escape should close panel',
          )
          await page.click(searchSelector)
        }

        // 2. Search with no matches
        await page.fill(searchSelector, 'trigonometryxyz')
        await page.waitForSelector(`${panelSelector} [data-testid="search-nothing-found"]`)
        await page.waitForTimeout(180)

        const fNone = path.join(OUT_DIR, `${vp.key}-search-none-${theme}.png`)
        await page.screenshot({ path: fNone })
        screenshots.push(fNone)

        // 3. Welcome screen
        await page.goto(`${devServer.url}#/welcome`, { waitUntil: 'networkidle' })
        await page.waitForSelector('[data-testid="page-welcome"]')
        await page.waitForSelector('[data-testid="welcome-sema"] svg.sema-svg')
        await page.waitForTimeout(320)

        // Check zero horizontal overflow
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth + 1,
        )
        assert(!overflow, `Unexpected horizontal overflow on Welcome (${vp.key} ${theme})`)

        // Check Welcome lead is above fold on phone
        const leadBox = await page.locator('[data-testid="welcome-lead-action"]').boundingBox()
        assert(leadBox, 'Expected Welcome lead button')
        if (vp.isPhone) {
          assert(
            leadBox.y + leadBox.height <= vp.height - 60,
            `Expected Welcome lead button above phone fold, got bottom=${leadBox.y + leadBox.height}`,
          )
        }

        const fWelcome = path.join(OUT_DIR, `${vp.key}-welcome-${theme}.png`)
        await page.screenshot({ path: fWelcome })
        screenshots.push(fWelcome)

        // 4. Close screenshot of Sema on desktop to verify blue Sema with a face
        if (!vp.isPhone) {
          const semaBox = await page.locator('[data-testid="welcome-sema"]').boundingBox()
          assert(semaBox && semaBox.width > 40, 'Expected visible Sema on Welcome')
          const pad = 24
          const fSema = path.join(OUT_DIR, `sema-close-${theme}.png`)
          await page.screenshot({
            path: fSema,
            clip: {
              x: Math.max(0, semaBox.x - pad),
              y: Math.max(0, semaBox.y - pad),
              width: semaBox.width + pad * 2,
              height: semaBox.height + pad * 2,
            },
          })
          screenshots.push(fSema)
        }

        await context.close()
      }
    }

    // 5. Real Welcome lead click opens first lesson cleanly
    {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        colorScheme: 'light',
      })
      const page = await context.newPage()
      await page.goto(`${devServer.url}#/welcome`, { waitUntil: 'networkidle' })
      await page.waitForSelector('[data-testid="welcome-lead-action"]')
      await page.click('[data-testid="welcome-lead-action"]')
      await page.waitForSelector('[data-testid="site-frame-fullscreen"]')
      assert(
        page.url().includes('/course/mpm2d-analytic-geometry/lesson/u2-l1-slopes'),
        `Expected Welcome lead to open first lesson, got ${page.url()}`,
      )
      await context.close()
    }

    console.log('ALL PLAYWRIGHT S5 CHECKS PASSED')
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
