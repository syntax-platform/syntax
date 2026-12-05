import type { BotFrame } from '../../../src/mpm2d/mascot/bloub'
import { Art, cleanup, dissolve, paint, pixelLine } from './art'
import { Through, eyeCells, slantOf } from './eye'
import { FaceRig } from './face'
import { fitEyes, fitMouth } from './fit'
import { Latch, Magnet, Spring, Steady, apply, bendNormal, clamp, deform, dot, headBasis, invert, smooth, type Deform, type V3 } from './math'
import { EDGES, GLOW, SHINE_AT, SKINS, band, light, shine, tinted, toneColor, type Skin } from './shade'
import { Tail, tubeAt, type Ball, type TailPose } from './tail'

/** What the build's read only hook reports after every tick of the untouched original rig. */
export interface RigFrame {
  /** The engine's own frame, and the same instant without its leftover gaze wander (see build.mjs). */
  f: BotFrame; calm: BotFrame; clock: number; dt: number
  headX: number; headY: number; angle: number; stretch: number; pokeX: number; pokeY: number
  expr: string; dragging: boolean; reacting: boolean; speak: number
  tail: TailPose & { alpha: number }
}
export interface Extras { skin: string; face: string | null; lid: number; flick: number; grab: { x: number; y: number }; dark: boolean; still: boolean }
export interface View { ox: number; oy: number; scale: number; px: number; dpr: number; left: number; top: number }
export interface Canvases { ground: HTMLCanvasElement; tail: HTMLCanvasElement; body: HTMLCanvasElement; mouth: HTMLCanvasElement; eyes: [HTMLCanvasElement, HTMLCanvasElement] }
type Pt = { x: number; y: number }
type Cell = [number, number]
/** How one eye is asked to look: half sizes in art pixels and its two angles, all held steady. */
interface EyeLook { across: number; along: number; lean: number; tilt: number }

/**
 * One drawn sprite. Its pixels are only rewritten when the art changes, and it moves by a CSS
 * transform rounded to device pixels, so a still sprite is identical from frame to frame.
 */
class Layer {
  ctx: CanvasRenderingContext2D
  private sig = ''
  private where = ''
  constructor(readonly canvas: HTMLCanvasElement) { this.ctx = canvas.getContext('2d', { willReadFrequently: true })! }
  show(art: Art, ax: number, ay: number, x: number, y: number, v: View) {
    const sig = art.w + 'x' + art.h + '@' + v.px + ':' + art.signature()
    if (sig !== this.sig) {
      this.sig = sig
      if (this.canvas.width !== art.w || this.canvas.height !== art.h) { this.canvas.width = art.w; this.canvas.height = art.h }
      art.put(this.ctx)
      this.canvas.style.width = art.w * v.px + 'px'
      this.canvas.style.height = art.h * v.px + 'px'
    }
    const snap = (n: number, origin: number) => Math.round((n + origin) * v.dpr) / v.dpr - origin
    const where = `translate(${snap(x - ax * v.px, v.left)}px, ${snap(y - ay * v.px, v.top)}px)`
    if (where !== this.where) { this.where = where; this.canvas.style.transform = where }
  }
  hide() {
    if (this.sig === 'none') return
    this.sig = 'none'
    this.canvas.width = 1; this.canvas.height = 1
    this.ctx.clearRect(0, 0, 1, 1)
  }
}

const numbers = (s: string) => (s.match(/-?\d*\.?\d+(?:e-?\d+)?/gi) ?? []).map(Number)

/** Bloub's eye, a little fuller. Eyes that are already huge keep their size so they never crowd the mouth. */
function eyeSize(shape: number[]) {
  const hw = -shape[0]!, hh = -shape[8]!
  return { hw: hw * (1.34 - .42 * smooth(10, 18, hw)), hh: hh * (1.12 - .36 * smooth(21, 30, hh)) }
}

/** The anchor points of bloub's closed curve. */
function anchors(path: string) {
  const n = numbers(path), out: Pt[] = []
  for (let i = 6; i + 1 < n.length; i += 6) out.push({ x: n[i]!, y: n[i + 1]! })
  return out
}

/** The grid cells a sprite at `n` lies on: one when it sits on the grid, two while it glides between them. */
const spots = (n: number) => Math.abs(n - Math.round(n)) < .02 ? [Math.round(n)] : [Math.floor(n), Math.ceil(n)]

const STEPS = 128
/** Bloub units the outline may drift before the head is redrawn. Breath is about 1 unit, a morph is tens. */
const OUTLINE_SLACK = 1.5
/** Body grid: room for the head, the tail and a full pull. (BX, BY) is the rig's origin, the head centre at rest. */
const BW = 156, BH = 156, BX = 78, BY = 56

/** Eye sprite size in art pixels. Fits the largest eye at the smallest pixel size, with room to lean. */
const EYE_W = 40, EYE_H = 48

/**
 * Places the reflected light tone. A pixel takes it where the ground light is strong and the shadow
 * is deep, then the patch is kept only if it is a real crescent: at least eight pixels, and every
 * pixel has two or more neighbours in it. Anything smaller is left as plain shadow, so there is never
 * a stray dash or a patch with ragged ends.
 */
function glowBand(tones: Int16Array, glow: Float32Array, w: number, h: number) {
  const want = new Uint8Array(w * h)
  for (let i = 0; i < want.length; i++) if (tones[i]! >= 0 && tones[i]! <= 1 && glow[i]! > .5) want[i] = 1
  // Trim pixels that hang off the patch, repeatedly, so its ends taper instead of stopping square.
  for (let pass = 0; pass < 3; pass++) {
    const drop: number[] = []
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x
      if (!want[i]) continue
      const sides = want[i - 1]! + want[i + 1]! + want[i - w]! + want[i + w]!
      if (sides < 2) drop.push(i)
    }
    for (const i of drop) want[i] = 0
    if (!drop.length) break
  }
  let total = 0
  for (const v of want) total += v
  if (total < 8) return
  for (let i = 0; i < want.length; i++) if (want[i]) tones[i] = GLOW
}

/** Holds one eye's shape steady: its size and lean only change when they really change. */
class EyeRig {
  x = new Magnet(); y = new Magnet()
  /** How far the fit moved this eye from bloub's place, in head units. */
  fitX = new Latch(2.5, 3, 9); fitY = new Latch(2.5, 3, 9)
  wide = new Steady(.18); tall = new Steady(.18); lean = new Steady(.035); turn = new Steady(.04)
  /** The eye's height when open, kept through a blink, so a blink moves nothing around the eye. */
  open = new Through(.6)
  layer: Layer
  constructor(canvas: HTMLCanvasElement) { this.layer = new Layer(canvas) }
}

