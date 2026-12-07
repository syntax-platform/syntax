import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'

const CHROME_PATH = process.env.CHROME_PATH || '/home/tjninja/.local/bin/google-chrome'
const OUT_DIR = process.env.SCREENSHOT_DIR || '/home/tjninja/syntax-web-work/S2/screenshots'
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

async function run() {
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  })

  const screenshots = []
  const server = await startVite(5194)

  try {
    const viewports = [
      { label: 'desk-1280x800', width: 1280, height: 800, isPhone: false },
      { label: 'phone-390x844', width: 390, height: 844, isPhone: true },
    ]

    const scenarios = [
      { key: 'three-in-progress', query: '?homePreview=three-in-progress' },
      { key: 'nothing-to-continue', query: '?homePreview=nothing-to-continue' },
      { key: 'loading', query: '?homePreview=loading' },
    ]

    for (const vp of viewports) {
      for (const theme of ['light', 'dark']) {
        const context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          colorScheme: theme,
        })
        const page = await context.newPage()

        for (const scenario of scenarios) {
          await page.goto(`${server.url}${scenario.query}`, { waitUntil: 'networkidle' })
          await setColorMode(page, theme)
          await page.goto(`${server.url}${scenario.query}`, { waitUntil: 'networkidle' })
          await page.waitForSelector('[data-testid="page-home"]')
          await page.waitForTimeout(320)

          // Verify zero horizontal overflow at page root
          const overflow = await page.evaluate(() => ({
            scrollW: document.documentElement.scrollWidth,
            innerW: window.innerWidth,
          }))
          assert(
            overflow.scrollW <= overflow.innerW + 1,
            `Horizontal overflow on ${vp.label} ${scenario.key} ${theme}: ${overflow.scrollW} > ${overflow.innerW}`,
          )

          if (scenario.key === 'three-in-progress') {
            const semaTabIndex = await page
              .locator('[data-testid="home-sema"] svg')
              .getAttribute('tabindex')
            assert(semaTabIndex === '-1', `Expected Sema svg tabindex="-1", got ${semaTabIndex}`)

            // Left-edge alignment check across Sema, lead cover, Also in progress heading, Activity heading
            const edges = await page.evaluate(() => {
              const leftOf = sel => {
                const el = document.querySelector(sel)
                return el ? Math.round(el.getBoundingClientRect().left) : null
              }
              return {
                sema: leftOf('[data-testid="home-sema"]'),
                leadCover: leftOf('[data-testid="lead-cover"]'),
                alsoHeading: leftOf('#sx-home-also-heading'),
                tryNextHeading: leftOf('#sx-home-try-next-heading'),
                activityHeading: leftOf('#sx-learning-activity-heading'),
              }
            })
            assert(
              edges.sema !== null &&
                edges.leadCover !== null &&
                Math.abs(edges.sema - edges.leadCover) <= 2 &&
                Math.abs(edges.leadCover - edges.alsoHeading) <= 2 &&
                Math.abs(edges.leadCover - edges.tryNextHeading) <= 2 &&
                Math.abs(edges.leadCover - edges.activityHeading) <= 2,
              `Expected all Home regions aligned to one left edge on ${vp.label}, got ${JSON.stringify(edges)}`,
            )

            // On phone, verify the filled word sits completely above the floating bottom bar
            if (vp.isPhone) {
              const phoneFit = await page.evaluate(() => {
                const verb = document.querySelector('[data-testid="home-lead-verb"]')
                const bar = document.querySelector('.sx-phone-bottom-bar')
                if (!verb || !bar) return null
                return {
                  verbBottom: Math.round(verb.getBoundingClientRect().bottom),
                  barTop: Math.round(bar.getBoundingClientRect().top),
                }
              })
              assert(
                phoneFit && phoneFit.verbBottom <= phoneFit.barTop,
                `Expected lead filled word above phone bottom bar, got ${JSON.stringify(phoneFit)}`,
              )
            }
          }

          if (scenario.key === 'nothing-to-continue') {
            const stateHeading = await page
              .locator('[data-testid="home-state-all-finished"]')
              .textContent()
            assert(
              stateHeading?.includes("You've finished every course in your Library"),
              `Expected all-finished state heading, got ${stateHeading}`,
            )
          }

          if (scenario.key === 'loading') {
            assert(
              (await page.locator('[data-testid="home-loading"]').count()) === 1,
              'Expected loading skeleton',
            )
            assert(
              (await page.locator('[data-testid="activity-placeholder"][data-loading="true"]').count()) === 1,
              'Expected activity placeholder in loading state',
            )
          }

          // Capture viewport screenshot
          const file = path.join(OUT_DIR, `${vp.label}-home-${scenario.key}-${theme}.png`)
          await page.screenshot({ path: file })
          screenshots.push(file)

          // Also capture full-page screenshot + Sema closeup for three-in-progress
          if (scenario.key === 'three-in-progress') {
            const fullFile = path.join(
              OUT_DIR,
              `${vp.label}-home-${scenario.key}-full-${theme}.png`,
            )
            await page.screenshot({ path: fullFile, fullPage: true })
            screenshots.push(fullFile)

            if (!vp.isPhone) {
              // Verify "Last 365 days" right-aligns to the same right edge as "See all"
              const rightEdges = await page.evaluate(() => {
                const seeAll = document.querySelector('[data-testid="home-try-next-see-all"]')
                const range = document.querySelector('.sx-activity-range')
                if (!seeAll || !range) return null
                return {
                  seeAllRight: Math.round(seeAll.getBoundingClientRect().right),
                  rangeRight: Math.round(range.getBoundingClientRect().right),
                }
              })
              assert(
                rightEdges && Math.abs(rightEdges.seeAllRight - rightEdges.rangeRight) <= 14,
                `Expected "Last 365 days" at row right edge like "See all", got ${JSON.stringify(rightEdges)}`,
              )

              // Close-up screenshot of Sema alone to confirm blue Sema with a clear face
              const semaClip = await page.locator('[data-testid="home-sema"]').boundingBox()
              if (semaClip) {
                const semaFile = path.join(OUT_DIR, `sema-closeup-${theme}.png`)
                await page.screenshot({
                  path: semaFile,
                  clip: {
                    x: Math.max(0, Math.floor(semaClip.x - 16)),
                    y: Math.max(0, Math.floor(semaClip.y - 16)),
                    width: Math.ceil(semaClip.width + 32),
                    height: Math.ceil(semaClip.height + 32),
                  },
                })
                screenshots.push(semaFile)
              }
            }
          }
        }

        await context.close()
      }
    }

    // Real-data navigation check: lead opens real lesson, card opens real course page
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 } })
      const page = await context.newPage()
      await page.goto(server.url, { waitUntil: 'networkidle' })
      await page.waitForSelector('[data-testid="home-lead"]')

      // Press real lead -> opens real lesson in fullscreen layer
      await page.click('[data-testid="home-lead"]')
      await page.waitForSelector('[data-testid="site-frame-fullscreen"]')
      const hashAfterLead = await page.evaluate(() => window.location.hash)
      assert(
        hashAfterLead.includes('/course/') && hashAfterLead.includes('/lesson/'),
        `Expected lead click to open real lesson route, got ${hashAfterLead}`,
      )

      // Return to Home and press a course card -> opens real course page
      await page.goto(`${server.url}?homePreview=three-in-progress`, { waitUntil: 'networkidle' })
      await page.waitForSelector('[data-testid="course-card-thinking-in-code"]')
      await page.click('[data-testid="course-card-thinking-in-code"]')
      await page.waitForTimeout(300)
      const hashAfterCard = await page.evaluate(() => window.location.hash)
      assert(
        hashAfterCard.includes('/course/thinking-in-code') && !hashAfterCard.includes('/lesson/'),
        `Expected card click to open real course page, got ${hashAfterCard}`,
      )

      await context.close()
    }

    // Reduced motion check: Sema pauses cleanly after initial paint
    {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        reducedMotion: 'reduce',
      })
      const page = await context.newPage()
      await page.goto(`${server.url}?homePreview=three-in-progress`, { waitUntil: 'networkidle' })
      await page.waitForTimeout(260)
      const paused = await page
        .locator('[data-testid="home-sema"]')
        .getAttribute('data-animation-paused')
      assert(paused === 'true', `Expected Sema paused under reduced motion, got ${paused}`)
      await context.close()
    }

    console.log('ALL PLAYWRIGHT HOME CHECKS PASSED')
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
