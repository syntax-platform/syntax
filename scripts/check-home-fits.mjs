// Home must never scroll (DECISIONS N87, the owner: "it's not supposed to scroll").
// Opens Home in every sample state at four sizes, light and dark, and fails if the page is taller than the window.
// Then it tries every arrangement Edit Home can make, and fails if any card's words run out of the card.
//
//   BASE_URL=http://127.0.0.1:5192 node scripts/check-home-fits.mjs
import { chromium } from 'playwright-core'

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:5189'
const STATES = ['home-with-lessons', 'first-visit-home', 'new-account-empty']
const SIZES = [[1440, 900], [1280, 720], [390, 844], [360, 740]]
const THEMES = ['light', 'dark']

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const failures = []
let checks = 0
await Promise.all(STATES.map(async state => {
  for (const [width, height] of SIZES) {
    for (const theme of THEMES) {
      const context = await browser.newContext({ viewport: { width, height }, colorScheme: theme, isMobile: width < 500, hasTouch: width < 500 })
      const page = await context.newPage()
      await page.addInitScript(id => {
        if (!sessionStorage.getItem('fits.done')) {
          sessionStorage.setItem('fits.done', '1')
          sessionStorage.setItem('syntax.dev.pending-state.v1', JSON.stringify({ kind: 'preset', id }))
        }
      }, state)
      await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' })
      await page.waitForSelector('[data-testid="page-home"]', { timeout: 20000 })
      await page.waitForTimeout(1200)
      const m = await page.evaluate(() => ({ scroll: document.scrollingElement.scrollHeight, view: innerHeight, side: document.scrollingElement.scrollWidth - innerWidth, hash: location.hash }))
      checks += 1
      const where = `${state} ${width}x${height} ${theme}`
      if (m.hash !== '#/' && m.hash !== '') failures.push(`${where}: opened ${m.hash}, not Home`)
      else if (m.scroll > m.view) failures.push(`${where}: page is ${m.scroll}px in a ${m.view}px window`)
      if (m.side > 0) failures.push(`${where}: ${m.side}px wider than the window`)
      await context.close()
    }
  }
}))
// Every arrangement: which small card is on top, which wide one is beside them, the two sides, the two rows, and
// with none, either or both of the small cards put away (homeLayout.ts).
const ARRANGEMENTS = []
for (const small of [['welcome', 'progress'], ['progress', 'welcome']])
  for (const wide of [['lead', 'lessons'], ['lessons', 'lead']])
    for (const column of ['left', 'right'])
      for (const row of ['bottom', 'top'])
        for (const hidden of [[], ['welcome'], ['progress'], ['welcome', 'progress']])
          ARRANGEMENTS.push({ order: [...small, ...wide], column, row, hidden })

await Promise.all([[1440, 900], [1280, 800], [1280, 720], [800, 1100], [390, 844]].map(async ([width, height]) => {
  for (const state of ['home-with-lessons', 'new-account-empty']) {
    const context = await browser.newContext({ viewport: { width, height }, isMobile: width < 500, hasTouch: width < 500 })
    const page = await context.newPage()
    await page.addInitScript(id => {
      if (sessionStorage.getItem('fits.done')) return
      sessionStorage.setItem('fits.done', '1')
      sessionStorage.setItem('syntax.dev.pending-state.v1', JSON.stringify({ kind: 'preset', id }))
    }, state)
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.sx-home-place[data-card="lead"]', { timeout: 20000 })
    for (const layout of ARRANGEMENTS) {
      await page.evaluate(value => localStorage.setItem('syntax.home.layout.v1', JSON.stringify(value)), layout)
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.waitForSelector('.sx-home-place[data-card="lead"]', { timeout: 20000 })
      await page.waitForTimeout(500)
      const wrong = await page.evaluate(() => {
        const found = document.scrollingElement.scrollHeight > innerHeight ? ['the page scrolls'] : []
        for (const place of document.querySelectorAll('.sx-home-place')) {
          const card = place.getBoundingClientRect()
          if (!card.width) continue
          for (const part of place.querySelectorAll('h1, h2, h3, p, button, a, li, .sx-donut-stage')) {
            const box = part.getBoundingClientRect()
            if (!box.width || part.closest('.sx-home-more-row')) continue
            if (box.bottom > card.bottom + 1 || box.top < card.top - 1 || box.right > card.right + 1) {
              found.push(`${place.dataset.card} runs out of its card`)
              break
            }
          }
        }
        const ring = document.querySelector('.sx-home-progress .sx-donut-stage')?.getBoundingClientRect()
        const line = document.querySelector('.sx-home-progress-sub')?.getBoundingClientRect()
        if (ring?.width && line?.width && line.bottom > ring.top + 1) found.push('the ring covers its line')
        return found
      })
      checks += 1
      if (wrong.length) failures.push(`${state} ${width}x${height} ${JSON.stringify(layout)}: ${wrong.join(', ')}`)
    }
    await context.close()
  }
}))
await browser.close()
if (failures.length) {
  console.log(`Home does not fit in ${failures.length} of ${checks} views:\n  ${failures.join('\n  ')}`)
  process.exit(1)
}
console.log(`Home fits the window in all ${checks} views.`)
