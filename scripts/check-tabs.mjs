// The tabs must never jump, flash, stretch, lag or sit under the wrong word (plan/blueprints/tabs.md).
// Opens Syntax in Chrome on a desk and a phone, uses the tabs the way people do, and looks at the raised pill, the
// bar's outline and the lesson tab on every frame. It takes well under a minute.
//
//   VITE_SYNTAX_SAMPLES=1 npx vite --port 5210
//   BASE_URL=http://127.0.0.1:5210 node scripts/check-tabs.mjs
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:5189'
const COURSE = '/course/sample-modular-clocks'
const OTHER = '/course/sample-boolean-circuits'
const NEWEST = /id: '([^']+)'/.exec(readFileSync(new URL('../src/site/whatsNew/changes.ts', import.meta.url), 'utf8'))[1]
const DESK = { viewport: { width: 1440, height: 900 } }
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
const DESK_BAR = '[data-testid="desktop-bar"] nav'
const PHONE_BAR = '[data-testid="phone-bottom-bar"] nav'

/** Runs in the page: notes where everything in one bar is seen, on every frame. */
function watch(selector) {
  const frames = (window.__frames = [])
  const span = (a, b = a) => [a.getBoundingClientRect().left, b.getBoundingClientRect().right]
  const look = () => {
    const bar = document.querySelector(selector)
    if (bar && bar.getBoundingClientRect().width) {
      const pills = [...bar.querySelectorAll('.sx-tab-pill')].filter(pill => Number(getComputedStyle(pill).opacity) > 0)
      const active = bar.querySelector('[data-tab][data-active]')
      const outline = bar.querySelector('[data-testid="main-tabs-outline"]')
      const views = [...bar.querySelectorAll('.sx-tab-window')].map(view => view.getBoundingClientRect().right)
      const tabs = [...bar.querySelectorAll('[data-tab]:not([data-leaving])')]
      frames.push({
        at: document.timeline.currentTime,
        active: active?.dataset.navTab ?? active?.dataset.tab ?? null,
        tab: active && span(active),
        label: active && span(active.querySelector('.sx-capsule-label, .sx-phone-tab-content')),
        pills: pills.map(pill => ({ tab: pill.parentElement.dataset.navTab ?? pill.parentElement.dataset.tab, seen: span(pill.children[1], pill.children[2]), ends: [1, 2].map(i => pill.children[i].getBoundingClientRect().width) })),
        moving: bar.getAnimations({ subtree: true }).some(move => move.id === 'sx-tab'),
        outline: outline && span(outline.children[1], outline.children[2]),
        tabs: [span(tabs[0])[0], span(tabs.at(-1))[1]],
        view: views.length ? Math.max(...views) : null,
        size: innerWidth,
      })
    }
    requestAnimationFrame(look)
  }
  requestAnimationFrame(look)
}

/** The curve in ui/tabs/glide.ts: how far a move has got after some milliseconds. */
function travelled(ms) {
  const x = Math.min(1, ms / 280)
  let [low, high] = [0, 1]
  const at = (t, a, b) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t * t * b + t ** 3
  for (let i = 0; i < 20; i++) at((low + high) / 2, 0.28, 0.14) < x ? (low = (low + high) / 2) : (high = (low + high) / 2)
  return at(low, 0.84, 1)
}

