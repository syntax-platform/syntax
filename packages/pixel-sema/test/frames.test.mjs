import '../scripts/register-ts.mjs'
import assert from 'node:assert/strict'
import { test } from 'node:test'

const core = await import('../src/core.ts')
const sema = await import('@syntax/sema')
const {
  C, GRID_H, GRID_W, PALETTES, PIXEL_EXPRESSIONS, PIXEL_STATES, POKE_DURATION, PixelSemaEngine, SLOT_COUNT,
  countOpaque, eyeSprite, flattenPath, frontNormal, pickScale, readEye,
} = core

const same = (a, b) => a.width === b.width && a.height === b.height && Buffer.from(a.pixels).equals(Buffer.from(b.pixels))
const count = (f, slots) => [...f.pixels].filter((v) => slots.includes(v)).length
const EYES = [C.eye, C.eyeLow, C.shine]
const DASHES = /[–—]/

/** Runs an engine at 30 frames per second up to `until` and returns the frames. */
function run(setup, until, step = 1 / 30) {
  const engine = new PixelSemaEngine({ seed: 7 })
  setup?.(engine, 0)
  const frames = []
  for (let t = 0; t <= until + 1e-9; t += step) frames.push({ t, f: engine.frame(t) })
  return frames
}

test('covers every expression and animation of the original Sema', () => {
  const faces = new Set(PIXEL_EXPRESSIONS.map((e) => e.id))
  const states = new Set(PIXEL_STATES.map((s) => s.id))
  for (const e of sema.SEMA_EXPRESSIONS) assert.ok(faces.has(e.id), `missing expression ${e.id}`)
  for (const s of sema.SEMA_ANIMATIONS) assert.ok(states.has(s.id), `missing state ${s.id}`)
  for (const s of ['speaking', 'guiding', 'nodding', 'bobbing', 'nudge', 'celebrate', 'focus', 'spinner']) assert.ok(states.has(s), `missing shortcut ${s}`)
})

test('every expression renders a head, a comma and a face', () => {
  for (const { id } of PIXEL_EXPRESSIONS) {
    const f = run((g, t) => g.setExpression(id, t), 1).at(-1).f
    assert.equal(f.width, GRID_W)
    assert.equal(f.height, GRID_H)
    assert.ok(count(f, [C.face, C.faceHi, C.faceShade, C.faceDeep]) > 150, `${id} has no head`)
    assert.ok(count(f, [C.comma, C.commaHi]) > 40, `${id} has no comma`)
    assert.ok(count(f, EYES) >= 4, `${id} has no eyes`)
    assert.ok(count(f, [C.depthNear]) > 10 && count(f, [C.depthFar]) > 10, `${id} has no 3D depth`)
  }
})

test('every state renders a non empty frame over several seconds', () => {
  for (const { id } of PIXEL_STATES) {
    for (const { t, f } of run((g, t0) => g.setState(id, t0), 3).filter((_, i) => i % 9 === 0)) {
      assert.ok(countOpaque(f) > 40, `${id} at ${t.toFixed(2)}s looks empty`)
    }
  }
})

test('the same call sequence gives the same frames', () => {
  const script = (g, t) => {
    g.setState('wink', t)
    g.setExpression('happy', t)
    g.setLookTarget({ x: 0.4, y: -0.2 })
  }
  const a = run(script, 2)
  const b = run(script, 2)
  a.forEach((fa, i) => assert.ok(same(fa.f, b[i].f), `frame ${i} differs`))
})

test('frame logic does not call Math.random', () => {
  const original = Math.random
  Math.random = () => {
    throw new Error('Math.random was called')
  }
  try {
    run((g, t) => {
      g.setState('burst', t)
      g.poke(t)
    }, 1)
  } finally {
    Math.random = original
  }
})

test('bloub blinks and the pixel eyes close and open with it', () => {
  const frames = run(null, 8)
  const eyePixels = frames.map(({ f }) => count(f, EYES))
  const open = Math.max(...eyePixels)
  const shut = Math.min(...eyePixels)
  assert.ok(shut < open * 0.6, `eyes never close (open ${open}, min ${shut})`)
  const i = eyePixels.indexOf(shut)
  assert.ok(eyePixels.slice(i).some((n) => n > open * 0.9), 'eyes open again after the blink')
})