export class LitRenderer {
  readonly face = new FaceRig()
  readonly tail = new Tail()
  /** The comma where it is on screen (for hit tests), and its shape with the float taken out (for drawing). */
  balls: Ball[] = []
  private shape: Ball[] = []
  /** A number that changes whenever the comma's pose does. For tests. */
  pose = 0
  private floatAt = { x: 0, y: 0 }
  private gapHold = new Steady(2.5)
  private tailKey = ''
  private tailArt = new Art(1, 1)
  private headKey = ''
  private headArt = new Art(BW, BH)
  private headSolid = new Uint8Array(BW * BH)
  /** Where each cheek lies on the head: 0 none, 1 the left cheek, 2 the right. Kept with the head's skin. */
  private cheekAt = new Uint8Array(BW * BH)
  /** Which of the two pinks each cheek takes: 0 the pink, 1 the deeper pink for a cheek in deep shadow. */
  private cheekTint: [number, number] = [0, 0]
  private outlineVersion = 0
  private blushSize = new Latch(.25, 3, 9)
  headAt = { x: 0, y: 0 }
  private ground: Layer
  private body: Layer
  private hook: Layer
  private mouth: Layer
  private eyes: [EyeRig, EyeRig]
  private lean = new Spring(0, 120, 11).at(.02)
  private mouthAt = { x: new Magnet(), y: new Magnet() }
  /** Pixels the mouth is moved down to stay clear of an eye, and how long it has not needed to be. */
  private mouthDrop = 0
  /** The two eyes as last drawn, in whole pixels. For tests. */
  eyeSizes: ({ w: number; h: number } | null)[] = []
  private mouthEase = 0
  /** Pixels each eye is moved outward to stay clear of the other, and how long it has not needed to be. */
  private eyeApart = 0
  private eyeEase = 0
  /** The fit of the face to this head, held in clean steps so it never trembles between two answers. */
  private eyeFit = { scale: new Latch(.08, 3, 9) }
  private mouthFit = { scale: new Latch(.1, 3, 9), lift: new Latch(3, 3, 9) }
  private faceShift = { x: new Latch(2.5, 3, 9), y: new Latch(2.5, 3, 9) }
  /** The head outline as last drawn. Replaced whole when the live one has really moved away from it. */
  private outline = { radii: new Float32Array(STEPS), cx: 0, cy: 0 }
  private gaze = { yaw: new Steady(.5), pitch: new Steady(.5), roll: new Steady(.5) }

  constructor(c: Canvases) {
    this.ground = new Layer(c.ground)
    this.body = new Layer(c.body)
    this.hook = new Layer(c.tail)
    this.mouth = new Layer(c.mouth)
    this.eyes = [new EyeRig(c.eyes[0]), new EyeRig(c.eyes[1])]
  }

  draw(r: RigFrame, e: Extras, v: View) {
    const skin = tinted(SKINS[e.skin] ?? SKINS.blueberry!, !!r.calm.tintHex)
    const M = deform(r.angle, r.stretch, r.pokeX, r.pokeY)
    const inv = invert(M)
    const unit = v.px / v.scale // bloub units per art pixel
    const amount = clamp((r.stretch - 1) / .24)
    const talk = r.speak > 0 ? (.5 + .5 * Math.sin(r.clock * 15) * Math.sin(r.clock * 6.3 + 1)) * r.speak * .3 : 0
    const key = r.dragging && amount > .12 ? (amount > .72 ? 'strain' : amount > .4 ? 'scared' : 'gasp') : r.reacting ? r.expr : e.face ?? r.expr
    this.face.step(key, r.dt, { x: Math.cos(r.angle), y: Math.sin(r.angle), amount }, r.pokeY, talk,
      Math.max(0, ...r.calm.eyes.map(eye => eyeSize(numbers(eye.d)).hh / 100)))
    this.tail.push({ ...r.tail })
    // The comma's pose is held in clean steps inside Tail, and its float is applied by moving its
    // sprite, which glides and settles on the grid. So the idle float never redraws a pixel, and a
    // change of pose redraws the whole comma at once instead of one edge pixel at a time.
    this.shape = this.tail.balls(e.flick, e.grab, e.still ? 0 : 1)
    this.pose = this.shape.reduce((sum, b) => sum + b.x * 3 + b.y * 7 + b.r * 13, 0)
    const home = this.tail.float()
    const shift = apply(M, home.x, home.y)
    // The float glides freely. Moving a whole sprite by a device pixel never changes its pixels, so
    // this is smooth life with no crawl; only the eyes and mouth, which sit ON the head, lock to its grid.
    this.floatAt = { x: shift.x / unit, y: shift.y / unit }
    // Where the comma really is, for grabbing it and for the head's shadow on it.
    const back = apply(inv, this.floatAt.x * unit, this.floatAt.y * unit)
    this.balls = this.shape.map(b => ({ ...b, x: b.x + back.x, y: b.y + back.y }))
    this.drawBody(r, e, v, skin, M, inv, unit)
    this.drawGround(r, v, e.dark)
  }