function judge(frames, still) {
  const wrong = new Set()
  // A window that changes size in the middle of a move is only asked to have everything right when the move ends.
  let unsettled = false
  const px = n => n.toFixed(1)
  frames.forEach((now, i) => {
    const before = frames[i - 1]
    const [pill] = now.pills
    if (before && before.size !== now.size) unsettled = true
    else if (!now.moving) unsettled = false
    const skip = unsettled || still
    const room = now.tabs[1] - now.tabs[0]
    // One frame more than went by, because a move may start between two looks.
    const reach = before ? room * travelled(now.at - before.at + 17) + 1.5 : 0

    if (now.active && !(now.pills.length === 1 && pill.tab === now.active)) wrong.add(`on ${now.active}, but pills show under [${now.pills.map(p => p.tab)}]`)
    if (pill) {
      // A pill that keeps nearly its width moves whole (glide.ts), so its ends may change by up to 15%.
      if (pill.ends.some(width => Math.abs(width - 22) > 22 * 0.15 + 0.5)) wrong.add(`a round end is stretched to ${pill.ends.map(px)}`)
      const farthest = Math.max(now.tabs[1], now.view ?? 0)
      if (!unsettled && (pill.seen[0] < now.tabs[0] - 1 || pill.seen[1] > farthest + 1)) wrong.add(`the pill (${pill.seen.map(px)}) is outside the bar (${px(now.tabs[0])} to ${px(farthest)})`)
      if (!now.moving && now.tab && pill.seen.some((edge, side) => Math.abs(edge - now.tab[side]) > 0.6)) wrong.add(`at rest the pill (${pill.seen.map(px)}) is not on its tab (${now.tab.map(px)})`)
      if (!now.moving && now.label && (now.label[0] < pill.seen[0] || now.label[1] > pill.seen[1])) wrong.add('at rest the word is not inside the pill')
      const last = before?.pills[0]
      if (last && !skip) pill.seen.forEach((edge, side) => Math.abs(edge - last.seen[side]) > reach && wrong.add(`the pill jumped ${px(edge - last.seen[side])}px in ${px(now.at - before.at)}ms (${before.active} to ${now.active})`))
    }
    if (now.outline) {
      const end = now.view ?? now.tabs[1]
      if (!unsettled && Math.abs(now.outline[1] - end - 4) > 0.8) wrong.add(`the outline ends at ${px(now.outline[1])}, its last tab at ${px(end)}`)
      if (before?.outline && !skip && Math.abs(now.outline[1] - before.outline[1]) > Math.max(reach, 230 * travelled(now.at - before.at + 17))) wrong.add(`the outline jumped ${px(now.outline[1] - before.outline[1])}px`)
    }
  })
  return [...wrong]
}

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const failures = []
let looked = 0
let slowest = 0

/** Opens a page, does something, and judges every frame of it. */
async function scenario(name, bar, device, path, act, { slowFonts = false, reducedMotion = 'no-preference' } = {}) {
  const context = await browser.newContext({ ...device, reducedMotion })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(`error: ${error.message}`))
  if (slowFonts) await page.route(/\.woff2/, async route => (await new Promise(done => setTimeout(done, 700)), route.continue()))
  await page.addInitScript(newest => {
    localStorage.setItem('syntax.whats-new.seen.v1', newest)
    if (sessionStorage.getItem('tabs.done')) return
    sessionStorage.setItem('tabs.done', '1')
    sessionStorage.setItem('syntax.dev.pending-state.v1', JSON.stringify({ kind: 'preset', id: 'home-with-lessons' }))
  }, NEWEST)
  const found = []
  const expect = (ok, words) => ok || found.push(words)
  const last = () => page.evaluate(() => window.__frames.at(-1))
  const go = {
    page,
    expect,
    last,
    rest: () => page.waitForTimeout(420),
    tab: key => page.locator(`${bar} [data-tab="${key}"]:not([data-leaving])`).click({ noWaitAfter: true }),
    press: key => page.evaluate(([sel, tab]) => document.querySelector(`${sel} [data-tab="${tab}"]`).click(), [bar, key]),
    to: address => page.evaluate(to => { location.hash = to }, address),
    on: async key => { const now = await last(); expect(now.active === key, `should end on ${key}, not ${now.active}`) },
    noLesson: async () => expect((await page.locator(`${bar} :is([data-nav-tab="course"], [data-leaving])`).count()) === 0, 'the lesson tab is still there'),
    lessons: () => page.locator(`${bar} .sx-tab-slot > *`).count(),
  }
  try {
    // The sample state sends the first visit Home, so the address asked for is a second step.
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector(`${device.isMobile ? PHONE_BAR : DESK_BAR} [data-tab]`, { state: 'visible', timeout: 15000 })
    await page.waitForTimeout(500)
    if (path !== '/') await go.to(path)
    await page.waitForSelector(`${bar} [data-tab]`, { state: 'visible', timeout: 10000 })
    await page.waitForTimeout(500)
    await page.evaluate(watch, bar)
    await page.waitForTimeout(100)
    await act(go)
    await go.rest()
    const frames = await page.evaluate(() => window.__frames)
    looked += frames.length
    expect(frames.length > 10, `only ${frames.length} frames seen`)
    found.push(...judge(frames, reducedMotion === 'reduce'))
  } catch (error) {
    found.push(String(error).split('\n')[0])
  }
  for (const line of [...found, ...errors]) failures.push(`${name}: ${line}`)
  await context.close()
}

