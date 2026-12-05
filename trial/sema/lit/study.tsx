import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { Sema, type SemaState } from '../../../src/mpm2d/mascot/Sema'
import { SEMA_ANIMATIONS, SEMA_EXPRESSIONS, SEMA_SHAPES, type SemaExpressionName, type SemaShapeName } from '../../../src/mpm2d/mascot/bloub'
import { liveliness } from '../../../src/mpm2d/mascot/bloub/face'
import { Art } from './art'
import { Spring, apply, clamp, deform } from './math'
import { LitRenderer, type RigFrame } from './renderer'
import { SKINS } from './shade'

const $ = <T extends Element>(s: string) => document.querySelector<T>(s)!
const stage = $<HTMLElement>('.stage'), host = $<HTMLElement>('.mascot'), fx = $<HTMLCanvasElement>('#fx')
const pick = {
  skin: $<HTMLSelectElement>('#skin'), px: $<HTMLSelectElement>('#px'), theme: $<HTMLSelectElement>('#theme'),
  expression: $<HTMLSelectElement>('#expression'), state: $<HTMLSelectElement>('#state'), finish: $<HTMLSelectElement>('#finish'),
  shape: $<HTMLSelectElement>('#shape'),
}
const follow = $<HTMLInputElement>('#follow')
for (const [id, s] of Object.entries(SKINS)) pick.skin.add(new Option(s.label, id))
for (const x of SEMA_SHAPES) pick.shape.add(new Option(x.label, x.id))
for (const x of SEMA_EXPRESSIONS) pick.expression.add(new Option(x.label, x.id))
for (const x of SEMA_ANIMATIONS) pick.state.add(new Option(x.label.replace(' !', ''), x.id))
for (const x of ['speaking', 'guiding', 'nodding', 'bobbing', 'nudge', 'celebrate', 'focus', 'spinner']) pick.state.add(new Option(x[0]!.toUpperCase() + x.slice(1), x))

type Mood = 'calm' | 'notice' | 'purr' | 'giggle' | 'dizzy' | 'drowsy' | 'asleep' | 'woke'
const LOOKS: Record<Mood, { expression?: SemaExpressionName; face?: string }> = {
  calm: {},
  notice: { face: 'beam' },
  purr: { expression: 'happy', face: 'purr' },
  giggle: { expression: 'laughing', face: 'giggle' },
  dizzy: { expression: 'confused', face: 'dizzy' },
  drowsy: { expression: 'sleepy', face: 'yawn' },
  asleep: { expression: 'sleepy', face: 'sleepy' },
  woke: { expression: 'surprised', face: 'surprised' },
}
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const query = new URLSearchParams(location.search)
const renderer = new LitRenderer({ ground: $('#ground'), tail: $('#tail'), body: $('#body'), mouth: $('#mouth'), eyes: [$('#eye0'), $('#eye1')] })
const root = createRoot(host)

let mood: Mood = 'calm', until = 0, clock = 0, lastActive = 0, petting = 0, nextGlance = 2, nextBit = 0, seed = 7
/** True while the pointer is moving. Otherwise Sema faces the viewer and glances around. */
let watching = false, lastPointer = -10
let pokes: number[] = []
let glance = { x: 0, y: -.08 }
let latest: RigFrame | null = null
let grabbing: { id: number; x: number; y: number; moved: number } | null = null
let pull = { x: 0, y: 0 }
const lid = new Spring(0, 90, 18).at(.002), flick = new Spring(0, 130, 6.5).at(.05), grabX = new Spring(0, 170, 9).at(.05), grabY = new Spring(0, 170, 9).at(.05)
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
/** Seconds of quiet before Sema gets drowsy. */
const REST = Number(query.get('rest') ?? 14)

