// Where does Sema change while the pointer is still? Writes a heat map: brighter = changed more often.
//   node trial/sema/lit/heat.mjs --dir trial/sema/lit --out heat.png [--seconds 20]
import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
const require = createRequire(resolve(process.env.SEMA_TOOLS ?? 'package.json'))
const playwright = require('playwright-core'), { PNG } = require('pngjs')
const { values: args } = parseArgs({ options: { dir: { type: 'string', default: 'trial/sema/lit' }, out: { type: 'string' }, seconds: { type: 'string', default: '20' }, query: { type: 'string', default: '?rest=9999' } } })
const browser = await playwright.chromium.launch()
const page = await browser.newPage({ viewport: { width: 728, height: 660 } })
page.on('pageerror', e => console.log('page error', e.message))
await page.addInitScript(() => {
  let time = 0, id = 0, pending = new Map()
  Object.defineProperty(performance, 'now', { value: () => time })
  window.requestAnimationFrame = cb => { pending.set(++id, cb); return id }
  window.cancelAnimationFrame = n => pending.delete(n)
  window.stepSema = n => { for (let i = 0; i < n; i++) { time += 1000 / 60; const l = pending; pending = new Map(); for (const cb of l.values()) cb(time) } }
})
await page.goto(pathToFileURL(resolve(args.dir, 'sema-lit.html')).href + args.query)
await page.evaluate(() => window.stepSema(150))
const svg = await page.locator('.mascot svg').boundingBox()
const clip = { x: Math.floor(svg.x - 30), y: Math.floor(svg.y - 30), width: Math.ceil(svg.width + 60), height: Math.ceil(svg.height + 50) }
let prev = null, first = null
const heat = new Uint16Array(clip.width * clip.height)
const frames = Number(args.seconds) * 60
const perLayer = {}
for (let i = 0; i < frames; i++) {
  await page.evaluate(() => window.stepSema(1))
  const png = PNG.sync.read(await page.screenshot({ clip }))
  const cells = new Uint32Array(png.data.buffer, png.data.byteOffset, png.data.length / 4).slice()
  if (!first) first = png
  if (prev) for (let k = 0; k < cells.length; k++) if (cells[k] !== prev[k]) heat[k]++
  prev = cells
}
const out = new PNG({ width: clip.width, height: clip.height })
let hot = 0, max = 0
for (let k = 0; k < heat.length; k++) {
  const n = heat[k]; if (n) hot++; if (n > max) max = n
  const base = (first.data[k * 4] + first.data[k * 4 + 1] + first.data[k * 4 + 2]) / 3 * .35
  const v = n ? Math.min(255, 90 + n * 14) : 0
  out.data[k * 4] = n ? v : base; out.data[k * 4 + 1] = n ? Math.max(0, v - 150) : base; out.data[k * 4 + 2] = n ? 40 : base; out.data[k * 4 + 3] = 255
}
writeFileSync(args.out, PNG.sync.write(out))
console.log(`${hot} screen pixels changed at least once in ${frames} frames; the busiest changed ${max} times -> ${args.out}`)
await browser.close()
