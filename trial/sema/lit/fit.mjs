// Face fit test. Run from the Syntax checkout:
//   node trial/sema/lit/fit.mjs [--dir trial/sema/lit-before] [--browsers chromium,firefox] [--report]
//
// For every head shape, every expression and three hard pulls, it reads the drawn layers and checks
// that every pixel of the eyes and the mouth lies on the head, with at least one head pixel between it
// and the head's edge in every direction. A feature that touches or leaves the outline fails.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

const playwright = createRequire(resolve(process.env.SEMA_TOOLS ?? 'package.json'))('playwright-core')
const { values: args } = parseArgs({ options: {
  dir: { type: 'string', default: 'trial/sema/lit' },
  browsers: { type: 'string', default: 'chromium,firefox' },
  report: { type: 'boolean', default: false },
  px: { type: 'string', default: '4' },
} })
const base = pathToFileURL(resolve(args.dir, 'sema-lit.html')).href

function install() {
  let time = 0, id = 0, pending = new Map()
  Object.defineProperty(performance, 'now', { value: () => time })
  window.requestAnimationFrame = cb => { pending.set(++id, cb); return id }
  window.cancelAnimationFrame = n => pending.delete(n)
  window.stepSema = n => { for (let i = 0; i < n; i++) { time += 1000 / 60; const l = pending; pending = new Map(); for (const cb of l.values()) cb(time) } }
  /**
   * Counts feature pixels that are off the head or touch its edge. Works from what is on screen:
   * each layer's pixels are mapped to screen cells through the layer's own position.
   */
  window.checkFace = () => {
    const body = document.getElementById('body')
    if (!body) return null
    const cell = body.getBoundingClientRect().width / body.width
    const read = c => ({ c, d: c.getContext('2d').getImageData(0, 0, c.width, c.height).data, r: c.getBoundingClientRect() })
    const head = read(body)
    const onHead = (sx, sy) => {
      const x = Math.floor((sx - head.r.left) / cell), y = Math.floor((sy - head.r.top) / cell)
      return x >= 0 && y >= 0 && x < body.width && y < body.height && head.d[(y * body.width + x) * 4 + 3] > 0
    }
    const out = { off: 0, edge: 0, pixels: 0 }
    for (const id of ['eye0', 'eye1', 'mouth']) {
      const layer = read(document.getElementById(id))
      for (let y = 0; y < layer.c.height; y++) for (let x = 0; x < layer.c.width; x++) {
        if (!layer.d[(y * layer.c.width + x) * 4 + 3]) continue
        out.pixels++
        const sx = layer.r.left + (x + .5) * cell, sy = layer.r.top + (y + .5) * cell
        if (!onHead(sx, sy)) out.off++
        else if (!onHead(sx - cell, sy) || !onHead(sx + cell, sy) || !onHead(sx, sy - cell) || !onHead(sx, sy + cell)) out.edge++
      }
    }
    return out
  }
}

let failed = false
for (const name of args.browsers.split(',')) {
  const browser = await playwright[name].launch()
  try {
    const page = await browser.newPage({ viewport: { width: 728, height: 660 } })
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.addInitScript(install)
    await page.goto(base + '?rest=9999&follow=0&px=' + args.px)
    await page.evaluate(() => window.stepSema(60))
    const options = sel => page.locator(sel + ' option').evaluateAll(n => n.map(o => o.value))
    const shapes = await options('#shape'), expressions = await options('#expression')
    const set = (id, value) => page.evaluate(([i, v]) => { const el = document.getElementById(i); el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })) }, [id, value])
    const svg = await page.locator('.mascot svg').boundingBox()
    const hx = svg.x + svg.width / 2, hy = svg.y + svg.height * .3
    const bad = [], seen = { cases: 0, pixels: 0 }
    const check = async label => {
      const r = await page.evaluate(() => window.checkFace())
      if (!r) throw new Error('This build has no separate face layers to check.')
      seen.cases++; seen.pixels += r.pixels
      if (r.off || r.edge) bad.push(`${label}: ${r.off} px off the head, ${r.edge} px touching its edge`)
    }
    for (const shape of shapes) {
      await set('shape', shape)
      for (const expression of expressions) {
        await set('expression', expression)
        // One step per call, so the queued re-render runs, then let the morph and the fit settle.
        for (let i = 0; i < 4; i++) await page.evaluate(() => window.stepSema(15))
        await check(`${shape} / ${expression}`)
      }
      await set('expression', 'neutral')
      await page.evaluate(() => window.stepSema(40))
      await page.mouse.move(hx, hy); await page.mouse.down()
      for (const [label, dx, dy] of [['pull right', 130, 10], ['pull up', -10, -130], ['pull down left', -100, 100]]) {
        for (let i = 1; i <= 8; i++) { await page.mouse.move(hx + dx * i / 8, hy + dy * i / 8); await page.evaluate(() => window.stepSema(2)) }
        await page.evaluate(() => window.stepSema(30))
        await check(`${shape} / ${label}`)
      }
      await page.mouse.up()
      await page.evaluate(() => window.stepSema(90))
    }
    console.log(`${name}: ${seen.cases} faces checked (${shapes.length} shapes x ${expressions.length} expressions and 3 pulls each, ${seen.pixels} feature pixels). ${bad.length} have a feature off the head or touching its edge.`)
    for (const line of bad.slice(0, 14)) console.log('  ' + line)
    if (bad.length > 14) console.log(`  ... and ${bad.length - 14} more`)
    if (errors.length) { console.log('  page errors:', errors); failed = true }
    if (bad.length) failed = true
  } finally { await browser.close() }
}
if (args.report) process.exit(0)
assert.ok(!failed, 'FAIL: a face feature leaves the head or touches its edge.')
console.log('PASS: on every shape, expression and pull, the eyes and mouth stay on the face.')
