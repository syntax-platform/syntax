#!/usr/bin/env node
// Opens Syntax with its files and answers held back: `node scripts/opening.mjs --at http://localhost:8803 --out <dir>`.
// Says how far the bar drawn in index.html stands from the real one (0 is the aim), what moved, and leaves one sheet of
// pictures, by day and night, at both sizes. --held 6000 shows the sentence of a long wait. A build
// is served by scripts/serve-dist.mjs and is looked at with --at http://beta.syntax1.one:<port>, which stays on this machine.
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { withBrowser } from './browser.mjs'

const { values: options } = parseArgs({
  options: { at: { type: 'string', default: 'http://localhost:8803' }, out: { type: 'string', default: 'opening' }, held: { type: 'string', default: '1500' }, pages: { type: 'string', default: '/,/library,/settings' } },
})
const out = path.resolve(options.out)
const held = Number(options.held)
mkdirSync(out, { recursive: true })
const HELD = /\/api\/(?!live)|(Profile|Settings)Page[^/]*\.(tsx|js)/
const SAME = {
  names: ['.boot-names a', '.sx-place'], house: ['.boot-house svg', '.sx-house'], namesGround: ['.boot-names', '.sx-places > .sx-dock-ground:not(.sx-dock-house)'], houseGround: ['.boot-house', '.sx-dock-house'], start: ['.boot-start', '.sx-shell-start'], toolsGround: ['.boot-tools', '.sx-shell-tools:has(.sx-profile-btn)'],
  mark: ['.boot-start > a > svg', '.sx-shell-mark .sx-s'],
  tools: ['.boot-tools > *', '.sx-shell-tools :is(.sx-find-glass, .sx-pancake, .sx-profile-btn)'], back: ['.boot-back > *', '.sx-shell-start[data-at=page] .sx-shell-name'],
}
await withBrowser('chrome', async browser => {
  const rows = []
  await Promise.all([[1440, 900], [390, 844]].flatMap(([width, height]) => ['light', 'dark'].flatMap(colorScheme => options.pages.split(',').map(async address => {
    const page = await (await browser.newContext({ viewport: { width, height }, colorScheme })).newPage()
    await page.addInitScript(same => {
      window.moved = []
      window.apart = {}
      new PerformanceObserver(list => list.getEntries().forEach(entry => window.moved.push(`${entry.value.toFixed(3)} ${entry.sources.map(({ node }) => node?.className || node?.nodeName).join(', ')}`))).observe({ type: 'layout-shift', buffered: true })
      const boxes = where => [...document.querySelectorAll(where)].map(el => el.getBoundingClientRect()).filter(box => box.width)
      const look = () => {
        const ready = document.querySelector('.sx-profile-btn, .sx-shell-sign-in')
        if (!ready || !document.getElementById('boot')) return void requestAnimationFrame(look)
        for (const [name, [drawn, real]] of Object.entries(same)) {
          const [a, b] = [boxes(drawn), boxes(real)]
          if (a.length && a.length === b.length) window.apart[name] = Math.round(Math.max(...a.flatMap((box, i) => ['left', 'top', 'right', 'bottom'].map(side => Math.abs(box[side] - b[i][side])))))
          else if (a.length && b.length) window.apart[name] = `${a.length} drawn, ${b.length} real`
        }
      }
      requestAnimationFrame(look)
    }, SAME)
    await page.route(HELD, async route => {
      await new Promise(resolve => setTimeout(resolve, held))
      await route.continue().catch(() => {})
    })
    await page.goto(options.at + address, { waitUntil: 'commit' })
    const began = Date.now()
    const name = `${width} ${colorScheme} ${address}`
    const shots = []
    const shoot = async at => {
      const file = path.join(out, `${name.replace(/\W+/g, '-')}-${at}.jpg`)
      await page.screenshot({ path: file, type: 'jpeg', quality: 75 })
      shots.push(file)
    }
    for (const at of [500, held + 200]) {
      await page.waitForTimeout(Math.max(0, at - (Date.now() - began)))
      await shoot(at)
    }
    await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 15000 }).catch(() => console.log(name, 'never opened'))
    await shoot('end')
    const { apart, moved } = await page.evaluate(() => ({ apart: window.apart, moved: window.moved }))
    console.log(name.padEnd(24), 'apart', JSON.stringify(apart), moved.length ? `moved ${JSON.stringify(moved)}` : '')
    rows.push({ name, width, shots })
  }))).map(run => run.catch(error => console.log(String(error).split('\n')[0]))))
  const html = path.join(out, 'sheet.html')
  writeFileSync(html, `<body style="margin:6px;background:#888;font:12px system-ui">${rows.sort((a, b) => b.width - a.width || a.name.localeCompare(b.name)).map(row => `<span style="display:inline-block;margin:0 14px 6px 0;white-space:nowrap">${row.name}<br>${row.shots.map(file => `<img width="${row.width > 900 ? 250 : 118}" src="file://${file}"> `).join('')}</span>`).join('')}`)
  const sheet = await browser.newPage({ viewport: { width: 1600, height: 600 } })
  await sheet.goto(`file://${html}`)
  await sheet.screenshot({ path: path.join(out, 'sheet.png'), fullPage: true })
}, { args: ['--host-resolver-rules=MAP beta.syntax1.one 127.0.0.1'], minutes: 3 })
