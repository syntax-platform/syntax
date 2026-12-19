// Home must never scroll (DECISIONS N87, the owner: "it's not supposed to scroll") down to the least its cards can
// stand in, and below that it scrolls rather than cut a card's words (N117). Opens Home in every sample state at
// five sizes, light and dark, and fails if the page is taller than the window or a card cuts anything; then in low
// windows, where it may scroll, and fails if anything is cut.
// Then it tries every arrangement Edit Home can make, and every line pulled as far as it goes, and fails if any
// card's words run out of the card. The views are shared out between a few windows, so it ends in about a minute.
//
//   BASE_URL=http://127.0.0.1:5192 node scripts/check-home-fits.mjs
import { chromium } from 'playwright-core'

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:5189'
const WORKERS = Number(process.env.WORKERS) || 8
const DESKS = [[1440, 900], [1280, 800], [1280, 720], [800, 1100]]
const PHONE = [390, 844]
// An iPhone XR with Safari's bars showing.
const XR = [414, 714]
// Lower than the least Home stands in: it may scroll here, and must still cut nothing.
const LOW = [[375, 553], [390, 664], [700, 600], [940, 600], [800, 700]]

const pick = (...choices) => choices
const times = (...lists) => lists.reduce((all, list) => all.flatMap(one => list.map(next => [...one, next])), [[]])

// Every arrangement: which small card is on top, which wide one is beside them, the two sides, the two rows, and
// with none, either or both of the small cards put away (homeLayout.ts).
const ARRANGEMENTS = times(
  pick(['welcome', 'progress'], ['progress', 'welcome']),
  pick(['lead', 'lessons'], ['lessons', 'lead']),
  pick('left', 'right'),
  pick('bottom', 'top'),
  pick([], ['welcome'], ['progress'], ['welcome', 'progress']),
).map(([small, wide, column, row, hidden]) => ({ order: [...small, ...wide], column, row, hidden }))

// The far ends of the three lines (LINE_LIMITS), every way they can meet.
const PULLED = times(pick(0.22, 0.5), pick(0.34, 0.56), pick(0.3, 0.7)).map(([column, row, split]) => ({ column, row, split }))

const jobs = []
for (const state of pick('home-with-lessons', 'first-visit-home', 'new-account-empty'))
  for (const size of [[1440, 900], [1280, 720], PHONE, XR, [360, 740]])
    for (const theme of pick('light', 'dark')) jobs.push({ state, size, theme, layouts: [null] })
for (const state of pick('home-with-lessons', 'new-account-empty'))
  for (const size of LOW) jobs.push({ state, size, theme: 'dark', layouts: [null], mayScroll: true })
const chunks = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n))
for (const state of pick('home-with-lessons', 'new-account-empty'))
  for (const size of [...DESKS, PHONE]) for (const layouts of chunks(ARRANGEMENTS, 32)) jobs.push({ state, size, theme: 'light', layouts })
const whole = ARRANGEMENTS.filter(layout => layout.hidden.length === 0)
for (const size of DESKS) for (const layouts of chunks(whole.flatMap(layout => PULLED.map(sizes => ({ ...layout, sizes }))), 32)) jobs.push({ state: 'home-with-lessons', size, theme: 'light', layouts })

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const failures = []
let checks = 0

