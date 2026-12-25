#!/usr/bin/env node
// Measures how fast the built app is, on a slowed computer: `npx vite build && node scripts/measure.mjs`. That build has Dev's
// tools in it; for the download a learner gets, build with VITE_SYNTAX_CHANNEL=stable and use `--only load` (it stops at sign-in).
//   --runs 3          how many times; the middle value is reported
//   --only movements  a part of it: load, movements, first (each movement as the first press after a load), rest, memory
//   --phone           390x844 instead of 1440x900
//   --slowed 1        how many times slower the processor is made: 4, or 1 for none
//   --at <address>    a running Syntax (Dev, or the built one that follows a branch) instead of dist/app
//   --dark            at night
//   --trace library   also saves a Chrome trace of that movement, to open in DevTools
//   --pictures <dir> also saves how the page looks after each movement
//   --json            the numbers alone
// Times are milliseconds. "late" is from the press to the first picture that answers it.
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { loadavg } from 'node:os'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { fileURLToPath } from 'node:url'
import { brotliCompressSync, constants } from 'node:zlib'
import { chromium } from 'playwright-core'

const { values: options } = parseArgs({
  options: {
    runs: { type: 'string', default: '3' },
    only: { type: 'string', default: 'load,movements,rest,memory' },
    trace: { type: 'string' },
    dist: { type: 'string', default: fileURLToPath(new URL('../dist/app', import.meta.url)) },
    pictures: { type: 'string' },
    phone: { type: 'boolean', default: false },
    slowed: { type: 'string', default: '4' },
    at: { type: 'string' },
    dark: { type: 'boolean', default: false },
    json: { type: 'boolean', default: false },
    'with-create': { type: 'boolean', default: false },
  },
})
const parts = options.only.split(',')
const SLOWED = Number(options.slowed)
const FRAME = 1000 / 60
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }

/** The build as Cloudflare serves it: compressed, and kept for good when its content is in its name. */
function serve(root) {
  const packed = new Map()
  const server = createServer((req, res) => {
    const asked = path.join(root, path.normalize(decodeURIComponent(new URL(req.url, 'http://local').pathname)))
    const file = existsSync(asked) && statSync(asked).isFile() ? asked : path.join(root, 'index.html')
    const type = TYPES[path.extname(file)]
    const head = { 'content-type': type ?? 'application/octet-stream', 'cache-control': file.includes('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' }
    if (!type || type.startsWith('font')) return createReadStream(file).pipe(res.writeHead(200, head))
    if (!packed.has(file)) packed.set(file, brotliCompressSync(readFileSync(file), { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }))
    res.writeHead(200, { ...head, 'content-encoding': 'br' }).end(packed.get(file))
  })
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)))
}

/** Runs in the page before anything else: counts React's commits, the pictures shown and the long tasks. */
function watch() {
  const seen = (window.measured = { commits: 0, frames: [], blocked: 0, late: 0, home: 0, resting: false })
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    supportsFiber: true, renderers: new Map(), checkDCE() {}, inject: () => 1, onCommitFiberUnmount() {}, onPostCommitFiberRoot() {},
    onCommitFiberRoot() { seen.commits += 1 },
  }
  const frame = now => {
    seen.frames.push(now)
    if (!seen.home && document.querySelector('[data-testid="home-mark"], [data-boot-lands]')) seen.home = now
    // Asking for every frame is work of its own, so a page at rest is left alone.
    if (seen.resting) setTimeout(() => requestAnimationFrame(frame), 500)
    else requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
  new PerformanceObserver(list => {
    for (const task of list.getEntries()) seen.blocked += task.duration - 50
  }).observe({ type: 'longtask', buffered: true })
  new PerformanceObserver(list => {
    for (const event of list.getEntries()) if (event.interactionId) seen.late = Math.max(seen.late, event.duration)
  }).observe({ type: 'event', durationThreshold: 16, buffered: true })
}