const jobs = [
  () => scenario('desk, normal clicks', DESK_BAR, DESK, '/', async go => {
    for (const key of ['library', 'home', 'library']) {
      await go.tab(key)
      await go.rest()
      await go.on(key)
    }
  }),
  () => scenario('desk, fast clicks', DESK_BAR, DESK, '/', async go => {
    for (let i = 0; i < 24; i++) {
      await go.press(i % 2 ? 'home' : 'library')
      await go.page.waitForTimeout(i % 5 * 25)
    }
    await go.rest()
    await go.on('home')
  }),
  () => scenario('desk, in and out of a course', DESK_BAR, DESK, '/library', async go => {
    for (const leave of ['home', 'library', 'back', 'profile']) {
      await go.to(COURSE)
      await go.rest()
      await go.on('course')
      if (leave === 'back') await go.page.goBack({ waitUntil: 'commit' })
      else if (leave === 'profile') await go.to('/profile')
      else await go.tab(leave)
      await go.rest()
      await go.noLesson()
      await go.on(leave === 'profile' ? null : leave === 'back' ? 'library' : leave)
    }
  }),
  () => scenario('desk, leaving and coming back mid-move', DESK_BAR, DESK, '/', async go => {
    for (const wait of [30, 70, 110, 160, 220]) {
      await go.to(COURSE)
      await go.page.waitForTimeout(wait)
      await go.press('library')
      await go.page.waitForTimeout(wait)
    }
    await go.rest()
    await go.noLesson()
    await go.on('library')
  }),
  () => scenario('desk, a press and then browser Back', DESK_BAR, DESK, '/', async go => {
    for (const wait of [0, 20, 60, 120]) {
      await go.press('library')
      await go.page.waitForTimeout(wait)
      await go.page.evaluate(() => history.back())
      await go.rest()
      await go.on('home')
    }
  }),
  () => scenario('desk, out of a lesson', DESK_BAR, DESK, COURSE, async go => {
    const lesson = await go.page.locator('a[href*="/lesson/"], [data-testid^="lesson"] a, main button').first()
    if (await lesson.count()) await lesson.click({ noWaitAfter: true, timeout: 3000 }).catch(() => {})
    await go.page.waitForTimeout(300)
    await go.to('/')
    await go.page.waitForSelector(DESK_BAR)
    await go.rest()
    await go.noLesson()
    await go.on('home')
  }),
  () => scenario('desk, straight from one course to another and back', DESK_BAR, DESK, '/', async go => {
    for (const [to, wait] of [[COURSE, 420], [OTHER, 420], [COURSE, 90], [OTHER, 60], [COURSE, 30], [OTHER, 420]]) {
      await go.to(to)
      await go.page.waitForTimeout(wait)
    }
    await go.rest()
    await go.on('course')
    go.expect((await go.lessons()) === 1, `${await go.lessons()} lesson tabs are left`)
    await go.tab('home')
    await go.rest()
    await go.noLesson()
  }),
  () => scenario('desk, keyboard focus on the lesson tab, then browser Back', DESK_BAR, DESK, '/library', async go => {
    await go.to(COURSE)
    await go.rest()
    await go.page.locator(`${DESK_BAR} [data-nav-tab="course"]`).focus()
    await go.page.goBack({ waitUntil: 'commit' })
    await go.rest()
    await go.noLesson()
    const focus = await go.page.evaluate(sel => ({ inBar: Boolean(document.activeElement?.closest(sel)), active: document.activeElement?.hasAttribute('data-active') }), DESK_BAR)
    go.expect(focus.inBar && focus.active, `focus went to ${focus.inBar ? 'a tab that is not on' : 'outside the bar'}`)
    await go.page.keyboard.press('ArrowLeft')
    go.expect(await go.page.evaluate(() => document.activeElement?.dataset.navTab === 'home'), 'the arrows stopped working after the lesson tab left')
  }),
  () => scenario('desk, high contrast', DESK_BAR, DESK, '/', async go => {
    await go.page.emulateMedia({ forcedColors: 'active' })
    await go.page.waitForTimeout(100)
    const line = await go.page.evaluate(sel => getComputedStyle(document.querySelector(`${sel} [data-active] > .sx-tab-pill > span`)).borderTopWidth, DESK_BAR)
    go.expect(parseFloat(line) >= 2, `in high contrast the pill has a ${line} line, so it cannot be seen`)
  }),
  () => scenario('desk, the window changing size mid-move', DESK_BAR, DESK, '/library', async go => {
    for (const width of [820, 690, 1920, 641, 1440]) {
      await go.press(width % 20 ? 'home' : 'library')
      await go.page.setViewportSize({ width, height: 900 })
      await go.rest()
    }
    await go.to(COURSE)
    await go.page.setViewportSize({ width: 800, height: 900 })
    await go.rest()
    await go.press('home')
    await go.page.setViewportSize({ width: 690, height: 900 })
    await go.rest()
    await go.noLesson()
  }),
  () => scenario('desk, reload on a course, fonts late', DESK_BAR, DESK, COURSE, async go => {
    await go.page.reload({ waitUntil: 'domcontentloaded' })
    await go.page.waitForSelector(`${DESK_BAR} [data-nav-tab="course"]`)
    await go.page.evaluate(watch, DESK_BAR)
    await go.page.waitForTimeout(900)
    await go.on('course')
  }, { slowFonts: true }),
  () => scenario('desk, reduced motion', DESK_BAR, DESK, '/', async go => {
    for (const to of ['library', 'home']) {
      await go.press(to)
      await go.page.waitForTimeout(60)
      const now = await go.last()
      go.expect(!now.moving && now.active === to, 'something moved with reduced motion')
    }
  }, { reducedMotion: 'reduce' }),
  () => scenario('Profile tabs, and returning to the kept page', '[data-testid="profile-tabs"]', DESK, '/profile', async go => {
    await go.tab('statistics')
    await go.rest()
    await go.on('statistics')
    await go.to('/')
    await go.rest()
    await go.to('/profile')
    await go.rest()
    await go.on('overview')
    await go.press('statistics')
    await go.page.waitForTimeout(50)
    await go.press('overview')
  }),
  () => scenario('keyboard', DESK_BAR, DESK, '/', async go => {
    await go.page.locator(`${DESK_BAR} [data-tab="home"]`).focus()
    for (const [key, to] of [['ArrowRight', 'library'], ['ArrowRight', 'home'], ['End', 'library'], ['Home', 'home'], ['ArrowLeft', 'library']]) {
      await go.page.keyboard.press(key)
      const at = await go.page.evaluate(() => document.activeElement.dataset.tab)
      go.expect(at === to, `${key} went to ${at}, not ${to}`)
    }
    await go.page.keyboard.press('Enter')
    await go.rest()
    await go.on('library')
  }),
  () => scenario('scroll is kept for each tab', DESK_BAR, { viewport: { width: 1000, height: 500 } }, '/library', async go => {
    await go.page.evaluate(() => scrollTo(0, 120))
    await go.rest()
    const was = await go.page.evaluate(() => scrollY)
    await go.tab('home')
    await go.rest()
    await go.tab('library')
    await go.page.waitForTimeout(60)
    const is = await go.page.evaluate(() => scrollY)
    go.expect(was > 0 && is === was, `the Library was at ${was}, and came back at ${is}`)
  }),
  () => scenario('desk, every tab answers a press on the next frame', DESK_BAR, DESK, '/', async go => {
    for (const key of ['library', 'home', 'library', 'home']) {
      const took = await go.page.evaluate(([sel, tab]) => new Promise(done => {
        const start = performance.now()
        document.querySelector(`${sel} [data-tab="${tab}"]`).click()
        const check = () => document.querySelector(`${sel} [data-tab="${tab}"][data-active]`) ? done(performance.now() - start) : requestAnimationFrame(check)
        requestAnimationFrame(check)
      }), [DESK_BAR, key])
      slowest = Math.max(slowest, took)
      await go.rest()
    }
  }),
  ...[320, 390].map(width => () => scenario(`phone ${width}, clicks, a course and Back`, PHONE_BAR, { ...PHONE, viewport: { width, height: 844 } }, '/', async go => {
    await go.page.locator(`${PHONE_BAR} [data-tab="library"]`).tap({ noWaitAfter: true })
    await go.rest()
    await go.on('library')
    await go.to(COURSE)
    await go.rest()
    await go.on('library')
    await go.page.goBack({ waitUntil: 'commit' })
    for (let i = 0; i < 15; i++) {
      await go.press(i % 2 ? 'library' : 'home')
      await go.page.waitForTimeout(i % 4 * 25)
    }
    await go.rest()
    await go.on('home')
    // Settings is no tab's page (DECISIONS N107).
    await go.to('/settings')
    await go.rest()
    await go.on(null)
  })),
]

const queue = [...jobs]
await Promise.all(Array.from({ length: 4 }, async () => {
  while (queue.length) await queue.shift()()
}))
await browser.close()

if (failures.length) {
  console.error(`${failures.length} things wrong in ${looked} frames:\n  ${failures.join('\n  ')}`)
  process.exit(1)
}
console.log(`The tabs hold still and move cleanly: ${jobs.length} ways of using them, ${looked} frames. A press shows within ${slowest.toFixed(0)}ms.`)