  private drawBody(r: RigFrame, e: Extras, v: View, skin: Skin, M: Deform, inv: Deform, unit: number) {
    const f = r.calm
    const art = new Art(BW, BH)
    // The grid is fixed to the rig's origin. A pull moves the whole sprite, never the pixels inside it.
    const local = (x: number, y: number) => {
      const dx = (x + .5 - BX) * unit, dy = (y + .5 - BY) * unit
      return { x: inv.a * dx + inv.c * dy, y: inv.b * dx + inv.d * dy }
    }
    const toArt = (x: number, y: number) => { const p = apply(M, x, y); return { x: BX + p.x / unit, y: BY + p.y / unit } }

    /* ---- the head's outline, held against the engine's float and breath ---- */
    const pts = anchors(f.bodyPath)
    let cx = 0, cy = 0
    for (const p of pts) { cx += p.x / pts.length; cy += p.y / pts.length }
    const live = new Float32Array(STEPS)
    if (pts.length > 2) {
      const polar = pts.map(p => ({ a: Math.atan2(p.y - cy, p.x - cx), r: Math.hypot(p.x - cx, p.y - cy) })).sort((p, q) => p.a - q.a)
      const first = polar[0]!, last = polar.at(-1)!, turn = Math.PI * 2
      const ring = [{ a: last.a - turn, r: last.r }, ...polar, { a: first.a + turn, r: first.r }]
      for (let i = 0, j = 0; i < STEPS; i++) {
        const a = -Math.PI + i / STEPS * turn
        while (j < ring.length - 2 && ring[j + 1]!.a < a) j++
        const p = ring[j]!, q = ring[j + 1]!
        live[i] = p.r + (q.r - p.r) * clamp((a - p.a) / (q.a - p.a || 1))
      }
    }
    // Breath and float sway by a fraction of a pixel. The outline is kept as it is until it has really
    // changed (a morph, a squash), and then replaced whole, so the head redraws all at once or not at all.
    const held = this.outline
    let far = Math.max(Math.abs(cx - held.cx), Math.abs(cy - held.cy)) * 1.2
    for (let i = 0; i < STEPS; i++) far = Math.max(far, Math.abs(live[i]! - held.radii[i]!))
    if (far > OUTLINE_SLACK) { held.radii = live; held.cx = cx; held.cy = cy; this.outlineVersion++ }
    const radii = held.radii, hx = held.cx, hy = held.cy
    let mean = 0, least = Infinity
    for (let i = 0; i < STEPS; i++) { mean += radii[i]! / STEPS; least = Math.min(least, radii[i]!) }
    const radius = (x: number, y: number) => {
      const t = (Math.atan2(y, x) / (Math.PI * 2) + .5) * STEPS, i = Math.floor(t)
      const a = radii[i % STEPS]!, b = radii[(i + 1) % STEPS]!
      return a + (b - a) * (t - i)
    }
    const rho = (x: number, y: number) => (x * x + y * y) / (radius(x, y) ** 2 || 1)
    const depth = Math.min(mean, least * 1.25)
    const hasHead = f.bodyAlpha > .02 && mean > 1
    const hasTail = r.tail.alpha > .02
    const basis = headBasis(this.gaze.yaw.step(f.pose3d.yaw), this.gaze.pitch.step(f.pose3d.pitch), this.gaze.roll.step(f.pose3d.roll))
    const hasFace = f.eyes.some(eye => eye.alpha > .4)
    // Cheeks come and go in a few clean sizes, never one pixel at a time.
    const blush = this.blushSize.step(this.face.blush.x, r.dt)

    /* ---- decor behind the body ---- */
    const arcs = (side: 'front' | 'back') => {
      for (const a of f.arcs) for (const part of a[side].split('M').slice(1)) {
        const n = numbers(part), line: Pt[] = []
        for (let i = 0; i + 1 < n.length; i += 2) line.push(toArt(n[i]!, n[i + 1]!))
        const cells = pixelLine(line), thick = Math.max(1, Math.round(a.width / unit))
        cells.forEach(([x, y], i) => {
          if (!dissolve(x, y, a.opacity)) return
          const color = [skin.ramp[2]!, skin.ramp[4]!, skin.ramp[5]!][Math.min(2, Math.floor(i / cells.length * 3))]!
          for (let j = 0; j < thick; j++) for (let k = 0; k < thick; k++) art.set(x + j - (thick >> 1), y + k - (thick >> 1), color)
        })
      }
    }
    /** Dots are lit as small spheres by the same light. */
    const sphere = (ux: number, uy: number, ur: number, alpha: number, paint: Skin) => {
      // Whole pixel diameters on a matching centre give clean discs with no stray pixel.
      const raw = toArt(ux, uy), size = Math.max(1, Math.round(ur * 2 / unit)), rad = size / 2
      const seat = (n: number) => size % 2 ? Math.floor(n) + .5 : Math.round(n)
      const c = { x: seat(raw.x), y: seat(raw.y) }
      const mine = new Set<number>()
      for (let y = Math.floor(c.y - rad); y <= c.y + rad; y++) for (let x = Math.floor(c.x - rad); x <= c.x + rad; x++) {
        const nx = (x + .5 - c.x) / rad, ny = (y + .5 - c.y) / rad, q = 1 - nx * nx - ny * ny
        if (q <= 0 || !dissolve(x, y, alpha)) continue
        art.set(x, y, toneColor(paint, rad < 2 ? 3 : band(light({ n: [nx, ny, Math.sqrt(q)] }).value)))
        mine.add(y * BW + x)
      }
      if (alpha > .9) this.stampShine(art, c.x, c.y, rad, rad, (x, y) => mine.has(y * BW + x), paint)
    }
    const drop = (d: BotFrame['dots'][number]) => {
      const shape = new Path2D(d.d!), a = -(d.rot ?? 0) * Math.PI / 180, c = toArt(d.x, d.y), span = Math.ceil(45 / unit)
      for (let y = Math.floor(c.y) - span; y < c.y + span; y++) for (let x = Math.floor(c.x) - span; x < c.x + span; x++) {
        const p = local(x, y), dx = (p.x - d.x) / 100, dy = (p.y - d.y) / 100
        const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a)
        if (dissolve(x, y, d.opacity) && this.ground.ctx.isPointInPath(shape, lx, ly)) art.set(x, y, skin.ramp[lx + ly < 0 ? 4 : 2]!)
      }
    }
    const dots = () => { for (const d of f.dots) if (d.d) drop(d); else sphere(d.x, d.y, d.r, d.opacity, skin) }
    arcs('back')
    if (f.dotsBehind) dots()

