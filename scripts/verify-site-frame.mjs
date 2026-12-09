import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'

const CHROME_PATH = process.env.CHROME_PATH || '/home/tjninja/.local/bin/google-chrome'
const OUT_DIR = process.env.SCREENSHOT_DIR || '/home/tjninja/syntax-web-work/D1/screenshots'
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
  const devServer = await startVite('dev', 5191)
  const betaServer = await startVite('beta', 5192)
  const stableServer = await startVite('stable', 5193)

  try {
    // 1. Desktop checks + screenshots on Dev channel (1280x800, light and dark)
    for (const theme of ['light', 'dark']) {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        colorScheme: theme,
      })
      const page = await context.newPage()
      await page.goto(devServer.url, { waitUntil: 'networkidle' })
      await setColorMode(page, theme)
      await page.reload({ waitUntil: 'networkidle' })

      // Verify Dev mark and rainbow class
      const devBadge = page.locator('[data-testid="desktop-bar"] [data-testid="channel-badge"]')
      assert((await devBadge.textContent()) === 'Dev', 'Expected Dev badge on dev channel')
      assert(
        (await devBadge.getAttribute('class'))?.includes('sx-mark-rainbow'),
        'Expected sx-mark-rainbow class on Dev badge',
      )

      // Screenshot Home (includes Dev mark)
      const homeFile = path.join(OUT_DIR, `desk-1280x800-home-${theme}-dev.png`)
      await page.screenshot({ path: homeFile })
      screenshots.push(homeFile)

      // Focused Dev mark close-up
      const markClip = await page.locator('[data-testid="desktop-bar"] .sx-mark').boundingBox()
      if (markClip) {
        const markFile = path.join(OUT_DIR, `mark-dev-${theme}.png`)
        await page.screenshot({
          path: markFile,
          clip: {
            x: Math.max(0, markClip.x - 16),
            y: Math.max(0, markClip.y - 12),
            width: markClip.width + 32,
            height: markClip.height + 24,
          },
        })
        screenshots.push(markFile)
      }

      // Click Library tab and verify pill moves
      const homeBefore = await page
        .locator('[data-testid="desktop-bar"] [data-nav-tab="home"] [data-testid="active-tab-pill"]')
        .count()
      assert(homeBefore === 1, 'Expected active pill on Home tab initially')

      await page.click('[data-testid="desktop-bar"] [data-nav-tab="library"]')
      await page.waitForSelector('[data-testid="page-library"]')
      await page.waitForTimeout(320)

      const libAfter = await page
        .locator(
          '[data-testid="desktop-bar"] [data-nav-tab="library"] [data-testid="active-tab-pill"]',
        )
        .count()
      assert(libAfter === 1, 'Expected active pill to move to Library tab')

      const libFile = path.join(OUT_DIR, `desk-1280x800-library-${theme}.png`)
      await page.screenshot({ path: libFile })
      screenshots.push(libFile)

      // Test Ctrl+K focuses search
      await page.keyboard.press('Control+k')
      const focusedType = await page.evaluate(() => {
        const el = document.activeElement
        return el instanceof HTMLInputElement ? el.type : null
      })
      assert(focusedType === 'search', 'Expected Ctrl+K to focus the search input')
      await page.keyboard.press('Escape')

      // Visit Profile -> Settings so back bubble reads "Profile"
      await page.click('[data-testid="profile-button"]')
      // Signed in or in the demo the button opens the profile dropdown (D1); its first row goes to Profile.
      const profileRow = page.locator('[data-testid="profile-menu-profile"]')
      if (await profileRow.isVisible().catch(() => false)) await profileRow.click()
      await page.waitForSelector('[data-testid="page-profile"]')
      await page.click('[data-testid="profile-settings-link"]')
      await page.waitForSelector('[data-testid="page-settings"]')
      await page.waitForTimeout(320)

      const backText = await page.locator('[data-testid="settings-back-bubble"]').textContent()
      assert(backText?.includes('Profile'), `Expected back bubble to say Profile, got ${backText}`)

      const settingsFile = path.join(OUT_DIR, `desk-1280x800-settings-${theme}.png`)
      await page.screenshot({ path: settingsFile })
      screenshots.push(settingsFile)

      await context.close()
    }

    // 2. Phone checks + screenshots (390x844, light and dark)
    for (const theme of ['light', 'dark']) {
      const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
        colorScheme: theme,
      })
      const page = await context.newPage()
      await page.goto(devServer.url, { waitUntil: 'networkidle' })
      await setColorMode(page, theme)
      await page.reload({ waitUntil: 'networkidle' })

      const phoneBarVisible = await page.locator('[data-testid="phone-bottom-bar"]').isVisible()
      const deskBarVisible = await page.locator('[data-testid="desktop-bar"]').isVisible()
      assert(phoneBarVisible, 'Expected phone bottom bar visible at 390px')
      assert(!deskBarVisible, 'Expected desktop bar hidden at 390px')

      const homePhoneFile = path.join(OUT_DIR, `phone-390x844-home-${theme}.png`)
      await page.screenshot({ path: homePhoneFile })
      screenshots.push(homePhoneFile)

      // Press Library tab on floating phone bar
      await page.click('[data-testid="phone-bottom-bar"] [data-nav-tab="library"]')
      await page.waitForSelector('[data-testid="page-library"]')
      await page.waitForTimeout(320)
      const phoneLibPill = await page
        .locator(
          '[data-testid="phone-bottom-bar"] [data-nav-tab="library"] [data-testid="phone-active-pill"]',
        )
        .count()
      assert(phoneLibPill === 1, 'Expected phone bottom pill to move to Library')

      const libPhoneFile = path.join(OUT_DIR, `phone-390x844-library-${theme}.png`)
      await page.screenshot({ path: libPhoneFile })
      screenshots.push(libPhoneFile)

      // Navigate to Settings via Profile
      await page.click('[data-testid="phone-bottom-bar"] [data-nav-tab="profile"]')
      await page.waitForSelector('[data-testid="page-profile"]')
      await page.click('[data-testid="phone-top-bar"] a[href="#/settings"]')
      await page.waitForSelector('[data-testid="page-settings"]')
      await page.waitForTimeout(320)

      const settingsPhoneFile = path.join(OUT_DIR, `phone-390x844-settings-${theme}.png`)
      await page.screenshot({ path: settingsPhoneFile })
      screenshots.push(settingsPhoneFile)

      // Verify phone bar hides on lesson route
      await page.goto(`${devServer.url}#/course/mpm2d-analytic-geometry/lesson/u2-l1-slopes`, {
        waitUntil: 'networkidle',
      })
      await page.waitForSelector('[data-testid="site-frame-fullscreen"]')
      const phoneBarOnLesson = await page.locator('[data-testid="phone-bottom-bar"]').count()
      assert(phoneBarOnLesson === 0, 'Expected phone bottom bar hidden on lesson route')

      await context.close()
    }

    // 3. Beta channel checks + screenshots (light & dark)
    for (const theme of ['light', 'dark']) {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        colorScheme: theme,
      })
      const page = await context.newPage()
      await page.goto(betaServer.url, { waitUntil: 'networkidle' })
      await setColorMode(page, theme)
      await page.reload({ waitUntil: 'networkidle' })

      const betaBadge = page.locator('[data-testid="desktop-bar"] [data-testid="channel-badge"]')
      assert((await betaBadge.textContent()) === 'Beta', 'Expected Beta badge on beta channel')
      assert(
        (await betaBadge.getAttribute('class'))?.includes('sx-mark-rainbow'),
        'Expected sx-mark-rainbow class on Beta badge',
      )

      const betaHomeFile = path.join(OUT_DIR, `desk-1280x800-home-${theme}-beta.png`)
      await page.screenshot({ path: betaHomeFile })
      screenshots.push(betaHomeFile)

      const markClip = await page.locator('[data-testid="desktop-bar"] .sx-mark').boundingBox()
      if (markClip) {
        const markFile = path.join(OUT_DIR, `mark-beta-${theme}.png`)
        await page.screenshot({
          path: markFile,
          clip: {
            x: Math.max(0, markClip.x - 16),
            y: Math.max(0, markClip.y - 12),
            width: markClip.width + 32,
            height: markClip.height + 24,
          },
        })
        screenshots.push(markFile)
      }

      await context.close()
    }

    // 4. Stable channel check: plain mark, no channel badge, no rainbow class
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 } })
      const page = await context.newPage()
      await page.goto(stableServer.url, { waitUntil: 'networkidle' })
      const badgeCount = await page
        .locator('[data-testid="desktop-bar"] [data-testid="channel-badge"]')
        .count()
      const rainbowCount = await page
        .locator('[data-testid="desktop-bar"] .sx-mark-rainbow')
        .count()
      assert(badgeCount === 0, 'Expected no channel badge on stable channel')
      assert(rainbowCount === 0, 'Expected no rainbow class on stable channel')
      await context.close()
    }

    // 5. Reduced motion stops the rainbow animation
    {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        reducedMotion: 'reduce',
      })
      const page = await context.newPage()
      await page.goto(devServer.url, { waitUntil: 'networkidle' })
      const animState = await page
        .locator('[data-testid="desktop-bar"] [data-testid="channel-badge"]')
        .evaluate(el => {
          const style = getComputedStyle(el)
          return {
            animationName: style.animationName,
            animationPlayState: style.animationPlayState,
          }
        })
      assert(
        animState.animationName === 'none' || animState.animationPlayState === 'paused',
        `Expected reduced motion to stop rainbow animation, got ${JSON.stringify(animState)}`,
      )
      await context.close()
    }

    console.log('ALL PLAYWRIGHT FRAME CHECKS PASSED')
    console.log('SCREENSHOTS:')
    for (const file of screenshots) {
      console.log(`  ${file}`)
    }
  } finally {
    await browser.close()
    await Promise.all([devServer.stop(), betaServer.stop(), stableServer.stop()])
  }
}

run().catch(err => {
  console.error(err)
  process.exit(1)
})
