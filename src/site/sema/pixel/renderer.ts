import type { BotFrame } from '../bloub'
import { Art, cleanup, dissolve, pixelLine } from './art'
import { BROWS, FaceRig, NARROW } from './face'
import { apply, bendNormal, clamp, deform, dot, headBasis, invert, smooth, type Deform, type V3 } from './math'
import { SKINS, SPEC, rimBand, tinted, tone, toneColor, type Skin } from './shade'
import { Tail, tubeAt, type Ball, type TailPose } from './tail'
import {
  COMPACT_BLINK_EYE,
  COMPACT_FACES,
  MICRO_BLINK_EYE,
  MICRO_FACES,
  resolveCoreMood,
  resolveFaceStyle,
  selectSemaTier,
  type SemaFaceStyle,
  type SemaTier,
  type SemaVariant,
} from './tiers'

/** What the build's read only hook reports after every tick of the untouched original rig. */
export interface RigFrame {
  f: BotFrame; clock: number; dt: number
  headX: number; headY: number; angle: number; stretch: number; pokeX: number; pokeY: number
  expr: string; dragging: boolean; reacting: boolean; speak: number
  tail: TailPose & { alpha: number }
}
export interface Extras {
  skin: string
  face: string | null
  lid: number
  flick: number
  grab: { x: number; y: number }
  dark: boolean
  tier?: SemaTier
  variant?: SemaVariant
}
export interface View { ox: number; oy: number; scale: number; px: number; dpr: number; left: number; top: number }
type Pt = { x: number; y: number }

class Layer {
  ctx: CanvasRenderingContext2D | null
  constructor(readonly canvas: HTMLCanvasElement) { this.ctx = canvas.getContext('2d') }
  /** The art keeps one stable pixel pattern; the whole sprite then glides on device pixels. */
  show(art: Art, ax: number, ay: number, x: number, y: number, v: View) {
    if (!this.ctx) return
    if (this.canvas.width !== art.w || this.canvas.height !== art.h) { this.canvas.width = art.w; this.canvas.height = art.h }
    art.put(this.ctx)
    this.canvas.style.width = art.w * v.px + 'px'
    this.canvas.style.height = art.h * v.px + 'px'
    const snap = (n: number, origin: number) => Math.round((n + origin) * v.dpr) / v.dpr - origin
    this.canvas.style.transform = `translate(${snap(x - ax * v.px, v.left)}px, ${snap(y - ay * v.px, v.top)}px)`
  }
  clear() {
    if (!this.ctx) return
    if (this.canvas.width > 0 && this.canvas.height > 0) {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
    }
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

export class LitRenderer {
  readonly face = new FaceRig()
  readonly tail = new Tail()
  balls: Ball[] = []
  headAt = { x: 0, y: 0 }
  private ground: Layer
  private hook: Layer
  private head: Layer
  private headBounds = { minX: -100, maxX: 100, bottomY: 100 }

  constructor(ground: HTMLCanvasElement, hook: HTMLCanvasElement, head: HTMLCanvasElement) {
    this.ground = new Layer(ground)
    this.hook = new Layer(hook)
    this.head = new Layer(head)
  }

  draw(r: RigFrame, e: Extras, v: View) {
    const tier = e.tier ?? selectSemaTier(128)
    const variant: SemaVariant = e.variant ?? 'full'
    const skin = tinted(SKINS[e.skin] ?? SKINS.blueberry!, !!r.f.tintHex)
    const M = deform(r.angle, r.stretch, r.pokeX, r.pokeY)
    const inv = invert(M)
    const unit = v.px / v.scale // bloub units per art pixel
    const amount = clamp((r.stretch - 1) / .24)
    const talk = r.speak > 0 ? (.5 + .5 * Math.sin(r.clock * 15) * Math.sin(r.clock * 6.3 + 1)) * r.speak * .3 : 0
    const key = r.dragging && amount > .12 ? (amount > .72 ? 'strain' : amount > .4 ? 'scared' : 'gasp') : r.reacting ? r.expr : e.face ?? r.expr
    this.face.step(key, r.dt, { x: Math.cos(r.angle), y: Math.sin(r.angle), amount }, r.pokeY, talk,
      Math.max(0, ...r.f.eyes.map(eye => eyeSize(numbers(eye.d)).hh / 100)))
    if (variant === 'face') {
      this.balls = []
      this.hook.clear()
      this.ground.clear()
      this.drawHead(r, e, v, skin, M, inv, unit, tier, variant)
      return
    }
    this.tail.push({ ...r.tail })
    this.drawTail(r, e, v, skin, M, inv, unit, tier)
    this.drawHead(r, e, v, skin, M, inv, unit, tier, variant)
    if (tier.showGround) {
      this.drawGround(r, v, M, e.dark)
    } else {
      this.ground.clear()
    }
  }

  private toScreen(r: RigFrame, M: Deform, v: View, x: number, y: number) {
    const p = apply(M, x, y)
    return { x: v.ox + (r.headX + p.x) * v.scale, y: v.oy + (r.headY + p.y) * v.scale }
  }

  /** Adds a crisp 1-art-pixel selective-color outline around a sprite using the skin's own ramp tones. */
  private addOutline(art: Art, tones: Int16Array, W: number, H: number, skin: Skin, alpha: number, dark: boolean) {
    if (alpha <= .02) return
    const darkFloor = dark && skin === SKINS.ink ? 1 : 0
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const idx = y * W + x
      if (tones[idx]! >= 0) continue
      let best = -1
      const check = (nx: number, ny: number) => {
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) return
        const t = tones[ny * W + nx]!
        if (t >= 0) {
          const score = t === SPEC ? 5 : t >= 100 ? 1 : t
          if (score > best) best = score
        }
      }
      check(x - 1, y); check(x + 1, y); check(x, y - 1); check(x, y + 1)
      if (best < 0 || !dissolve(x, y, alpha)) continue
      const rampIdx = best >= 4 ? 2 : best >= 2 ? 1 : darkFloor
      art.set(x, y, skin.ramp[rampIdx]!)
    }
  }