const shown = id => `[data-testid="${id}"]:not([inert] *)`
/** Each movement: what is pressed. They follow each other as a person would. */
const DESK_MENU = [
  ['menu opens', shown('site-menu-trigger')],
  ['menu closes', 'Escape'],
]
const POP_UPS = [
  ['search opens', shown('search-open')],
  ['search closes', 'Escape'],
  ['you opens', shown('profile-button')],
  ['Home to Profile', '[data-testid="profile-menu-profile"], button[data-testid="profile-panel-head"]'],
  ['Profile to Home', shown('place-home')],
  ['Home to Library again', shown('place-library')],
  ['lesson opens', '[data-testid^="open-lesson-"]:not([inert] *)'],
  ['lesson closes', 'Back'],
  ['Library to closed Home', shown('shell-mark')],
]
const CREATE_DESK = [
  ['closed Home to open Home', shown('home-mark')],
  ['Home to Create', shown('place-create')],
  ['Create Next', shown('create-next')],
  ['Create Claude', shown('create-ai-claude')],
  ['Create All AIs', shown('create-back')],
  ['Create Back', shown('create-back')],
  ['Create to Library', shown('place-library')],
  ['Library to Create', shown('place-create')],
  ['Create to Home', shown('place-home')],
  ['Home to closed Home', shown('shell-word')],
]
const CREATE_PHONE = [
  ['closed Home to open Home', shown('home-mark')],
  ['places open again', shown('profile-button')],
  ['Home to Create', shown('profile-menu-create')],
  ['Create Next', shown('create-next')],
  ['Create Claude', shown('create-ai-claude')],
  ['Create All AIs', shown('create-back')],
  ['Create Back', shown('create-back')],
  ['Create to Home', shown('place-home')],
]
const ON_A_DESK = [
  ['S opens', shown('home-mark')],
  ['Home to Library', shown('place-library')],
  ['course opens', `${shown('library-course-row')}:nth(3)`],
  ['Library to Community', shown('place-community')],
  ['Community to Library', shown('place-library')],
  ['Library to Home', shown('place-home')],
  ['Home to Community', shown('place-community')],
  ['back to Home', 'Back'],
  ...DESK_MENU,
  ...POP_UPS,
]
/** In a hand Home and Library are tabs, and your picture's menu has the other places. */
const IN_A_HAND = [
  ['S opens', shown('home-mark')],
  ['Home to Library', shown('place-library')],
  ['course opens', `${shown('library-course-row')}:nth(1)`],
  ['Library to Home', shown('place-home')],
  ['places open', shown('profile-button')],
  ['Home to Community', shown('profile-menu-community')],
  ['back to Home', 'Back'],
  ...POP_UPS,
]
const MOVEMENTS = [
  ...(options.phone ? IN_A_HAND : ON_A_DESK),
  ...(options['with-create'] ? (options.phone ? CREATE_PHONE : CREATE_DESK) : []),
]
/** Each on a page of its own that was loaded there: the first press a person makes. */
const FIRST = [
  ['Home opens', '/', 'home-mark'],
  ['Library to Home', '/library', 'place-home'],
  ['Library to Community', '/library', 'place-community'],
  ['Community to Library', '/community', 'place-library'],
  ['Community to Home', '/community', 'place-home'],
  ['Settings to Home', '/settings', 'place-home'],
  ['menu opens', '/library', 'site-menu-trigger'],
  ['search opens', '/library', 'search-open'],
  ['you opens', '/library', 'profile-button'],
].filter(([, , id]) => !options.phone || !['place-community', 'site-menu-trigger'].includes(id))
const WATCHED = 1400
const TRACED = name => ({ path: `trace-${name.replaceAll(' ', '-')}.json`, categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.invalidationTracking', 'disabled-by-default-v8.cpu_profiler', 'v8.execute', 'blink.user_timing'] })

const middle = list => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)]
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

