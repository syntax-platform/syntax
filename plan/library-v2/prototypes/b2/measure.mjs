// Measures study B2 (tall cards, deep pockets). Serve the repository root so /plan/library-v2/prototypes/b2/ opens
// (the site's dev server does), then: PLAYWRIGHT=<folder holding playwright-core> BASE=http://localhost:5189 node measure.mjs
// HEADED=1 opens real windows; Firefox frame counts only mean something there.
import { createRequire } from 'module'
const require = createRequire((process.env.PLAYWRIGHT ?? './node_modules') + '/x.js')
const { chromium, firefox } = require('playwright-core')
const BASE = (process.env.BASE ?? 'http://localhost:5189') + '/plan/library-v2/prototypes/b2/'
const ready = p => p.waitForFunction(() => window.__go && [...document.images].every(i => i.complete)).then(() => p.waitForTimeout(700))

// 1. Sizes, fit, and the words never above a pocket's lip (at rest and lifted).
async function geometry(bt, name, w, h, q) {
  const br = await bt.launch({ headless: !process.env.HEADED }); const p = await br.newPage({ viewport: { width: w, height: h } })
  const errs = []; p.on('pageerror', e => errs.push(String(e)))
  await p.goto(BASE + q); await ready(p)
  const lib = await p.evaluate(async () => { window.__go('library'); await new Promise(r => setTimeout(r, 900)); const r = document.querySelector('.item.card .face').getBoundingClientRect(); return { cw: Math.round(r.width), ch: Math.round(r.height), top: Math.round(r.top) } })
  const cls = await p.evaluate(async () => {
    window.__go('classes'); await new Promise(r => setTimeout(r, 1300))
    const fronts = [...document.querySelectorAll('.item.front')].filter(f => getComputedStyle(f).opacity > 0.5)
    const fit = fronts.filter(f => f.getBoundingClientRect().bottom + 6 <= innerHeight).length
    const check = () => { let worst = Infinity; let picShown = Infinity
      for (const c of document.querySelectorAll('.item.card')) { if (+getComputedStyle(c).opacity < 0.5) continue
        const t = c.querySelector('.ptext').getBoundingClientRect(), pic = c.querySelector('.pic').getBoundingClientRect()
        const f = fronts.map(f => f.getBoundingClientRect()).find(r => t.left < r.right && t.right > r.left && Math.abs(r.top - t.top) < 200)
        if (f) { worst = Math.min(worst, t.top - f.top); picShown = Math.min(picShown, f.top - pic.top) } }
      return { wordsBelowLip: Math.round(worst), pictureShown: Math.round(picShown) } }
    const rest = check()
    for (const id of window.__classes()) window.__hover(id, true)
    await new Promise(r => setTimeout(r, 500)); const lifted = check()
    return { pockets: fronts.length, fullyOnScreen: fit, rest, lifted, pocketW: Math.round(fronts[0].getBoundingClientRect().width), pocketH: Math.round(document.querySelector('.item.back').getBoundingClientRect().height / 0.84), cardInPocketW: Math.round(document.querySelector('.item.card').getBoundingClientRect().width) }
  })
  console.log(`${name} ${w}x${h}${q.includes('dark') ? ' dark' : ''}: wall card ${lib.cw}x${lib.ch}; ${cls.pockets} pockets, ${cls.fullyOnScreen} fully on screen; pocket ${cls.pocketW}x${cls.pocketH}; words below the lip by at least ${cls.rest.wordsBelowLip} px at rest, ${cls.lifted.wordsBelowLip} px lifted; picture standing out ${cls.rest.pictureShown} px, lifted ${cls.lifted.pictureShown} px; page errors ${errs.length}`)
  await br.close()
}