async function check({ state, size: [width, height], theme, layouts, mayScroll = false }) {
  const context = await browser.newContext({ viewport: { width, height }, colorScheme: theme, isMobile: width < 500, hasTouch: width < 500 })
  const page = await context.newPage()
  await page.addInitScript(id => {
    if (sessionStorage.getItem('fits.done')) return
    sessionStorage.setItem('fits.done', '1')
    sessionStorage.setItem('syntax.dev.pending-state.v1', JSON.stringify({ kind: 'preset', id }))
  }, state)
  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.sx-home-place[data-card="lead"]', { timeout: 30000 })
  await page.waitForTimeout(900)
  for (const layout of layouts) {
    if (layout) {
      // The Board follows a change made in another tab, so the page need not be opened again for each one.
      await page.evaluate(value => {
        const key = 'syntax.home.layout.v1'
        localStorage.setItem(key, JSON.stringify(value))
        window.dispatchEvent(new StorageEvent('storage', { key }))
      }, layout)
      await page.waitForTimeout(380)
    }
    const wrong = await page.evaluate(mayScroll => {
      const whole = document.scrollingElement
      const found = []
      if (location.hash !== '#/' && location.hash !== '') found.push(`opened ${location.hash}, not Home`)
      if (!mayScroll && whole.scrollHeight > innerHeight) found.push(`the page is ${whole.scrollHeight}px in a ${innerHeight}px window`)
      if (whole.scrollWidth > innerWidth) found.push(`${whole.scrollWidth - innerWidth}px wider than the window`)
      for (const place of document.querySelectorAll('.sx-home-place')) {
        const card = place.getBoundingClientRect()
        if (!card.width) continue
        for (const part of place.querySelectorAll('h1, h2, h3, p, button, a, li, .sx-donut-stage, .sx-home-sema')) {
          const box = part.getBoundingClientRect()
          if (!box.width || part.closest('.sx-home-more-row')) continue
          if (box.bottom > card.bottom + 1 || box.top < card.top - 1 || box.right > card.right + 1) {
            found.push(`${place.dataset.card} runs out of its card (${part.className || part.tagName})`)
            break
          }
        }
      }
      // Words, step bars and pictures a card cuts: the nearest box that clips each one must hold all of it.
      for (const part of document.querySelectorAll('.sx-home-board :is(span, p, h2, h3, svg, .sx-lesson-step):not(:has(*))')) {
        const box = part.getBoundingClientRect()
        if (!box.width || !box.height) continue
        if (!part.textContent.trim() && part.tagName !== 'svg' && !part.classList.contains('sx-lesson-step')) continue
        for (let up = part.parentElement; up; up = up.parentElement) {
          const style = getComputedStyle(up)
          if (style.overflowX === 'visible' && style.overflowY === 'visible') continue
          const room = up.getBoundingClientRect()
          if (box.bottom > room.bottom + 1 || box.top < room.top - 1) found.push(`cuts "${(part.textContent || part.tagName).trim().slice(0, 30)}" by ${Math.round(Math.max(box.bottom - room.bottom, room.top - box.top))}px`)
          break
        }
      }
      const head = document.querySelector('.sx-home-more-head')?.getBoundingClientRect()
      const tile = document.querySelector('.sx-home-more-row > li')?.getBoundingClientRect()
      if (head?.width && tile?.width && tile.top < head.bottom - 1) found.push('Your Lessons runs into its heading')
      const board = document.querySelector('.sx-home-board')
      const places = [...document.querySelectorAll('.sx-home-place')].map(place => place.getBoundingClientRect()).filter(box => box.width)
      const lowest = Math.max(...places.map(box => box.bottom))
      if (innerWidth > 639 && Math.abs(lowest - board.getBoundingClientRect().bottom) > 2) found.push('the cards leave blank space under them')
      const ring = document.querySelector('.sx-home-progress .sx-donut-stage')?.getBoundingClientRect()
      const line = document.querySelector('.sx-home-progress-sub')?.getBoundingClientRect()
      const title = document.querySelector('.sx-home-progress-title')?.getBoundingClientRect()
      const first = document.querySelector('.sx-home-progress .sx-donut-legend li, .sx-home-progress .sx-donut-legend-row')?.getBoundingClientRect()
      if (ring?.width && line?.width && line.bottom > ring.top + 1) found.push('the ring covers its line')
      if (ring?.width && ring.width < 44) found.push(`the ring is only ${Math.round(ring.width)}px`)
      if (first?.width && title?.width && first.top < title.bottom - 1) found.push('the subjects cover the title')
      return found
    }, mayScroll)
    checks += 1
    if (wrong.length) failures.push(`${state} ${width}x${height} ${theme} ${layout ? JSON.stringify(layout) : ''}: ${wrong.join(', ')}`)
  }
  await context.close()
}

await Promise.all(Array.from({ length: WORKERS }, async () => {
  while (jobs.length) await check(jobs.shift())
}))
await browser.close()
if (failures.length) {
  console.log(`Home does not fit in ${failures.length} of ${checks} views:\n  ${failures.join('\n  ')}`)
  process.exit(1)
}
console.log(`Home fits the window in all ${checks} views.`)
