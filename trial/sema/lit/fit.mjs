// Face fit test. Run from the Syntax checkout:
//   node trial/sema/lit/fit.mjs [--dir trial/sema/lit-before] [--browsers chromium,firefox] [--report]
//
// For every head shape, every expression and three hard pulls, it reads the drawn layers and checks:
//   1. ON THE HEAD: every pixel of the eyes and the mouth lies on the head, with at least one head pixel
//      between it and the head's edge in every direction. A feature that touches or leaves the outline fails.
//   2. APART: the two eyes and the mouth are three separate shapes. No pixel of one may touch a pixel of
//      another, not even at a corner. An eye joined to the mouth reads as an eye with a tail, and two
//      eyes joined read as one blob.
// A build that draws the whole face on one canvas (lit-before) has no layers to read. There check 2 is
// made on a screenshot instead, by counting the separate shapes of the eye and mouth colour, and check 1
// is skipped. Run it with --report to see where that build keeps its features apart.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

const tools = createRequire(resolve(process.env.SEMA_TOOLS ?? 'package.json'))
const playwright = tools('playwright-core'), { PNG } = tools('pngjs')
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
  /** Which of the eyes and the mouth touch each other, edge or corner. Null where the face is not drawn in layers. */
  window.checkApart = () => {
    const body = document.getElementById('body')
    if (!body) return null
    const box = body.getBoundingClientRect(), cell = box.width / body.width
    const cells = id => {
      const c = document.getElementById(id), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, r = c.getBoundingClientRect()
      const ox = Math.round((r.left - box.left) / cell), oy = Math.round((r.top - box.top) / cell), out = new Set()
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3]) out.add((oy + y) * 4096 + ox + x)
      return out
    }
    const parts = { 'left eye': cells('eye0'), 'right eye': cells('eye1'), mouth: cells('mouth') }, names = Object.keys(parts), joined = []
    for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) {
      let touch = false
      for (const k of parts[names[a]]) {
        for (let j = -1; j <= 1 && !touch; j++) for (let i = -1; i <= 1; i++) if (parts[names[b]].has(k + j * 4096 + i)) { touch = true; break }
        if (touch) break
      }
      if (touch) joined.push(names[a] + ' and ' + names[b])
    }
    return { joined, shapes: names.filter(n => parts[n].size).length }
  }
}

/** Separate shapes of the eye and mouth colour on a screenshot. Three means two eyes and a mouth apart. */
function shapesOf(png, ink = [33, 26, 72]) {
  const W = png.width, H = png.height, seen = new Uint8Array(W * H)
  const is = p => png.data[p * 4] === ink[0] && png.data[p * 4 + 1] === ink[1] && png.data[p * 4 + 2] === ink[2]
  let shapes = 0
  for (let p = 0; p < W * H; p++) {
    if (seen[p] || !is(p)) continue
    let n = 0
    const todo = [p]
    seen[p] = 1
    while (todo.length) {
      const q = todo.pop(), x = q % W, y = (q - x) / W
      n++
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const xx = x + i, yy = y + j, k = yy * W + xx
        if (xx >= 0 && yy >= 0 && xx < W && yy < H && !seen[k] && is(k)) { seen[k] = 1; todo.push(k) }
      }
    }
    if (n > 8) shapes++
  }
  return shapes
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
    const bad = [], joined = [], seen = { cases: 0, pixels: 0 }
    const layered = await page.evaluate(() => !!document.getElementById('body'))
    const stage = await page.locator('.stage').boundingBox()
    const check = async label => {
      seen.cases++
      if (layered) {
        const r = await page.evaluate(() => window.checkFace())
        seen.pixels += r.pixels
        if (r.off || r.edge) bad.push(`${label}: ${r.off} px off the head, ${r.edge} px touching its edge`)
        const apart = await page.evaluate(() => window.checkApart())
        if (apart.joined.length) joined.push(`${label}: ${apart.joined.join(', ')} touch`)
      } else {
        // One canvas for the whole face: count the shapes a person sees. Fewer than three means two have joined.
        const shapes = shapesOf(PNG.sync.read(await page.screenshot({ clip: stage })))
        if (shapes < 3) joined.push(`${label}: ${shapes} separate shape${shapes === 1 ? '' : 's'} where there should be three`)
      }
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
    const list = lines => { for (const line of lines.slice(0, 14)) console.log('  ' + line); if (lines.length > 14) console.log(`  ... and ${lines.length - 14} more`) }
    if (layered) console.log(`${name}: ${seen.cases} faces checked at ${args.px} px (${shapes.length} shapes x ${expressions.length} expressions and 3 pulls each, ${seen.pixels} feature pixels). ${bad.length} have a feature off the head or touching its edge.`)
    else console.log(`${name}: ${seen.cases} faces checked at ${args.px} px (${shapes.length} shapes x ${expressions.length} expressions and 3 pulls each). This build draws the face on one canvas, so only the count of separate shapes is checked.`)
    list(bad)
    console.log(`${name}: ${joined.length} of ${seen.cases} faces have an eye joined to the mouth or to the other eye.`)
    list(joined)
    if (errors.length) { console.log('  page errors:', errors); failed = true }
    if (bad.length || joined.length) failed = true
  } finally { await browser.close() }
}
if (args.report) process.exit(0)
assert.ok(!failed, 'FAIL: a face feature leaves the head, touches its edge, or is joined to another feature.')
console.log('PASS: on every shape, expression and pull, the eyes and mouth stay on the face and are three separate shapes.')
