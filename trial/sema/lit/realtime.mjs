// Real time check: real clock and real display refresh, pointer parked. Counts changes of the face
// while the rig is at rest. Run from the Syntax checkout: node trial/sema/lit/realtime.mjs [--dir trial/sema/lit]
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
const playwright = createRequire(resolve(process.env.SEMA_TOOLS ?? 'package.json'))('playwright-core')
const { values: args } = parseArgs({ options: { dir: { type: 'string', default: 'trial/sema/lit' } } })
let failed = false
for (const name of ['chromium', 'firefox']) {
  const browser = await playwright[name].launch()
  const page = await browser.newPage({ viewport: { width: 728, height: 660 } })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(pathToFileURL(resolve(args.dir, 'sema-lit.html')).href + '?rest=9999')
  await page.waitForSelector('.stage[data-ready=true]')
  await page.waitForTimeout(1500)
  const out = await page.evaluate(() => new Promise(done => {
    const sig = id => { const c = document.getElementById(id); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3]) h = (Math.imul(h, 31) + d[i] + i) | 0; return h + c.style.transform }
    let last = null, frames = 0, rest = 0, restChanges = 0, quietFor = 0
    const start = performance.now()
    const tick = t => {
      const p = window.__semaProbe(), now = { face: ['eye0', 'eye1', 'mouth', 'body'].map(sig).join('|'), yaw: p.yaw, pitch: p.pitch, open: p.eyes.map(e => e.open), t }
      if (last) {
        frames++
        const dt = Math.max(1, t - last.t) / 1000
        const blinking = now.open.some((o, i) => Math.abs(o - (last.open[i] ?? o)) > .004)
        const still = Math.abs(now.yaw - last.yaw) / dt < .72 && Math.abs(now.pitch - last.pitch) / dt < .72 && !blinking
        quietFor = still ? quietFor + dt : 0
        if (quietFor > .5) { rest++; if (now.face !== last.face) restChanges++ }
      }
      last = now
      if (performance.now() - start < 15000) requestAnimationFrame(tick); else done({ frames, rest, restChanges })
    }
    requestAnimationFrame(tick)
  }))
  console.log(`${name}, real time, 15 s: ${(out.frames / 15).toFixed(0)} frames per second, ${out.rest} frames at rest, face changed on ${out.restChanges} of them. page errors: ${errors.length ? errors : 'none'}`)
  if (out.restChanges || errors.length || out.rest < 100) failed = true
  await browser.close()
}
assert.ok(!failed, 'FAIL: the face changes at rest in real time.')
console.log('PASS: in real time, at the browser\'s own frame rate, the face is still at rest.')
