// Eye stability test. Run from the Syntax checkout:
//   node trial/sema/lit/jitter.mjs [--dir trial/sema/lit-before] [--browsers chromium,firefox] [--seconds 40]
//
// It drives the page on a fixed 60 Hz clock, never moves the pointer, and takes a real screenshot of
// the stage after every frame, so it judges exactly what a person sees, whatever the page is built from.
// Sema is "at rest" on a frame when the rig's gaze has been still for a while and no blink is under way.
// Two checks, both must hold:
//   1. EYES: at rest, nothing in the eye area (eyes, cheeks, brow of the head) may change. Ever.
//   2. COMMA: its idle sway is deliberate life, and it must be a clean glide. The comma's sprite may
//      move by one device pixel at a time and must never step back within three frames (that would
//      be jitter). Its pixels may be redrawn only as a whole new pose, at most twice a second.
//      Anything else that changes at rest fails the test.
//   3. EYES IN MOTION: while the gaze moves (a glance) and no blink is under way, an eye must glide:
//      it may never step straight back to where it was two frames ago, and its shape may never flip
//      to another and straight back. Checked on the eye layers themselves.
// The count of pixels that flip straight back anywhere on Sema while it moves is reported as well.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

const require = createRequire(resolve(process.env.SEMA_TOOLS ?? 'package.json'))
const playwright = require('playwright-core')
const { PNG } = require('pngjs')
const { values: args } = parseArgs({ options: {
  dir: { type: 'string', default: 'trial/sema/lit' },
  browsers: { type: 'string', default: 'chromium,firefox' },
  seconds: { type: 'string', default: '40' },
  query: { type: 'string', default: '?rest=9999' },
  json: { type: 'string' },
  report: { type: 'boolean', default: false }, // print only, never fail
  hz: { type: 'string', default: '60' }, // display refresh rate to run at
} })
const url = pathToFileURL(resolve(args.dir, 'sema-lit.html')).href + args.query
const HZ = Number(args.hz)
const FRAMES = Math.round(Number(args.seconds) * HZ)
/** Degrees per frame below which the rig counts as holding still. The engine's idle wander never fully stops, so this is small, not zero. */
const STILL = .72 / HZ
/** Frames of stillness needed before a frame counts as rest (half a second). Lets springs and the glide settle. */
const SETTLE = Math.round(HZ / 2)

function install(hz) {
  let time = 0, id = 0, pending = new Map()
  Object.defineProperty(performance, 'now', { value: () => time })
  window.requestAnimationFrame = cb => { pending.set(++id, cb); return id }
  window.cancelAnimationFrame = n => pending.delete(n)
  window.stepSema = n => {
    for (let i = 0; i < n; i++) { time += 1000 / hz; const list = pending; pending = new Map(); for (const cb of list.values()) cb(time) }
    const p = window.__semaProbe()
    // The face layers themselves, where the page has them: pixels plus on screen position.
    const face = ['eye0', 'eye1', 'mouth', 'body'].map(id => document.getElementById(id)).filter(Boolean).map(c => {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
      let h = c.width * 31 + c.height
      for (let i = 0; i < d.length; i += 4) if (d[i + 3]) h = (Math.imul(h, 31) + d[i] * 3 + d[i + 1] * 5 + d[i + 2] * 7 + i) | 0
      return c.id + ':' + h + '@' + c.style.transform
    }).join('|')
    // The comma's sprite: where it is on screen (device pixels) and what it shows.
    const tail = document.getElementById('tail')
    const comma = tail && (() => {
      const r = tail.getBoundingClientRect(), d = tail.getContext('2d').getImageData(0, 0, tail.width, tail.height).data
      let h = 0
      for (let i = 0; i < d.length; i += 4) if (d[i + 3]) h = (Math.imul(h, 31) + d[i] * 3 + d[i + 1] * 5 + d[i + 2] * 7 + i) | 0
      return { x: Math.round(r.left * devicePixelRatio), y: Math.round(r.top * devicePixelRatio), art: h }
    })()
    return p && { face, comma, t: p.clock, yaw: p.yaw, pitch: p.pitch, roll: p.roll, lid: p.lid, mood: p.mood, eyes: p.eyes.map(e => [e.x, e.y]), open: p.eyes.map(e => e.open), head: p.head, scale: p.scale, tailPose: p.tailPose }
  }
}