  private drawTail(r: RigFrame, e: Extras, v: View, skin: Skin, M: Deform, inv: Deform, unit: number, tier: SemaTier) {
    this.balls = this.tail.balls(e.flick, e.grab, tier.tailMinRadius)
    const root = this.balls[0]!
    const scaleX = Math.hypot(M.a, M.c)
    const scaleY = Math.hypot(M.b, M.d)
    let minAx = -6, maxAx = 6, minAy = -6, maxAy = 6
    for (const b of this.balls) {
      const p = apply(M, b.x - root.x, b.y - root.y)
      const rx = b.r * scaleX / unit
      const ry = b.r * scaleY / unit
      const px = p.x / unit
      const py = p.y / unit
      if (px - rx < minAx) minAx = px - rx
      if (px + rx > maxAx) maxAx = px + rx
      if (py - ry < minAy) minAy = py - ry
      if (py + ry > maxAy) maxAy = py + ry
    }
    const pad = 5
    const ax = Math.max(8, Math.ceil(-minAx) + pad)
    const ay = Math.max(8, Math.ceil(-minAy) + pad)
    const W = Math.max(18, ax + Math.ceil(maxAx) + pad)
    const H = Math.max(18, ay + Math.ceil(maxAy) + pad)
    const tones = new Int16Array(W * H).fill(-1)
    const C = { x: r.f.pose3d.offX * 100, y: r.f.pose3d.offY * 100 }
    if (r.tail.alpha > .02) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = (x + .5 - ax) * unit, dy = (y + .5 - ay) * unit
      const px = root.x + inv.a * dx + inv.c * dy, py = root.y + inv.b * dx + inv.d * dy
      const hit = tubeAt(this.balls, px, py)
      if (!hit) continue
      const n = bendNormal(inv, hit.n)
      // The head hangs above the dot and blocks its sky light: real contact, not a painted stripe.
      const to: V3 = [C.x - px, C.y - py, -hit.z]
      const far = Math.hypot(...to)
      const facing = dot(n, [to[0] / far, to[1] / far, to[2] / far])
      const ao = r.f.bodyAlpha * clamp(facing * 1.15 + .15) * Math.min(1, (112 / far) ** 2)
      tones[y * W + x] = tone(n, ao, hit.s < .45, false)
    }
    cleanup(tones, W, H, Math.min(2, tier.cleanupNeighbors), ay + 2)
    rimBand(tones, W, H)
    const art = new Art(W, H)
    tones.forEach((t, i) => { if (t >= 0 && dissolve(i % W, Math.floor(i / W), r.tail.alpha)) art.cells[i] = toneColor(skin, t) })
    if (tier.outlineWidth > 0) this.addOutline(art, tones, W, H, skin, r.tail.alpha, e.dark)
    const at = this.toScreen(r, M, v, root.x, root.y)
    this.hook.show(art, ax, ay, at.x, at.y, v)
  }

  private drawHead(r: RigFrame, e: Extras, v: View, skin: Skin, M: Deform, inv: Deform, unit: number, tier: SemaTier, variant: SemaVariant) {
    const f = r.f
    const halfSpan = Math.max(20, Math.min(68, Math.ceil(185 / unit)))
    const W = halfSpan * 2, H = halfSpan * 2, ax = halfSpan, ay = halfSpan
    const art = new Art(W, H)
    const pts = anchors(f.bodyPath)
    let cx = 0, cy = 0
    for (const p of pts) { cx += p.x / pts.length; cy += p.y / pts.length }
    if (pts.length > 0) {
      let minX = Infinity, maxX = -Infinity, bottomY = -Infinity
      for (const p of pts) {
        const dp = apply(M, p.x, p.y)
        const bx = r.headX + dp.x
        const by = r.headY + dp.y
        if (bx < minX) minX = bx
        if (bx > maxX) maxX = bx
        if (by > bottomY) bottomY = by
      }
      this.headBounds = { minX, maxX, bottomY }
    } else {
      const rx = 100 * Math.hypot(M.a, M.c)
      const ry = 100 * Math.hypot(M.b, M.d)
      this.headBounds = { minX: r.headX - rx, maxX: r.headX + rx, bottomY: r.headY + ry }
    }
    const local = (x: number, y: number) => {
      const dx = (x + .5 - ax) * unit, dy = (y + .5 - ay) * unit
      return { x: cx + inv.a * dx + inv.c * dy, y: cy + inv.b * dx + inv.d * dy }
    }
    const toArt = (x: number, y: number) => { const p = apply(M, x - cx, y - cy); return { x: ax + p.x / unit, y: ay + p.y / unit } }

    const arcs = (side: 'front' | 'back') => {
      for (const a of f.arcs) for (const part of a[side].split('M').slice(1)) {
        const n = numbers(part), line: Pt[] = []
        for (let i = 0; i + 1 < n.length; i += 2) line.push(toArt(n[i]!, n[i + 1]!))
        const cells = pixelLine(line), thick = Math.max(1, Math.round(a.width / unit))
        cells.forEach(([x, y], i) => {
          if (!dissolve(x, y, a.opacity)) return
          const color = [skin.ramp[2]!, skin.ramp[4]!, skin.rim][Math.min(2, Math.floor(i / cells.length * 3))]!
          for (let j = 0; j < thick; j++) for (let k = 0; k < thick; k++) art.set(x + j - (thick >> 1), y + k - (thick >> 1), color)
        })
      }
    }
    /** Dots are lit as small spheres by the same light. */
    const sphere = (ux: number, uy: number, ur: number, alpha: number, paint: Skin) => {
      // Whole pixel diameters on a matching center give clean discs with no stray pixel.
      const raw = toArt(ux, uy), size = Math.max(1, Math.round(ur * 2 / unit)), rad = size / 2
      const seat = (n: number) => size % 2 ? Math.floor(n) + .5 : Math.round(n)
      const c = { x: seat(raw.x), y: seat(raw.y) }
      for (let y = Math.floor(c.y - rad); y <= c.y + rad; y++) for (let x = Math.floor(c.x - rad); x <= c.x + rad; x++) {
        const nx = (x + .5 - c.x) / rad, ny = (y + .5 - c.y) / rad, q = 1 - nx * nx - ny * ny
        if (q <= 0 || !dissolve(x, y, alpha)) continue
        art.set(x, y, toneColor(paint, rad < 2 ? 3 : tone([nx, ny, Math.sqrt(q)], 0, rad > 3)))
      }
    }
    const drop = (d: BotFrame['dots'][number]) => {
      if (typeof Path2D === 'undefined' || !this.ground.ctx) return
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

    // Body: bloub's live outline, inflated into a volume so every pixel has a surface direction.
    const basis = headBasis(f.pose3d.yaw, f.pose3d.pitch, f.pose3d.roll)
    const STEPS = 128, radii = new Float32Array(STEPS)
    let mean = 0, least = Infinity
    if (pts.length > 2) {
      const polar = pts.map(p => ({ a: Math.atan2(p.y - cy, p.x - cx), r: Math.hypot(p.x - cx, p.y - cy) })).sort((p, q) => p.a - q.a)
      const first = polar[0]!, last = polar.at(-1)!, turn = Math.PI * 2
      const ring = [{ a: last.a - turn, r: last.r }, ...polar, { a: first.a + turn, r: first.r }]
      for (let i = 0, j = 0; i < STEPS; i++) {
        const a = -Math.PI + i / STEPS * turn
        while (j < ring.length - 2 && ring[j + 1]!.a < a) j++
        const p = ring[j]!, q = ring[j + 1]!
        const value = p.r + (q.r - p.r) * clamp((a - p.a) / (q.a - p.a || 1))
        radii[i] = value
        mean += value / STEPS
        least = Math.min(least, value)
      }
    }
    const radius = (x: number, y: number) => {
      const t = (Math.atan2(y, x) / (Math.PI * 2) + .5) * STEPS, i = Math.floor(t)
      const a = radii[i % STEPS]!, b = radii[(i + 1) % STEPS]!
      return a + (b - a) * (t - i)
    }
    const rho = (x: number, y: number) => (x * x + y * y) / (radius(x, y) ** 2 || 1)
    const depth = Math.min(mean, least * 1.25)
    const tones = new Int16Array(W * H).fill(-1), cheeks = new Uint8Array(W * H)
    const hasFace = f.eyes.some(eye => eye.alpha > .4)
    if (f.bodyAlpha > .02 && mean > 1) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const p = local(x, y), X = p.x - cx, Y = p.y - cy, q = rho(X, Y)
      if (q >= 1 || (f.notch && Math.hypot(p.x - f.notch.x, p.y - f.notch.y) < f.notch.r)) continue
      const z = Math.sqrt(1 - q), h = 1.5
      const slopeX = (rho(X + h, Y) - rho(X - h, Y)) / (2 * h), slopeY = (rho(X, Y + h) - rho(X, Y - h)) / (2 * h)
      const n = bendNormal(inv, [slopeX * depth / 2, slopeY * depth / 2, z])
      const i = y * W + x
      tones[i] = tone(n, smooth(.72, 1, n[1]) * .25 * r.tail.alpha, mean > 40, false)
      if (!hasFace) continue
      // Cheeks live on the head's sphere, so they turn, foreshorten and stretch with it.
      const R = radius(X, Y), d: V3 = [X / R, Y / R, z]
      if (dot(d, basis.f) <= 0) continue
      const a = dot(d, basis.right), b = dot(d, basis.down)
      for (const side of [-1, 1]) if (((a - side * .5) / .125) ** 2 + ((b - .3) / .075) ** 2 < this.face.blush.x - .04 && this.face.blush.x > .4) cheeks[i] = 1
    }
    cleanup(tones, W, H, tier.cleanupNeighbors)
    rimBand(tones, W, H)
    const body = new Uint8Array(W * H)
    tones.forEach((t, i) => {
      if (t < 0 || !dissolve(i % W, Math.floor(i / W), f.bodyAlpha)) return
      body[i] = 1
      art.cells[i] = cheeks[i] && t <= 5 ? skin.blush[t]! : toneColor(skin, t)
    })
    if (variant !== 'face' && tier.outlineWidth > 0) {
      this.addOutline(art, tones, W, H, skin, f.bodyAlpha, e.dark)
    }
    const onBody = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && body[y * W + x] === 1

    const headDiamArtPx = (mean * 2) / unit
    const faceStyle = resolveFaceStyle(headDiamArtPx, tier)
    if (hasFace) {
      if (faceStyle === 'micro' || faceStyle === 'compact') {
        this.drawTierFace(art, f, faceStyle, tier, ax, ay, unit, onBody, skin, e.lid)
      } else {
        const eyeLow = this.drawEyes(art, f, M, unit, toArt, onBody, skin, Math.max(e.lid, clamp(this.face.lids.x), smooth(.25, .85, this.face.arch.x)))
        this.drawMouth(art, basis, { x: f.pose3d.offX * 100, y: f.pose3d.offY * 100 }, radius, unit, toArt, onBody, skin, eyeLow)
      }
    }
    if (f.checkDraw > .01) this.drawCheck(art, f.checkDraw, unit, toArt, onBody)
    if (f.notif) sphere(f.notif.x, f.notif.y, f.notif.r, 1, { ...skin, ramp: ['#7c1f52', '#a72a5b', '#d93d63', '#f75f70', '#ff8d88', '#ffc0ad'], bounce: '#a72a5b', rim: '#ff8d88' })
    if (!f.dotsBehind) dots()
    arcs('front')
    this.headAt = this.toScreen(r, M, v, cx, cy)
    this.head.show(art, ax, ay, this.headAt.x, this.headAt.y, v)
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

  private drawTierFace(
    art: Art,
    f: BotFrame,
    faceStyle: Extract<SemaFaceStyle, 'micro' | 'compact'>,
    tier: SemaTier,
    ax: number,
    ay: number,
    unit: number,
    onBody: (x: number, y: number) => boolean,
    skin: Skin,
    lid: number,
  ) {
    const coreMood = resolveCoreMood(this.face.mood)
    const table = faceStyle === 'micro' ? MICRO_FACES : COMPACT_FACES
    const stamp = table[coreMood]
    const blinkEye = faceStyle === 'micro' ? MICRO_BLINK_EYE : COMPACT_BLINK_EYE

    // Detect engine blink (when both eyes flatten sharply below normal height)
    const eyeHeights = f.eyes.filter(e => e.alpha >= 0.4).map(e => eyeSize(numbers(e.d)).hh)
    const minEyeH = eyeHeights.length ? Math.min(...eyeHeights) : 20
    const isBlinking =
      lid > 0.55 ||
      (coreMood !== 'happy' && coreMood !== 'sleepy' && coreMood !== 'unimpressed' && coreMood !== 'angry' && minEyeH < 5.5)

    // Quantized look shift in art pixels so small eyes stay crisp and never shimmer
    const rawLookX = (f.pose3d.yaw / 28) * tier.maxLookPx + (this.face.dragX.x * 100) / unit
    const rawLookY = (-f.pose3d.pitch / 28) * tier.maxLookPx + (this.face.dragY.x * 100) / unit
    const lookX = clamp(Math.round(rawLookX), -tier.maxLookPx, tier.maxLookPx)
    const lookY = clamp(Math.round(rawLookY), -Math.max(1, Math.floor(tier.maxLookPx * 0.75)), Math.max(1, Math.floor(tier.maxLookPx * 0.75)))

    const fx = ax + lookX
    const fy = ay + lookY

    const palette: Record<string, string> = {
      E: skin.eye,
      G: skin.glint,
      I: skin.iris,
      M: skin.mouth,
      T: skin.tongue,
    }
    const mouthPalette: Record<string, string> = {
      M: skin.mouth,
      I: skin.inside,
      T: skin.tongue,
    }

    const stampOnBody = (rows: readonly string[], cx: number, cy: number, colors: Record<string, string>) => {
      const h = rows.length
      const w = rows[0]?.length ?? 0
      const x0 = Math.round(cx - w / 2)
      const y0 = Math.round(cy - h / 2)
      for (let j = 0; j < h; j++) {
        const row = rows[j]!
        for (let i = 0; i < row.length; i++) {
          const ch = row[i]!
          const color = colors[ch]
          if (color && onBody(x0 + i, y0 + j)) {
            art.set(x0 + i, y0 + j, color)
          }
        }
      }
    }

    const leftRows = isBlinking ? blinkEye : stamp.leftEye
    const rightRows = isBlinking ? blinkEye : stamp.rightEye

    stampOnBody(leftRows, fx - stamp.eyeHalfGap, fy + stamp.eyeOffsetY, palette)
    stampOnBody(rightRows, fx + stamp.eyeHalfGap, fy + stamp.eyeOffsetY, palette)
    stampOnBody(stamp.mouth, fx, fy + stamp.mouthOffsetY, mouthPalette)
  }

  private drawEyes(art: Art, f: BotFrame, M: Deform, unit: number, toArt: (x: number, y: number) => Pt,
    onBody: (x: number, y: number) => boolean, skin: Skin, lid: number): number {
    const happy = this.face.arch.x > .4
    const mood = this.face.mood
    const brow = BROWS[mood] ?? 0
    const sleepy = mood === 'sleepy'
    const narrow = ((NARROW[mood] ?? 0) > 0 || sleepy) && lid < .5
    const shown = f.eyes.filter(eye => eye.alpha >= .4)
    const midX = shown.length ? shown.reduce((sum, eye) => { const n = numbers(eye.matrix); return sum + toArt(n[4]!, n[5]!).x }, 0) / shown.length : 0
    let maxEyeLow = -Infinity
    for (const eye of f.eyes) {
      if (eye.alpha < .4) continue
      const { hw, hh } = eyeSize(numbers(eye.d))
      const [a, b, c, g, ex, ey] = numbers(eye.matrix) as [number, number, number, number, number, number]
      // Full eye to art transform. Only the center snaps, so eyes stay symmetric and never shimmer.
      const open = Math.max(.02, 1 - lid)
      let A = M.a * a + M.c * b, B = M.b * a + M.d * b, C = M.a * c + M.c * g, D = M.b * c + M.d * g
      // Angry and sad expressions use steep mirrored tilts that rasterize into jagged blobs on pixel grids.
      // Straighten angry eyes completely (the brow + top-inner lid cut carry the cross read cleanly) and soften sad tilt.
      const lean = Math.atan2(-C, D)
      const fix =
        mood === 'angry'
          ? -lean
          : mood === 'sad'
            ? -lean * 0.6
            : -lean * (1 - smooth(.27, .5, Math.abs(lean)))
      const fc = Math.cos(fix), fs = Math.sin(fix)
      ;[A, B, C, D] = [A * fc - B * fs, A * fs + B * fc, C * fc - D * fs, C * fs + D * fc]
      const det = A * D - B * C || 1e-6
      const raw = toArt(ex, ey)
      const x0 = Math.round(raw.x * 2) / 2, y0 = Math.round(raw.y * 2) / 2
      const rawHalf = Math.hypot(hw * B, hh * D) / unit * open
      // Sleepy eyes render as clean downward-curved resting lashes.
      if (sleepy && lid < .85) {
        const halfWide = Math.hypot(hw * A, hh * C) / unit
        const w = Math.max(2.6, halfWide * 1.15), bow = 2.0, slope = clamp(B / (A || 1e-6), -.4, .4)
        const line = Array.from({ length: 17 }, (_, i) => { const t = i / 8 - 1; return { x: x0 + t * w, y: y0 + t * w * slope + bow * (.5 - t * t) } })
        for (const [x, y] of pixelLine(line)) for (const row of [0, 1]) if (onBody(x, y + row)) {
          art.set(x, y + row, skin.eye)
          if (y + row > maxEyeLow) maxEyeLow = y + row
        }
        continue
      }
      // A narrowed mood keeps a small open eye; drawn as a lash it would read as asleep.
      const minHalf = mood === 'angry' ? 2.1 : 1.65
      const stretch = narrow && rawHalf < minHalf ? minHalf / Math.max(rawHalf, .05) : 1
      const half = rawHalf * stretch
      const halfWide = Math.hypot(hw * A, hh * C) / unit
      if (half < 1.45) {
        // Closed: one drawn lash, bowed up when happy and down when resting.
        const w = Math.max(2.4, halfWide * 1.15), bow = happy ? -2.6 : 1.6, slope = clamp(B / (A || 1e-6), -.6, .6)
        const line = Array.from({ length: 17 }, (_, i) => { const t = i / 8 - 1; return { x: x0 + t * w, y: y0 + t * w * slope + bow * (.5 - t * t) } })
        for (const [x, y] of pixelLine(line)) for (const row of happy ? [0, 1] : [0]) if (onBody(x, y + row)) {
          art.set(x, y + row, skin.eye)
          if (y + row > maxEyeLow) maxEyeLow = y + row
        }
        continue
      }
      const cells: [number, number][] = [], taken = new Set<number>()
      const key = (x: number, y: number) => y * art.w + x
      const spanX = Math.ceil(hw * Math.abs(A) / unit + hh * Math.abs(C) / unit) + 1
      const spanY = Math.ceil((hw * Math.abs(B) + hh * Math.abs(D)) * stretch / unit) + 1
      const rr = Math.min(hw, hh)
      for (let y = Math.floor(y0) - spanY; y <= y0 + spanY; y++) for (let x = Math.floor(x0) - spanX; x <= x0 + spanX; x++) {
        const dx = (x + .5 - x0) * unit, dy = (y + .5 - y0) * unit / (open * stretch)
        const lx = (D * dx - C * dy) / det, ly = (-B * dx + A * dy) / det
        const qx = Math.max(0, Math.abs(lx) - (hw - rr)), qy = Math.max(0, Math.abs(ly) - (hh - rr))
        if (qx * qx + qy * qy <= rr * rr && onBody(x, y)) { cells.push([x, y]); taken.add(key(x, y)) }
      }
      if (!cells.length) continue
      let top = Math.min(...cells.map(p => p[1])), low = Math.max(...cells.map(p => p[1]))
      let left = Math.min(...cells.map(p => p[0])), right = Math.max(...cells.map(p => p[0]))
      let tall = low - top + 1, wide = right - left + 1
      // Trim the four bounding corners if rasterization produced a harsh solid rectangle on a pill eye.
      if (wide >= 3 && tall >= 4 && cells.length === wide * tall) {
        const corners = new Set([key(left, top), key(right, top), key(left, low), key(right, low)])
        for (let i = cells.length - 1; i >= 0; i--) {
          const k = key(cells[i]![0], cells[i]![1])
          if (corners.has(k)) { taken.delete(k); cells.splice(i, 1) }
        }
        top = Math.min(...cells.map(p => p[1])); low = Math.max(...cells.map(p => p[1]))
        left = Math.min(...cells.map(p => p[0])); right = Math.max(...cells.map(p => p[0]))
        tall = low - top + 1; wide = right - left + 1
      }
      // For angry eyes, slice the upper-inner corner cleanly so the eye shape matches the slanted angry brow.
      const innerLeft = (left + right) / 2 > midX
      if (mood === 'angry' && wide >= 3 && tall >= 3) {
        const cutSpan = Math.max(1, right - left)
        for (let i = cells.length - 1; i >= 0; i--) {
          const [cxCell, cyCell] = cells[i]!
          const t = (cxCell - left) / cutSpan
          const innerness = innerLeft ? 1 - t : t
          if (cyCell === top && innerness > 0.55) {
            const k = key(cxCell, cyCell)
            taken.delete(k)
            cells.splice(i, 1)
          }
        }
        if (cells.length) {
          top = Math.min(...cells.map(p => p[1])); low = Math.max(...cells.map(p => p[1]))
          left = Math.min(...cells.map(p => p[0])); right = Math.max(...cells.map(p => p[0]))
          tall = low - top + 1; wide = right - left + 1
        }
      }
      if (low > maxEyeLow) maxEyeLow = low
      const inside = (x: number, y: number) => taken.has(key(x, y))
      for (const [x, y] of cells) art.set(x, y, skin.eye)
      if (brow !== 0) {
        // One slanted pixel line directly above the eye. Its inner end drops for cross and lifts for worried.
        const from = left - 1, to = right + 1, span = Math.max(1, to - from)
        const browBase = mood === 'angry' ? top - 1 : top - 2
        for (let x = from; x <= to; x++) {
          const t = (x - from) / span, innerness = innerLeft ? 1 - t : t
          const y = browBase + Math.round(brow * innerness * 1.6 - brow * .8)
          if (onBody(x, y) && !inside(x, y)) art.set(x, y, skin.eye)
        }
      } else if (mood === 'unimpressed' || (mood === 'suspicious' && tall <= 4)) {
        // Flat heavy lid line across the top of deadpan / narrowed suspicious eyes.
        for (let x = left - 1; x <= right + 1; x++) {
          const y = top - 1
          if (onBody(x, y) && !inside(x, y)) art.set(x, y, skin.eye)
        }
      }
      if (tall >= 4 && wide >= 3) {
        const glow = Math.max(1, Math.round(tall * .24))
        for (const [x, y] of cells) {
          if (y < low && y >= low - glow && inside(x - 1, y) && inside(x + 1, y)) art.set(x, y, skin.iris)
        }
        // Compact eyes (wide === 3, tall === 4..5): give the inner bottom center pixel a soft iris lift.
        if (wide === 3 && tall <= 5 && inside(left + 1, low - 1)) {
          art.set(left + 1, low - 1, skin.iris)
        }
      }
      if (tall < 3 || wide < 2) continue
      // The main glint faces the key light, so it stays upper left whichever way Sema looks.
      const size = tall >= 7 && wide >= 5 ? 2 : 1
      const glintY = tall >= 4 ? top + 1 : top
      const row = cells.filter(p => p[1] === glintY).map(p => p[0])
      let gx = (row.length ? Math.min(...row) : left) + (wide >= 4 && row.length >= 4 ? 1 : 0)
      if (!inside(gx, glintY) && row.length) gx = Math.min(...row)
      for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
        if (inside(gx + i, glintY + j)) art.set(gx + i, glintY + j, skin.glint)
      }
      const footY = tall >= 6 ? low - 2 : low - 1
      const foot = cells.filter(p => p[1] === footY).map(p => p[0])
      if (tall >= 5 && wide >= 4 && foot.length >= 2) {
        const fx = Math.max(...foot) - (foot.length >= 4 ? 1 : 0)
        if (inside(fx, footY) && (fx !== gx || footY !== glintY)) art.set(fx, footY, skin.glint)
      }
    }
    return maxEyeLow
  }

  private drawMouth(art: Art, b: ReturnType<typeof headBasis>, off: Pt, radius: (x: number, y: number) => number,
    unit: number, toArt: (x: number, y: number) => Pt, onBody: (x: number, y: number) => boolean, skin: Skin, eyeLow: number) {
    const m = this.face
    const w = clamp(m.width.x, .04, .5), open = Math.max(0, m.open.x)
    // One size for the whole mouth, so an uneven silhouette never warps the smile.
    const R = radius(b.f[0] * .93 + b.down[0] * .366, b.f[1] * .93 + b.down[1] * .366)
    // Preserve gentle smiles and frowns on chunkier grids so they curve by at least one art pixel instead of flattening.
    let effCurve = m.curve.x
    if (open < .05 && Math.abs(effCurve) >= .035 && R > 1) {
      const minRad = (unit * 1.25) / R
      if (Math.abs(effCurve) < minRad) effCurve = Math.sign(effCurve) * minRad
    }
    /** Wraps a mouth point around the head, then through the live squash and stretch. */
    const wrap = (u: number, t: number) => {
      const x = u + m.dragX.x, y = m.drop.x + t + m.dragY.x
      const cu = Math.cos(x) * Math.cos(y), su = Math.sin(x) * Math.cos(y), st = Math.sin(y)
      const on = (i: 0 | 1 | 2) => b.f[i] * cu + b.right[i] * su + b.down[i] * st
      const dx = on(0), dy = on(1)
      return { ...toArt(dx * R + off.x, dy * R + off.y), z: on(2) }
    }
    const N = 20
    const upper: ReturnType<typeof wrap>[] = [], lower: typeof upper = [], mid: typeof upper = []
    for (let i = 0; i <= N; i++) {
      const t = i / N * 2 - 1, dome = 1 - t * t
      const line = effCurve * (dome - .5) + m.skew.x * t
      const fat = open * Math.sqrt(Math.max(0, dome)), lift = effCurve > .03 ? .1 : .5
      upper.push(wrap(w * t, line - fat * lift))
      lower.push(wrap(w * t, line + fat * (1 - lift)))
      mid.push(wrap(w * t, line))
    }
    if (mid[N / 2]!.z < .12) return
    const minMouthY = Number.isFinite(eyeLow) ? eyeLow + 2 : -Infinity
    const gap = Math.hypot(lower[N / 2]!.x - upper[N / 2]!.x, lower[N / 2]!.y - upper[N / 2]!.y)
    if (gap < 2.2) {
      const pts = mid.filter(p => p.z > .08)
      if (!pts.length) return
      // For gentle closed smiles/frowns on chunky grids, draw a clean symmetric pixel arc so it never stair-steps into a lopsided notch.
      const spanPx = Math.hypot(pts.at(-1)!.x - pts[0]!.x, pts.at(-1)!.y - pts[0]!.y)
      if (Math.abs(effCurve) >= .035 && Math.abs(m.skew.x) < .018 && spanPx <= 6.5) {
        const centerPt = mid[N / 2]!
        const baseW = Math.max(4, Math.min(6, Math.round(spanPx) + 1))
        const xStart = Math.round(centerPt.x - baseW / 2)
        const baseY = Math.max(minMouthY, Math.round(centerPt.y))
        const liftDir = effCurve > 0 ? -1 : 1
        const cornerY = baseY + liftDir
        const safeShift = Math.max(0, minMouthY - Math.min(baseY, cornerY))
        const rowMid = baseY + safeShift
        const rowEnd = cornerY + safeShift
        for (let i = 0; i < baseW; i++) {
          const x = xStart + i
          const y = i === 0 || i === baseW - 1 ? rowEnd : rowMid
          if (onBody(x, y)) art.set(x, y, skin.mouth)
        }
        return
      }
      const lineCells = pixelLine(pts)
      const shiftY = lineCells.length ? Math.max(0, minMouthY - Math.min(...lineCells.map(p => p[1]))) : 0
      for (const [x, y] of lineCells) if (onBody(x, y + shiftY)) art.set(x, y + shiftY, skin.mouth)
      return
    }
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
    const add = (x: number, y: number) => { if (y >= minMouthY && onBody(x, y)) cells.set(y * art.w + x, [x, y]) }
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (hit(x + .5, y + .5)) add(x, y)
    const has = (x: number, y: number) => cells.has(y * art.w + x)
    const tx = (x0 + x1) / 2, deepest = Math.max(...ys)
    for (const [x, y] of cells.values()) {
      const edge = !has(x - 1, y) || !has(x + 1, y) || !has(x, y - 1) || !has(x, y + 1)
      const bite = !edge && m.teeth.x > .5
      const tongue = !edge && gap > 3.6 && ((x + .5 - tx) / ((x1 - x0) * .36)) ** 2 + ((y + .5 - deepest) / (gap * .6)) ** 2 < 1
      art.set(x, y, edge ? skin.mouth : bite ? '#fffaf0' : tongue ? skin.tongue : skin.inside)
    }
  }

  private drawGround(r: RigFrame, v: View, M: Deform, dark: boolean) {
    const unit = v.px / v.scale
    const scaleX = Math.hypot(M.a, M.c)
    const scaleY = Math.hypot(M.b, M.d)
    const hasTail = r.tail.alpha > .05 && this.balls.length > 0
    const hb = this.headBounds
    const headCx = (hb.minX + hb.maxX) * .5
    const headHalfW = Math.max(20, (hb.maxX - hb.minX) * .5)

    let tailMinX = Infinity, tailMaxX = -Infinity, tailBottomY = -Infinity
    if (hasTail) {
      for (const b of this.balls) {
        const p = apply(M, b.x, b.y)
        const bx = r.headX + p.x
        const by = r.headY + p.y
        const brx = b.r * scaleX
        const bry = b.r * scaleY
        if (bx - brx < tailMinX) tailMinX = bx - brx
        if (bx + brx > tailMaxX) tailMaxX = bx + brx
        if (by + bry > tailBottomY) tailBottomY = by + bry
      }
    }

    const tailCx = hasTail ? (tailMinX + tailMaxX) * .5 : headCx
    const shadowX = hasTail ? headCx * .45 + tailCx * .55 : headCx

    const combinedSpan = hasTail
      ? Math.max(hb.maxX, tailMaxX) - Math.min(hb.minX, tailMinX)
      : hb.maxX - hb.minX
    const footprintHalfW = Math.max(headHalfW * .76, combinedSpan * .4)
    const vis = clamp(r.tail.alpha + .35 * r.f.bodyAlpha)

    const lowY = hasTail ? Math.max(hb.bottomY, tailBottomY) : hb.bottomY
    const restGroundY = hasTail ? 300 : 120
    const ryEstimate = clamp(12.8 * vis / unit, 1.38, 1.58)
    // Account for the 1-art-px outline below lowY plus 1.5 art px above shadow center.
    const contactGap = Math.max(18, (Math.floor(ryEstimate) + 2.0) * unit)
    const baseShadowY = lowY + contactGap
    let shadowY = baseShadowY
    let lift = 0
    if (baseShadowY < restGroundY) {
      const gapAbove = restGroundY - baseShadowY
      lift = clamp(gapAbove / 110)
      shadowY = baseShadowY + Math.min(gapAbove * .2, 12)
    }

    const rx = Math.max(3, footprintHalfW * (1 - lift * .24) * vis / unit)
    const ry = clamp((12.8 - lift * 2.8) * vis / unit, 1.38, 1.58)

    // Odd height puts the middle row on dy = 0 so the rows above and below taper cleanly into a soft pixel oval.
    const halfW = Math.max(6, Math.ceil(rx) + 2)
    const halfH = Math.max(2, Math.ceil(ry) + 1)
    const W = halfW * 2
    const H = halfH * 2 + 1
    const cy = halfH + .5
    const art = new Art(W, H)
    const innerColor = dark ? '#0000004d' : '#1c1a2e26'
    const outerColor = dark ? '#00000024' : '#1c1a2e12'
    const innerRx = Math.max(1.5, rx * .7)
    const innerRy = Math.min(.92, ry * .58)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = x + .5 - halfW
      const dy = y + .5 - cy
      const qOuter = (dx / rx) ** 2 + (dy / ry) ** 2
      if (qOuter >= 1) continue
      const qInner = (dx / innerRx) ** 2 + (dy / innerRy) ** 2
      art.set(x, y, qInner < 1 ? innerColor : outerColor)
    }
    this.ground.show(art, halfW, cy, v.ox + shadowX * v.scale, v.oy + shadowY * v.scale, v)
  }
}
