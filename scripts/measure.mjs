#!/usr/bin/env node
// Measures how fast the built app is, on a slowed computer: `npx vite build && node scripts/measure.mjs`. That build has Dev's
// tools in it; for the download a learner gets, build with VITE_SYNTAX_CHANNEL=stable and use `--only load` (it stops at sign-in).
//   --runs 3          how many times; the middle value is reported
//   --only movements  a part of it: load, movements, first (each movement as the first press after a load), scroll, lesson, rest, memory
//   --phone           an iPhone XR in Safari, 414x714, instead of 1440x900
//   --slowed 1        how many times slower the processor is made: 4, or 1 for none
//   --against <dir>  another build to compare with; the two take turns, so a busy computer slows both alike
//   --at <address>    a running Syntax (Dev, or the built one that follows a branch) instead of dist/app
//   --dark            at night
//   --trace library   also saves a Chrome trace of that movement, to open in DevTools
//   --pictures <dir> also saves how the page looks after each movement
//   --json            the numbers alone
// Before each movement the memory that others left is cleared, outside the measured time, so none pays for its neighbour.
// One scroll is also done with nothing cleared before it, as a learner would.
// "clearing" is what Chrome still had to clear during it (a part of "busy"), "MB left to clear" the rubbish it leaves behind.
// Times are milliseconds. "late" is from the press to the first picture that answers it, "there" to the page that was asked for.
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { loadavg } from 'node:os'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { fileURLToPath } from 'node:url'
import { brotliCompressSync, constants } from 'node:zlib'
import { chromium } from 'playwright-core'
import { CLEARING, clearingIn } from './clearing.mjs'

