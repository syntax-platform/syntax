// Per layer: how many frames it was redrawn and how many it moved, over N seconds of idle.
//   node trial/sema/lit/layers.mjs [--seconds 10] [--query ?rest=9999]
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
const playwright = createRequire(resolve(process.env.SEMA_TOOLS ?? 'package.json'))('playwright-core')
const { values: args } = parseArgs({ options: { dir: { type: 'string', default: 'trial/sema/lit' }, seconds: { type: 'string', default: '10' }, query: { type: 'string', default: '?rest=9999' } } })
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
const out = await page.evaluate(frames => {
  const canvases = [...document.querySelectorAll('.stage canvas')]
  const stats = new Map(canvases.map(c => [c, { draws: 0, moves: 0, where: c.style.transform, drawnAt: [] }]))
  const put = CanvasRenderingContext2D.prototype.putImageData
  let frame = 0
  CanvasRenderingContext2D.prototype.putImageData = function (...a) { const s = stats.get(this.canvas); if (s) { s.draws++; if (s.drawnAt.length < 14) s.drawnAt.push(frame) } return put.apply(this, a) }
  for (frame = 0; frame < frames; frame++) {
    window.stepSema(1)
    for (const [c, s] of stats) if (c.style.transform !== s.where) { s.moves++; s.where = c.style.transform }
  }
  return canvases.map(c => { const s = stats.get(c); return `${c.id.padEnd(7)} ${String(s.draws).padStart(4)} redraws ${String(s.moves).padStart(4)} moves   first redraw frames: ${s.drawnAt.join(' ')}` })
}, Number(args.seconds) * 60)
console.log(out.join('\n'))
await browser.close()
