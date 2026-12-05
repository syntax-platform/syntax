// Contact sheets on a fixed clock, so two builds can be compared at exactly the same moments.
// Run from the Syntax checkout:
//   node trial/sema/lit/sheet.mjs --dir trial/sema/lit --set tail --out out.png
// Sets: colours, sizes, tail, shading, expression, state, motion
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

const playwright = createRequire(resolve(process.env.SEMA_TOOLS ?? 'package.json'))('playwright-core')
const { values: args } = parseArgs({ options: {
  dir: { type: 'string', default: 'trial/sema/lit' },
  set: { type: 'string', default: 'colours' },
  out: { type: 'string' },
  browser: { type: 'string', default: 'chromium' },
  cols: { type: 'string', default: '5' },
  zoom: { type: 'string', default: '1' },
  crop: { type: 'string', default: '' }, // "x,y,w,h" inside the default tile, for close ups
} })
const base = pathToFileURL(resolve(args.dir, 'sema-lit.html')).href

function clock() {
  let time = 0, id = 0, pending = new Map()
  Object.defineProperty(performance, 'now', { value: () => time })
  window.requestAnimationFrame = cb => { pending.set(++id, cb); return id }
  window.cancelAnimationFrame = n => pending.delete(n)
  window.stepSema = n => { for (let i = 0; i < n; i++) { time += 1000 / 60; const l = pending; pending = new Map(); for (const cb of l.values()) cb(time) } }
}

const browser = await playwright[args.browser].launch()
const errors = [], tiles = []
/** Opens a page, settles for two seconds of clock time, and returns helpers. */
async function scene(query = '') {
  const page = await browser.newPage({ viewport: { width: 728, height: 660 } })
  page.on('pageerror', e => errors.push(e.message))
  await page.addInitScript(clock)
  await page.goto(base + '?rest=9999&follow=0' + (query ? '&' + query : ''))
  const step = n => page.evaluate(k => window.stepSema(k), n)
  await step(120)
  const s = await page.locator('.mascot svg').boundingBox()
  const head = [s.x + s.width / 2, s.y + s.height * .3]
  const snap = async name => {
    const tile = { x: Math.round(s.x + s.width / 2 - 150), y: Math.round(s.y - 22), width: 300, height: 400 }
    if (args.crop) { const [x, y, w, h] = args.crop.split(',').map(Number); tile.x += x; tile.y += y; tile.width = w; tile.height = h }
    tiles.push({ name, w: tile.width, h: tile.height, data: (await page.screenshot({ clip: tile })).toString('base64') })
  }
  return { page, step, head, snap, done: () => page.close() }
}
const still = async (name, query, frames = 0) => { const s = await scene(query); if (frames) await s.step(frames); await s.snap(name); await s.done() }