function render() {
  stage.dataset.theme = pick.theme.value
  stage.dataset.finish = pick.finish.value
  stage.dataset.mood = mood
  const chosen = pick.expression.value as SemaExpressionName
  const lively = pick.state.value === 'idle' && chosen === 'neutral'
  flushSync(() => root.render(
    <Sema size={300} interactive showTail shape={pick.shape.value as SemaShapeName} theme={pick.theme.value as 'light' | 'dark'}
      state={pick.state.value as SemaState} speakLevel={pick.state.value === 'speaking' ? .8 : 0}
      expression={lively ? LOOKS[mood].expression ?? 'neutral' : chosen}
      followCursor={follow.checked} lookAt={lively && (!follow.checked || !watching || mood === 'asleep') ? glance : null}
      onPoke={() => {
        pokes = [...pokes.filter(t => clock - t < 2.2), clock]
        stage.dataset.pokes = String(Number(stage.dataset.pokes ?? 0) + 1)
        flick.v += 260
        wake()
        if (pokes.length < 5) return
        pokes = []
        setMood('dizzy', 2.8)
        for (let i = 0; i < 5; i++) spark('star', (i - 2) * 34, -96)
      }} />,
  ))
}
function setMood(next: Mood, hold = 0) {
  until = hold ? clock + hold : 0
  if (next === mood) return
  mood = next
  queueMicrotask(render)
}
function wake() {
  lastActive = clock
  if (mood === 'asleep' || mood === 'drowsy') setMood('woke', .9)
}

/* ------------------------------------------------------------- geometry */
let box = { ox: 0, oy: 0, scale: 1, left: 0, top: 0 }
function measure() {
  const svg = host.querySelector('svg')!, s = svg.getBoundingClientRect(), o = stage.getBoundingClientRect()
  const left = o.left + stage.clientLeft, top = o.top + stage.clientTop, vb = svg.viewBox.baseVal, scale = s.height / vb.height
  box = { ox: s.left - left - vb.x * scale, oy: s.top - top - vb.y * scale, scale, left, top }
}
function overTail(x: number, y: number) {
  const r = latest
  if (!r || r.tail.alpha < .5) return false
  const M = deform(r.angle, r.stretch, r.pokeX, r.pokeY)
  return renderer.balls.some(b => {
    const p = apply(M, b.x, b.y)
    return Math.hypot(x - box.ox - (r.headX + p.x) * box.scale, y - box.oy - (r.headY + p.y) * box.scale) < b.r * box.scale + 5
  })
}
const at = (e: PointerEvent) => ({ x: e.clientX - box.left, y: e.clientY - box.top })

/* --------------------------------------------------------- interactions */
stage.addEventListener('pointerdown', e => {
  measure()
  const p = at(e)
  if (pick.finish.value !== 'lit' || !overTail(p.x, p.y)) { wake(); return }
  // The tail is its own toy. Everything else still goes to the original rig.
  e.stopPropagation()
  e.preventDefault()
  stage.setPointerCapture(e.pointerId)
  grabbing = { id: e.pointerId, ...p, moved: 0 }
  wake()
}, true)

addEventListener('pointermove', () => {
  lastPointer = clock
  if (!watching) { watching = true; queueMicrotask(render) }
}, { passive: true })

let lastMove = { x: 0, y: 0, dir: 0 }
stage.addEventListener('pointermove', e => {
  measure()
  const p = at(e)
  if (grabbing?.id === e.pointerId) {
    const dx = (p.x - grabbing.x) / box.scale, dy = (p.y - grabbing.y) / box.scale, l = Math.hypot(dx, dy)
    grabbing.moved = Math.max(grabbing.moved, l)
    const k = l ? 62 * Math.tanh(l / 90) / l : 0
    pull = { x: dx * k, y: dy * k }
    if (l > 10) setMood('woke', .3)
    return
  }
  const near = Math.hypot(p.x - renderer.headAt.x, p.y - renderer.headAt.y) < 100 * box.scale
  stage.style.cursor = near || overTail(p.x, p.y) ? 'grab' : ''
  if (e.buttons === 0 && near) {
    wake()
    const dx = p.x - lastMove.x, dir = Math.sign(dx)
    if (Math.abs(dx) > 1) {
      if (dir !== lastMove.dir) petting += .34
      lastMove.dir = dir
    }
    if (petting > 1.1) setMood('purr', 1.1)
    else if (mood === 'calm' || mood === 'notice') setMood('notice', .7)
  }
  lastMove = { ...p, dir: lastMove.dir }
})
function release(e: PointerEvent) {
  if (grabbing?.id !== e.pointerId) return
  const strong = grabbing.moved > 10
  grabbing = null
  flick.v += strong ? -pull.x * 9 : 420
  pull = { x: 0, y: 0 }
  setMood('giggle', strong ? 1.5 : 1.1)
  if (strong) spark('star', 62, 200)
  stage.dataset.tail = String(Number(stage.dataset.tail ?? 0) + 1)
}
stage.addEventListener('pointerup', release)
stage.addEventListener('pointercancel', release)
stage.addEventListener('keydown', wake)

