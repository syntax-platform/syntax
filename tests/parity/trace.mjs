// Tier 2 parity: behavior traces. Drives a fixed pointer script on a fixed clock (fixed-clock.js) and records
// what the app drew on every frame, so tuning (springs, damping, Sema's motion) is compared
// exactly, which screenshots cannot do.
//
//   node tests/parity/trace.mjs --url http://127.0.0.1:5190/ --out .parity/trace-a
//   node tests/parity/trace.mjs --a .parity/trace-a --b .parity/trace-b
//
// Capture writes <out>/<trace>.json (an array of frames). Compare requires identical arrays
// and reports the first differing frame of each trace.
import fs from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright-core'
import { resolveBrowserExecutable } from '../e2e/harness.mjs'

const { values: args } = parseArgs({
  options: {
    url: { type: 'string' },
    out: { type: 'string' },
    a: { type: 'string' },
    b: { type: 'string' },
  },
})
const log = (event, data = {}) => console.log(JSON.stringify({ event, ...data }))
const FRAME_MS = 1000 / 60
const CLOCK_SCRIPT = fs.readFileSync(path.join(import.meta.dirname, 'fixed-clock.js'), 'utf8')

const SEED_SCRIPT = `
  (() => {
    let seed = 42
    Math.random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
    localStorage.setItem('syntax.mpm2d.prefs.v1', '{"onboarded":true}')
  })()
`

// Each trace opens a route, runs a script, and returns its frames.
const TRACES = [
  {
    name: 'sema-home',
    hash: '#/',
    ready: 'header .sema-svg',
    async run(page, frame) {
      const sema = page.locator('header .sema-svg').first()
      const read = () => sema.evaluate(el => el.outerHTML)
      const box = await sema.boundingBox()
      if (!box) throw new Error('Sema is not visible on Home.')
      const cx = box.x + box.width / 2
      const cy = box.y + box.height / 2
      const frames = []
      for (let i = 0; i < 60; i++) frames.push(await frame(read))
      // The cursor approaches, circles Sema so the eyes follow, then pokes it.
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * Math.PI * 2
        await page.mouse.move(cx + Math.cos(a) * 140, cy + 60 + Math.sin(a) * 50)
        frames.push(await frame(read))
      }
      await page.mouse.move(cx, cy)
      await page.mouse.down()
      frames.push(await frame(read))
      await page.mouse.up()
      for (let i = 0; i < 90; i++) frames.push(await frame(read))
      return frames
    },
  },
  {
    name: 'graph-drag-lesson-1',
    hash: '#/course/mpm2d-analytic-geometry/lesson/u2-l1-slopes',
    ready: '.mpm2d-lesson-shell [data-page-kind="explore"] .bg-drag-handle',
    async run(page, frame) {
      const handle = page.locator('.bg-drag-handle').first()
      const svg = handle.locator('xpath=ancestor::*[local-name()="svg"][1]')
      const read = () => svg.evaluate(el => ({
        handles: [...el.querySelectorAll('.bg-drag-handle')].map(h => h.getAttribute('aria-valuetext')),
        handlesLayer: el.querySelector('[data-layer="handles"]')?.innerHTML ?? null,
        svg: el.outerHTML,
        // The page text around the graph: slope readouts and chips change as the handle moves.
        page: el.closest('[data-page-kind]')?.innerText ?? null,
      }))
      const box = await handle.boundingBox()
      if (!box) throw new Error('The lesson 1 graph handle is not visible.')
      const x0 = box.x + box.width / 2
      const y0 = box.y + box.height / 2
      const frames = [await frame(read)]
      await page.mouse.move(x0, y0)
      await page.mouse.down()
      frames.push(await frame(read))
      // A path with a fast flick, a slow crawl and a reversal: covers snapping and damping.
      const path = []
      for (let i = 1; i <= 20; i++) path.push([x0 + i * 6, y0 - i * 3])
      for (let i = 1; i <= 30; i++) path.push([x0 + 120 - i * 1.5, y0 - 60 + i])
      for (let i = 1; i <= 20; i++) path.push([x0 + 75 - i * 8, y0 - 30 + i * 4])
      for (const [x, y] of path) {
        await page.mouse.move(x, y)
        frames.push(await frame(read))
      }
      await page.mouse.up()
      for (let i = 0; i < 60; i++) frames.push(await frame(read))
      return frames
    },
  },
]

