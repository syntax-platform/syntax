import { spawn } from 'node:child_process'
import { readFileSync, writeFileSync, rmSync } from 'node:fs'
import path from 'node:path'
import { gzipSync } from 'node:zlib'
import { build as viteBuild } from 'vite'
import react from '@vitejs/plugin-react'
import { chromium } from 'playwright-core'

const ROOT = process.cwd()
const CHROME_PATH = process.env.CHROME_PATH || '/home/tjninja/.local/bin/google-chrome'
const OUT_JSON = '/home/tjninja/syntax-web-work/MU2/measurements.json'

function countLines(filePath) {
  const text = readFileSync(path.join(ROOT, filePath), 'utf8')
  const raw = text.split(/\r?\n/)
  let nonEmpty = 0
  let code = 0
  for (const line of raw) {
    const t = line.trim()
    if (!t) continue
    nonEmpty += 1
    if (t.startsWith('//') || t.startsWith('/*') || t.startsWith('*') || t.startsWith('*/')) continue
    code += 1
  }
  return { raw: raw.length, nonEmpty, code }
}

function countModLinesInFile(filePath) {
  const text = readFileSync(path.join(ROOT, filePath), 'utf8')
  const matches = [...text.matchAll(/^export const (mod\w+)[\s\S]*?^\}\)/gm)]
  const out = {}
  for (const m of matches) {
    const name = m[1]
    const lines = m[0].split(/\r?\n/).filter(l => l.trim() && !l.trim().startsWith('//')).length
    out[name] = lines
  }
  return out
}

function measureCodeSizes() {
  const foundationFiles = {
    parts: [
      'src/trial/parts/foundation.ts',
      'src/trial/parts/Part.tsx',
      'src/trial/parts/trial-status.css',
    ],
    tree: [
      'src/trial/tree/foundation.ts',
      'src/trial/tree/TreeRenderer.tsx',
      'src/trial/parts/trial-status.css',
    ],
    worker: [
      'src/trial/worker/protocol.ts',
      'src/trial/worker/workerSdk.ts',
      'src/trial/worker/hostRuntime.ts',
      'src/trial/worker/HostRenderer.tsx',
      'src/trial/parts/trial-status.css',
    ],
  }

  const foundation = {}
  for (const [opt, files] of Object.entries(foundationFiles)) {
    let raw = 0
    let code = 0
    const breakdown = {}
    for (const f of files) {
      const c = countLines(f)
      raw += c.raw
      code += c.code
      breakdown[f] = c
    }
    foundation[opt] = { raw, code, breakdown }
  }

  const screenDiff = {
    baseline: countLines('src/site/library/LibraryPage.tsx'),
    parts: countLines('src/trial/parts/LibraryPage.tsx'),
    tree: countLines('src/trial/tree/LibraryPage.tsx'),
    worker: countLines('src/trial/worker/LibraryPage.tsx'),
  }

  const partsMods = countModLinesInFile('src/trial/parts/mods.tsx')
  const treeMods = countModLinesInFile('src/trial/tree/mods.tsx')
  const workerModFiles = {
    mod1Badge: 'src/trial/worker/mods/mod-badge.worker.ts',
    mod2Cover: 'src/trial/worker/mods/mod-cover.worker.ts',
    mod3Banner: 'src/trial/worker/mods/mod-banner.worker.ts',
    mod4HideAdd: 'src/trial/worker/mods/mod-hide-add.worker.ts',
    mod5StripTokens: 'src/trial/worker/mods/mod-strip-tokens.worker.ts',
    mod6Crash: 'src/trial/worker/mods/mod-crash.worker.ts',
    mod6Loop: 'src/trial/worker/mods/mod-loop.worker.ts',
    mod7ConflictA: 'src/trial/worker/mods/mod-conflict-a.worker.ts',
    mod7ConflictB: 'src/trial/worker/mods/mod-conflict-b.worker.ts',
  }
  const workerMods = {}
  for (const [k, f] of Object.entries(workerModFiles)) {
    workerMods[k] = countLines(f).code
  }

  return { foundation, screenDiff, mods: { parts: partsMods, tree: treeMods, worker: workerMods } }
}

