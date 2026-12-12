import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { chromium, firefox } from 'playwright-core'

const OUT_DIR =
  process.env.SCREENSHOT_DIR || 'C:/Users/thetj/syntax-next-planning/scratch/X0/shots'
mkdirSync(OUT_DIR, { recursive: true })

function waitForServer(url, timeoutMs = 25000) {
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
      env: {
        ...process.env,
        VITE_SYNTAX_CHANNEL: 'dev',
        VITE_SYNTAX_SAMPLES: '1',
      },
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

function withTimeout(promise, ms) {
  return Promise.race([
    promise.then(() => 'completed'),
    new Promise(resolve => setTimeout(() => resolve('timed-out'), ms)),
  ])
}

async function verifyCrashInBrowser(browserType, browserName, baseUrl) {
  const browser = await browserType.launch({ headless: true })
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const page = await context.newPage()
    const consoleMessages = []
    page.on('console', msg => consoleMessages.push(msg.text()))

    await page.goto(`${baseUrl}?mods=demo,crash#/library`, { waitUntil: 'networkidle' })
    await page.waitForSelector('[data-testid="page-library"]')
    await page.waitForSelector('[data-testid="mod-fault-demo.crash"]')

    const cardCount = await page.locator('[data-testid="library-course-card"]').count()
    assert(cardCount >= 6, `[${browserName}] expected >= 6 sample cards after crash, got ${cardCount}`)

    const faultText = await page.locator('[data-testid="mod-fault-demo.crash"]').textContent()
    assert(
      faultText?.includes('Broken Demo Mod'),
      `[${browserName}] expected crash notice to name Broken Demo Mod, got ${faultText}`,
    )

    // Verify Library wrapper still rendered and filter strip stays interactive
    assert(
      (await page.locator('[data-testid="demo-library-wrapper"]').count()) === 1,
      `[${browserName}] expected demo library wrapper to remain active`,
    )
    const stripBtn = page.locator('[data-testid="library-strip"] button').nth(1)
    if ((await stripBtn.count()) > 0) {
      await stripBtn.click({ timeout: 2000 })
    }

    const hasCrashLog = consoleMessages.some(
      line => line.includes('"event":"mod.render_crash"') && line.includes('demo.crash'),
    )
    assert(hasCrashLog, `[${browserName}] expected structured mod.render_crash log`)

    await context.close()
    console.log(`[${browserName}] crash containment PASSED`)
  } finally {
    await browser.close()
  }
}

async function verifySafeModeAndContainmentInBrowser(browserType, browserName, baseUrl) {
  const browser = await browserType.launch({ headless: true })
  try {
    // 1. Safe mode via ?safe=1
    {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
      const page = await context.newPage()
      await page.goto(`${baseUrl}?safe=1&mods=demo#/`, { waitUntil: 'networkidle' })
      await page.waitForSelector('[data-testid="mod-safe-mode-notice"]')
      assert(
        (await page.locator('[data-testid="demo-home-island"]').count()) === 0,
        `[${browserName}] ?safe=1 must skip demo home island`,
      )
      await context.close()
    }

    // 2. Safe mode via hash #/?safe + sessionStorage latch across navigation + visible exit
    {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
      const page = await context.newPage()
      await page.goto(`${baseUrl}?mods=demo#/?safe`, { waitUntil: 'networkidle' })
      await page.waitForSelector('[data-testid="mod-safe-mode-notice"]')
      const latched = await page.evaluate(() =>
        sessionStorage.getItem('syntax.mods.safe-mode.v1'),
      )
      assert(latched === '1', `[${browserName}] expected safe mode latched in sessionStorage`)

      // Navigate to Library (no ?safe in hash) -> still in safe mode
      await page.click('[data-testid="desktop-bar"] [data-nav-tab="library"]')
      await page.waitForSelector('[data-testid="page-library"]')
      assert(
        (await page.locator('[data-testid="mod-safe-mode-notice"]').count()) === 1,
        `[${browserName}] safe mode must stay latched across navigation`,
      )
      assert(
        (await page.locator('[data-testid="demo-library-wrapper"]').count()) === 0,
        `[${browserName}] demo library wrapper must stay off in safe mode`,
      )

      // Click visible way out -> exits safe mode and activates wrapper
      await page.click('[data-testid="mod-exit-safe-mode"]')
      await page.waitForSelector('[data-testid="demo-library-wrapper"]')
      const latchAfterExit = await page.evaluate(() =>
        sessionStorage.getItem('syntax.mods.safe-mode.v1'),
      )
      assert(latchAfterExit === null, `[${browserName}] expected sessionStorage latch cleared on exit`)
      await context.close()
    }

    // 3. [data-extension] layout containment prevents fixed overlay from blocking host top bar
    {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
      const page = await context.newPage()
      await page.goto(`${baseUrl}?mods=demo#/`, { waitUntil: 'networkidle' })
      await page.waitForSelector('[data-testid="demo-home-island"]')

      await page.evaluate(() => {
        const modRoot = document.querySelector('[data-extension="demo.home-island"]')
        if (!modRoot) throw new Error('Missing [data-extension="demo.home-island"]')
        const overlay = document.createElement('div')
        overlay.style.cssText = 'position: fixed; inset: 0; z-index: 99999; background: rgba(255,0,0,0.2);'
        modRoot.appendChild(overlay)
      })

      await page.click('[data-testid="desktop-bar"] [data-nav-tab="library"]', { timeout: 2500 })
      await page.waitForSelector('[data-testid="page-library"]')
      await context.close()
    }

    console.log(`[${browserName}] safe mode + containment PASSED`)
  } finally {
    await browser.close()
  }
}