// 2. Press cost and frames at 60 cards, gather and spread.
async function frames(bt, name, rates) {
  const br = await bt.launch({ headless: !process.env.HEADED })
  for (const rate of rates) {
    const ctx = await br.newContext({ viewport: { width: 1366, height: 657 } }); const p = await ctx.newPage()
    await p.goto(BASE + '?many=1' + (process.env.Q ?? '')); await ready(p)
    if (rate > 1) { const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate }) }
    const rows = []
    for (const to of ['library', 'classes', 'library', 'classes']) {
      rows.push(await p.evaluate(async to => {
        const frames = []; let last = performance.now(); let on = true
        const tick = t => { frames.push(t - last); last = t; if (on) requestAnimationFrame(tick) }
        await new Promise(r => requestAnimationFrame(t => { last = t; requestAnimationFrame(tick); r() }))
        const t0 = performance.now(); window.__go(to); const press = performance.now() - t0
        await new Promise(r => setTimeout(r, 1200)); on = false
        const moving = frames.slice(1)
        return { press: Math.round(press), over20: moving.filter(f => f > 20).length, longest: Math.round(Math.max(...moving)), n: frames.length }
      }, to)); await p.waitForTimeout(300)
    }
    console.log(`${name} 60 cards, cpu x${rate}: press ${Math.min(...rows.map(r => r.press))}-${Math.max(...rows.map(r => r.press))} ms, frames over 20 ms ${rows.map(r => r.over20).join('/')}, longest ${Math.max(...rows.map(r => r.longest))} ms, frames counted ${rows.map(r => r.n).join('/')}`)
    await ctx.close()
  }
  await br.close()
}

// 3. Words seen through a front that is still fading in, frame by frame, at a fifth of the speed; and turning round halfway.
async function flight(bt, name) {
  const br = await bt.launch({ headless: !process.env.HEADED }); const p = await br.newPage({ viewport: { width: 1366, height: 657 } })
  await p.goto(BASE + '?many=1&view=library'); await ready(p)
  const r = await p.evaluate(async () => {
    window.__slow(5)
    // A card's words under a front that is between 5% and 90% opaque: its own pocket's front, or another's it flies behind.
    const sample = () => { let own = 0, other = 0
      const fronts = [...document.querySelectorAll('.item.front')].map(f => [f.getBoundingClientRect(), +getComputedStyle(f).opacity, f.dataset.cls])
      for (const c of document.querySelectorAll('.item.card')) { if (+getComputedStyle(c).opacity < 0.3) continue
        const t = c.querySelector('.ptext').getBoundingClientRect()
        for (const [fr, o, k] of fronts) if (o > 0.05 && o < 0.9 && t.left < fr.right && t.right > fr.left && t.top < fr.bottom && t.bottom > fr.top) { if (k === c.dataset.cls) own++; else other++ } }
      return [own, other] }
    const run = async (to, ms) => { let own = 0, other = 0, ownFrames = 0, otherFrames = 0, frames = 0; window.__go(to); const t0 = performance.now()
      while (performance.now() - t0 < ms) { await new Promise(r => requestAnimationFrame(r)); const [a, b] = sample(); own = Math.max(own, a); other = Math.max(other, b); if (a) ownFrames++; if (b) otherFrames++; frames++ } return { own, other, ownFrames, otherFrames, frames } }
    const gather = await run('classes', 5000), spread = await run('library', 5000)
    // Turning round: press Classes, then Library at 40% of the way; follow one card.
    const el = document.querySelector('.item.card'); let prev = null, step = 0
    window.__go('classes'); const t0 = performance.now(); let turned = false
    while (performance.now() - t0 < 5000) { await new Promise(r => requestAnimationFrame(r))
      if (!turned && performance.now() - t0 > 0.4 * 520 * 5) { window.__go('library'); turned = true }
      const b = el.getBoundingClientRect(); if (prev) step = Math.max(step, Math.hypot(b.left - prev.left, b.top - prev.top)); prev = b }
    return { gather, spread, step: Math.round(step * 10) / 10 }
  })
  const f = x => `own pocket ${x.own} cards at worst in ${x.ownFrames} of ${x.frames} frames, another pocket ${x.other} in ${x.otherFrames}`
  console.log(`${name} at a fifth of the speed, card words under a half-clear front: gathering ${f(r.gather)}; spreading ${f(r.spread)}. Turning round halfway, the largest step of one card between two frames ${r.step} px`)
  await br.close()
}

const only = process.env.ONLY ?? 'geometry,frames,flight'
if (only.includes('geometry')) for (const [w, h, q] of [[1366, 657, '?'], [1440, 789, '?'], [1366, 657, '?theme=dark'], [390, 760, '?'], [320, 640, '?theme=dark']]) await geometry(chromium, 'Chromium', w, h, q)
if (only.includes('geometry')) { await geometry(firefox, 'Firefox', 1366, 657, '?'); await geometry(firefox, 'Firefox', 390, 760, '?theme=dark') }
if (only.includes('frames')) { await frames(chromium, 'Chromium', [1, 4, 6]); await frames(firefox, 'Firefox', [1]) }
if (only.includes('flight')) { await flight(chromium, 'Chromium'); await flight(firefox, 'Firefox') }