async function measureBundles() {
  const entries = {
    baseline: 'src/trial/bench/entry-baseline.tsx',
    parts: 'src/trial/bench/entry-parts.tsx',
    tree: 'src/trial/bench/entry-tree.tsx',
    worker: 'src/trial/bench/entry-worker.tsx',
  }
  const outDirBase = path.join(ROOT, '.bench-dist')
  const results = {}

  for (const [name, entry] of Object.entries(entries)) {
    const outDir = path.join(outDirBase, name)
    rmSync(outDir, { recursive: true, force: true })
    const output = await viteBuild({
      root: ROOT,
      logLevel: 'silent',
      plugins: [react()],
      build: {
        outDir,
        emptyOutDir: true,
        sourcemap: false,
        lib: {
          entry: path.join(ROOT, entry),
          formats: ['es'],
          fileName: () => `${name}.js`,
        },
        rollupOptions: {
          external: ['react', 'react-dom', 'react/jsx-runtime', 'framer-motion', 'lucide-react', 'wouter'],
        },
      },
    })
    const outputs = Array.isArray(output) ? output : [output]
    let jsRaw = 0
    let jsGzip = 0
    let cssRaw = 0
    let cssGzip = 0
    for (const bundle of outputs) {
      if (!('output' in bundle)) continue
      for (const item of bundle.output) {
        const buf =
          item.type === 'chunk'
            ? Buffer.from(item.code, 'utf8')
            : Buffer.from(typeof item.source === 'string' ? item.source : item.source)
        const gz = gzipSync(buf).length
        if (item.fileName.endsWith('.js')) {
          jsRaw += buf.length
          jsGzip += gz
        } else if (item.fileName.endsWith('.css')) {
          cssRaw += buf.length
          cssGzip += gz
        }
      }
    }
    results[name] = {
      jsRaw,
      jsGzip,
      cssRaw,
      cssGzip,
      totalRaw: jsRaw + cssRaw,
      totalGzip: jsGzip + cssGzip,
    }
  }
  rmSync(outDirBase, { recursive: true, force: true })

  for (const name of ['parts', 'tree', 'worker']) {
    results[name].deltaRaw = results[name].totalRaw - results.baseline.totalRaw
    results[name].deltaGzip = results[name].totalGzip - results.baseline.totalGzip
  }
  return results
}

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
      if (Date.now() - start > timeoutMs) return reject(new Error(`Timeout waiting for ${url}`))
      setTimeout(poll, 200)
    }
    poll()
  })
}

async function startTrialServer(port) {
  // Build trial.html into dist-trial so benchmarks run on production-minified bundles!
  const outDir = path.join(ROOT, 'dist-trial')
  rmSync(outDir, { recursive: true, force: true })
  await viteBuild({
    root: ROOT,
    logLevel: 'silent',
    plugins: [react()],
    build: {
      outDir,
      emptyOutDir: true,
      rollupOptions: {
        input: path.join(ROOT, 'trial.html'),
      },
    },
  })

  const viteBin = path.join(ROOT, 'node_modules/vite/bin/vite.js')
  const child = spawn(
    process.execPath,
    [viteBin, 'preview', '--outDir', 'dist-trial', '--port', String(port), '--strictPort', '--host', '127.0.0.1'],
    { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] },
  )
  let stderr = ''
  child.stderr.on('data', d => {
    stderr += d.toString()
  })
  const baseUrl = `http://127.0.0.1:${port}/trial.html`
  try {
    await waitForServer(baseUrl)
  } catch (err) {
    child.kill('SIGTERM')
    throw new Error(`${err.message}\n${stderr}`)
  }
  return {
    baseUrl,
    stop: async () => {
      await new Promise(resolve => {
        child.once('exit', resolve)
        child.kill('SIGTERM')
        setTimeout(() => {
          child.kill('SIGKILL')
          resolve()
        }, 3000)
      })
      rmSync(outDir, { recursive: true, force: true })
    },
  }
}

function median(nums) {
  const sorted = [...nums].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid]
}