async function verifyLoopQuarantineInBrowser(browserType, browserName, baseUrl) {
  const userDataDir = mkdtempSync(path.join(os.tmpdir(), `syntax-x0-${browserName}-`))
  try {
    // Pass 1: open page with post-mount infinite loop mod -> confirm main thread freezes
    const ctx1 = await browserType.launchPersistentContext(userDataDir, {
      headless: true,
      viewport: { width: 1440, height: 900 },
    })
    try {
      const page1 = ctx1.pages()[0] || (await ctx1.newPage())
      await page1.goto(`${baseUrl}?mods=loop#/library`, { waitUntil: 'domcontentloaded' })
      await page1.waitForSelector('[data-testid="demo-loop-armed"]', {
        state: 'attached',
        timeout: 10000,
      })

      // Give the 250ms post-mount timer time to enter the infinite loop
      await new Promise(r => setTimeout(r, 600))

      const evalOutcome = await withTimeout(
        page1.evaluate(() => document.title).catch(() => 'closed'),
        1200,
      )
      assert(
        evalOutcome === 'timed-out',
        `[${browserName}] expected live tab to freeze on post-mount loop, got ${evalOutcome}`,
      )
    } finally {
      // Wait for browser close (Firefox may take up to ~30s to force-kill a hung content process)
      // so the profile lock is released before reopening the same userDataDir.
      await ctx1.close().catch(() => {})
      await new Promise(r => setTimeout(r, 400))
    }

    // Pass 2: reopen same profile -> boot mark quarantines Infinite Loop Mod and Library works
    const ctx2 = await browserType.launchPersistentContext(userDataDir, {
      headless: true,
      viewport: { width: 1440, height: 900 },
    })
    try {
      const page2 = ctx2.pages()[0] || (await ctx2.newPage())
      const consoleMessages = []
      page2.on('console', msg => consoleMessages.push(msg.text()))

      await page2.goto(`${baseUrl}?mods=loop#/library`, { waitUntil: 'networkidle' })
      await page2.waitForSelector('[data-testid="page-library"]')
      await page2.waitForSelector('[data-testid="mod-fault-demo.loop"]')

      const faultText = await page2.locator('[data-testid="mod-fault-demo.loop"]').textContent()
      assert(
        faultText?.includes('Infinite Loop Mod') && faultText?.includes('froze the page'),
        `[${browserName}] expected quarantine notice naming Infinite Loop Mod, got ${faultText}`,
      )

      // Prove Library stays responsive after quarantine
      const cards = await page2.locator('[data-testid="library-course-card"]').count()
      assert(cards >= 6, `[${browserName}] expected >= 6 cards after quarantine, got ${cards}`)

      const hasQuarantineLog = consoleMessages.some(
        line => line.includes('"event":"mod.hang_recovered"') && line.includes('demo.loop'),
      )
      assert(hasQuarantineLog, `[${browserName}] expected structured mod.hang_recovered log`)
    } finally {
      await ctx2.close()
    }

    console.log(`[${browserName}] post-mount loop freeze + quarantine recovery PASSED`)
  } finally {
    try {
      rmSync(userDataDir, { recursive: true, force: true })
    } catch {
      // Ignore transient Windows profile handle locks on temp dir cleanup.
    }
  }
}