const { values: options } = parseArgs({
  options: {
    runs: { type: 'string', default: '3' },
    only: { type: 'string', default: 'load,movements,scroll,lesson,rest,memory' },
    trace: { type: 'string' },
    dist: { type: 'string', default: fileURLToPath(new URL('../dist/app', import.meta.url)) },
    pictures: { type: 'string' },
    phone: { type: 'boolean', default: false },
    slowed: { type: 'string', default: '4' },
    at: { type: 'string' },
    against: { type: 'string' },
    dark: { type: 'boolean', default: false },
    json: { type: 'boolean', default: false },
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
  const seen = (window.measured = { commits: 0, frames: [], blocked: 0, late: 0, home: 0, resting: false, to: null, let: 0, shown: false, there: 0 })
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    supportsFiber: true, renderers: new Map(), checkDCE() {}, inject: () => 1, onCommitFiberUnmount() {}, onPostCommitFiberRoot() {},
    onCommitFiberRoot() { seen.commits += 1 },
  }
  const isThere = () => location.pathname === seen.to && [...document.querySelectorAll(seen.to === '/' ? '.sx-home' : '.sx-kept-page, .sx-lesson')].some(el => el.checkVisibility() && !el.closest('[inert], [data-away], [data-asleep]'))
  addEventListener('pointerup', event => { seen.let = event.timeStamp }, true)
  const frame = now => {
    seen.frames.push(now)
    if (seen.shown) { seen.there = now - seen.let; seen.to = null; seen.shown = false }
    else if (seen.to && seen.let && isThere()) seen.shown = true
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

const shown = id => `[data-testid="${id}"]:not([inert] *, [data-away] *, [data-asleep] *)`
/** Each movement: what is pressed, and the address it leads to. They follow each other as a person would. */
const PLACE = id => shown(`place-${id}`)
const MENU = id => shown(`profile-menu-${id}`)
const ON_A_DESK = [
  ['Home opens', shown('home-mark')],
  ['Home to Library', PLACE('library'), '/library'],
  ['course opens', `${shown('library-course-row')}:nth(3)`],
  ['Library to Community', PLACE('community'), '/community'],
  ['Community to Create', PLACE('create'), '/create'],
  ['Create to Home', PLACE('home'), '/'],
  ['you opens', shown('profile-button')],
  ['Home to Profile', MENU('profile'), '/profile'],
  ['search opens', shown('search-open')],
  ['search closes', 'Escape'],
  ['Profile to Library', PLACE('library'), '/library'],
]
/** In a hand your picture's menu has the settings too. */
const IN_A_HAND = [
  ['Home opens', shown('home-mark')],
  ['Home to Library', PLACE('library'), '/library'],
  ['course opens', `${shown('library-course-row')}:nth(1)`],
  ['Library to Community', PLACE('community'), '/community'],
  ['Community to Create', PLACE('create'), '/create'],
  ['Create to Home', PLACE('home'), '/'],
  ['menu opens', shown('profile-button')],
  ['Home to Profile', MENU('profile'), '/profile'],
  ['menu opens again', shown('profile-button')],
  ['Profile to Settings', shown('quick-all-settings'), '/settings'],
  ['search opens', shown('search-open')],
  ['search closes', 'Escape'],
  ['Settings to Library', PLACE('library'), '/library'],
]
const MOVEMENTS = options.phone ? IN_A_HAND : ON_A_DESK
/** Pages long enough to scroll, and what of them scrolls. */
const SCROLLS = [['Home', '/', '.sx-home-scroll'], ['Library', '/library', null], ['Library, nothing cleared before', '/library', null, true], ['Community', '/community', null], ['Settings', '/settings', null]]
/** A lesson whose third page is a graph with a handle to drag. */
const LESSON = '/course/sample-springs-and-pendulums/lesson/how-far-does-it-stretch'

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
].filter(([, , id]) => !options.phone || id !== 'site-menu-trigger')
const WATCHED = 1000
const MADE_LATER = 5000
/** After its memory was cleared the page has this long to be still again. */
const CLEARED_MS = 500
const TRACED = name => ({ path: `trace-${name.replaceAll(' ', '-')}.json`, categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.invalidationTracking', 'disabled-by-default-v8.cpu_profiler', 'v8.execute', 'blink.user_timing', ...CLEARING] })

const middle = list => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)]
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

async function run(browser, origin, trace) {
  const result = {}
  const context = await browser.newContext({
    viewport: options.phone ? { width: 414, height: 714 } : { width: 1440, height: 900 },
    hasTouch: options.phone,
    isMobile: options.phone,
    deviceScaleFactor: 2,
    colorScheme: options.dark ? 'dark' : 'light',
  })
  context.setDefaultTimeout(8000)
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
  const clear = cdp => cdp.send('HeapProfiler.collectGarbage')
  const held = async cdp => {
    const { usedSize, embedderHeapUsedSize = 0, backingStorageSize = 0 } = await cdp.send('Runtime.getHeapUsage')
    return (usedSize + embedderHeapUsedSize + backingStorageSize) / 1e6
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

  const afresh = (page, to = null) => page.evaluate(to => { Object.assign(window.measured, { commits: 0, frames: [], late: 0, blocked: 0, to, let: 0, shown: false, there: 0 }) }, to)
  const press = async (what, page, to = null) => {
    if (what === 'Escape') return page.keyboard.press('Escape')
    if (what === 'Back') return page.evaluate(() => history.back())
    const target = what.includes(':nth(') ? page.locator(what.split(':nth(')[0]).nth(parseInt(what.split(':nth(')[1])) : page.locator(what).first()
    await target.waitFor({ timeout: 10_000 })
    const over = await page.evaluate(() => document.querySelector('[data-testid="whats-new"]')?.textContent?.slice(0, 40))
    if (over) throw new Error(`Something lies over the page, so a press measures nothing: ${over}`)
    if (what.includes(':nth(')) await target.evaluate(el => el.scrollIntoView({ block: 'center' }))
    const box = await target.boundingBox()
    const middle = [box.x + box.width / 2, box.y + box.height / 2]
    if (!await target.evaluate((el, at) => el.contains(document.elementFromPoint(...at)), middle)) throw new Error(`Something lies over ${what}, so a press would go to that.`)
    if (!options.phone) await page.mouse.move(...middle)
    // A person points before pressing.
    await wait(150)
    await afresh(page, to)
    if (options.phone) return page.touchscreen.tap(...middle)
    await page.mouse.down()
    await page.mouse.up()
  }

  const tell = async (page, name) => {
    const { frames, commits, late, blocked, there, to } = await page.evaluate(() => window.measured)
    if (to) throw new Error(`"${name}" never arrived at ${to}.`)
    const gaps = frames.slice(1).map((now, i) => now - frames[i])
    if (!commits) throw new Error(`"${name}" changed nothing on the page, so there is nothing to measure.`)
    return {
      [`${name}: longest frame`]: Math.max(...gaps),
      [`${name}: frames missed`]: gaps.reduce((sum, gap) => sum + Math.max(0, Math.round(gap / FRAME) - 1), 0),
      [`${name}: late`]: late,
      ...(there && { [`${name}: there`]: there }),
      [`${name}: blocked`]: blocked,
      [`${name}: commits`]: commits,
    }
  }

  /** Where the time went, in the main thread's own count: scripts, working out styles, laying out, and all of it. */
  const work = (name, before, after) => Object.fromEntries([['busy', 'TaskDuration'], ['script', 'ScriptDuration'], ['style', 'RecalcStyleDuration'], ['layout', 'LayoutDuration']]
    .map(([word, key]) => [`${name}: ${word}`, (after[key] - before[key]) * 1000]))

  /** Does one thing and says what it cost the page. */
  const costOf = async (name, page, cdp, act, asItIs = false) => {
    if (!asItIs) await clear(cdp)
    await wait(CLEARED_MS)
    await browser.startTracing(page, trace && name.includes(options.trace) ? TRACED(name) : { categories: CLEARING })
    let events
    let cost
    try {
      await afresh(page)
      const before = await spent(cdp)
      await act()
      cost = work(name, before, await spent(cdp))
    } finally {
      events = JSON.parse(await browser.stopTracing()).traceEvents
    }
    cost[`${name}: clearing`] = clearingIn(events)
    const full = await held(cdp)
    await clear(cdp)
    cost[`${name}: MB left to clear`] = full - await held(cdp)
    return cost
  }

  /** One press, watched until what it set off is over. */
  const step = async (name, page, cdp, what, to) => {
    let seen
    const cost = await costOf(name, page, cdp, async () => {
      await press(what, page, to)
      await wait(WATCHED)
      seen = await tell(page, name)
    })
    return { ...seen, ...cost }
  }

  /** Something that goes on for a while under a finger or a wheel: the frames it missed out of every hundred. */
  const goingOn = async (name, page, cdp, act, asItIs = false) => {
    let seen
    const cost = await costOf(name, page, cdp, async () => {
      await act()
      seen = await page.evaluate(() => window.measured)
    }, asItIs)
    const { frames, commits, blocked } = seen
    const gaps = frames.slice(1).map((now, i) => now - frames[i])
    const missed = gaps.reduce((sum, gap) => sum + Math.max(0, Math.round(gap / FRAME) - 1), 0)
    result[`${name}: missed in 100`] = (missed / (missed + gaps.length)) * 100
    result[`${name}: longest frame`] = Math.max(...gaps)
    result[`${name}: blocked`] = blocked
    result[`${name}: commits`] = commits
    Object.assign(result, cost)
  }

  /** Two builds may not have the same buttons: what one of them cannot do is left out, and named, instead of ending the comparison. */
  const attempt = async (name, act) => {
    if (!options.against) return act()
    try {
      await act()
    } catch (error) {
      console.error(`skip "${name}": ${error.message.split('\n')[0]}`)
      for (const key of Object.keys(result)) if (key.startsWith(`${name}: `)) delete result[key]
    }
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
    if (parts.includes('rest')) await rest('closed Home')
    for (const [name, what, to] of MOVEMENTS) {
      if (what.includes(':nth(')) {
        const [sel, idx] = what.split(':nth(')
        if ((await page.locator(sel).count()) <= parseInt(idx)) {
          console.error(`skip "${name}" (only ${await page.locator(sel).count()} match ${sel})`)
          continue
        }
      }
      await attempt(name, async () => {
        const cost = await step(name, page, cdp, what, to)
        if (options.pictures) await page.screenshot({ path: path.join(options.pictures, `${name.replaceAll(' ', '-')}.png`) })
        if (parts.includes('movements')) Object.assign(result, cost)
      })
      // What is made for later once a page is still must never be one long wait either, so it is watched where a press ends.
      if (parts.includes('movements') && name === 'course opens') await attempt('after a course opens', async () => {
        const traced = trace && 'after a course opens'.includes(options.trace)
        if (traced) await browser.startTracing(page, TRACED('after-a-course-opens'))
        await page.evaluate(() => { Object.assign(window.measured, { frames: [], blocked: 0 }) })
        await wait(MADE_LATER)
        if (traced) await browser.stopTracing()
        const { frames, blocked } = await page.evaluate(() => window.measured)
        result['after a course opens: longest frame'] = Math.max(...frames.slice(1).map((now, i) => now - frames[i]))
        result['after a course opens: blocked'] = blocked
      })
      if (parts.includes('rest') && name === 'Home opens') await rest('open Home')
      if (parts.includes('rest') && name === 'Home to Library') await rest('Library')
    }
  }

  if (parts.includes('first')) {
    await page.close()
    for (const [name, at, id] of FIRST) {
      const { page, cdp } = await open(at, 2500)
      Object.assign(result, await step(`first, ${name}`, page, cdp, shown(id)))
      if (options.pictures) await page.screenshot({ path: path.join(options.pictures, `first-${name.replaceAll(' ', '-')}.png`) })
      await page.close()
    }
  }

  if (parts.includes('scroll')) {
    for (const [name, at, , asItIs] of SCROLLS) {
      const { page, cdp } = await open(at, 2500)
      await attempt(`scroll ${name}`, async () => {
        if (at === '/') { await press(shown('home-mark'), page); await wait(900) }
        const { width, height } = page.viewportSize()
        const swipe = yDistance => cdp.send('Input.synthesizeScrollGesture', { x: width / 2, y: height / 2, yDistance, speed: 1600, gestureSourceType: options.phone ? 'touch' : 'mouse' })
        await goingOn(`scroll ${name}`, page, cdp, async () => {
          await swipe(-900)
          await swipe(900)
        }, asItIs)
      })
      await page.close()
    }
  }

  if (parts.includes('lesson')) {
    const { page, cdp } = await open('/library', 2500)
    const go = async (name, what) => Object.assign(result, await step(name, page, cdp, what))
    await attempt('a lesson', async () => {
      const lesson = page.locator('[data-testid^="open-lesson-"]:not([inert] *, [data-away] *, [data-asleep] *)').first()
      await lesson.scrollIntoViewIfNeeded()
      await go('lesson opens', '[data-testid^="open-lesson-"]:not([inert] *, [data-away] *, [data-asleep] *)')
      // On a slowed computer its colour can still be over it, and a press would go to that.
      await page.locator(shown('lesson-cover')).waitFor({ state: 'detached', timeout: 10_000 })
      await go('answer chosen', '.sx-page-choice')
      await go('answer checked', shown('lesson-action'))
      await go('lesson closes', 'Back')
    })
    await page.close()

    const graph = await open(LESSON, 2000)
    await attempt('graph drags', async () => {
      const go = what => graph.page.locator(what).first().click()
      // An account that has not added the course is asked to first.
      const add = graph.page.locator(shown('lesson-not-in-library-add'))
      if (await add.count()) await add.click()
      await go('.sx-page-choice')
      await go(shown('lesson-action'))
      await wait(400)
      if (await graph.page.locator('[data-testid="lesson-action"][data-label="Continue"]').count() === 0) await go('text=Show Answer')
      await go('[data-label="Continue"]')
      await wait(900)
      Object.assign(result, await step('lesson page turns', graph.page, graph.cdp, '[data-label="Continue"]'))
      const grip = await graph.page.locator('[data-grip]').first().boundingBox()
      const x = grip.x + grip.width / 2, y = grip.y + grip.height / 2
      const finger = (type, dx) => options.phone
        ? graph.cdp.send('Input.dispatchTouchEvent', { type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[type], touchPoints: type === 'up' ? [] : [{ x: x + dx, y: y - dx / 2 }] })
        : graph.page.mouse[type](...(type === 'move' ? [x + dx, y - dx / 2] : []))
      if (!options.phone) await graph.page.mouse.move(x, y)
      await goingOn('graph drags', graph.page, graph.cdp, async () => {
        await finger('down', 0)
        for (let i = 1; i <= 60; i += 1) {
          await finger('move', Math.sin(i / 10) * 60)
          await wait(16)
        }
        await finger('up', 0)
        await wait(400)
      })
      if (!result['graph drags: commits']) throw new Error('Dragging in the graph changed nothing.')
    })
    await graph.page.close()
  }

  if (parts.includes('memory')) {
    const kept = async () => {
      await cdp.send('HeapProfiler.collectGarbage')
      return spent(cdp)
    }
    const go = to => page.evaluate(id => document.querySelector(`[data-testid="${id}"]:not([inert] *, [data-away] *, [data-asleep] *)`)?.click(), to)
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

const middles = results => Object.fromEntries(Object.keys(results[0]).map(name => [name, Math.round(middle(results.map(one => one[name] ?? 0)) * 10) / 10]))

const servers = options.at ? [] : await Promise.all([options.dist, ...(options.against ? [options.against] : [])].map(serve))
const origins = options.at ? [options.at] : servers.map(server => `http://localhost:${server.address().port}/`)
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-audio-output'] })
const load = loadavg()[0]
try {
  const results = origins.map(() => [])
  for (let i = 0; i < Number(options.runs); i += 1) {
    const turn = i % 2 ? [...origins.keys()].reverse() : [...origins.keys()]
    for (const which of turn) results[which].push(await run(browser, origins[which], Boolean(options.trace) && i === 0 && which === 0))
  }
  const [now, before] = results.map(middles)
  if (options.json) console.log(JSON.stringify(before ? { load, now, before, runs: { now: results[0], before: results[1] } } : { load, ...now }, null, 1))
  else {
    console.log(`${options.runs} runs, the middle one of each. The computer's own load was ${load.toFixed(1)}.${before ? ' Each number is before > now.' : ''}`)
    let group = ''
    for (const [name, value] of Object.entries(now)) {
      const [head, tail] = name.split(': ')
      if (head !== group) process.stdout.write(`\n${(group = head).padEnd(24)}`)
      process.stdout.write(`${tail} ${before ? `${before[name]} > ` : ''}${value}   `)
    }
    console.log()
  }
} finally {
  await browser.close()
  for (const server of servers) server.close()
}