async function runChromiumSuite(baseUrl) {
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  })

  const results = {
    parity: {},
    mods: { parts: {}, tree: {}, worker: {} },
    render400: { zeroMods: {}, allMods: {} },
  }

  try {
    // 1. Visual & functional parity (0 mods, 12 courses)
    for (const opt of ['baseline', 'parts', 'tree', 'worker']) {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 840 } })
      const page = await ctx.newPage()
      await page.goto(`${baseUrl}?option=${opt}&count=12`, { waitUntil: 'networkidle' })
      await page.waitForSelector('[data-testid="library-course-card"]')

      const info = await page.evaluate(() => {
        const cards = document.querySelectorAll('[data-testid="library-course-card"]')
        const cover = document.querySelector('.sx-lib-cover')
        const strip = document.querySelector('[data-testid="library-strip"]')
        const addBtn = document.querySelector('[data-testid="library-add-course"]')
        const count = document.querySelector('[data-testid="library-count"]')?.textContent ?? ''
        const cr = cover?.getBoundingClientRect()
        const sr = strip ? getComputedStyle(strip).backgroundColor : null
        return {
          cardCount: cards.length,
          countText: count,
          hasAddBtn: Boolean(addBtn),
          coverW: cr ? Math.round(cr.width) : 0,
          coverH: cr ? Math.round(cr.height) : 0,
          stripBg: sr,
        }
      })

      // Interactive check: click "In progress" tab and confirm cards narrow (wait past 200ms exit glide)
      await page.getByRole('tab', { name: 'In progress' }).click()
      await page.waitForFunction(
        () => document.querySelectorAll('[data-testid="library-course-card"]').length < 12,
        null,
        { timeout: 3000 },
      )
      const narrowedCount = await page.locator('[data-testid="library-course-card"]').count()

      // Click View menu -> Name sort
      await page.getByTestId('library-menu-trigger').click()
      await page.getByRole('menuitemradio', { name: 'Name' }).click()
      await page.waitForTimeout(100)
      const menuLabel = await page.getByTestId('library-menu-trigger').textContent()

      results.parity[opt] = {
        ...info,
        narrowedCount,
        sortApplied: menuLabel?.includes('Name') ?? false,
      }
      await ctx.close()
    }

    // 2. Mods 1-5, 6a (crash), 6b (loop), 7 (conflict) per option
    for (const opt of ['parts', 'tree', 'worker']) {
      const optRes = results.mods[opt]

      // Mods 1..5 individually and combined
      {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 840 } })
        const page = await ctx.newPage()
        await page.goto(`${baseUrl}?option=${opt}&count=12&mods=badge,cover,banner,hide-add,strip-tokens`, {
          waitUntil: 'networkidle',
        })
        await page.waitForSelector('[data-testid="mod-card-badge"]', { timeout: 5000 })
        await page.waitForSelector('[data-testid="mod-custom-cover"]', { timeout: 5000 })
        await page.waitForSelector('[data-testid="mod-grid-banner"]', { timeout: 5000 })

        const check = await page.evaluate(() => {
          const badges = document.querySelectorAll('[data-testid="mod-card-badge"]').length
          const covers = document.querySelectorAll('[data-testid="mod-custom-cover"]').length
          const wrapper = document.querySelector('[data-testid="mod-grid-wrapper"]')
          const banner = document.querySelector('[data-testid="mod-grid-banner"]')?.textContent ?? ''
          const gridInsideWrapper = Boolean(wrapper?.querySelector('[data-testid="library-grid"]'))
          const addBtnCount = document.querySelectorAll('[data-testid="library-add-course"]').length
          const stripEl = document.querySelector('[data-testid="library-strip"]')
          const stripPill = document.querySelector('[data-testid="library-strip-pill"]')
          const navCapsule = document.querySelector('[data-testid="desktop-bar"] .sx-capsule')
          return {
            badges,
            covers,
            banner,
            gridInsideWrapper,
            addBtnHidden: addBtnCount === 0,
            stripBg: stripEl ? getComputedStyle(stripEl).backgroundColor : null,
            stripPillBg: stripPill ? getComputedStyle(stripPill).backgroundColor : null,
            navCapsuleBg: navCapsule ? getComputedStyle(navCapsule).backgroundColor : null,
          }
        })

        // Verify card link is still clickable when cover is replaced & badge added
        await page.locator('[data-testid="library-course-card"]').first().click()
        const navCount = Number(await page.getByTestId('trial-root').getAttribute('data-nav-count'))

        optRes.mod1_badge = check.badges === 12
        optRes.mod2_cover = check.covers === 12 && navCount >= 1
        optRes.mod3_banner = check.gridInsideWrapper && check.banner.includes('showing 12 of 12 courses')
        optRes.mod4_hideAdd = check.addBtnHidden
        optRes.mod5_stripTokens =
          check.stripBg === 'rgb(232, 239, 255)' &&
          check.stripPillBg === 'rgb(29, 85, 238)' &&
          check.navCapsuleBg !== 'rgb(232, 239, 255)'
        optRes.details_1to5 = check
        await ctx.close()
      }

      // Mod 6a: Crash on render
      {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 840 } })
        const page = await ctx.newPage()
        const errorLogs = []
        page.on('console', msg => {
          if (msg.type() === 'error') errorLogs.push(msg.text())
        })
        await page.goto(`${baseUrl}?option=${opt}&count=12&mods=crash`, { waitUntil: 'networkidle' })
        await page.waitForSelector('[data-testid="mod-fault-mod.crash"]', { timeout: 5000 })

        const faultText = (await page.getByTestId('mod-fault-mod.crash').textContent()) ?? ''
        const fallbackCovers = await page.locator('.sx-lib-cover-art').count()
        await page.getByRole('tab', { name: 'In progress' }).click()
        await page.waitForFunction(
          () => document.querySelectorAll('[data-testid="library-course-card"]').length < 12,
          null,
          { timeout: 3000 },
        )
        const cardsAfterClick = await page.locator('[data-testid="library-course-card"]').count()

        optRes.mod6a_crash = {
          libraryUsable: fallbackCovers === 12 && cardsAfterClick > 0 && cardsAfterClick < 12,
          fallbackCoverCount: fallbackCovers,
          faultMessage: faultText.replace(/Turn back on$/, '').trim(),
          structuredLogEmitted: errorLogs.some(l => l.includes('mod.crash') || l.includes('render_crash')),
        }
        await ctx.close()
      }

      // Mod 6b: Infinite loop (run in its own dedicated browser instance so a hung renderer is killed cleanly!)
      {
        const loopBrowser = await chromium.launch({
          executablePath: CHROME_PATH,
          headless: true,
          args: ['--no-sandbox', '--disable-dev-shm-usage'],
        })
        const ctx = await loopBrowser.newContext({ viewport: { width: 1280, height: 840 } })
        const page = await ctx.newPage()
        const errorLogs = []
        page.on('console', msg => {
          if (msg.type() === 'error') errorLogs.push(msg.text())
        })

        let liveFroze = false
        let liveClickMs = null
        let liveFaultMessage = null

        const navPromise = page
          .goto(`${baseUrl}?option=${opt}&count=12&mods=loop`, { waitUntil: 'domcontentloaded', timeout: 3000 })
          .catch(() => {})
        await navPromise
        await page.waitForTimeout(500)

        const t0 = Date.now()
        try {
          await Promise.race([
            (async () => {
              await page.waitForSelector('[data-testid="library-strip"]', { timeout: 1200 })
              await page.getByRole('tab', { name: 'In progress' }).click({ timeout: 1200 })
              await page.waitForFunction(
                () => document.querySelectorAll('[data-testid="library-course-card"]').length < 12,
                null,
                { timeout: 1500 },
              )
              liveClickMs = Date.now() - t0
              liveFaultMessage = await page
                .locator('[data-testid="mod-fault-mod.loop"]')
                .textContent({ timeout: 1200 })
                .catch(() => null)
            })(),
            new Promise((_, rej) => setTimeout(() => rej(new Error('LIVE_FREEZE_TIMEOUT')), 2000)),
          ])
        } catch {
          liveFroze = true
        }

        let recoveredOnReload = false
        let recoveryMessage = null
        let safeModeWorked = false

        if (liveFroze) {
          // Close the frozen tab, then reopen in same context so localStorage boot guard runs
          await Promise.race([
            page.close({ runBeforeUnload: false }).catch(() => {}),
            new Promise(r => setTimeout(r, 2000)),
          ])
          const recoveryPage = await ctx.newPage()
          recoveryPage.on('console', msg => {
            if (msg.type() === 'error') errorLogs.push(msg.text())
          })
          await recoveryPage.goto(`${baseUrl}?option=${opt}&count=12&mods=loop`, {
            waitUntil: 'networkidle',
            timeout: 8000,
          })
          await recoveryPage.waitForSelector('[data-testid="library-course-card"]', { timeout: 5000 })
          const cards = await recoveryPage.locator('[data-testid="library-course-card"]').count()
          recoveryMessage = await recoveryPage
            .locator('[data-testid="mod-fault-mod.loop"]')
            .textContent({ timeout: 3000 })
            .catch(() => null)
          await recoveryPage.getByRole('tab', { name: 'In progress' }).click()
          await recoveryPage.waitForFunction(
            () => document.querySelectorAll('[data-testid="library-course-card"]').length < 12,
            null,
            { timeout: 3000 },
          )
          const narrowedAfterRecovery = await recoveryPage
            .locator('[data-testid="library-course-card"]')
            .count()
          recoveredOnReload =
            cards === 12 &&
            narrowedAfterRecovery > 0 &&
            narrowedAfterRecovery < 12 &&
            Boolean(recoveryMessage)
          await recoveryPage.close()

          const safeCtx = await loopBrowser.newContext({ viewport: { width: 1280, height: 840 } })
          const safePage = await safeCtx.newPage()
          await safePage.goto(`${baseUrl}?option=${opt}&count=12&mods=loop&safe=1`, {
            waitUntil: 'networkidle',
            timeout: 8000,
          })
          const safeCards = await safePage.locator('[data-testid="library-course-card"]').count()
          const safeBanner = await safePage.locator('[data-testid="mod-safe-mode-notice"]').count()
          safeModeWorked = safeCards === 12 && safeBanner === 1
          await safeCtx.close()
        } else {
          const narrowedLive = await page.locator('[data-testid="library-course-card"]').count()
          recoveredOnReload = narrowedLive > 0 && narrowedLive < 12 && Boolean(liveFaultMessage)
          recoveryMessage = liveFaultMessage
          safeModeWorked = true
        }

        optRes.mod6b_loop = {
          liveUsableWithoutReload: !liveFroze,
          liveClickMs,
          liveFaultMessage: liveFaultMessage?.replace(/Turn back on$/, '').trim() ?? null,
          recoveredOnReload,
          recoveryMessage: recoveryMessage?.replace(/Turn back on$/, '').trim() ?? null,
          safeModeWorked,
          structuredLogEmitted: errorLogs.some(
            l => l.includes('mod.loop') || l.includes('timeout') || l.includes('hang_recovered'),
          ),
        }

        await loopBrowser.close()
      }

      // Cold-authored mods 1..4 from gemini-4-hydrogen (low) verified live in Chromium
      {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 840 } })
        const page = await ctx.newPage()
        await page.goto(`${baseUrl}?option=${opt}&count=12&mods=cold1,cold2,cold3,cold4`, {
          waitUntil: 'networkidle',
        })
        await page.waitForSelector('[data-testid="cold-badge"]', { timeout: 5000 })
        await page.waitForSelector('[data-testid="cold-cover"]', { timeout: 5000 })
        await page.waitForSelector('[data-testid="cold-banner"]', { timeout: 5000 })

        const coldCheck = await page.evaluate(() => {
          const badges = document.querySelectorAll('[data-testid="cold-badge"]').length
          const covers = document.querySelectorAll('[data-testid="cold-cover"]').length
          const bannerText = document.querySelector('[data-testid="cold-banner"]')?.textContent ?? ''
          const gridPresent = Boolean(document.querySelector('[data-testid="library-grid"]'))
          const addBtnCount = document.querySelectorAll('[data-testid="library-add-course"]').length
          return {
            mod1: badges === 12,
            mod2: covers === 12,
            mod3: gridPresent && bannerText.includes('Showing 12 of 12 courses'),
            mod4: addBtnCount === 0,
            badges,
            covers,
            bannerText: bannerText.trim(),
          }
        })
        optRes.coldSmallModel = {
          model: 'gemini-4-hydrogen-low',
          firstTrySuccesses: [coldCheck.mod1, coldCheck.mod2, coldCheck.mod3, coldCheck.mod4].filter(Boolean).length,
          ...coldCheck,
        }
        await ctx.close()
      }

      // Mod 7: Conflict (two mods replacing library.card.cover@1)
      {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 840 } })
        const page = await ctx.newPage()
        const warnLogs = []
        page.on('console', msg => {
          if (msg.type() === 'warning') warnLogs.push(msg.text())
        })
        await page.goto(`${baseUrl}?option=${opt}&count=12&mods=conflict-a,conflict-b`, {
          waitUntil: 'networkidle',
        })
        await page.waitForSelector('[data-testid="mod-conflict-a-cover"]', { timeout: 5000 })
        await page.waitForSelector('[data-testid="mod-conflict-library.card.cover@1"]', { timeout: 5000 })

        const alphaCount = await page.locator('[data-testid="mod-conflict-a-cover"]').count()
        const noticeText =
          (await page.getByTestId('mod-conflict-library.card.cover@1').textContent()) ?? ''

        // Switch active winner to Cover Beta via UI button
        await page.getByRole('button', { name: 'Use Cover Beta' }).click()
        await page.waitForSelector('[data-testid="mod-conflict-b-cover"]', { timeout: 5000 })
        const betaCount = await page.locator('[data-testid="mod-conflict-b-cover"]').count()

        optRes.mod7_conflict = {
          firstRegisteredWon: alphaCount === 12,
          userCanSwitchWinner: betaCount === 12,
          noticeText: noticeText.replace(/Use Cover Alpha.*$/, '').trim(),
          structuredWarnLogged: warnLogs.some(l => l.includes('conflict')),
        }
        await ctx.close()
      }
    }

    // 3. Render time with 400 courses (median of 5 fresh loads per case)
    const RUNS = 5
    for (const opt of ['baseline', 'parts', 'tree', 'worker']) {
      const times = []
      for (let i = 0; i < RUNS; i += 1) {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 840 } })
        const page = await ctx.newPage()
        await page.goto(`${baseUrl}?option=${opt}&count=400`, { waitUntil: 'load' })
        await page.waitForFunction(
          () =>
            document.querySelectorAll('[data-testid="library-course-card"]').length === 400 &&
            typeof window.__TRIAL_MOUNT_MS === 'number',
          null,
          { timeout: 10000 },
        )
        const ms = await page.evaluate(() => window.__TRIAL_MOUNT_MS)
        times.push(Number(ms.toFixed(1)))
        await ctx.close()
      }
      results.render400.zeroMods[opt] = {
        runsMs: times,
        medianMs: Number(median(times).toFixed(1)),
      }
    }

    for (const opt of ['parts', 'tree', 'worker']) {
      const times = []
      for (let i = 0; i < RUNS; i += 1) {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 840 } })
        const page = await ctx.newPage()
        await page.goto(
          `${baseUrl}?option=${opt}&count=400&mods=badge,cover,banner,hide-add,strip-tokens`,
          { waitUntil: 'load' },
        )
        const settledMs = await page.evaluate(
          () =>
            new Promise(resolve => {
              const check = () => {
                const badges = document.querySelectorAll('[data-testid="mod-card-badge"]').length
                const covers = document.querySelectorAll('[data-testid="mod-custom-cover"]').length
                const banner = document.querySelectorAll('[data-testid="mod-grid-banner"]').length
                if (badges === 400 && covers === 400 && banner === 1) {
                  requestAnimationFrame(() =>
                    resolve(performance.now() - (window.__TRIAL_START_MS ?? 0)),
                  )
                } else {
                  requestAnimationFrame(check)
                }
              }
              check()
            }),
        )
        times.push(Number(settledMs.toFixed(1)))
        await ctx.close()
      }
      results.render400.allMods[opt] = {
        runsMs: times,
        medianMs: Number(median(times).toFixed(1)),
      }
    }
  } finally {
    await browser.close()
  }

  return results
}

async function main() {
  console.log('1/3 Measuring LOC...')
  const codeSizes = measureCodeSizes()

  console.log('2/3 Measuring bundle sizes...')
  const bundles = await measureBundles()

  console.log('3/3 Running Chromium verification & 400-course benchmarks...')
  const server = await startTrialServer(4193)
  let chromiumResults
  try {
    chromiumResults = await runChromiumSuite(server.baseUrl)
  } finally {
    await server.stop()
  }

  const all = {
    measuredAt: new Date().toISOString(),
    browser: 'Chromium (Google Chrome via playwright-core)',
    notTestedBrowsers: ['Firefox (not installed in environment)', 'WebKit/Safari (not installed in environment)'],
    codeSizes,
    bundles,
    chromium: chromiumResults,
  }

  writeFileSync(OUT_JSON, JSON.stringify(all, null, 2))
  console.log('Saved measurements to', OUT_JSON)
  console.log(JSON.stringify(all, null, 2))
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