async function captureScreenshots(baseUrl) {
  const saved = []
  const viewports = [
    { label: '1440x900', width: 1440, height: 900 },
    { label: '390x844', width: 390, height: 844 },
  ]

  const browser = await chromium.launch({ headless: true })
  try {
    for (const vp of viewports) {
      // 1. Home with demo island
      {
        const context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          colorScheme: 'light',
        })
        const page = await context.newPage()
        await page.goto(`${baseUrl}?mods=demo#/`, { waitUntil: 'networkidle' })
        await page.waitForSelector('[data-testid="demo-home-island"]')
        await page.waitForTimeout(300)
        const file = path.join(OUT_DIR, `home-demo-island-${vp.label}.png`)
        await page.screenshot({ path: file })
        saved.push(file)
        await context.close()
      }

      // 2. Library with wrapper
      {
        const context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          colorScheme: 'light',
        })
        const page = await context.newPage()
        await page.goto(`${baseUrl}?mods=demo#/library`, { waitUntil: 'networkidle' })
        await page.waitForSelector('[data-testid="demo-library-wrapper"]')
        await page.waitForTimeout(300)
        const file = path.join(OUT_DIR, `library-wrapper-${vp.label}.png`)
        await page.screenshot({ path: file })
        saved.push(file)
        await context.close()
      }

      // 3. Crash notice on Library
      {
        const context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          colorScheme: 'light',
        })
        const page = await context.newPage()
        await page.goto(`${baseUrl}?mods=demo,crash#/library`, { waitUntil: 'networkidle' })
        await page.waitForSelector('[data-testid="mod-fault-demo.crash"]')
        await page.waitForTimeout(300)
        const file = path.join(OUT_DIR, `crash-notice-${vp.label}.png`)
        await page.screenshot({ path: file })
        saved.push(file)
        await context.close()
      }

      // 4. Loop quarantine notice on Library (real boot-mark recovery)
      {
        const userDataDir = mkdtempSync(path.join(os.tmpdir(), `syntax-x0-shot-${vp.label}-`))
        try {
          const ctx1 = await chromium.launchPersistentContext(userDataDir, {
            headless: true,
            viewport: { width: vp.width, height: vp.height },
            colorScheme: 'light',
          })
          try {
            const p1 = ctx1.pages()[0] || (await ctx1.newPage())
            await p1.goto(`${baseUrl}?mods=loop#/library`, { waitUntil: 'domcontentloaded' })
            await p1.waitForSelector('[data-testid="demo-loop-armed"]', {
              state: 'attached',
              timeout: 10000,
            })
            await new Promise(r => setTimeout(r, 600))
          } finally {
            await ctx1.close().catch(() => {})
            await new Promise(r => setTimeout(r, 400))
          }

          const ctx2 = await chromium.launchPersistentContext(userDataDir, {
            headless: true,
            viewport: { width: vp.width, height: vp.height },
            colorScheme: 'light',
          })
          try {
            const p2 = ctx2.pages()[0] || (await ctx2.newPage())
            await p2.goto(`${baseUrl}?mods=loop#/library`, { waitUntil: 'networkidle' })
            await p2.waitForSelector('[data-testid="mod-fault-demo.loop"]')
            await p2.waitForTimeout(300)
            const file = path.join(OUT_DIR, `loop-quarantine-${vp.label}.png`)
            await p2.screenshot({ path: file })
            saved.push(file)
          } finally {
            await ctx2.close()
          }
        } finally {
          rmSync(userDataDir, { recursive: true, force: true })
        }
      }
    }
  } finally {
    await browser.close()
  }

  return saved
}

async function run() {
  const server = await startVite(5198)
  try {
    for (const [browserType, name] of [
      [chromium, 'chromium'],
      [firefox, 'firefox'],
    ]) {
      await verifyCrashInBrowser(browserType, name, server.url)
      await verifySafeModeAndContainmentInBrowser(browserType, name, server.url)
      await verifyLoopQuarantineInBrowser(browserType, name, server.url)
    }

    const screenshots = await captureScreenshots(server.url)
    console.log('ALL PLAYWRIGHT X0 CHECKS PASSED (CHROMIUM + FIREFOX)')
    console.log('SCREENSHOTS:')
    for (const file of screenshots) {
      console.log(`  ${file}`)
    }
  } finally {
    await server.stop()
  }
}

run().catch(err => {
  console.error(err)
  process.exit(1)
})