async function capture() {
  if (fs.existsSync(args.out) && fs.readdirSync(args.out).length) throw new Error(`${args.out} is not empty. Capture into a new folder so old frames cannot mix in.`)
  fs.mkdirSync(args.out, { recursive: true })
  const browser = await chromium.launch({ executablePath: resolveBrowserExecutable(), headless: true, args: ['--disable-gpu'] })
  const summary = []
  try {
    for (const t of TRACES) {
      const ctx = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        deviceScaleFactor: 1,
        colorScheme: 'light',
        reducedMotion: 'no-preference',
        locale: 'en-US',
        timezoneId: 'America/Toronto',
      })
      await ctx.addInitScript(CLOCK_SCRIPT)
      await ctx.addInitScript(SEED_SCRIPT)
      const page = await ctx.newPage()
      const errors = []
      page.on('pageerror', e => errors.push(e.message))
      const url = new URL(args.url)
      url.hash = t.hash
      await page.goto(url.toString(), { waitUntil: 'load', timeout: 60000 })
      // Wait in real time with the clock held, so a slow first load (a cold dev server) cannot
      // change the app's starting time. Then advance a fixed amount before recording.
      // Late network loads and image decodes trigger layout and state changes in real time,
      // so all of them must finish before the clock moves.
      await page.locator(t.ready).first().waitFor({ state: 'visible', timeout: 60000 })
      await page.waitForLoadState('networkidle')
      await page.evaluate(async () => {
        await document.fonts.ready
        await Promise.all([...document.images].map(img => img.decode().catch(() => {})))
      })
      const advance = ms => page.evaluate(m => window.__parityClock.advance(m), ms)
      await advance(2000)
      const frame = async read => {
        await advance(FRAME_MS)
        return read()
      }
      const frames = await t.run(page, frame)
      if (errors.length) throw new Error(`${t.name} produced page errors:\n${errors.join('\n')}`)
      const distinct = new Set(frames.map(f => JSON.stringify(f))).size
      if (distinct < 2) throw new Error(`${t.name} recorded no motion; the trace is not measuring anything.`)
      fs.writeFileSync(path.join(args.out, `${t.name}.json`), JSON.stringify(frames))
      summary.push({ trace: t.name, frames: frames.length, distinct })
      log('parity.trace.captured', { trace: t.name, frames: frames.length, distinctFrames: distinct })
      await ctx.close()
    }
  } finally {
    await browser.close()
  }
  fs.writeFileSync(path.join(args.out, 'trace.json'), JSON.stringify({ url: args.url, summary }, null, 2))
}

// Reads one trace and refuses anything that is not a complete capture.
function readTrace(dir, name) {
  const manifest = path.join(dir, 'trace.json')
  if (!fs.existsSync(manifest)) throw new Error(`${dir} has no trace.json, so its capture did not finish.`)
  const listed = JSON.parse(fs.readFileSync(manifest, 'utf8')).summary.find(s => s.trace === name)
  if (!listed) throw new Error(`${dir} did not capture the trace "${name}".`)
  const frames = JSON.parse(fs.readFileSync(path.join(dir, `${name}.json`), 'utf8'))
  if (!Array.isArray(frames) || frames.length === 0 || frames.length !== listed.frames) {
    throw new Error(`${dir}/${name}.json is not the ${listed.frames}-frame capture listed in trace.json.`)
  }
  return frames
}

function compare() {
  let failed = 0
  for (const t of TRACES) {
    const a = readTrace(args.a, t.name)
    const b = readTrace(args.b, t.name)
    let first = -1
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      if (JSON.stringify(a[i]) !== JSON.stringify(b[i])) { first = i; break }
    }
    if (first >= 0) failed++
    log('parity.trace.compare', { trace: t.name, frames: a.length, result: first < 0 ? 'pass' : 'fail', firstDifferentFrame: first < 0 ? null : first })
  }
  log('parity.trace.done', { passed: failed === 0, failed })
  if (failed) process.exitCode = 1
}

if (args.url && args.out) await capture()
else if (args.a && args.b) compare()
else {
  console.error('Usage: node tests/parity/trace.mjs --url <app url> --out <folder> | --a <folder> --b <folder>')
  process.exitCode = 2
}