async function run(browser, origin, trace) {
  const result = {}
  const context = await browser.newContext({
    viewport: options.phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    hasTouch: options.phone,
    deviceScaleFactor: 2,
    colorScheme: options.dark ? 'dark' : 'light',
  })
  await context.addInitScript(watch)

  const open = async (at = '', settled = 4000) => {
    const page = await context.newPage()
    const cdp = await context.newCDPSession(page)
    let bytes = 0
    cdp.on('Network.loadingFinished', event => { bytes += event.encodedDataLength })
    await cdp.send('Network.enable')
    await cdp.send('Performance.enable')
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: SLOWED })
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: 1_250_000, uploadThroughput: 625_000 })
    await page.goto(new URL(at, origin).href)
    await page.waitForFunction(() => window.measured.home || (location.pathname !== '/' && !document.querySelector('#boot')))
    const home = await page.evaluate(() => window.measured.home)
    const bytesAtHome = bytes
    await wait(settled)
    // Shown once after an update, over everything: closed as a person would, or the presses land on it.
    if (await page.locator('[data-testid="whats-new"]').count()) {
      await page.keyboard.press('Escape')
      await wait(1000)
    }
    return { page, cdp, home, bytesAtHome, bytes: () => bytes, blocked: await page.evaluate(() => window.measured.blocked) }
  }
  const spent = async cdp => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(({ name, value }) => [name, value]))

  const first = await open()
  if (parts.includes('load')) {
    result['first visit: KB before the page'] = first.bytesAtHome / 1000
    result['first visit: KB in all'] = first.bytes() / 1000
    result['first visit: page there'] = first.home
    result['first visit: blocked'] = first.blocked
  }
  await first.page.close()
  const { page, cdp, home, blocked } = await open()
  if (parts.includes('load')) {
    result['return: page there'] = home
    result['return: blocked'] = blocked
  }

  const press = async (what, page) => {
    if (what === 'Escape') return page.keyboard.press('Escape')
    if (what === 'Back') return page.evaluate(() => history.back())
    const target = what.includes(':nth(') ? page.locator(what.split(':nth(')[0]).nth(parseInt(what.split(':nth(')[1])) : page.locator(what).first()
    await target.waitFor({ timeout: 10_000 })
    const over = await page.evaluate(() => document.querySelector('[data-testid="whats-new"]')?.textContent?.slice(0, 40))
    if (over) throw new Error(`Something lies over the page, so a press measures nothing: ${over}`)
    const box = await target.boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    // A person points before pressing.
    await wait(150)
    await page.evaluate(() => { Object.assign(window.measured, { commits: 0, frames: [], late: 0 }) })
    await page.mouse.down()
    await page.mouse.up()
  }

  const tell = async (page, name) => {
    const { frames, commits, late } = await page.evaluate(() => window.measured)
    const gaps = frames.slice(1).map((now, i) => now - frames[i])
    if (!commits) throw new Error(`"${name}" changed nothing on the page, so there is nothing to measure.`)
    result[`${name}: longest frame`] = Math.max(...gaps)
    result[`${name}: frames missed`] = gaps.reduce((sum, gap) => sum + Math.max(0, Math.round(gap / FRAME) - 1), 0)
    result[`${name}: late`] = late
    result[`${name}: commits`] = commits
  }

  const rest = async name => {
    await page.evaluate(() => { window.measured.resting = true })
    await wait(1500)
    await page.evaluate(() => { window.measured.commits = 0 })
    const before = await spent(cdp)
    await wait(3000)
    const after = await spent(cdp)
    const seconds = after.Timestamp - before.Timestamp
    result[`at rest, ${name}: busy ms a second`] = ((after.TaskDuration - before.TaskDuration) * 1000) / seconds
    result[`at rest, ${name}: commits`] = await page.evaluate(() => { window.measured.resting = false; return window.measured.commits })
    await wait(500)
  }

  if (parts.includes('movements') || parts.includes('rest')) {
    if (parts.includes('rest')) await rest('Home')
    for (const [name, what] of MOVEMENTS) {
      if (what.includes(':nth(')) {
        const [sel, idx] = what.split(':nth(')
        if ((await page.locator(sel).count()) <= parseInt(idx)) {
          console.error(`skip "${name}" (only ${await page.locator(sel).count()} match ${sel})`)
          continue
        }
      }
      const traced = trace && name.includes(options.trace)
      if (traced) await browser.startTracing(page, TRACED(name))
      await page.evaluate(() => { Object.assign(window.measured, { commits: 0, frames: [], late: 0 }) })
      const before = await spent(cdp)
      await press(what, page)
      await wait(WATCHED)
      const after = await spent(cdp)
      if (options.pictures) await page.screenshot({ path: path.join(options.pictures, `${name.replaceAll(' ', '-')}.png`) })
      if (traced) await browser.stopTracing()
      if (parts.includes('movements')) {
        await tell(page, name)
        result[`${name}: busy`] = (after.TaskDuration - before.TaskDuration) * 1000
      }
      if (parts.includes('rest') && (name === 'Home to Library' || name === 'lesson opens')) await rest(name === 'lesson opens' ? 'a lesson' : 'Library')
    }
  }

  if (parts.includes('first')) {
    await page.close()
    for (const [name, at, id] of FIRST) {
      const { page, cdp } = await open(at, 2500)
      const traced = trace && name.includes(options.trace)
      if (traced) await browser.startTracing(page, TRACED(`first-${name}`))
      const before = await spent(cdp)
      await press(shown(id), page)
      await wait(WATCHED)
      const after = await spent(cdp)
      if (traced) await browser.stopTracing()
      if (options.pictures) await page.screenshot({ path: path.join(options.pictures, `first-${name.replaceAll(' ', '-')}.png`) })
      await tell(page, `first, ${name}`)
      result[`first, ${name}: busy`] = (after.TaskDuration - before.TaskDuration) * 1000
      await page.close()
    }
  }

  if (parts.includes('memory')) {
    const kept = async () => {
      await cdp.send('HeapProfiler.collectGarbage')
      return spent(cdp)
    }
    const go = to => page.evaluate(id => document.querySelector(`[data-testid="${id}"]:not([inert] *)`)?.click(), to)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
    await page.goto(origin)
    await wait(2500)
    await go('home-mark')
    await wait(800)
    const changes = async count => {
      for (let i = 0; i < count; i += 1) {
        await go(['place-library', 'place-community', 'place-home', 'profile-button', 'place-home'][i % 5])
        await wait(120)
      }
      await wait(1000)
    }
    await changes(10)
    const before = await kept()
    await changes(100)
    const after = await kept()
    result['memory: MB after 100 pages'] = after.JSHeapUsedSize / 1e6
    result['memory: MB grown'] = (after.JSHeapUsedSize - before.JSHeapUsedSize) / 1e6
    result['memory: nodes grown'] = after.Nodes - before.Nodes
    result['memory: listeners grown'] = after.JSEventListeners - before.JSEventListeners
  }
  await context.close()
  return result
}

const server = options.at ? null : await serve(options.dist)
const origin = options.at ?? `http://localhost:${server.address().port}/`
const browser = await chromium.launch({ channel: 'chrome' })
const load = loadavg()[0]
try {
  const results = []
  for (let i = 0; i < Number(options.runs); i += 1) results.push(await run(browser, origin, Boolean(options.trace) && i === 0))
  const middles = Object.fromEntries(Object.keys(results[0]).map(name => [name, Math.round(middle(results.map(one => one[name])) * 10) / 10]))
  if (options.json) console.log(JSON.stringify({ load, ...middles }, null, 1))
  else {
    console.log(`${options.runs} runs, the middle one of each. The computer's own load was ${load.toFixed(1)}.`)
    let group = ''
    for (const [name, value] of Object.entries(middles)) {
      const [head, tail] = name.split(': ')
      if (head !== group) process.stdout.write(`\n${(group = head).padEnd(24)}`)
      process.stdout.write(`${tail} ${value}   `)
    }
    console.log()
  }
} finally {
  await browser.close()
  server?.close()
}