const sets = {
  async colours() {
    for (const skin of ['blueberry', 'cream', 'ink']) for (const theme of ['light', 'dark']) await still(`${skin} ${theme}`, `skin=${skin}&theme=${theme}`)
  },
  async sizes() {
    for (const px of [3, 4, 5]) for (const skin of ['blueberry', 'cream', 'ink']) await still(`${skin} ${px}px`, `skin=${skin}&px=${px}`)
  },
  async tail() {
    for (const skin of ['blueberry', 'cream']) {
      const q = 'skin=' + skin
      let s = await scene(q)
      await s.snap(skin + ' idle'); await s.step(70); await s.snap(skin + ' idle +1.2s')
      const [x, y] = s.head
      await s.page.mouse.move(x, y); await s.page.mouse.down()
      for (let i = 1; i <= 10; i++) { await s.page.mouse.move(x + i * 13, y + i * 2); await s.step(2) }
      await s.step(20); await s.snap(skin + ' drag right')
      for (let i = 1; i <= 10; i++) { await s.page.mouse.move(x + 130 - i * 15, y + 20 - i * 15); await s.step(2) }
      await s.step(20); await s.snap(skin + ' drag up left')
      for (let i = 1; i <= 10; i++) { await s.page.mouse.move(x - 20 + i * 2, y - 130 + i * 26); await s.step(2) }
      await s.step(20); await s.snap(skin + ' drag down')
      await s.page.mouse.up(); await s.step(5); await s.snap(skin + ' release +5f'); await s.step(7); await s.snap(skin + ' release +12f')
      await s.done()
      s = await scene(q)
      // Grab the comma by its middle. The point comes from the page, so it follows any change of shape.
      const grip = await s.page.evaluate(() => {
        const r = window.__semaRenderer, b = r.balls[Math.round(r.balls.length * .55)], box = document.querySelector('.mascot svg').getBoundingClientRect()
        const vb = document.querySelector('.mascot svg').viewBox.baseVal, k = box.height / vb.height
        return [box.left + (b.x - vb.x) * k, box.top + (b.y - vb.y) * k]
      })
      await s.page.mouse.move(grip[0], grip[1]); await s.page.mouse.down()
      for (let i = 1; i <= 8; i++) { await s.page.mouse.move(grip[0] + i * 11, grip[1] + i * 3); await s.step(2) }
      await s.step(14); await s.snap(skin + ' grab right')
      for (let i = 1; i <= 8; i++) { await s.page.mouse.move(grip[0] + 88 - i * 22, grip[1] + 24 + i * 3); await s.step(2) }
      await s.step(14); await s.snap(skin + ' grab left')
      await s.page.mouse.up(); await s.step(4); await s.snap(skin + ' flick +4f'); await s.step(8); await s.snap(skin + ' flick +12f')
      await s.done()
    }
    await still('asleep', 'rest=1', 420)
    await still('sleep state', 'state=sleep', 60)
    for (const px of [3, 5]) await still(px + 'px', 'px=' + px)
  },
  async shading() {
    for (const skin of ['blueberry', 'cream', 'ink']) {
      const s = await scene('skin=' + skin)
      const [x, y] = s.head
      await s.snap(skin + ' rest')
      await s.page.mouse.move(x, y); await s.page.mouse.down()
      for (const [name, dx, dy] of [['pull right', 130, 10], ['pull up', -10, -130], ['pull down left', -110, 100]]) {
        for (let i = 1; i <= 10; i++) { await s.page.mouse.move(x + dx * i / 10, y + dy * i / 10); await s.step(2) }
        await s.step(24); await s.snap(`${skin} ${name}`)
      }
      await s.page.mouse.up(); await s.done()
    }
    for (const shape of ['classic', 'squircle', 'pebble']) await still(shape, 'shape=' + shape)
  },
  async expression() {
    const first = await scene()
    const ids = await first.page.locator('#expression option').evaluateAll(n => n.map(o => o.value))
    await first.done()
    for (const id of ids) await still(id, 'expression=' + id, 30)
  },
  async state() {
    const first = await scene()
    const ids = await first.page.locator('#state option').evaluateAll(n => n.map(o => o.value))
    await first.done()
    for (const id of ids) await still(id, 'state=' + id, 40)
  },
  /** Every head shape, with the faces that are hardest to fit: big eyes, wide mouths, and a hard pull. */
  async shapes() {
    const ids = ['classic', 'jenson', 'squircle', 'pebble', 'capsule', 'triangle', 'hexagon', 'cloud', 'droplet']
    for (const shape of ids) {
      await still(shape + ' neutral', 'shape=' + shape)
      await still(shape + ' surprised', 'shape=' + shape + '&expression=surprised', 30)
      await still(shape + ' laughing', 'shape=' + shape + '&expression=laughing', 30)
      await still(shape + ' shy', 'shape=' + shape + '&expression=shy', 30)
      const s = await scene('shape=' + shape)
      const [x, y] = s.head
      await s.page.mouse.move(x, y); await s.page.mouse.down()
      for (let i = 1; i <= 10; i++) { await s.page.mouse.move(x + i * 13, y + i * 2); await s.step(2) }
      await s.step(24); await s.snap(shape + ' pull right')
      for (let i = 1; i <= 10; i++) { await s.page.mouse.move(x + 130 - i * 14, y + 20 + i * 11); await s.step(2) }
      await s.step(24); await s.snap(shape + ' pull down')
      await s.page.mouse.up(); await s.done()
    }
  },
  /** Six consecutive frames of four motions, to judge how things move. */
  async motion() {
    let s = await scene()
    const [x, y] = s.head
    // A glance: pointer follow from far left to far right.
    await s.page.evaluate(() => { const f = document.getElementById('follow'); f.checked = true; f.dispatchEvent(new Event('change')) })
    await s.page.mouse.move(x - 300, y + 40); await s.step(60)
    await s.page.mouse.move(x + 300, y - 40)
    for (let i = 0; i < 5; i++) { await s.step(3); await s.snap('turn +' + (i + 1) * 3 + 'f') }
    await s.done()
    s = await scene()
    await s.page.mouse.move(x, y); await s.page.mouse.down(); await s.page.mouse.up()
    for (let i = 0; i < 5; i++) { await s.step(3); await s.snap('poke +' + (i + 1) * 3 + 'f') }
    await s.done()
    s = await scene()
    for (let i = 0; i < 5; i++) { await s.step(26); await s.snap('idle +' + ((i + 1) * 26 / 60).toFixed(1) + 's') }
    await s.done()
  },
}
await sets[args.set]()

const cols = Number(args.cols), zoom = Number(args.zoom), w = tiles[0].w * zoom, h = tiles[0].h * zoom
const page = await browser.newPage({ viewport: { width: cols * (w + 4), height: 300 } })
await page.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${cols},${w}px);gap:4px;font:13px/1 sans-serif;background:#888">` + tiles.map(t =>
  `<div style="position:relative;width:${w}px;height:${h}px"><img style="width:${w}px;height:${h}px;image-rendering:pixelated;display:block" src="data:image/png;base64,${t.data}"><b style="position:absolute;left:4px;top:4px;background:#fff;padding:2px 3px">${t.name}</b></div>`).join(''))
await page.waitForTimeout(250)
await page.screenshot({ path: args.out, fullPage: true })
console.log(args.set, tiles.length, 'tiles ->', args.out, '| page errors:', errors.length ? errors : 'none')
await browser.close()