/* ------------------------------------------------------------- sparkles */
const SPRITES = {
  heart: { rows: ['.ab.bb.', 'abbbbbc', 'bbbbbbc', '.bbbbc.', '..bbc..', '...c...'], colors: { a: '#ffd1de', b: '#ff7ba5', c: '#cf4a86' } },
  star: { rows: ['...a...', '..aab..', 'aaabbbc', '.abbbc.', '.bb.cc.', '.b...c.'], colors: { a: '#fff6c9', b: '#ffd25e', c: '#e89a43' } },
  z: { rows: ['aaaa', '..b.', '.b..', 'bbbb'], colors: { a: '#8d9ded', b: '#6f7dd2' } },
}
let bits: { kind: keyof typeof SPRITES; x: number; y: number; born: number; sway: number }[] = []
function spark(kind: keyof typeof SPRITES, x: number, y: number) { if (!still) bits.push({ kind, x, y, born: clock, sway: rand() * 6 }) }
let fxSig = ''
function drawBits(px: number) {
  bits = bits.filter(b => clock - b.born < 1.7)
  // Nothing to show and nothing shown: leave the canvas alone.
  if (!bits.length && fxSig === 'empty') return
  const art = new Art(Math.ceil(stage.clientWidth / px), Math.ceil(stage.clientHeight / px))
  for (const b of bits) {
    const age = clock - b.born
    // They blink out in whole frames rather than fading.
    if (age > 1.25 && Math.floor(age * 14) % 2) continue
    const x = (renderer.headAt.x + (b.x + Math.sin(age * 3 + b.sway) * 7) * box.scale) / px - 3
    const y = (renderer.headAt.y + (b.y - age * 34) * box.scale) / px - 3
    art.stamp(SPRITES[b.kind].rows, x, y, SPRITES[b.kind].colors)
  }
  const sig = bits.length ? art.w + 'x' + art.h + ':' + art.signature() : 'empty'
  if (sig === fxSig) return
  fxSig = sig
  if (fx.width !== art.w || fx.height !== art.h) { fx.width = art.w; fx.height = art.h }
  fx.style.width = art.w * px + 'px'
  fx.style.height = art.h * px + 'px'
  art.put(fx.getContext('2d')!)
}