test('turning toward the cursor moves the face and swings the 3D depth', () => {
  const look = (x) => run((g) => g.setLookTarget({ x, y: 0 }), 1).at(-1).f
  const left = look(-1)
  const right = look(1)
  const centroid = (f, slots) => {
    let sum = 0
    let n = 0
    for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) if (slots.includes(f.pixels[y * f.width + x])) (sum += x), n++
    return sum / n
  }
  assert.ok(centroid(right, EYES) > centroid(left, EYES) + 2, 'eyes follow the turn')
  assert.ok(centroid(right, [C.depthNear, C.depthFar]) < centroid(left, [C.depthNear, C.depthFar]), 'depth swings to the far side')
})

test('a poke plays a reaction and then settles', () => {
  const engine = new PixelSemaEngine()
  for (let t = 0; t < 1; t += 1 / 30) engine.frame(t)
  const calm = engine.frame(1)
  engine.poke(1)
  assert.ok(engine.isReacting(1.05))
  assert.ok(!same(calm, engine.frame(1.05)))
  for (let t = 1.1; t < 1 + POKE_DURATION + 0.6; t += 1 / 30) engine.frame(t)
  assert.ok(!engine.isReacting(1 + POKE_DURATION + 0.6))
})

test('reduced motion holds a calm pose', () => {
  const engine = new PixelSemaEngine()
  engine.setState('celebrate', 0)
  const a = engine.frame(2.0, { reducedMotion: true })
  const b = engine.frame(2.02, { reducedMotion: true })
  assert.ok(countOpaque(a) > 100)
  assert.ok(same(a, b), 'no motion between nearby times')
})

test('eye readings recover the blink from the tangent frame', () => {
  const engine = new PixelSemaEngine()
  const bf = engine.sampleBot(0.5)
  for (const eye of bf.eyes) {
    const r = readEye(eye)
    assert.ok(r, 'eye matrix parses')
    assert.ok(r.open > 0.05 && r.open <= 1)
    assert.ok(r.across > 0.2 && r.across <= 1)
  }
  const f = frontNormal(0, 0, 0)
  assert.deepEqual(f.map((v) => Math.round(v * 1e6) / 1e6), [0, 0, 1])
})

test('path flattening handles every command bloub writes', () => {
  const [sub] = flattenPath('M0 0L10 0C10 5 5 10 0 10A5 5 0 0 1 -5 5Z')
  assert.ok(sub.closed)
  assert.ok(sub.pts.length > 6)
  assert.deepEqual(sub.pts[1], { x: 10, y: 0 })
})

test('eye sprites keep cute rules at every size', () => {
  for (let w = 1; w <= 7; w++) {
    for (let h = 1; h <= 9; h++) {
      const s = eyeSprite(w, h, 0, true, { closed: 'arch' })
      assert.ok(s.length >= 1 && s.every((row) => row.length === s[0].length), `${w}x${h} is ragged`)
      if (w >= 4 && h >= 5) assert.equal(s[1][1], 'o', `${w}x${h} lacks a highlight`)
    }
  }
})

test('palettes cover every slot in both themes', () => {
  for (const theme of ['light', 'dark']) {
    assert.equal(PALETTES[theme].length, SLOT_COUNT)
    for (const hex of PALETTES[theme]) assert.match(hex, /^#[0-9a-f]{6}([0-9a-f]{2})?$/)
  }
})

test('the canvas scale is a whole number and never zero', () => {
  assert.equal(pickScale(96, 1, GRID_H), 2)
  assert.equal(pickScale(96, 2, GRID_H), 3)
  assert.equal(pickScale(10, 1, GRID_H), 1)
  assert.equal(pickScale(96, 0, GRID_H), 2)
  assert.ok(Number.isInteger(pickScale(77, 1.25, GRID_H)))
})

test('state and expression labels have no em or en dashes', () => {
  for (const item of [...PIXEL_STATES, ...PIXEL_EXPRESSIONS]) assert.ok(!DASHES.test(item.label))
})