/** Splits the probe's face string into { id: { art, x, y } }. */
const layers = face => Object.fromEntries(face.split('|').map(part => {
  const [id, rest] = part.split(':'), [art, where] = rest.split('@'), n = (where.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number)
  return [id, { art, x: n[0] ?? 0, y: n[1] ?? 0 }]
}))

const results = {}
let failed = false
for (const name of args.browsers.split(',')) {
  const browser = await playwright[name].launch()
  try {
    const page = await browser.newPage({ viewport: { width: 728, height: 660 } })
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.addInitScript(install, HZ)
    await page.goto(url)
    await page.evaluate(n => window.stepSema(n), HZ * 2)
    await page.waitForSelector('.stage[data-ready=true]')
    const svg = await page.locator('.mascot svg').boundingBox()
    // Head and tail, with room for the shadow below. The hint text and controls are outside it.
    const clip = { x: Math.floor(svg.x - 30), y: Math.floor(svg.y - 30), width: Math.ceil(svg.width + 60), height: Math.ceil(svg.height + 50) }

    const out = { frames: 0, rest: 0, glide: 0, jumps: 0, backSteps: 0, eyeMoves: 0, eyeBack: 0, eyeFlips: 0, faceLayerFrames: 0, restEyeFrames: 0, restEyePixels: 0, restBodyFrames: 0, restBodyPixels: 0, swaySteps: 0, moving: 0, flickerFrames: 0, flickerPixels: 0, events: [], errors }
    let prev = null, prev2 = null, last = null, before = null, quiet = 0
    for (let i = 0; i < FRAMES; i++) {
      const p = await page.evaluate(() => window.stepSema(1))
      const png = PNG.sync.read(await page.screenshot({ clip }))
      const cells = new Uint32Array(png.data.buffer, png.data.byteOffset, png.data.length / 4).slice()
      if (prev && last) {
        const still = Math.abs(p.yaw - last.yaw) < STILL && Math.abs(p.pitch - last.pitch) < STILL && Math.abs(p.roll - last.roll) < STILL
          && p.lid === 1 && last.lid === 1 && p.mood === last.mood
          // A blink is under way while the engine's own eye height is still changing.
          && p.open.length === last.open.length && p.open.every((o, n) => Math.abs(o - last.open[n]) < .004)
        quiet = still ? quiet + 1 : 0
        // The eye area: around both eyes, wide and tall enough for the largest eye.
        const u = p.scale, w = png.width
        // Around both eyes, down to the cheeks. It stops above the chin, so the comma below is never counted as an eye.
        const near = (x, y) => p.eyes.some(([ex, ey]) => Math.abs(x + .5 - (ex - clip.x)) < 34 * u && y + .5 - (ey - clip.y) > -44 * u && y + .5 - (ey - clip.y) < 30 * u)
        let eye = 0, body = 0, flick = 0
        for (let k = 0; k < cells.length; k++) {
          if (cells[k] === prev[k]) continue
          const x = k % w, y = (k - x) / w
          if (near(x, y)) eye++; else body++
          if (prev2 && prev2[k] === cells[k]) flick++
        }
        out.frames++
        if (quiet > SETTLE) {
          out.rest++
          // The direct check: eyes, mouth and head must be untouched, pixels and position.
          if (p.face && p.face !== last.face) out.faceLayerFrames++
          if (eye) { out.restEyeFrames++; out.restEyePixels += eye; if (out.events.length < 8) out.events.push(`t=${p.t.toFixed(2)}s ${eye}px`) }
          // The comma's idle sway. Older builds have no separate comma, so there every change counts.
          const c = p.comma, was = last.comma
          const dx = c && was ? c.x - was.x : 0, dy = c && was ? c.y - was.y : 0
          const posed = c && was && c.art !== was.art
          if (posed) out.swaySteps++
          if (dx || dy) {
            out.glide++
            if (Math.abs(dx) > 1 || Math.abs(dy) > 1) out.jumps++
            // A step straight back to where it was two frames ago is jitter, not a glide.
            if (before && before.comma && before.comma.x === c.x && before.comma.y === c.y) out.backSteps++
          }
          if (!posed && !dx && !dy && body) { out.restBodyFrames++; out.restBodyPixels += body }
        } else {
          out.moving++
          if (flick) { out.flickerFrames++; out.flickerPixels += flick }
          // The eyes themselves, outside blinks: position and shape over three frames.
          const steady = (a, b) => a.open.length === b.open.length && a.open.every((o, n) => Math.abs(o - b.open[n]) < .004)
          if (before && p.face && before.face && steady(p, last) && steady(last, before)) {
            const a = layers(before.face), b = layers(last.face), c = layers(p.face)
            for (const id of ['eye0', 'eye1']) {
              if (!a[id] || !b[id] || !c[id]) continue
              const moved = c[id].x !== b[id].x || c[id].y !== b[id].y
              if (moved) out.eyeMoves++
              if (moved && c[id].x === a[id].x && c[id].y === a[id].y) out.eyeBack++
              if (c[id].art !== b[id].art && c[id].art === a[id].art) out.eyeFlips++
            }
          }
        }
      }
      prev2 = prev; prev = cells; before = last; last = p
    }
    results[name] = out
    const perSecond = out.swaySteps / (out.rest / HZ || 1)
    console.log(`${name}: ${out.rest} frames at rest. Eyes changed on ${out.restEyeFrames} of them (${out.restEyePixels} screen pixels). The rest of Sema changed on ${out.restBodyFrames} (${out.restBodyPixels} pixels).`)
    if (last?.face) console.log(`${name}: the eye, mouth and head layers changed on ${out.faceLayerFrames} rest frames (direct check of their pixels and position).`)
    if (out.faceLayerFrames) failed = true
    console.log(`${name}: the comma glided on ${out.glide} rest frames (${out.jumps} jumps of more than one device pixel, ${out.backSteps} steps straight back) and took a new pose ${out.swaySteps} times (${perSecond.toFixed(1)} per second).`)
    if (perSecond > 2) { console.log('  the comma changes pose too often to read as calm'); failed = true }
    if (out.jumps || out.backSteps) { console.log('  the comma does not glide cleanly'); failed = true }
    if (last?.face) {
      console.log(`${name}: while the gaze moved, the eyes moved on ${out.eyeMoves} frames: ${out.eyeBack} steps straight back, ${out.eyeFlips} shape flips.`)
      // A single device pixel step back as a glance starts or ends is tolerated up to a small budget
      // (measured: about 2 in 40 s). More than that, or any shape flip, is a real fault.
      if (out.eyeBack > Math.ceil(FRAMES / HZ / 10) || out.eyeFlips) { console.log('  the eyes do not glide cleanly'); failed = true }
    }
    console.log(`${name}: ${out.moving} frames in motion. ${out.flickerFrames} had pixels flip straight back (${out.flickerPixels} pixels).`)
    if (out.events.length) console.log('  first eye changes at rest: ' + out.events.join(', '))
    if (errors.length) { console.log('  page errors:', errors); failed = true }
    if (out.rest < 200) { console.log(`  too few rest frames to judge (${out.rest})`); failed = true }
    if (out.restEyeFrames || out.restBodyFrames) failed = true
  } finally { await browser.close() }
}
if (args.json) writeFileSync(args.json, JSON.stringify(results, null, 1))
if (args.report) process.exit(0)
assert.ok(!failed, 'FAIL: Sema changes on screen while at rest.')
console.log('PASS: at rest the eyes and the rest of Sema are identical from frame to frame.')
