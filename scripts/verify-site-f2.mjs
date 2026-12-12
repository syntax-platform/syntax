import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'

const CHROME_PATH = process.env.CHROME_PATH || '/home/tjninja/.local/bin/google-chrome'
const OUT_DIR = process.env.SCREENSHOT_DIR || '/home/tjninja/syntax-web-work/F2/shots'
const CAPTURE_DIR = '/home/tjninja/syntax-web-work/A1-circle/shots'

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

async function setColorMode(page, mode) {
  await page.evaluate(m => {
    localStorage.setItem('syntax.color-mode.v1', m)
    localStorage.setItem('mpm2d-brilliant-theme-v1', m)
    document.documentElement.dataset.theme = m
    document.documentElement.style.colorScheme = m
  }, mode)
}

function fileToDataUrl(filePath) {
  const buf = readFileSync(filePath)
  return `data:image/png;base64,${buf.toString('base64')}`
}

async function composeSideBySide(browser, options) {
  const { leftPath, rightPath, leftLabel, rightLabel, outPath, dark, maxHeight = 2000 } = options
  const leftUrl = fileToDataUrl(leftPath)
  const rightUrl = fileToDataUrl(rightPath)
  const bg = dark ? '#0b0c0e' : '#f1f3f5'
  const cardBg = dark ? '#16181d' : '#ffffff'
  const ink = dark ? '#f4f5f7' : '#111318'
  const border = dark ? 'rgba(244,245,247,0.14)' : 'rgba(17,19,24,0.14)'

  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } })
  const page = await context.newPage()
  await page.setContent(`<!doctype html>
<html>
  <head>
    <style>
      * { box-sizing: border-box; }
      body {
        margin: 0;
        padding: 24px;
        background: ${bg};
        color: ${ink};
        font-family: system-ui, -apple-system, sans-serif;
        display: inline-flex;
      }
      .grid {
        display: flex;
        align-items: flex-start;
        gap: 24px;
      }
      .panel {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .label {
        font-size: 15px;
        font-weight: 600;
        letter-spacing: -0.01em;
      }
      .frame {
        border: 1px solid ${border};
        border-radius: 12px;
        overflow: hidden;
        background: ${cardBg};
        max-height: ${maxHeight}px;
      }
      img {
        display: block;
        width: auto;
        height: auto;
      }
    </style>
  </head>
  <body>
    <div class="grid" id="root">
      <div class="panel">
        <div class="label">${leftLabel}</div>
        <div class="frame"><img src="${leftUrl}" /></div>
      </div>
      <div class="panel">
        <div class="label">${rightLabel}</div>
        <div class="frame"><img src="${rightUrl}" /></div>
      </div>
    </div>
  </body>
</html>`)

  await page.waitForFunction(() => {
    const imgs = Array.from(document.querySelectorAll('img'))
    return imgs.length === 2 && imgs.every(img => img.complete && img.naturalWidth > 0)
  })

  const box = await page.locator('#root').boundingBox()
  await page.setViewportSize({
    width: Math.ceil(box.width + 48),
    height: Math.min(Math.ceil(box.height + 48), maxHeight + 120),
  })
  await page.screenshot({ path: outPath, fullPage: true })
  await context.close()
}

