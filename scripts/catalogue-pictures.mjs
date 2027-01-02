// The small picture on each card of the Catalogue (/dev/catalogue), taken of the page itself, in light and dark. Run it with
// Dev running, after a lesson type has changed its look:  node scripts/catalogue-pictures.mjs <address of Dev> [kind ...]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { withBrowser } from './browser.mjs'

const [address, ...only] = process.argv.slice(2)
if (!address) throw new Error('Say where Dev is: node scripts/catalogue-pictures.mjs http://localhost:5189')
const HERE = new URL('../src/site/pages/catalogue/', import.meta.url)
const kinds = JSON.parse(readFileSync(new URL('catalogue.syntax', HERE), 'utf8')).lessons.map(({ id }) => id).filter(kind => !only.length || only.includes(kind))
/** What is taken of a page is its top, or the one large picture on it. */
const DRAWN = ['plot', 'problem', 'maths-simulation', 'science-simulation', 'choose-points', 'move-shape', 'take-hold']
/** Chrome draws another program's frame at a quarter of its size on a sharp screen, so these are taken on a plain one, wide. */
const WIDE = ['maths-simulation', 'science-simulation', 'workspace']
const WINDOWS = [
  { kinds: kinds.filter(kind => WIDE.includes(kind)), width: 1000, deviceScaleFactor: 1 },
  { kinds: kinds.filter(kind => !WIDE.includes(kind)), width: 460, deviceScaleFactor: 2 },
]
/** A card's picture is four wide and three high. */
const OUT = { width: 720, height: 540 }

mkdirSync(new URL('pictures/', HERE), { recursive: true })
await withBrowser('chrome', async browser => {
  for (const theme of ['light', 'dark']) {
    await Promise.all(WINDOWS.map(async ({ kinds, width, deviceScaleFactor }) => {
      // A window each: Chrome holds a tab still that is behind another.
      const context = await browser.newContext({ colorScheme: theme, reducedMotion: 'reduce', viewport: { width, height: 900 }, deviceScaleFactor })
      await context.addInitScript(() => addEventListener('DOMContentLoaded', () => document.head.append(Object.assign(document.createElement('style'), { textContent: '[aria-label="Open Dev"] { display: none !important }' }))))
      const canvas = await browser.newPage()
      const page = await context.newPage()
      await page.goto(new URL('/dev/catalogue', address).href, { timeout: 60_000 })
      for (const kind of kinds) {
        await page.getByTestId(`catalogue-${kind}`).click({ timeout: 60_000 })
        await page.locator('.sx-lesson-page').first().waitFor({ timeout: 60_000 })
        await page.waitForTimeout(/simulation|workspace|rover|solution/.test(kind) ? 7000 : 1800)
        const at = await page.evaluate(drawn => {
          const box = part => part.getBoundingClientRect()
          const top = Math.ceil(box(document.querySelector('.sx-lesson-bar')).bottom)
          if (!drawn) return { x: 0, y: top, width: innerWidth, height: innerWidth * 0.75 }
          const { x, y, width, height } = [...document.querySelectorAll('.sx-lesson-page :is(svg, canvas, iframe)')].map(box).sort((a, b) => b.width * b.height - a.width * a.height)[0]
          const wide = Math.min(width, height * 4 / 3), high = wide * 0.75
          return { x: x + (width - wide) / 2, y: y + (height - high) / 2, width: wide, height: high }
        }, DRAWN.includes(kind))
        const shot = await page.screenshot({ clip: at })
        const small = await canvas.evaluate(async ({ url, width, height }) => {
          const image = Object.assign(new Image(), { src: url })
          await image.decode()
          const canvas = Object.assign(document.createElement('canvas'), { width, height })
          const pen = canvas.getContext('2d')
          pen.imageSmoothingQuality = 'high'
          pen.drawImage(image, 0, 0, width, height)
          return canvas.toDataURL('image/webp', 0.86).split(',')[1]
        }, { url: `data:image/png;base64,${shot.toString('base64')}`, ...OUT })
        writeFileSync(new URL(`pictures/${kind}.${theme}.webp`, HERE), Buffer.from(small, 'base64'))
        await page.goBack()
        console.log(`${kind} ${theme} ${Math.round(small.length * 0.75 / 1024)} KB`)
      }
      await context.close()
    }))
  }
}, { minutes: 5 })
