import http from 'node:http'
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { chromium, firefox } from 'playwright-core'

const DIST_DIR = path.resolve(process.cwd(), process.env.DIST_DIR || 'dist/app')
const SHOTS_DIR =
  process.env.SCREENSHOT_DIR || 'C:/Users/thetj/syntax-next-planning/scratch/SEMA/shots'

mkdirSync(SHOTS_DIR, { recursive: true })

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
}

function startStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const rawUrl = (req.url || '/').split('?')[0]
      let rel = decodeURIComponent(rawUrl).replace(/^\/+/, '') || 'index.html'
      let filePath = path.resolve(rootDir, rel)
      if (!filePath.startsWith(rootDir)) {
        res.statusCode = 403
        res.end('Forbidden')
        return
      }
      if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
        filePath = path.join(rootDir, 'index.html')
      }
      const ext = path.extname(filePath).toLowerCase()
      res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream')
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

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`)
}

async function setTheme(page, theme) {
  await page.evaluate(m => {
    localStorage.setItem('syntax.color-mode.v1', m)
    localStorage.setItem('mpm2d-brilliant-theme-v1', m)
    document.documentElement.dataset.theme = m
    document.documentElement.style.colorScheme = m
  }, theme)
}

async function inspectSema(page, hostSelector = '[data-sema-renderer="pixel"]') {
  return await page.evaluate(sel => {
    const host = document.querySelector(sel)
    if (!host) return null
    const hRect = host.getBoundingClientRect()
    const canvases = [...host.querySelectorAll('canvas')]
    const layers = canvases.map((c, idx) => {
      const r = c.getBoundingClientRect()
      const ctx = c.getContext('2d')
      let minX = c.width, maxX = -1, minY = c.height, maxY = -1, count = 0
      const colors = new Set()
      if (ctx && c.width > 0 && c.height > 0) {
        const data = ctx.getImageData(0, 0, c.width, c.height).data
        for (let y = 0; y < c.height; y++) {
          for (let x = 0; x < c.width; x++) {
            const o = (y * c.width + x) * 4
            if (data[o + 3] > 0) {
              count++
              if (x < minX) minX = x
              if (x > maxX) maxX = x
              if (y < minY) minY = y
              if (y > maxY) maxY = y
              if (colors.size < 12) {
                colors.add(`rgba(${data[o]},${data[o + 1]},${data[o + 2]},${data[o + 3]})`)
              }
            }
          }
        }
      }
      const scaleX = c.width ? r.width / c.width : 0
      const scaleY = c.height ? r.height / c.height : 0
      const visBox = count > 0 ? {
        left: r.left + minX * scaleX,
        right: r.left + (maxX + 1) * scaleX,
        top: r.top + minY * scaleY,
        bottom: r.top + (maxY + 1) * scaleY,
        cx: r.left + ((minX + maxX + 1) / 2) * scaleX,
        cy: r.top + ((minY + maxY + 1) / 2) * scaleY,
        w: (maxX - minX + 1) * scaleX,
        h: (maxY - minY + 1) * scaleY,
        artW: maxX - minX + 1,
        artH: maxY - minY + 1,
        clipped: minX === 0 || maxX === c.width - 1 || minY === 0 || maxY === c.height - 1,
      } : null
      return { idx, artPx: scaleX, count, visBox, colors: [...colors] }
    })
    return {
      hostRect: { left: hRect.left, top: hRect.top, width: hRect.width, height: hRect.height },
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ground: layers[0],
      tail: layers[1],
      head: layers[2],
    }
  }, hostSelector)
}

async function verifyBrowser(browserType, name, url, captureShots) {
  const browser = await browserType.launch({ headless: true })
  const report = { browser: name, checks: [] }

  try {
    // 1. Rest checks & after screenshots on Home (1440x900 & 390x844, light & dark)
    for (const vp of [
      { key: '1440x900', width: 1440, height: 900 },
      { key: '390x844', width: 390, height: 844 },
    ]) {
      for (const theme of ['light', 'dark']) {
        const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, colorScheme: theme })
        const page = await ctx.newPage()
        await page.goto(`${url}#/`, { waitUntil: 'networkidle' })
        await setTheme(page, theme)
        await page.reload({ waitUntil: 'networkidle' })
        await page.waitForSelector('[data-sema-renderer="pixel"]')
        await page.waitForTimeout(320)

        const info = await inspectSema(page)
        assert(info && info.head.visBox && info.tail.visBox && info.ground.visBox, `${name} ${vp.key} ${theme}: missing Sema layers`)
        assert(info.overflow <= 1, `${name} ${vp.key} ${theme}: horizontal overflow ${info.overflow}px`)
        assert(info.hostRect.height >= 140, `${name}: expected bigger Home Sema (got ${info.hostRect.height}px)`)
        assert(Math.round(info.head.artPx) >= 3, `${name}: expected chunkier artPx >= 3 (got ${info.head.artPx})`)
        assert(info.head.visBox.artW <= 29, `${name}: expected lower art pixel resolution <= 29 (got ${info.head.visBox.artW})`)
        assert(!info.head.visBox.clipped && !info.tail.visBox.clipped && !info.ground.visBox.clipped, `${name}: layer clipped at rest`)

        // Shadow sits cleanly under Sema and uses dark translucent shadow in dark mode
        const gapTailToGround = info.ground.visBox.top - info.tail.visBox.bottom
        assert(gapTailToGround >= -0.5 && gapTailToGround <= 10, `${name} ${theme}: rest shadow gap ${gapTailToGround}px out of range`)
        const dxGround = Math.abs(info.ground.visBox.cx - (info.head.visBox.cx + info.tail.visBox.cx) / 2)
        assert(dxGround <= 4, `${name} ${theme}: rest shadow off-center by ${dxGround}px`)
        if (theme === 'dark') {
          assert(
            info.ground.colors.every(c => c.startsWith('rgba(0,0,0,')),
            `${name} dark: expected pure dark translucent shadow, got ${JSON.stringify(info.ground.colors)}`,
          )
        }

        if (captureShots) {
          await page.screenshot({ path: path.join(SHOTS_DIR, `after-rest-${vp.key}-${theme}.png`) })
          if (vp.key === '1440x900') {
            const box = info.hostRect
            await page.screenshot({
              path: path.join(SHOTS_DIR, `after-shadow-${theme}.png`),
              clip: {
                x: Math.max(0, Math.floor(box.left - 40)),
                y: Math.max(0, Math.floor(box.top - 30)),
                width: Math.ceil(box.width + 80),
                height: Math.ceil(box.height + 60),
              },
            })
          }
        }
        await ctx.close()
      }
    }
    report.checks.push('rest-layout-size-resolution-shadow')

    // 2. Settings + drag checks (tail drag, body drag, fast drag, release outside window, blur, right-click)
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' })
    const page = await ctx.newPage()
    await page.goto(`${url}#/settings`, { waitUntil: 'networkidle' })
    await setTheme(page, 'light')
    await page.reload({ waitUntil: 'networkidle' })
    await page.waitForSelector('[data-testid="settings-sema"] [data-sema-renderer="pixel"]')
    await page.waitForTimeout(320)

    if (captureShots) {
      await page.screenshot({ path: path.join(SHOTS_DIR, 'after-settings-switch.png') })
    }

    const sel = '[data-testid="settings-sema"] [data-sema-renderer="pixel"]'
    const rest = await inspectSema(page, sel)
    assert(rest.hostRect.height >= 200, `${name}: expected bigger Settings Sema (got ${rest.hostRect.height}px)`)
    assert(Math.round(rest.head.artPx) >= 4, `${name}: expected Settings artPx >= 4 (got ${rest.head.artPx})`)

    // Tail drag down-right: tail stays attached, keeps comma proportions, shadow stays underneath
    const tailStart = { x: rest.tail.visBox.cx, y: rest.tail.visBox.cy }
    await page.mouse.move(tailStart.x, tailStart.y)
    await page.mouse.down()
    await page.mouse.move(tailStart.x + 90, tailStart.y + 70, { steps: 10 })
    await page.waitForTimeout(240)
    const tailDownRight = await inspectSema(page, sel)

    assert(!tailDownRight.tail.visBox.clipped, `${name}: tail clipped during down-right drag`)
    const tailGapDownRight = tailDownRight.ground.visBox.top - tailDownRight.tail.visBox.bottom
    assert(tailGapDownRight >= -0.5, `${name}: tail crossed shadow during tail drag (gap=${tailGapDownRight}px)`)
    const headTailGapDownRight = tailDownRight.tail.visBox.top - tailDownRight.head.visBox.bottom
    assert(headTailGapDownRight >= -1 && headTailGapDownRight <= 44, `${name}: tail detached from head during tail drag (gap=${headTailGapDownRight}px)`)
    const tailHeightRatioDown = tailDownRight.tail.visBox.h / rest.tail.visBox.h
    assert(tailHeightRatioDown >= 0.85 && tailHeightRatioDown <= 1.25, `${name}: tail stretched out of semicolon shape (ratio=${tailHeightRatioDown.toFixed(2)})`)
    const shadowShiftTail = tailDownRight.ground.visBox.cx - rest.ground.visBox.cx
    assert(shadowShiftTail > 2, `${name}: shadow did not follow tail drag horizontally (shift=${shadowShiftTail.toFixed(1)}px)`)

    if (captureShots) {
      const box = rest.hostRect
      await page.screenshot({
        path: path.join(SHOTS_DIR, 'after-tail-drag.png'),
        clip: {
          x: Math.max(0, Math.floor(box.left - 80)),
          y: Math.max(0, Math.floor(box.top - 60)),
          width: Math.ceil(box.width + 200),
          height: Math.ceil(box.height + 160),
        },
      })
    }

    // Tail drag UP: must not crush/invert tail or collide into head
    await page.mouse.move(tailStart.x, tailStart.y - 90, { steps: 10 })
    await page.waitForTimeout(240)
    const tailUp = await inspectSema(page, sel)
    const tailHeightRatioUp = tailUp.tail.visBox.h / rest.tail.visBox.h
    assert(tailHeightRatioUp >= 0.85 && tailHeightRatioUp <= 1.15, `${name}: tail inverted/crushed when pulled up (ratio=${tailHeightRatioUp.toFixed(2)})`)
    const gapUp = tailUp.ground.visBox.top - tailUp.tail.visBox.bottom
    assert(gapUp >= -0.5 && gapUp <= 18, `${name}: shadow detached during tail-up drag (gap=${gapUp}px)`)

    // Release tail and verify clean return to rest semicolon
    await page.mouse.up()
    await page.waitForTimeout(600)
    const afterTailRelease = await inspectSema(page, sel)
    assert(Math.abs(afterTailRelease.tail.visBox.cx - rest.tail.visBox.cx) <= 4, `${name}: tail did not settle back after release`)
    assert(Math.abs(afterTailRelease.tail.visBox.h - rest.tail.visBox.h) <= 4, `${name}: tail height did not settle after release`)
    report.checks.push('tail-drag-attached-and-semicolon')

    // Body drag down-right & up & fast drag left: shadow tracks synchronously with no lag and never crossed
    const headStart = { x: rest.head.visBox.cx, y: rest.head.visBox.cy }
    await page.mouse.move(headStart.x, headStart.y)
    await page.mouse.down()
    await page.mouse.move(headStart.x + 120, headStart.y + 80, { steps: 10 })
    await page.waitForTimeout(240)
    const bodyDownRight = await inspectSema(page, sel)
    assert(bodyDownRight.ground.visBox.top - bodyDownRight.tail.visBox.bottom >= -0.5, `${name}: body down-right crossed shadow`)
    assert(bodyDownRight.tail.visBox.top - bodyDownRight.head.visBox.bottom >= -1, `${name}: body down-right pushed head into tail`)
    const bodyCenterDR = (bodyDownRight.head.visBox.cx + bodyDownRight.tail.visBox.cx) / 2
    assert(Math.abs(bodyDownRight.ground.visBox.cx - bodyCenterDR) <= 8, `${name}: shadow off-center during body down-right drag`)

    // Fast jump left: check shadow tracks without lag
    await page.mouse.move(headStart.x - 180, headStart.y, { steps: 2 })
    await page.waitForTimeout(60)
    const bodyFastLeft = await inspectSema(page, sel)
    const bodyCenterFL = (bodyFastLeft.head.visBox.cx + bodyFastLeft.tail.visBox.cx) / 2
    assert(Math.abs(bodyFastLeft.ground.visBox.cx - bodyCenterFL) <= 8, `${name}: shadow lagged on fast drag`)

    // Release outside viewport (-20, -20)
    await page.mouse.move(-20, -20, { steps: 3 })
    await page.waitForTimeout(120)
    await page.mouse.up()
    await page.waitForTimeout(550)
    const afterOutsideUp = await inspectSema(page, sel)
    assert(Math.abs(afterOutsideUp.head.visBox.cx - rest.head.visBox.cx) <= 3, `${name}: Sema stuck after releasing outside viewport (cx=${afterOutsideUp.head.visBox.cx} vs rest ${rest.head.visBox.cx})`)
    report.checks.push('body-drag-shadow-and-outside-release')

    // Window blur mid-drag must release
    await page.mouse.move(headStart.x, headStart.y)
    await page.mouse.down()
    await page.mouse.move(headStart.x + 100, headStart.y + 40, { steps: 6 })
    await page.waitForTimeout(150)
    await page.evaluate(() => window.dispatchEvent(new Event('blur')))
    await page.waitForTimeout(550)
    const afterBlur = await inspectSema(page, sel)
    await page.mouse.up()
    assert(Math.abs(afterBlur.head.visBox.cx - rest.head.visBox.cx) <= 3, `${name}: Sema stuck after window blur`)

    // Right-click must not drag Sema
    await page.mouse.move(headStart.x, headStart.y)
    await page.mouse.down({ button: 'right' })
    await page.mouse.move(headStart.x + 90, headStart.y, { steps: 5 })
    await page.waitForTimeout(150)
    const afterRightClick = await inspectSema(page, sel)
    await page.mouse.up({ button: 'right' })
    assert(Math.abs(afterRightClick.head.visBox.cx - rest.head.visBox.cx) <= 3, `${name}: right-click dragged Sema`)
    report.checks.push('blur-and-right-click-safety')

    // Settings Show Sema switch turns Sema completely off and back on
    await page.locator('[data-testid="settings-show-sema"] button', { hasText: 'Off' }).click()
    await page.waitForTimeout(150)
    assert((await page.locator('[data-sema-renderer="pixel"]').count()) === 0, `${name}: Sema still rendered on Settings when off`)
    await page.goto(`${url}#/`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(150)
    assert((await page.locator('[data-sema-renderer="pixel"]').count()) === 0, `${name}: Sema still rendered on Home when off`)
    await page.goto(`${url}#/settings`, { waitUntil: 'networkidle' })
    await page.locator('[data-testid="settings-show-sema"] button', { hasText: 'On' }).click()
    await page.waitForTimeout(150)
    assert((await page.locator('[data-sema-renderer="pixel"]').count()) === 1, `${name}: Sema did not return when turned back on`)
    report.checks.push('settings-show-sema-switch')

    await ctx.close()

    // 3. Touch drag test on mobile 390x844 (tail grab + multi-touch safety)
    const touchCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      colorScheme: 'dark',
    })
    const tPage = await touchCtx.newPage()
    await tPage.goto(`${url}#/`, { waitUntil: 'networkidle' })
    await setTheme(tPage, 'dark')
    await tPage.reload({ waitUntil: 'networkidle' })
    await tPage.waitForSelector('[data-sema-renderer="pixel"]')
    await tPage.waitForTimeout(300)

    const tRest = await inspectSema(tPage)
    await tPage.evaluate(({ sx, sy }) => {
      const host = document.querySelector('[data-sema-renderer="pixel"]')
      host.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 11, pointerType: 'touch', clientX: sx, clientY: sy, bubbles: true }))
      host.dispatchEvent(new PointerEvent('pointermove', { pointerId: 11, pointerType: 'touch', clientX: sx + 75, clientY: sy + 55, bubbles: true }))
    }, { sx: tRest.tail.visBox.cx, sy: tRest.tail.visBox.cy })
    await tPage.waitForTimeout(220)
    const tMid = await inspectSema(tPage)
    assert(tMid.ground.visBox.top - tMid.tail.visBox.bottom >= -0.5, `${name} touch: tail crossed shadow`)
    assert(tMid.tail.visBox.h / tRest.tail.visBox.h <= 1.25, `${name} touch: tail stretched out of comma shape`)

    // Second touch pointer must be ignored while first is active, then lifting first releases cleanly
    await tPage.evaluate(({ hx, hy, sx, sy }) => {
      const host = document.querySelector('[data-sema-renderer="pixel"]')
      host.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 12, pointerType: 'touch', clientX: hx, clientY: hy, bubbles: true }))
      host.dispatchEvent(new PointerEvent('pointermove', { pointerId: 12, pointerType: 'touch', clientX: hx + 80, clientY: hy, bubbles: true }))
      host.dispatchEvent(new PointerEvent('pointerup', { pointerId: 11, pointerType: 'touch', clientX: sx + 75, clientY: sy + 55, bubbles: true }))
    }, { hx: tRest.head.visBox.cx, hy: tRest.head.visBox.cy, sx: tRest.tail.visBox.cx, sy: tRest.tail.visBox.cy })
    await tPage.waitForTimeout(550)
    const tAfter = await inspectSema(tPage)
    assert(Math.abs(tAfter.tail.visBox.cx - tRest.tail.visBox.cx) <= 4, `${name} touch: tail stuck after multi-touch release`)
    assert(Math.abs(tAfter.head.visBox.cx - tRest.head.visBox.cx) <= 3, `${name} touch: head stuck after multi-touch`)
    report.checks.push('touch-tail-drag-and-multitouch')

    await touchCtx.close()
  } finally {
    await browser.close()
  }

  return report
}

async function run() {
  if (!existsSync(path.join(DIST_DIR, 'index.html'))) {
    throw new Error(`Built dist folder not found at ${DIST_DIR}. Run npm run build first.`)
  }
  const server = await startStaticServer(DIST_DIR)
  try {
    const cr = await verifyBrowser(chromium, 'chromium', server.url, true)
    const ff = await verifyBrowser(firefox, 'firefox', server.url, false)
    console.log(JSON.stringify({ ok: true, results: [cr, ff] }, null, 2))
  } finally {
    await server.stop()
  }
}

run().catch(err => {
  console.error(err)
  process.exit(1)
})