async function run() {
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  })

  const server = await startVite(5198)
  const produced = []

  try {
    const viewports = [
      { label: '1280x800', width: 1280, height: 800, isPhone: false },
      { label: '390x844', width: 390, height: 844, isPhone: true },
    ]
    const datasets = [
      { key: '3', title: '3 sample courses', query: '?homePreview=three-courses' },
      { key: '40', title: '40 sample courses', query: '?homePreview=forty-samples' },
    ]

    for (const vp of viewports) {
      for (const theme of ['light', 'dark']) {
        const context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          colorScheme: theme,
        })
        const page = await context.newPage()

        for (const ds of datasets) {
          await page.goto(`${server.url}${ds.query}`, { waitUntil: 'networkidle' })
          await setColorMode(page, theme)
          await page.goto(`${server.url}${ds.query}`, { waitUntil: 'networkidle' })
          await page.waitForSelector('[data-testid="page-home"]')
          await page.waitForSelector('[data-testid="home-stats-island"]')
          // Wait for 420ms draw-in animation to finish cleanly
          await page.waitForTimeout(550)

          // Verify layout & measured island / donut properties
          const metrics = await page.evaluate(() => {
            const docEl = document.documentElement
            const overflowX = docEl.scrollWidth - docEl.clientWidth
            const island = document.querySelector('[data-testid="home-stats-island"]')
            const islandStyle = island ? getComputedStyle(island) : null
            const donutStage = document.querySelector('.sx-donut-stage')
            const donutRect = donutStage ? donutStage.getBoundingClientRect() : null
            const metricsCol = document.querySelector('.sx-stats-metrics-col')
            const metricsRect = metricsCol ? metricsCol.getBoundingClientRect() : null
            const pcts = Array.from(document.querySelectorAll('.sx-donut-pct')).map(el =>
              Number.parseInt(el.textContent || '0', 10),
            )
            const donutMode = document
              .querySelector('[data-testid="progress-donut"]')
              ?.getAttribute('data-donut-mode')
            return {
              overflowX,
              islandRadius: islandStyle?.borderRadius,
              islandPadding: islandStyle?.padding,
              islandBorderWidth: islandStyle?.borderTopWidth,
              islandShadow: islandStyle?.boxShadow,
              donutW: donutRect ? Math.round(donutRect.width) : 0,
              donutH: donutRect ? Math.round(donutRect.height) : 0,
              donutBottom: donutRect ? Math.round(donutRect.bottom) : 0,
              donutLeft: donutRect ? Math.round(donutRect.left) : 0,
              metricsTop: metricsRect ? Math.round(metricsRect.top) : 0,
              metricsLeft: metricsRect ? Math.round(metricsRect.left) : 0,
              pctSum: pcts.reduce((s, n) => s + n, 0),
              donutMode,
            }
          })

          assert(metrics.overflowX <= 1, `${ds.key} ${vp.label} ${theme}: horizontal overflow ${metrics.overflowX}px`)
          assert(metrics.islandRadius === '12px', `${ds.key} ${vp.label} ${theme}: island radius ${metrics.islandRadius} !== 12px`)
          assert(metrics.islandBorderWidth === '1px', `${ds.key} ${vp.label} ${theme}: island border ${metrics.islandBorderWidth}`)
          assert(metrics.islandShadow && metrics.islandShadow !== 'none', `${ds.key} ${vp.label} ${theme}: missing island shadow`)
          assert(metrics.pctSum === 100, `${ds.key} ${vp.label} ${theme}: legend pct sum ${metrics.pctSum} !== 100`)

          const expectedDonut = vp.isPhone ? 160 : 200
          assert(
            metrics.donutW === expectedDonut && metrics.donutH === expectedDonut,
            `${ds.key} ${vp.label} ${theme}: donut ${metrics.donutW}x${metrics.donutH} !== ${expectedDonut}x${expectedDonut}`,
          )

          if (vp.isPhone) {
            assert(metrics.islandPadding === '16px', `phone island padding ${metrics.islandPadding} !== 16px`)
            assert(
              metrics.metricsTop >= metrics.donutBottom - 4,
              `phone stats grid did not stack vertically (${metrics.metricsTop} < ${metrics.donutBottom})`,
            )
          } else {
            assert(metrics.islandPadding === '18px', `desk island padding ${metrics.islandPadding} !== 18px`)
            assert(
              metrics.metricsLeft > metrics.donutLeft + 150,
              `desk stats grid should sit in two columns (${metrics.metricsLeft} vs ${metrics.donutLeft})`,
            )
          }

          assert(
            metrics.donutMode === (ds.key === '40' ? 'subject' : 'course'),
            `expected donut mode for ${ds.key} courses`,
          )

          const oursPath = path.join(OUT_DIR, `ours-home-${ds.key}-${vp.label}-${theme}.png`)
          await page.screenshot({ path: oursPath, fullPage: true })
          produced.push(oursPath)

          // Side-by-side next to Atsumaru capture
          const capturePath = path.join(CAPTURE_DIR, `profile-overview-${vp.label}-${theme}.png`)
          const sbsPath = path.join(OUT_DIR, `sidebyside-${ds.key}-${vp.label}-${theme}.png`)
          await composeSideBySide(browser, {
            leftPath: oursPath,
            rightPath: capturePath,
            leftLabel: `Syntax F2 Home (${ds.title}, ${vp.label}, ${theme})`,
            rightLabel: `Atsumaru Capture (Profile Overview, ${vp.label}, ${theme})`,
            outPath: sbsPath,
            dark: theme === 'dark',
            maxHeight: vp.isPhone ? 2400 : 1900,
          })
          produced.push(sbsPath)

          // Capture circle close-ups + hover state on 40-course desktop
          if (ds.key === '40' && !vp.isPhone) {
            const statsLocator = page.locator('[data-testid="home-stats-island"]')
            const statsShot = path.join(OUT_DIR, `ours-stats-island-40-${vp.label}-${theme}.png`)
            await statsLocator.screenshot({ path: statsShot })
            produced.push(statsShot)

            const circleComparePath = path.join(OUT_DIR, `sidebyside-circle-${vp.label}-${theme}.png`)
            await composeSideBySide(browser, {
              leftPath: statsShot,
              rightPath: path.join(CAPTURE_DIR, `circle-with-legend-${vp.label}-${theme}.png`),
              leftLabel: `Syntax F2 Stats Island + Big Circle (${theme})`,
              rightLabel: `Atsumaru Capture Circle + Legend (${theme})`,
              outPath: circleComparePath,
              dark: theme === 'dark',
              maxHeight: 900,
            })
            produced.push(circleComparePath)

            if (theme === 'dark') {
              const firstLegendRow = page.locator('.sx-donut-legend-row').first()
              const expectedLabel = await firstLegendRow.locator('.sx-donut-label').textContent()
              await firstLegendRow.hover()
              await page.waitForTimeout(220)
              const hoveredCenterLabel = await page
                .locator('[data-testid="donut-center-label"]')
                .textContent()
              assert(
                hoveredCenterLabel?.trim() === expectedLabel?.trim(),
                `hover did not update center label (${hoveredCenterLabel} vs ${expectedLabel})`,
              )
              const hoverShot = path.join(
                OUT_DIR,
                `ours-stats-island-40-hover-${vp.label}-${theme}.png`,
              )
              await statsLocator.screenshot({ path: hoverShot })
              produced.push(hoverShot)
            }
          }
        }

        // Empty stats state screenshot on desktop dark
        if (!vp.isPhone && theme === 'dark') {
          await page.goto(`${server.url}?homePreview=stats-empty`, { waitUntil: 'networkidle' })
          await setColorMode(page, 'dark')
          await page.goto(`${server.url}?homePreview=stats-empty`, { waitUntil: 'networkidle' })
          await page.waitForSelector('[data-testid="donut-empty"]')
          await page.waitForTimeout(200)
          const emptyShot = path.join(OUT_DIR, `ours-stats-island-empty-1280x800-dark.png`)
          await page.locator('[data-testid="home-stats-island"]').screenshot({ path: emptyShot })
          produced.push(emptyShot)

          // Verify Home and Profile agree in live browser with 40 samples
          await page.goto(`${server.url}#/`, { waitUntil: 'networkidle' })
          await page.waitForSelector('[data-testid="home-stats-island"]')
          const homeLessons = await page
            .locator('[data-testid="stat-value-lessonsFinished"]')
            .textContent()
          await page.goto(`${server.url}#/profile`, { waitUntil: 'networkidle' })
          await page.waitForSelector('[data-testid="profile-stats-island"]')
          const profileLessons = await page
            .locator('[data-testid="stat-value-lessonsFinished"]')
            .textContent()
          assert(
            homeLessons === profileLessons && Number(homeLessons) > 0,
            `Home (${homeLessons}) and Profile (${profileLessons}) totals disagreed`,
          )
        }

        await context.close()
      }
    }

    console.log(`F2 browser verification passed! Wrote ${produced.length} screenshots to ${OUT_DIR}`)
    for (const p of produced) {
      console.log(`  - ${path.basename(p)}`)
    }
  } finally {
    await server.stop()
    await browser.close()
  }
}

run().catch(err => {
  console.error(err)
  process.exit(1)
})
