import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'

const CHROME_PATH = process.env.CHROME_PATH || '/home/tjninja/.local/bin/google-chrome'
const OUT_DIR = process.env.SCREENSHOT_DIR || '/home/tjninja/syntax-web-work/S4/screenshots'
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

async function startVite(port) {
  const viteBin = path.resolve(process.cwd(), 'node_modules/vite/bin/vite.js')
  const child = spawn(
    process.execPath,
    [viteBin, '--port', String(port), '--strictPort', '--host', '127.0.0.1'],
    {
      cwd: process.cwd(),
      env: { ...process.env, VITE_SYNTAX_CHANNEL: 'dev' },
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

async function setColorMode(page, mode) {
  await page.evaluate(m => {
    localStorage.setItem('syntax.color-mode.v1', m)
    localStorage.setItem('mpm2d-brilliant-theme-v1', m)
    document.documentElement.dataset.theme = m
    document.documentElement.style.colorScheme = m
  }, mode)
}

async function openWithTheme(page, url, theme) {
  await page.goto(url, { waitUntil: 'networkidle' })
  await setColorMode(page, theme)
  await page.goto(url, { waitUntil: 'networkidle' })
  await page.waitForSelector('[data-testid="activity-timeline"]')
  await page.waitForTimeout(320)
}

async function run() {
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  })

  const screenshots = []
  const server = await startVite(5196)

  try {
    const viewports = [
      { label: 'desk-1280x800', width: 1280, height: 800, isPhone: false },
      { label: 'phone-390x844', width: 390, height: 844, isPhone: true },
    ]

    for (const vp of viewports) {
      for (const theme of ['light', 'dark']) {
        const context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          colorScheme: theme,
        })
        const page = await context.newPage()

        // 1. Home with full timeline
        await openWithTheme(page, `${server.url}?homePreview=three-in-progress`, theme)

        const overflow = await page.evaluate(() => ({
          scrollW: document.documentElement.scrollWidth,
          innerW: window.innerWidth,
        }))
        assert(
          overflow.scrollW <= overflow.innerW + 1,
          `Horizontal overflow on ${vp.label} full ${theme}: ${overflow.scrollW} > ${overflow.innerW}`,
        )

        // Left-edge alignment across Sema, lead cover, row headings, and Learning activity heading
        const edges = await page.evaluate(() => {
          const leftOf = sel => {
            const el = document.querySelector(sel)
            return el ? Math.round(el.getBoundingClientRect().left) : null
          }
          return {
            sema: leftOf('[data-testid="home-sema"]'),
            leadCover: leftOf('[data-testid="lead-cover"]'),
            activityHeading: leftOf('#sx-learning-activity-heading'),
          }
        })
        assert(
          edges.sema !== null &&
            edges.leadCover !== null &&
            edges.activityHeading !== null &&
            Math.abs(edges.sema - edges.activityHeading) <= 2 &&
            Math.abs(edges.leadCover - edges.activityHeading) <= 2,
          `Expected Learning activity heading aligned to Home left edge on ${vp.label}, got ${JSON.stringify(edges)}`,
        )

        // On phone, confirm calendar starts scrolled to today with left fog > 0 and right fog == 0
        if (vp.isPhone) {
          const scrollMetrics = await page.evaluate(() => {
            const scroller = document.querySelector('[data-testid="activity-scroll-window"]')
            if (!scroller) return null
            return {
              scrollWidth: scroller.scrollWidth,
              clientWidth: scroller.clientWidth,
              scrollLeft: Math.round(scroller.scrollLeft),
              fadeOld: scroller.style.getPropertyValue('--fade-old'),
              fadeNew: scroller.style.getPropertyValue('--fade-new'),
            }
          })
          assert(
            scrollMetrics &&
              scrollMetrics.scrollWidth > scrollMetrics.clientWidth &&
              scrollMetrics.scrollLeft > 100 &&
              scrollMetrics.fadeOld === '32px' &&
              scrollMetrics.fadeNew === '0px',
            `Expected phone calendar scrolled to today with fog on left, got ${JSON.stringify(scrollMetrics)}`,
          )
        }

        const fullFile = path.join(OUT_DIR, `${vp.label}-home-full-${theme}.png`)
        await page.screenshot({ path: fullFile, fullPage: true })
        screenshots.push(fullFile)

        // Check Home height consistency: 2 courses vs 3 courses + Try next in same activity state
        const heightFull = await page.evaluate(() => document.documentElement.scrollHeight)

        // 2. Day popup open (hover on desk, tap on phone)
        await page.evaluate(() => {
          const el = document.querySelector('[data-testid="activity-timeline"]')
          if (!el) return
          const top = el.getBoundingClientRect().top + window.scrollY - 76
          window.scrollTo({ top: Math.max(0, top), behavior: 'instant' })
        })
        await page.waitForTimeout(160)

        const targetDay = page.locator('[data-date="2026-12-07"]')
        if (vp.isPhone) {
          await targetDay.dispatchEvent('pointerdown', { pointerType: 'touch', bubbles: true })
        } else {
          await targetDay.hover()
        }
        await page.waitForTimeout(140)

        const dayPopupText = await page.locator('[data-testid="activity-popup"]').textContent()
        const dayPopupHidden = await page.locator('[data-testid="activity-popup"]').isHidden()
        assert(
          !dayPopupHidden && dayPopupText?.includes('6 lessons finished'),
          `Expected visible day popup on ${vp.label} ${theme}, got hidden=${dayPopupHidden} text=${dayPopupText}`,
        )

        const dayPopupFile = path.join(OUT_DIR, `${vp.label}-day-popup-${theme}.png`)
        await page.screenshot({ path: dayPopupFile })
        screenshots.push(dayPopupFile)

        // Escape closes day popup
        await page.keyboard.press('Escape')
        await page.waitForTimeout(80)
        assert(
          await page.locator('[data-testid="activity-popup"]').isHidden(),
          `Expected Escape to close day popup on ${vp.label} ${theme}`,
        )

        // 3. Bar popup open
        await page.evaluate(isPhone => {
          if (isPhone) {
            window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })
            return
          }
          const el = document.querySelector('[data-testid="activity-timeline"]')
          if (!el) return
          const top = el.getBoundingClientRect().top + window.scrollY - 76
          window.scrollTo({ top: Math.max(0, top), behavior: 'instant' })
        }, vp.isPhone)
        await page.waitForTimeout(160)

        const lastBar = page.locator('[data-testid="activity-chart-bars"] .sx-activity-bucket').last()
        if (vp.isPhone) {
          await lastBar.dispatchEvent('pointerdown', { pointerType: 'touch', bubbles: true })
        } else {
          await lastBar.hover()
        }
        await page.waitForTimeout(240)

        const barPopupHidden = await page.locator('[data-testid="activity-popup"]').isHidden()
        const barDimming = await page
          .locator('[data-testid="activity-chart-bars"]')
          .getAttribute('data-dimming')
        assert(
          !barPopupHidden && barDimming === 'true',
          `Expected bar popup and dimming on ${vp.label} ${theme}, got hidden=${barPopupHidden} dimming=${barDimming}`,
        )

        const barPopupFile = path.join(OUT_DIR, `${vp.label}-bar-popup-${theme}.png`)
        await page.screenshot({ path: barPopupFile })
        screenshots.push(barPopupFile)

        // 4. Two courses height parity check (desktop and phone)
        await openWithTheme(page, `${server.url}?homePreview=two-courses`, theme)
        const heightTwo = await page.evaluate(() => document.documentElement.scrollHeight)
        console.log(`Height check (${vp.label} ${theme}): two-courses=${heightTwo}px, full=${heightFull}px`)
        assert(
          Math.abs(heightTwo - heightFull) <= 4,
          `Expected Home height parity on ${vp.label} ${theme}, got two-courses=${heightTwo}px vs full=${heightFull}px`,
        )

        // 5. New learner (empty)
        await openWithTheme(page, `${server.url}?homePreview=activity-empty`, theme)
        const emptyText = await page.locator('[data-testid="activity-empty-notice"]').textContent()
        assert(
          emptyText?.includes('Finish a lesson to add your first day.'),
          `Expected empty notice on ${vp.label} ${theme}, got ${emptyText}`,
        )
        const emptyFile = path.join(OUT_DIR, `${vp.label}-empty-${theme}.png`)
        await page.screenshot({ path: emptyFile, fullPage: true })
        screenshots.push(emptyFile)

        // 6. Loading state
        await openWithTheme(page, `${server.url}?homePreview=loading`, theme)
        assert(
          (await page.locator('[data-testid="activity-loading-placeholder"]').count()) === 1,
          `Expected loading placeholder on ${vp.label} ${theme}`,
        )
        const loadingFile = path.join(OUT_DIR, `${vp.label}-loading-${theme}.png`)
        await page.screenshot({ path: loadingFile, fullPage: true })
        screenshots.push(loadingFile)

        await context.close()
      }
    }

    // Reduced motion check
    {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        reducedMotion: 'reduce',
      })
      const page = await context.newPage()
      await openWithTheme(page, `${server.url}?homePreview=three-in-progress`, 'light')
      const reducedAttr = await page
        .locator('[data-testid="activity-timeline"]')
        .getAttribute('data-reduced-motion')
      assert(reducedAttr === 'true', `Expected data-reduced-motion="true", got ${reducedAttr}`)
      await context.close()
    }

    console.log('ALL PLAYWRIGHT ACTIVITY CHECKS PASSED')
    console.log('SCREENSHOTS:')
    for (const file of screenshots) {
      console.log(`  ${file}`)
    }
  } finally {
    await browser.close()
    await server.stop()
  }
}

run().catch(err => {
  console.error(err)
  process.exit(1)
})
