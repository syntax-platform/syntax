// Home must never scroll (DECISIONS N87, the owner: "it's not supposed to scroll").
// Opens Home in every sample state at three sizes, light and dark, and fails if the page is taller than the window.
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
await browser.close()
if (failures.length) {
  console.log(`Home scrolls in ${failures.length} of ${checks} views:\n  ${failures.join('\n  ')}`)
  process.exit(1)
}
console.log(`Home fits the window in all ${checks} views.`)