    /* ---- head and tail share one grid, so the join between them never shifts ---- */
    const root = this.balls[0]!
    // How close the head hangs over the comma's dot. Close means it shades the top of the dot.
    const gap = hasHead && hasTail ? this.gapHold.step(root.y - root.r - (hy + radius(0, 1))) : 99
    // The comma is redrawn only when something that shapes or lights it has changed.
    const tailKey = [hasTail, this.pose, gap, f.bodyAlpha, r.tail.alpha, M.a, M.b, M.c, M.d, unit, e.skin, !!f.tintHex].join()
    const fresh = tailKey !== this.tailKey
    const tailArt = fresh ? new Art(BW, BH) : this.tailArt
    if (fresh) {
      this.tailKey = tailKey
      this.tailArt = tailArt
      const tailLit = new Float32Array(BW * BH).fill(NaN), tailGlow = new Float32Array(BW * BH)
      // Only the comma's own box is visited.
      let x0 = BW, x1 = 0, y0 = BH, y1 = 0
      for (const b of this.shape) {
        const c = toArt(b.x, b.y), rad = b.r / unit * 1.3 + 2
        x0 = Math.min(x0, Math.floor(c.x - rad)); x1 = Math.max(x1, Math.ceil(c.x + rad))
        y0 = Math.min(y0, Math.floor(c.y - rad)); y1 = Math.max(y1, Math.ceil(c.y + rad))
      }
      x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(BW - 1, x1); y1 = Math.min(BH - 1, y1)
      if (hasTail) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const p = local(x, y)
        const hit = tubeAt(this.shape, p.x, p.y)
        if (!hit) continue
        const n = bendNormal(inv, hit.n)
        // Contact shadow: a soft crescent on the part of the dot that faces up into the head.
        const up = smooth(.45, 1, -n[1]) * smooth(40, 4, gap) * smooth(.4, .06, hit.s) * f.bodyAlpha
        const i = y * BW + x
        const l = light({ n, shade: up * .55, ground: smooth(12, 26, hit.r) })
        tailLit[i] = l.value; tailGlow[i] = l.glow
      }
      const tailTones = paint(tailLit, BW, BH, EDGES)
      cleanup(tailTones, BW, BH)
      glowBand(tailTones, tailGlow, BW, BH)
      tailTones.forEach((t, i) => { if (t >= 0 && dissolve(i % BW, Math.floor(i / BW), r.tail.alpha)) tailArt.cells[i] = toneColor(skin, t) })
      if (hasTail && r.tail.alpha > .9) {
        const ball = this.shape[Math.round(this.shape.length * .07)]!, c = toArt(ball.x, ball.y)
        const sx = Math.hypot(M.a, M.b) / unit, sy = Math.hypot(M.c, M.d) / unit
        // Under the head the dot is in shadow, so its shine sits lower.
        this.stampShine(tailArt, c.x, c.y + (gap < 30 ? ball.r * sy * .28 : 0), ball.r * sx * .9, ball.r * sy * .9, (x, y) => tailArt.get(x, y) !== null, skin)
      }
    }
    // The head's skin is recomputed only when what shapes or lights it has changed: its outline, the
    // stretch, the cheeks, the colour. At rest this is skipped entirely, which is both fast and a
    // second guarantee that a still head cannot change.
    const notch = f.notch ? [f.notch.x, f.notch.y, f.notch.r].map(n => n.toFixed(1)).join() : ''
    const headKey = [hasHead, this.outlineVersion, M.a, M.b, M.c, M.d, unit, e.skin, !!f.tintHex, f.bodyAlpha, hasFace, blush,
      hasFace ? [basis.f, basis.right, basis.down].flat().map(n => n.toFixed(3)).join() : '', notch].join()
    if (headKey !== this.headKey) {
      this.headKey = headKey
      const lit = new Float32Array(BW * BH).fill(NaN), glow = new Float32Array(BW * BH), cheeks = new Uint8Array(BW * BH)
      // Only the head's own box is visited.
      const c = toArt(hx, hy), reach = (Math.max(...radii) / unit) * Math.max(Math.hypot(M.a, M.b), Math.hypot(M.c, M.d), 1) + 3
      const x0 = Math.max(0, Math.floor(c.x - reach)), x1 = Math.min(BW - 1, Math.ceil(c.x + reach))
      const y0 = Math.max(0, Math.floor(c.y - reach)), y1 = Math.min(BH - 1, Math.ceil(c.y + reach))
      if (hasHead) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const p = local(x, y), X = p.x - hx, Y = p.y - hy, q = rho(X, Y)
        if (q >= 1 || (f.notch && Math.hypot(p.x - f.notch.x, p.y - f.notch.y) < f.notch.r)) continue
        const z = Math.sqrt(1 - q), h = 1.5
        const slopeX = (rho(X + h, Y) - rho(X - h, Y)) / (2 * h), slopeY = (rho(X, Y + h) - rho(X, Y - h)) / (2 * h)
        const n = bendNormal(inv, [slopeX * depth / 2, slopeY * depth / 2, z])
        const i = y * BW + x
        const l = light({ n, ground: smooth(28, 60, mean) })
        lit[i] = l.value; glow[i] = l.glow
        if (!hasFace) continue
        // Cheeks live on the head's sphere, so they turn, foreshorten and stretch with it.
        const R = radius(X, Y), d: V3 = [X / R, Y / R, z]
        if (dot(d, basis.f) <= 0) continue
        const a = dot(d, basis.right), b = dot(d, basis.down)
        // A small oval under each eye, the size it had before the rework. It grows with the mood in a few clean steps.
        for (const side of [-1, 1]) if (blush > .4 && ((a - side * .5) / .125) ** 2 + ((b - .3) / .075) ** 2 < blush - .04) cheeks[i] = side < 0 ? 1 : 2
      }
      const tones = paint(lit, BW, BH, EDGES)
      cleanup(tones, BW, BH)
      // Reflected light: a soft crescent inside the shadow. It is kept only where it forms a real shape.
      glowBand(tones, glow, BW, BH)
      const skinArt = new Art(BW, BH), solidNow = new Uint8Array(BW * BH)
      tones.forEach((t, i) => {
        if (t < 0 || !dissolve(i % BW, Math.floor(i / BW), f.bodyAlpha)) return
        solidNow[i] = 1
        skinArt.cells[i] = toneColor(skin, t)
      })
      // Each cheek is one flat pink. A cheek that lies mostly in deep shadow takes the same pink a
      // little deeper, never another hue, so the two always read as a pair.
      const deep = [0, 0], all = [0, 0]
      cheeks.forEach((side, i) => {
        if (!side) return
        if (!solidNow[i]) { cheeks[i] = 0; return }
        all[side - 1]!++
        if (tones[i]! <= 1 || tones[i] === GLOW) deep[side - 1]!++
      })
      // Round the cheeks: a cheek pixel needs two cheek neighbours beside it.
      for (let pass = 0; pass < 3; pass++) {
        const drop: number[] = []
        for (let i = BW; i < cheeks.length - BW; i++) if (cheeks[i] && +(cheeks[i - 1] === cheeks[i]) + +(cheeks[i + 1] === cheeks[i]) + +(cheeks[i - BW] === cheeks[i]) + +(cheeks[i + BW] === cheeks[i]) < 2) drop.push(i)
        for (const i of drop) cheeks[i] = 0
        if (!drop.length) break
      }
      this.cheekAt = cheeks
      this.cheekTint = [deep[0]! * 2 > all[0]! ? 1 : 0, deep[1]! * 2 > all[1]! ? 1 : 0]
      if (hasHead && f.bodyAlpha > .9 && mean > 40) {
        const sx = Math.hypot(M.a, M.b) / unit, sy = Math.hypot(M.c, M.d) / unit
        this.stampShine(skinArt, c.x, c.y, mean * sx, mean * sy, (x, y) => x >= 0 && y >= 0 && x < BW && y < BH && solidNow[y * BW + x] === 1, skin)
      }
      this.headArt = skinArt
      this.headSolid = solidNow
    }
    // The cached skin goes over whatever decor is behind it.
    const solid = this.headSolid
    this.headArt.cells.forEach((cell, i) => { if (cell) art.cells[i] = cell })
    const on = (which: number) => (x: number, y: number) => x >= 0 && y >= 0 && x < BW && y < BH && solid[y * BW + x] === which

    const origin = { x: v.ox + r.headX * v.scale, y: v.oy + r.headY * v.scale }
    const centre = apply(M, hx, hy)
    this.headAt = { x: origin.x + centre.x * v.scale, y: origin.y + centre.y * v.scale }

    /* ---- the face: its own sprites, gliding over the body and settling on its grid ---- */
    const lid = Math.max(e.lid, clamp(this.face.lids.x), smooth(.25, .85, this.face.arch.x))
    const open = Math.max(.02, 1 - lid)
    /** Body cells the eyes and the mouth cover, and the eyes with a one pixel border, so everything keeps clear of everything. */
    const features = new Uint8Array(BW * BH), eyeZone = new Uint8Array(BW * BH)
    /** Each eye's box on the body grid, left eye first, and how far the fit moved it, in art pixels. */
    const eyeBox: ({ x0: number; x1: number; y0: number; y1: number; dx: number; dy: number } | null)[] = [null, null]
    /** Marks a sprite's cells on the body grid. While it glides between two cells it counts as on both. */
    const cover = (cells: Cell[], gx: number, gy: number, into: Uint8Array, grow = 0) => {
      for (const ox of spots(gx)) for (const oy of spots(gy)) for (const [x, y] of cells)
        for (let j = -grow; j <= grow; j++) for (let i = -grow; i <= grow; i++) {
          const X = ox + x + i, Y = oy + y + j
          if (X >= 0 && Y >= 0 && X < BW && Y < BH) into[Y * BW + X] = 1
        }
    }
    // A sprite is placed by its centre, in body art pixels. Its magnet pulls it onto the grid as it
    // comes to rest. Sprites are even sized, so a centre on a grid line puts every pixel on the grid.
    const show = (sprite: Art, ax: number, ay: number, gx: number, gy: number, layer: Layer) =>
      layer.show(sprite, ax, ay, origin.x + (gx - BX) * v.px, origin.y + (gy - BY) * v.px, v)
    // How each eye is asked to look, then the pair in whole pixels.
    const looks = this.eyes.map((rig, i) => {
      const eye = f.eyes[i]
      return eye && hasFace && eye.alpha >= .4 ? this.eyeLook(rig, eye, M, unit) : null
    })
    // Fit the eyes to this head: bloub's places when there is room, otherwise slid, brought together
    // or made smaller. Decided in head units, before the stretch, and held in clean steps.
    const wanted = f.eyes.map(eye => {
      const m = numbers(eye.matrix), size = eyeSize(numbers(eye.d)), core = size.hw * Math.hypot(m[0]!, m[2]!)
      // Half sizes of the open eye: its frame narrows it as the head turns. A blink is ignored, so
      // closing the eyes never changes where they sit.
      // A leaning eye reaches sideways by its height times the lean, so that is part of its width.
      // The widest it is ever drawn: the closed lash line is 15% wider than the open eye.
      // `core` is the eye's own half width, which is what decides how close the two eyes may come.
      return { x: m[4]! - hx, y: m[5]! - hy, hw: core * 1.15 + size.hh * Math.abs(m[2]!) * .6 + unit * .5, hh: size.hh, core }
    })
    // Three pixels between the eyes before they are set on the grid leaves one or two after.
    const eyeFit = hasFace && hasHead ? fitEyes(radius, wanted, unit * 2, unit * 3) : { at: wanted, scale: 1, shift: { x: 0, y: 0 } }
    // The mouth follows the eyes wherever the fit moved the face.
    const faceShift = { x: this.faceShift.x.step(eyeFit.shift.x, r.dt), y: this.faceShift.y.step(eyeFit.shift.y, r.dt) }
    const eyeScale = this.eyeFit.scale.step(eyeFit.scale, r.dt)
    const sizes = this.eyePair(looks, eyeScale, open)
    this.eyeSizes = sizes
    const middle = wanted.reduce((sum, w) => sum + w.x / wanted.length, 0)
    const placed = this.eyes.map((rig, i) => {
      const eye = f.eyes[i], size = sizes[i]
      if (!eye || !size) { rig.layer.hide(); return null }
      const want = wanted[i]!, got = eyeFit.at[i] ?? want, side = want.x < middle ? -1 : 1
      const made = this.eyeArt(rig, size, side, skin, r.dt)
      const m = numbers(eye.matrix)
      // The move the fit asked for, held in steps so it never trembles between two answers.
      const dx = rig.fitX.step(got.x - want.x, r.dt), dy = rig.fitY.step(got.y - want.y, r.dt)
      const at = toArt(m[4]! + dx, m[5]! + dy), moved = apply(M, dx, dy)
      return { rig, made, side, gx: rig.x.step(at.x, 1, r.dt), gy: rig.y.step(at.y, 1, r.dt), dx: Math.round(moved.x / unit), dy: Math.round(moved.y / unit) }
    })
    // Two eyes are two shapes. If they would touch (wide eyes on a narrow head), each steps a pixel outward.
    const [first, second] = placed
    if (first && second) {
      const [a, b] = first.side < 0 ? [first, second] : [second, first]
      const touch = (apart: number) => {
        const mine = new Set<number>()
        for (const ox of spots(a.gx - apart)) for (const oy of spots(a.gy)) for (const [x, y] of a.made.zone) mine.add((oy + y) * BW + ox + x)
        for (const ox of spots(b.gx + apart)) for (const oy of spots(b.gy)) for (const [x, y] of b.made.zone)
          for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (mine.has((oy + y + j) * BW + ox + x + i)) return true
        return false
      }
      const need = !touch(0) ? 0 : !touch(1) ? 1 : 2
      // Held like the mouth: apart at once, back together only after a pause and only while they are moving anyway.
      if (need >= this.eyeApart) { this.eyeApart = need; this.eyeEase = 0 }
      else if ((this.eyeEase += r.dt) > .4 && !(a.rig.x.resting && b.rig.x.resting)) { this.eyeApart = need; this.eyeEase = 0 }
      a.gx -= this.eyeApart; b.gx += this.eyeApart
    }
    for (const p of placed) {
      if (!p) continue
      show(p.made.art, EYE_W / 2, EYE_H / 2, p.gx, p.gy, p.rig.layer)
      cover(p.made.zone, p.gx, p.gy, features)
      cover(p.made.zone, p.gx, p.gy, eyeZone, 1)
      const xs = p.made.zone.map(c => c[0]), ys = p.made.zone.map(c => c[1])
      if (xs.length) eyeBox[p.side < 0 ? 0 : 1] = { x0: Math.round(p.gx) + Math.min(...xs), x1: Math.round(p.gx) + Math.max(...xs),
        y0: Math.round(p.gy) + Math.min(...ys), y1: Math.round(p.gy) + Math.max(...ys), dx: p.dx, dy: p.dy }
    }
    const mouth = hasFace ? this.mouthArt(basis, { x: f.pose3d.offX * 100 + faceShift.x, y: f.pose3d.offY * 100 + faceShift.y }, radius, M, unit, skin, { x: hx, y: hy }) : null
    if (mouth) {
      const gx = this.mouthAt.x.step(mouth.at.x, 1, r.dt), gy = this.mouthAt.y.step(mouth.at.y, 1, r.dt)
      const cells = this.clearMouth(mouth.art, mouth.ax, mouth.ay, gx, gy, eyeZone, on(1), r.dt)
      show(mouth.art, mouth.ax, mouth.ay, gx, gy + this.mouthDrop, this.mouth)
      cover(cells, gx, gy + this.mouthDrop, features)
    } else this.mouth.hide()

    /* ---- the cheeks: flat pink, always with body colour between them and an eye or the mouth ---- */
    // On a round head a cheek can turn out of sight and leave the other. On any other shape one cheek alone is a stray patch.
    if (hasFace) this.paintCheeks(art, features, skin, eyeBox, BX + centre.x / unit, (Math.max(...radii) - least) / (mean || 1) < .1)

    if (f.checkDraw > .01) this.drawCheck(art, f.checkDraw, unit, toArt, on(1))
    if (f.notif) sphere(f.notif.x, f.notif.y, f.notif.r, 1, { ...skin, ramp: ['#8a2458', '#b02f5f', '#dc4166', '#f76272', '#ff8f8a', '#ffc2af'], glow: '#b02f5f' })
    if (!f.dotsBehind) dots()
    arcs('front')

    // Same grid, same anchor, same rounding: the tail and the head can never drift apart by a pixel.
    this.hook.show(tailArt, BX, BY, origin.x + this.floatAt.x * v.px, origin.y + this.floatAt.y * v.px, v)
    this.body.show(art, BX, BY, origin.x, origin.y, v)
  }

  /**
   * Paints the two cheeks onto the body. Each cheek belongs to its eye: where the fit moved the eye
   * it goes too, and it never sits far from it. A cheek never touches an eye or the mouth and never
   * sits on the rim of the head: every cheek pixel keeps at least one pixel of body colour to a
   * feature and two to the outline. A cheek that would touch first moves a pixel or two down or
   * toward the nose, whole. Only if there is no room is the part that touches left out, and then what
   * is left is rounded, and a cheek that has lost half of itself is not shown rather than shown as a scrap.
   */
  private paintCheeks(art: Art, features: Uint8Array, skin: Skin, eyes: ({ x0: number; x1: number; y0: number; y1: number; dx: number; dy: number } | null)[], centreX: number, round: boolean) {
    const solid = this.headSolid
    const inner = (x: number, y: number) => {
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
        const xx = x + i, yy = y + j
        if (xx < 0 || yy < 0 || xx >= BW || yy >= BH || solid[yy * BW + xx] !== 1) return false
      }
      return true
    }
    const near = (x: number, y: number) => {
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const xx = x + i, yy = y + j
        if (xx >= 0 && yy >= 0 && xx < BW && yy < BH && features[yy * BW + xx]) return true
      }
      return false
    }
    const sides: Cell[][] = [[], []]
    this.cheekAt.forEach((side, i) => { if (side) sides[side - 1]!.push([i % BW, Math.floor(i / BW)]) })
    // Each cheek goes where its eye went, and closes up to it if the head's shape left it far away.
    sides.forEach((cells, k) => {
      const eye = eyes[k]
      if (!eye || cells.length < 6) return
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
      for (const c of cells) { c[0] += eye.dx; c[1] += eye.dy; x0 = Math.min(x0, c[0]); x1 = Math.max(x1, c[0]); y0 = Math.min(y0, c[1]); y1 = Math.max(y1, c[1]) }
      const gapX = Math.max(0, x0 - eye.x1 - 1, eye.x0 - x1 - 1), gapY = Math.max(0, y0 - eye.y1 - 1, eye.y0 - y1 - 1)
      const pullX = Math.max(0, gapX - 3) * (x0 > eye.x1 ? -1 : 1), pullY = Math.max(0, gapY - 3) * (y0 > eye.y1 ? -1 : 1)
      for (const c of cells) { c[0] += pullX; c[1] += pullY }
    })
    // On a head that is not round, the cheek on the far side can come out as a scrap or not at all.
    // It is then drawn as the near cheek, mirrored under its own eye, so the two are always a pair.
    const [leftEye, rightEye] = eyes
    if (!round && leftEye && rightEye) {
      const big = sides[0]!.length >= sides[1]!.length ? 0 : 1, small = 1 - big, from = eyes[big]!, to = eyes[small]!
      if (sides[big]!.length >= 6 && sides[small]!.length < sides[big]!.length * .6)
        sides[small] = sides[big]!.map(([x, y]): Cell => [Math.round((to.x0 + to.x1 + from.x0 + from.x1) / 2) - x, y - from.y1 + to.y1])
    }
    const drawn = sides.map((cells): Cell[] | null => {
      if (cells.length < 6) return null
      const mid = cells.reduce((sum, c) => sum + c[0] / cells.length, 0), nose = mid < centreX ? 1 : -1
      // Down, or in toward the nose, by as little as possible; outward only as a last resort. The rim is always kept clear.
      for (const [dx, dy] of [[0, 0], [0, 1], [1, 0], [1, 1], [0, 2], [2, 0], [1, 2], [2, 1], [2, 2], [3, 0], [3, 1], [3, 2], [-1, 0], [-1, 1], [-1, 2]] as const)
        if (cells.every(([x, y]) => inner(x + dx * nose, y + dy) && !near(x + dx * nose, y + dy))) return cells.map(([x, y]): Cell => [x + dx * nose, y + dy])
      // No room for the whole cheek: keep the part that is clear, rounded.
      let keep = cells.filter(([x, y]) => inner(x, y) && !near(x, y))
      for (let pass = 0; pass < 3; pass++) {
        const has = new Set(keep.map(c => c[0] + ',' + c[1]))
        const next = keep.filter(([x, y]) => +has.has((x - 1) + ',' + y) + +has.has((x + 1) + ',' + y) + +has.has(x + ',' + (y - 1)) + +has.has(x + ',' + (y + 1)) >= 2)
        if (next.length === keep.length) break
        keep = next
      }
      return keep.length >= 6 && keep.length * 2 >= cells.length ? keep : null
    })
    if (!round && (!drawn[0] || !drawn[1])) return
    drawn.forEach((cells, k) => { if (cells) for (const [x, y] of cells) art.set(x, y, skin.cheek[this.cheekTint[k]!]!) })
  }

  /** A compact shine, seated on whole pixels where the form faces the light. */
  private stampShine(art: Art, cx: number, cy: number, rx: number, ry: number, on: (x: number, y: number) => boolean, skin: Skin) {
    const rows = shine(Math.min(rx, ry))
    if (!rows.length) return
    const w = rows[0]!.length, h = rows.length
    const x0 = Math.round(cx + SHINE_AT[0] * rx - w / 2), y0 = Math.round(cy + SHINE_AT[1] * ry - h / 2)
    rows.forEach((row, j) => [...row].forEach((mark, i) => { if (mark === '#' && on(x0 + i, y0 + j)) art.set(x0 + i, y0 + j, skin.spec) }))
  }

  private drawCheck(art: Art, amount: number, unit: number, toArt: (x: number, y: number) => Pt, onBody: (x: number, y: number) => boolean) {
    const path = [{ x: -42, y: 4 }, { x: -12, y: 34 }, { x: 46, y: -28 }]
    const long = [Math.hypot(30, 30), Math.hypot(58, 62)], total = long[0]! + long[1]!, rad = 11 / unit
    for (let s = 0; s <= 48; s++) {
      const l = s / 48 * Math.min(1, amount) * total, k = l > long[0]! ? 1 : 0
      const t = k ? (l - long[0]!) / long[1]! : l / long[0]!, a = path[k]!, b = path[k + 1]!
      const p = toArt(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)
      for (let y = Math.floor(p.y - rad); y <= p.y + rad; y++) for (let x = Math.floor(p.x - rad); x <= p.x + rad; x++)
        if (Math.hypot(x + .5 - p.x, y + .5 - p.y) <= rad && onBody(x, y)) art.set(x, y, '#fffdf0')
    }
  }

  /** What the engine asks of one eye, in art pixels, held steady so a breath never changes its outline. */
  private eyeLook(rig: EyeRig, eye: BotFrame['eyes'][number], M: Deform, unit: number): EyeLook {
    const full = eyeSize(numbers(eye.d))
    const [a, b, c, g] = numbers(eye.matrix) as [number, number, number, number]
    const A = M.a * a + M.c * b, B = M.b * a + M.d * b, C = M.a * c + M.c * g, D = M.b * c + M.d * g
    const across = rig.wide.step(Math.hypot(A, B) * full.hw / unit), along = rig.tall.step(Math.hypot(C, D) * full.hh / unit)
    // The eye's long axis leans with the head. A few degrees only makes a ragged edge, so small leans
    // stand upright and real ones keep their angle.
    const raw = rig.lean.step(Math.atan2(-C, D)), real = smooth(.27, .5, Math.abs(raw))
    return { across, along, lean: raw * real, tilt: rig.turn.step(Math.atan2(B, A)) * real }
  }

  /**
   * The two eyes in whole pixels. Eyes that are asked to be nearly the same are drawn the same: one
   * size, and one amount of lean, together (a tilted head) or mirrored (a frown). So they read as a
   * pair, and an eye turned far away never thins to a sliver.
   */
  private eyePair(looks: (EyeLook | null)[], scale: number, open: number) {
    const wide = looks.map(l => l ? 2 * l.across * scale : 0), tall = looks.map(l => l ? 2 * l.along * scale * open : 0)
    const lean = looks.map(l => l ? Math.tan(l.lean) : 0), tilt = looks.map(l => l ? Math.tan(l.tilt) : 0)
    if (looks[0] && looks[1]) {
      const sameWide = Math.abs(wide[0]! - wide[1]!) <= 1.4, sameTall = Math.abs(tall[0]! - tall[1]!) <= 1.4
      if (sameWide) wide[0] = wide[1] = Math.max(wide[0]!, wide[1]!)
      if (sameTall) tall[0] = tall[1] = (tall[0]! + tall[1]!) / 2
      if (sameWide && sameTall) for (const angle of [lean, tilt]) {
        const a = Math.abs(angle[0]!), b = Math.abs(angle[1]!)
        if (Math.abs(a - b) < .22) { angle[0] = Math.sign(angle[0]!) * (a + b) / 2; angle[1] = Math.sign(angle[1]!) * (a + b) / 2 }
      }
    }
    // An eye turned away from the viewer is narrower. A little of that only makes the pair look
    // unequal, so it is not drawn; a real turn narrows the far eye a pixel at a time, never to a sliver.
    const most = Math.max(...wide)
    const turned = (w: number) => most * clamp(.6 + (w / (most || 1) - .5) * 4 / 3, .6, 1)
    return looks.map((l, i) => l ? { w: Math.max(2, Math.round(turned(wide[i]!))), h: Math.max(1, Math.round(tall[i]!)), tall: tall[i]!, lean: lean[i]!, tilt: tilt[i]! } : null)
  }

  /**
   * One eye as its own small sprite, drawn around its own centre. The centre is always at the same
   * place inside the sprite, so the shape never changes when the eye moves: only the sprite moves.
   * `zone` is what the mouth and the cheeks keep clear of: the eye as it is when open.
   */
  private eyeArt(rig: EyeRig, size: { w: number; h: number; tall: number; lean: number; tilt: number }, side: number, skin: Skin, dt: number) {
    const happy = this.face.arch.x > .4, lidded = this.face.droop.x > .5
    // The sprite never changes size, so a blink or a mood change cannot move the eye.
    const W = EYE_W, H = EYE_H, art = new Art(W, H), cx = W / 2, cy = H / 2
    // A tall eye leans only a little: more than that and it stops reading as an eye. A flat one keeps its slope.
    const cellsOf = (h: number) => eyeCells({ w: size.w, h, lidded, side,
      slant: h >= size.w ? slantOf(-size.lean, h, Math.max(2, Math.floor(h / 4))) : slantOf(size.tilt, size.w) })
    const openTall = Math.round(rig.open.step(size.tall, dt))
    const zone: Cell[] = openTall >= 3 ? cellsOf(openTall) : []
    if (size.tall < 2.3) {
      // Closed: one drawn lash, bowed up when happy and down when resting.
      // It is drawn for a slope to one side and turned over for the other, so two closed eyes that
      // slope against each other are mirror images, pixel for pixel.
      const w = Math.max(2.4, size.w / 2 * 1.15), bow = happy ? -2.6 : 1.6, slope = clamp(size.tilt, -.6, .6)
      const line = Array.from({ length: 17 }, (_, i) => { const t = i / 8 - 1; return { x: t * w, y: t * w * Math.abs(slope) + bow * (.5 - t * t) } })
      for (const [lx, y] of pixelLine(line)) for (const row of happy ? [0, 1] : [0]) {
        const x = slope < 0 ? -1 - lx : lx
        art.set(cx + x, cy + y + row, skin.eye)
        zone.push([x, y + row])
      }
      return { art, zone }
    }
    const cells = cellsOf(size.h), taken = new Set<number>()
    for (const [x, y] of cells) { art.set(cx + x, cy + y, skin.eye); taken.add((cy + y) * W + cx + x); zone.push([x, y]) }
    const inside = (x: number, y: number) => x >= 0 && x < W && taken.has(y * W + x)
    const ys = cells.map(p => cy + p[1]), top = Math.min(...ys), low = Math.max(...ys)
    const row = (y: number) => cells.filter(p => cy + p[1] === y).map(p => cx + p[0])
    if (size.h >= 6 && size.w >= 4) {
      const glow = Math.max(1, Math.round(size.h * .24))
      for (const [px, py] of cells) { const x = cx + px, y = cy + py; if (y < low && y >= low - glow && inside(x - 1, y) && inside(x + 1, y)) art.set(x, y, skin.iris) }
    }
    if (size.h >= 4 && size.w >= 3) {
      // The main glint faces the key light, so it stays upper left whichever way Sema looks.
      const big = size.h >= 7 && size.w >= 5 ? 2 : 1
      const gx = Math.min(...row(top + 1)) + (size.w >= 4 ? 1 : 0)
      for (let j = 0; j < big; j++) for (let i = 0; i < big; i++) if (inside(gx + i, top + 1 + j)) art.set(gx + i, top + 1 + j, skin.glint)
      const foot = row(low - 2)
      if (big > 1 && foot.length) art.set(Math.max(...foot) - 1, low - 2, skin.glint)
    }
    return { art, zone }
  }

  /**
   * Keeps the mouth and the eyes apart. If the mouth would touch an eye it sits a pixel or two lower;
   * where there is no room for that, the part that touches is left out. Returns the mouth's cells
   * from its centre. `eyeZone` is the eyes with a one pixel border, `onHead` the head's own pixels.
   */
  private clearMouth(art: Art, ax: number, ay: number, gx: number, gy: number, eyeZone: Uint8Array, onHead: (x: number, y: number) => boolean, dt: number) {
    const cells: Cell[] = []
    art.cells.forEach((cell, i) => { if (cell) cells.push([i % art.w - ax, Math.floor(i / art.w) - ay]) })
    const xs = spots(gx), ys = spots(gy)
    const touches = ([x, y]: Cell, drop: number) => xs.some(ox => ys.some(oy => {
      const X = ox + x, Y = oy + y + drop
      return X >= 0 && Y >= 0 && X < BW && Y < BH && eyeZone[Y * BW + X] === 1
    }))
    const clear = (drop: number) => !cells.some(c => touches(c, drop))
    // Lower only where the whole mouth stays on the face, a pixel in from the outline.
    const fits = (drop: number) => cells.every(([x, y]) => xs.every(ox => ys.every(oy => {
      const X = ox + x, Y = oy + y + drop
      return onHead(X, Y) && onHead(X - 1, Y) && onHead(X + 1, Y) && onHead(X, Y + 1) && onHead(X, Y + 2)
    })))
    const need = clear(0) ? 0 : clear(1) && fits(1) ? 1 : clear(2) && fits(2) ? 2 : 0
    // It drops at once. It comes back only after a pause and only while the face is moving anyway,
    // so a passing glance never makes it hop and a resting mouth never moves.
    if (need >= this.mouthDrop) { this.mouthDrop = need; this.mouthEase = 0 }
    else if ((this.mouthEase += dt) > .4 && !(this.mouthAt.x.resting && this.mouthAt.y.resting)) { this.mouthDrop = need; this.mouthEase = 0 }
    if (clear(this.mouthDrop)) return cells
    // No room to move: leave out what touches, and keep the mouth in one piece.
    const kept = cells.filter(c => !touches(c, this.mouthDrop)), seen = new Set<string>()
    let best: Cell[] = []
    for (const start of kept) {
      if (seen.has(start.join())) continue
      const part: Cell[] = [], todo = [start]
      seen.add(start.join())
      while (todo.length) {
        const c = todo.pop()!
        part.push(c)
        for (const n of kept) if (!seen.has(n.join()) && Math.abs(n[0] - c[0]) <= 1 && Math.abs(n[1] - c[1]) <= 1) { seen.add(n.join()); todo.push(n) }
      }
      if (part.length > best.length) best = part
    }
    const keep = new Set(best.map(([x, y]) => (y + ay) * art.w + x + ax))
    art.cells.forEach((cell, i) => { if (cell && !keep.has(i)) art.cells[i] = null })
    return best
  }

  /** The mouth as its own sprite: wrapped around the head, then drawn around its own centre. */
  private mouthArt(b: ReturnType<typeof headBasis>, off: Pt, radius: (x: number, y: number) => number, M: Deform, unit: number, skin: Skin, hc: Pt) {
    const m = this.face
    let w = clamp(m.width.x, .04, .5), open = Math.max(0, m.open.x)
    // One size for the whole mouth, so an uneven silhouette never warps the smile.
    const R = radius(b.f[0] * .93 + b.down[0] * .366, b.f[1] * .93 + b.down[1] * .366)
    /** Wraps a mouth point around the head, then through the live squash and stretch. Art pixels from the rig origin. */
    const wrap = (u: number, t: number) => {
      const x = u + m.dragX.x, y = m.drop.x + t + m.dragY.x
      const cu = Math.cos(x) * Math.cos(y), su = Math.sin(x) * Math.cos(y), st = Math.sin(y)
      const on = (i: 0 | 1 | 2) => b.f[i] * cu + b.right[i] * su + b.down[i] * st
      const p = apply(M, on(0) * R + off.x, on(1) * R + off.y)
      return { x: p.x / unit, y: p.y / unit, z: on(2) }
    }
    // Fit the mouth to the room this head leaves: lift it off the chin and narrow it at the sides.
    // Measured in head units, before the stretch, so a pull never changes the answer.
    const flat = (u: number, t: number) => {
      const x = u + m.dragX.x, y = m.drop.x + t + m.dragY.x
      const cu = Math.cos(x) * Math.cos(y), su = Math.sin(x) * Math.cos(y), st = Math.sin(y)
      return { x: (b.f[0] * cu + b.right[0] * su + b.down[0] * st) * R + off.x - hc.x, y: (b.f[1] * cu + b.right[1] * su + b.down[1] * st) * R + off.y - hc.y }
    }
    const c0 = flat(0, 0), edge = flat(w, 0), low = flat(0, open * .9 + Math.max(0, m.curve.x) * .5)
    const fit = fitMouth(radius, c0, Math.abs(edge.x - c0.x) + 2, Math.max(4, low.y - c0.y + 3), unit * 2.2)
    const wide = this.mouthFit.scale.step(fit.scale, 1 / 60), lift = this.mouthFit.lift.step(fit.lift, 1 / 60) / (R || 1)
    w *= wide
    open *= .6 + .4 * wide
    const wrapFit = wrap
    const heart = wrapFit(0, lift)
    if (heart.z < .12) return null
    // Everything is drawn relative to the mouth's own centre, so its pixels do not depend on where it is.
    const N = 20, S = 48, c = S / 2
    const rel = (p: { x: number; y: number; z: number }) => ({ x: p.x - heart.x + c, y: p.y - heart.y + c, z: p.z })
    const upper: ReturnType<typeof rel>[] = [], lower: typeof upper = [], mid: typeof upper = []
    for (let i = 0; i <= N; i++) {
      const t = i / N * 2 - 1, dome = 1 - t * t
      const line = m.curve.x * (dome - .5) + m.skew.x * t
      const fat = open * Math.sqrt(Math.max(0, dome)), top = m.curve.x > .03 ? .1 : .5
      upper.push(rel(wrap(w * t, lift + line - fat * top)))
      lower.push(rel(wrap(w * t, lift + line + fat * (1 - top))))
      mid.push(rel(wrap(w * t, lift + line)))
    }
    const art = new Art(S, S)
    const gap = Math.hypot(lower[N / 2]!.x - upper[N / 2]!.x, lower[N / 2]!.y - upper[N / 2]!.y)
    if (gap < 2.2) {
      // A line that bends by less than a pixel is drawn straight. Its centre sits on a grid line, so
      // drawn as it is it would straddle two rows and show a kink that is not in the expression.
      const line = mid.filter(p => p.z > .08), heights = line.map(p => p.y)
      const level = Math.max(...heights) - Math.min(...heights) < 1
      for (const [x, y] of pixelLine(level ? line.map(p => ({ x: p.x, y: c + .5 })) : line)) art.set(x, y, skin.mouth)
    } else {
      const ring = [...upper, ...lower.reverse()]
      const hit = (px: number, py: number) => {
        let inside = false
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const p = ring[i]!, q = ring[j]!
          if (p.y > py !== q.y > py && px < (q.x - p.x) * (py - p.y) / (q.y - p.y) + p.x) inside = !inside
        }
        return inside
      }
      const xs = ring.map(p => p.x), ys = ring.map(p => p.y)
      const x0 = Math.floor(Math.min(...xs)), x1 = Math.ceil(Math.max(...xs)), y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys))
      const cells = new Map<number, [number, number]>()
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (hit(x + .5, y + .5)) cells.set(y * S + x, [x, y])
      const has = (x: number, y: number) => cells.has(y * S + x)
      const tx = (x0 + x1) / 2, deepest = Math.max(...ys)
      for (const [x, y] of cells.values()) {
        const edge = !has(x - 1, y) || !has(x + 1, y) || !has(x, y - 1) || !has(x, y + 1)
        // Gritted teeth: a thin row just under the top lip, with the dark of the mouth below it.
        const roof = !has(x, y - 2)
        const bite = !edge && roof && m.teeth.x > .5
        const tongue = !edge && gap > 3.6 && ((x + .5 - tx) / ((x1 - x0) * .36)) ** 2 + ((y + .5 - deepest) / (gap * .6)) ** 2 < 1
        art.set(x, y, edge ? skin.mouth : bite ? '#fffaf0' : tongue && m.teeth.x < .5 ? skin.tongue : skin.inside)
      }
    }
    return { art, ax: c, ay: c, at: { x: BX + heart.x, y: BY + heart.y } }
  }

  private drawGround(r: RigFrame, v: View, dark: boolean) {
    const art = new Art(72, 11)
    // Height above the ground comes from the pull only, so the idle float never changes the shadow.
    const lift = clamp(-r.headY / 120)
    const unit = v.px / v.scale
    // Whole pixel sizes, so a breath never flips the shadow's edge.
    const rx = Math.round((80 - lift * 30) * clamp(r.tail.alpha + .3 * r.calm.bodyAlpha) / unit), ry = Math.max(1, Math.round((11 - lift * 4) / unit))
    for (let y = 0; y < 11; y++) for (let x = 0; x < 72; x++) {
      const q = ((x + .5 - 36) / Math.max(1, rx)) ** 2 + ((y + .5 - 5.5) / ry) ** 2
      if (q < 1) art.set(x, y, dark ? (q < .42 ? '#161a2a' : '#1e2335') : (q < .42 ? '#c6bfd8' : '#dad4e4'))
    }
    this.lean.step(r.headX, r.dt)
    this.ground.show(art, 36, 5.5, v.ox + (this.lean.x + 6) * v.scale, v.oy + 296 * v.scale, v)
  }
}
