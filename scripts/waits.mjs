#!/usr/bin/env node
// Looks at what Syntax shows while it waits: `node scripts/waits.mjs --at http://localhost:8803 --out <dir>`.
// Walks through the places at three speeds: as it is, 800 ms on every answer, and with the answers never coming. For each
// place it says how far anything was pushed about (0 is the aim), and it leaves one sheet of pictures for each size.
//   --dark, --only create
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright-core'

const { values: options } = parseArgs({
  options: { at: { type: 'string', default: 'http://localhost:8803' }, out: { type: 'string', default: 'waits' }, dark: { type: 'boolean', default: false }, only: { type: 'string' } },
})
const out = path.resolve(options.out)
mkdirSync(out, { recursive: true })
const PLACES = [
  ['community', '/community'], ['settings', '/settings'], ['profile', '/profile'], ['whats-new', '/whats-new'], ['create', '/create'],
  ['course', '/create?course=none'], ['workspace', '/create/edit/none'], ['connect', '/connect?client_id=none'],
].filter(([name]) => !options.only || name === options.only)
/** The files of single pages, and everything the server is asked. */
const HELD = /\/api\/|(CommunityPage|SettingsPage|ProfilePage|WhatsNewPage|CreateApp|CreateSpace|Workspace|ConnectPage)[^/]*\.(tsx|js)/
const SPEEDS = { normal: [0, [900]], slow: [800, [700, 2600]], never: [Infinity, [700, 4900]] }

const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-audio-output'] })
const shots = []
async function walk(width, height, speed) {
  const [ms, looks] = SPEEDS[speed]
  const context = await browser.newContext({ viewport: { width, height }, colorScheme: options.dark ? 'dark' : 'light' })
  const page = await context.newPage()
  await page.addInitScript(() => {
    window.shift = 0
    window.moved = []
    new PerformanceObserver(list => { for (const entry of list.getEntries()) { window.shift += entry.value; window.moved.push(...entry.sources.map(({ node }) => node?.className || node?.nodeName)) } }).observe({ type: 'layout-shift', buffered: true })
  })
  if (ms) await page.route(HELD, async route => {
    if (ms === Infinity) return
    await new Promise(resolve => setTimeout(resolve, ms))
    await route.continue().catch(() => {})
  })
  await page.goto(`${options.at}/library`, { waitUntil: 'commit' })
  await page.waitForFunction(() => document.querySelector('#root > *') && !document.getElementById('boot'), null, { timeout: 30000 })
  for (const [name, address] of PLACES) {
    await page.evaluate(to => { window.shift = 0; window.moved = []; history.pushState({ steps: 1 }, '', to) }, address)
    let last = 0
    for (const at of looks) {
      await page.waitForTimeout(at - last)
      last = at
      const file = path.join(out, `${name}-${width}-${speed}-${at}.png`)
      await page.screenshot({ path: file })
      shots.push(file)
    }
    console.log(`${name.padEnd(10)} ${speed.padEnd(7)} ${width}  moved ${(await page.evaluate(() => window.shift)).toFixed(3)}  ${await page.evaluate(() => [...new Set(window.moved)].slice(0, 3).join(' | '))}`)
  }
  await context.close()
}
await Promise.all([[1440, 900], [390, 844]].flatMap(size => Object.keys(SPEEDS).map(speed => walk(...size, speed).catch(error => console.log(size[0], speed, String(error).split('\n')[0])))))
const sheet = await browser.newPage({ viewport: { width: 1600, height: 900 } })
for (const width of [1440, 390]) {
  const rows = PLACES.map(([name]) => `<div>${shots.filter(file => path.basename(file).startsWith(`${name}-${width}-`)).sort().map(file => `<figure><img src="file://${file}"><figcaption>${path.basename(file, '.png')}</figcaption></figure>`).join('')}</div>`)
  const html = path.join(out, `sheet-${width}.html`)
  writeFileSync(html, `<style>body{margin:12px;font:12px system-ui;background:#999}div{display:${width > 1000 ? 'flex' : 'inline-flex'};gap:8px;margin:0 20px 8px 0}figure{margin:0}img{width:${width > 1000 ? 305 : 140}px;display:block}</style>${rows.join('')}`)
  await sheet.goto(`file://${html}`)
  await sheet.screenshot({ path: html.replace('.html', '.png'), fullPage: true })
}
await browser.close()
