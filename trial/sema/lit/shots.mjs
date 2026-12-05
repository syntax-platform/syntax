// Contact sheets: node trial/sema/lit/shots.mjs out.png [main|expression|state]
import { createRequire } from 'node:module'
import { resolve } from 'node:path'

const { chromium } = createRequire(resolve(process.env.SEMA_TOOLS ?? 'package.json'))('playwright-core')
const [out, want = 'main'] = process.argv.slice(2)
const url = new URL('./sema-lit.html', import.meta.url).href
const browser = await chromium.launch(), errors = [], shots = []
const open = async (q = '') => {
  const p = await browser.newPage({ viewport: { width: 728, height: 660 } })
  p.on('pageerror', e => errors.push(e.message))
  await p.goto(url + q)
  await p.waitForSelector('.stage[data-ready=true]')
  await p.waitForTimeout(900)
  return p
}
const snap = async (p, name) => shots.push({ name, data: (await p.locator('.stage').screenshot()).toString('base64') })
const head = async p => { const s = await p.locator('.mascot svg').boundingBox(); return [s.x + s.width / 2, s.y + s.height * .3] }

if (want === 'main') {
  let p = await open('?follow=0')
  await snap(p, 'rest')
  let [x, y] = await head(p)
  await p.mouse.move(x, y); await p.mouse.down()
  await p.mouse.move(x + 130, y + 20, { steps: 12 }); await p.waitForTimeout(300); await snap(p, 'pull right')
  await p.mouse.move(x - 20, y - 130, { steps: 12 }); await p.waitForTimeout(300); await snap(p, 'pull up')
  await p.mouse.up(); await p.waitForTimeout(110); await snap(p, 'rebound')
  await p.close()
  p = await open(); [x, y] = await head(p)
  for (let i = 0; i < 12; i++) { await p.mouse.move(x + (i % 2 ? 35 : -35), y, { steps: 3 }); await p.waitForTimeout(40) }
  await p.waitForTimeout(450); await snap(p, 'petting')
  await p.mouse.move(x - 300, y + 120); await p.waitForTimeout(2200); await snap(p, 'look left')
  await p.mouse.move(x + 300, y - 60); await p.waitForTimeout(900); await snap(p, 'look right')
  await p.mouse.move(x, y + 150); await p.mouse.down()
  await p.mouse.move(x + 90, y + 190, { steps: 10 }); await p.waitForTimeout(350); await snap(p, 'tail grab')
  await p.mouse.up(); await p.waitForTimeout(260); await snap(p, 'tail release')
  await p.close()
  p = await open('?follow=0&rest=1'); await p.waitForTimeout(1500); await snap(p, 'yawn')
  await p.waitForTimeout(4000); await snap(p, 'asleep'); await p.close()
  for (const q of ['theme=dark', 'skin=cream', 'skin=ink', 'px=3', 'px=5']) { p = await open('?follow=0&' + q); await snap(p, q); await p.close() }
} else {
  const first = await open()
  const ids = await first.locator('#' + want + ' option').evaluateAll(n => n.map(o => o.value))
  await first.close()
  for (const id of ids) { const p = await open('?follow=0&' + want + '=' + id); await snap(p, id); await p.close() }
}
const page = await browser.newPage({ viewport: { width: 1640, height: 400 } })
await page.setContent('<body style="margin:0;display:grid;grid-template-columns:repeat(4,1fr);gap:4px;font:15px sans-serif">' + shots.map(s =>
  `<div style="height:440px;overflow:hidden;position:relative"><img style="position:absolute;left:-155px;top:-30px" src="data:image/png;base64,${s.data}"><b style="position:absolute;left:8px;top:6px;background:#fff">${s.name}</b></div>`).join(''))
await page.waitForTimeout(300)
await page.screenshot({ path: out, fullPage: true })
console.log('page errors:', errors.length ? errors : 'none')
await browser.close()
