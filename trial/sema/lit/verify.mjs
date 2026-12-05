// Run from the Syntax checkout: node trial/sema/lit/verify.mjs [--dir <folder holding a built sema-lit.html>]
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

const { chromium, firefox } = createRequire(resolve(process.env.SEMA_TOOLS ?? 'package.json'))('playwright-core')
// The original's Sema is read in place and must be exactly what the tag holds.
execFileSync('git', ['diff', '--quiet', 'baseline-original', '--', 'src/mpm2d/mascot'])
console.log("The original's Sema files are unchanged from the tag baseline-original.")

const { values: args } = parseArgs({ options: { dir: { type: 'string' } } })
const url = args.dir ? pathToFileURL(resolve(args.dir, 'sema-lit.html')).href : new URL('./sema-lit.html', import.meta.url).href
for (const type of [chromium, firefox]) {
  const browser = await type.launch(), errors = []
  try {
    const open = async (query = '', options = {}) => {
      const page = await browser.newPage({ viewport: { width: 728, height: 660 }, ...options })
      page.on('pageerror', e => errors.push(e.message))
      await page.goto(url + query)
      await page.waitForSelector('.stage[data-ready=true]')
      await page.waitForTimeout(500)
      return page
    }
    const head = async p => { const s = await p.locator('.mascot svg').boundingBox(); return [s.x + s.width / 2, s.y + s.height * .3] }
    const mood = (p, name) => p.waitForFunction(m => document.querySelector('.stage').dataset.mood === m, name, { timeout: 6000 })

    // 1. The report must not change the rig: same scripted motion with it connected and disconnected.
    const clock = () => {
      let time = 0, id = 0, pending = new Map()
      Object.defineProperty(performance, 'now', { value: () => time })
      window.requestAnimationFrame = cb => { pending.set(++id, cb); return id }
      window.cancelAnimationFrame = n => pending.delete(n)
      window.run = n => { for (let i = 0; i < n; i++) { time += 1000 / 60; const list = pending; pending = new Map(); for (const cb of list.values()) cb(time) } }
    }
    const pair = []
    for (const off of [false, true]) {
      const p = await browser.newPage({ viewport: { width: 728, height: 660 } })
      p.on('pageerror', e => errors.push(e.message))
      await p.addInitScript(clock)
      // A chosen expression turns off the self directed moods, so only the rig itself is compared.
      await p.goto(url + '?follow=0&expression=curious')
      if (off) await p.evaluate(() => { window.__semaFrame = undefined })
      pair.push(p)
    }
    let frames = 0
    const same = async n => {
      const [a, b] = await Promise.all(pair.map(p => p.evaluate(k => { window.run(k); return document.querySelector('.mascot svg').outerHTML }, n)))
      assert.equal(a, b)
      frames++
    }
    for (let i = 0; i < 20; i++) await same(2)
    const [hx, hy] = await head(pair[0])
    for (const p of pair) { await p.mouse.move(hx, hy); await p.mouse.down() }
    for (let i = 1; i <= 10; i++) { for (const p of pair) await p.mouse.move(hx + i * 12, hy + i * 4); await same(2) }
    for (const p of pair) await p.mouse.up()
    for (let i = 0; i < 40; i++) await same(1)
    await Promise.all(pair.map(p => p.close()))

    // 2. Pulling really stretches the drawn head, smoothly, and it recovers.
    let p = await open('?follow=0')
    const size = () => p.locator('#body').evaluate(c => {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
      let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
      return { w: x1 - x0 + 1, h: y1 - y0 + 1 }
    })
    const rest = await size()
    const [x, y] = await head(p)
    await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 130, y, { steps: 12 }); await p.waitForTimeout(350)
    const pulled = await size()
    assert.ok(pulled.w > rest.w * 1.12 && pulled.h < rest.h * .97, JSON.stringify({ rest, pulled }))
    await p.mouse.up(); await p.waitForTimeout(2200)
    assert.ok(Math.abs((await size()).w - rest.w) <= 2, 'recovers its shape')
    assert.equal(await p.locator('.stage').getAttribute('data-pokes'), null, 'a pull is not a poke')

    // 3. Every canvas holds only solid pixels.
    const alphas = await p.evaluate(() => [...document.querySelectorAll('.stage canvas')].flatMap(c => {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, seen = new Set()
      for (let i = 3; i < d.length; i += 4) seen.add(d[i])
      return [...seen]
    }))
    assert.deepEqual([...new Set(alphas)].sort((a, b) => a - b), [0, 255])
    await p.close()

    // 4. Every interaction.
    p = await open()
    for (let i = 0; i < 10; i++) { await p.mouse.move(x + (i % 2 ? 35 : -35), y, { steps: 3 }); await p.waitForTimeout(30) }
    await mood(p, 'purr')
    await p.mouse.move(10, 10); await mood(p, 'calm')
    for (let i = 0; i < 5; i++) { await p.mouse.click(x, y); await p.waitForTimeout(60) }
    await mood(p, 'dizzy')
    assert.equal(await p.locator('.stage').getAttribute('data-pokes'), '5')
    await p.mouse.move(x, y + 150); await p.mouse.down(); await p.mouse.move(x + 80, y + 190, { steps: 8 }); await p.waitForTimeout(150); await p.mouse.up()
    await mood(p, 'giggle')
    assert.equal(await p.locator('.stage').getAttribute('data-tail'), '1')
    assert.equal(await p.locator('.stage').getAttribute('data-pokes'), '5', 'grabbing the tail never pokes the head')
    await p.locator('.mascot svg').focus(); await p.keyboard.press('Enter')
    assert.equal(await p.locator('.stage').getAttribute('data-pokes'), '6')
    await p.close()
    p = await open('?follow=0&rest=1')
    await mood(p, 'asleep')
    await p.mouse.move(x, y, { steps: 3 }); await mood(p, 'woke')
    await p.close()

    // 5. Crisp at fractional display scaling, and quick enough for 60 frames a second.
    p = await open('?follow=0', { deviceScaleFactor: 1.25 })
    for (const g of await p.evaluate(() => ['body', 'tail', 'eye0', 'eye1', 'mouth'].map(id => {
      const c = document.getElementById(id), r = c.getBoundingClientRect()
      return [r.left * devicePixelRatio, r.top * devicePixelRatio, r.width * devicePixelRatio / c.width]
    }))) for (const n of g) assert.ok(Math.abs(n - Math.round(n)) < .05, 'off the device pixel grid: ' + g)
    await p.close()
    p = await open('?follow=0&px=3')
    const cost = await p.evaluate(() => new Promise(done => {
      const real = window.__semaFrame, times = []
      window.__semaFrame = r => {
        const t = performance.now(); real(r); times.push(performance.now() - t)
        if (times.length === 90) { window.__semaFrame = real; done(times.reduce((a, b) => a + b) / 90) }
      }
    }))
    assert.ok(cost < 12, 'drawing took ' + cost.toFixed(1) + ' ms')
    await p.close()
    assert.deepEqual(errors, [])
    console.log(`${type.name()}: ${frames} identical rig snapshots, pull and recovery, solid pixels, pet, dizzy, tail grab, keyboard, sleep and wake, 125% scaling, ${cost.toFixed(1)} ms per frame at 3 px.`)
  } finally { await browser.close() }
}