/* ----------------------------------------------------------------- loop */
function onFrame(r: RigFrame) {
  latest = r
  clock = r.clock
  if (watching && clock - lastPointer > 3.5) { watching = false; queueMicrotask(render) }
  petting = Math.max(0, petting - r.dt * .75)
  if (until && clock > until) {
    until = 0
    setMood(mood === 'drowsy' ? 'asleep' : 'calm')
  }
  const free = pick.state.value === 'idle' && pick.expression.value === 'neutral'
  if (r.dragging || grabbing || !free) lastActive = clock
  if (!free && mood !== 'calm') setMood('calm')
  if (free && mood === 'calm' && clock - lastActive > REST) setMood('drowsy', 2.2)
  if (free && mood === 'calm' && clock > nextGlance) {
    // Curious glances with rests between them, always returning to the viewer.
    const away = rand() > .5
    glance = away ? { x: (rand() - .5) * 1.1, y: -.25 + rand() * .4 } : { x: (rand() - .5) * .16, y: -.08 }
    nextGlance = clock + (away ? .9 + rand() : 1.8 + rand() * 2.4)
    if (!follow.checked || !watching) queueMicrotask(render)
  }
  if (clock > nextBit) {
    if (mood === 'purr') { spark('heart', -80 + rand() * 160, -100); nextBit = clock + .5 }
    else if (mood === 'asleep') { spark('z', 80, -84); nextBit = clock + 1.1 }
  }
  lid.step(mood === 'asleep' || mood === 'purr' ? 1 : mood === 'drowsy' ? .55 : 0, r.dt)
  flick.step(0, r.dt)
  grabX.step(pull.x, r.dt)
  grabY.step(pull.y, r.dt)
  if (pick.finish.value !== 'lit') return
  const dpr = devicePixelRatio || 1
  const px = Math.max(1, Math.round(Number(pick.px.value) * dpr)) / dpr
  measure()
  renderer.draw(r, {
    skin: pick.skin.value, face: free ? LOOKS[mood].face ?? null : null, lid: clamp(lid.x),
    flick: flick.x, grab: { x: grabX.x, y: grabY.x }, dark: pick.theme.value === 'dark', still,
  }, { ...box, px, dpr })
  drawBits(px)
  stage.dataset.ready = 'true'
}

/* ---------------------------------------------------------------- probe */
// Read only report of what the untouched rig asked for this frame. Tests use it to tell rest from motion.
;(window as unknown as { __semaProbe: () => unknown }).__semaProbe = () => {
  const r = latest
  if (!r) return null
  const M = deform(r.angle, r.stretch, r.pokeX, r.pokeY)
  const nums = (s: string) => (s.match(/-?\d*\.?\d+(?:e-?\d+)?/gi) ?? []).map(Number)
  const body = nums(r.f.bodyPath)
  let cx = 0, cy = 0, count = 0
  for (let i = 6; i + 1 < body.length; i += 6) { cx += body[i]!; cy += body[i + 1]!; count++ }
  cx /= count || 1; cy /= count || 1
  const dpr = devicePixelRatio || 1
  const px = Math.max(1, Math.round(Number(pick.px.value) * dpr)) / dpr, unit = px / box.scale
  const eyes = r.f.eyes.map(eye => {
    const n = nums(eye.matrix)
    const p = apply(M, n[4]!, n[5]!), q = apply(M, n[4]! - cx, n[5]! - cy)
    return {
      x: box.left + box.ox + (r.headX + p.x) * box.scale, y: box.top + box.oy + (r.headY + p.y) * box.scale, alpha: eye.alpha,
      // How open the engine drew this eye: the vertical part of its matrix. Falls during a blink.
      open: Math.hypot(n[1]!, n[3]!),
      // Continuous eye centre in head art pixels, before any snapping.
      artX: q.x / unit, artY: q.y / unit,
    }
  })
  const h = apply(M, cx, cy)
  return {
    clock: r.clock, yaw: r.f.pose3d.yaw, pitch: r.f.pose3d.pitch, roll: r.f.pose3d.roll, lid: liveliness(r.clock).lid,
    eyes, mood, dragging: r.dragging, stretch: r.stretch, scale: box.scale, px, tailPose: renderer.pose,
    head: { x: box.left + box.ox + (r.headX + h.x) * box.scale, y: box.top + box.oy + (r.headY + h.y) * box.scale },
  }
}

// For tests and debugging only: lets a script read the renderer's state.
;(window as unknown as { __semaRenderer: LitRenderer }).__semaRenderer = renderer
;(window as unknown as { __semaFrame: typeof onFrame }).__semaFrame = onFrame
for (const [k, el] of Object.entries(pick)) {
  const q = query.get(k)
  if (q) el.value = q
  el.addEventListener('change', render)
}
follow.addEventListener('change', render)
if (query.get('follow') === '0') follow.checked = false
render()
