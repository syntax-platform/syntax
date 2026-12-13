// Measures gather and spread on the study at 28 and 60 cards: run the dev server on 5397, then
// PLAYWRIGHT=<path to a node_modules folder with playwright-core> node plan/library-v2/prototypes/b1-60/measure.mjs
// NOFOIL=1 hides the finished cards' sheen. Firefox's numbers are only trustworthy with a visible window (HEADED=1).
import { createRequire } from 'module'
const require = createRequire((process.env.PLAYWRIGHT ?? './node_modules') + '/x.js')
const { chromium, firefox } = require('playwright-core')
const page60 = 'http://localhost:5397/plan/library-v2/prototypes/b1-60/'
const page28 = 'http://localhost:5397/plan/library-v2/prototypes/b1/'
async function run(browserType, name, url, rates) {
  const br = await browserType.launch({ headless: !process.env.HEADED })
  for (const rate of rates) {
    const ctx = await br.newContext({ viewport: { width: 1366, height: 657 } }); const p = await ctx.newPage()
    const errs = []; p.on('pageerror', e => errs.push(String(e)))
    await p.goto(url); if (process.env.NOFOIL) await p.addStyleTag({ content: '.foil{display:none!important}' }); await p.waitForFunction(() => window.__go && [...document.images].every(i => i.complete)); await p.waitForTimeout(800)
    if (rate > 1) { const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate }) }
    const rows = []
    for (const to of ['library', 'classes', 'library', 'classes']) {
      rows.push(await p.evaluate(async to => {
        const frames = []; let last = performance.now(); let on = true
        const tick = t => { frames.push(t - last); last = t; if (on) requestAnimationFrame(tick) }
        await new Promise(r => requestAnimationFrame(t => { last = t; requestAnimationFrame(tick); r() }))
        const t0 = performance.now(); window.__go(to); const press = performance.now() - t0
        await new Promise(r => setTimeout(r, 1100)); on = false
        const moving = frames.slice(1)
        return { to, press: Math.round(press), firstFrame: Math.round(frames[0] ?? 0), over20: moving.filter(f => f > 20).length, longest: Math.round(Math.max(...moving)), frames: frames.length, cards: document.querySelectorAll('.item.card').length }
      }, to))
      await p.waitForTimeout(300)
    }
    const press = rows.map(r => r.press), first = rows.map(r => r.firstFrame)
    console.log(`${name} ${url.includes('b1-60') ? 60 : 28} cards, cpu x${rate}: press ${Math.min(...press)}-${Math.max(...press)} ms, first frame ${Math.min(...first)}-${Math.max(...first)} ms, frames over 20 ms while moving ${rows.map(r => r.over20).join('/')}, longest ${Math.max(...rows.map(r => r.longest))} ms, frames counted ${rows.map(r => r.frames).join('/')}, page errors ${errs.length}`)
    await ctx.close()
  }
  await br.close()
}
await run(chromium, 'Chromium', page28, [1, 4, 6])
await run(chromium, 'Chromium', page60, [1, 4, 6])
await run(firefox, 'Firefox', page28, [1])
await run(firefox, 'Firefox', page60, [1])
