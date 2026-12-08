import type { BotFrame } from '../bloub'
import { Art, cleanup, dissolve, pixelLine } from './art'
import {
  FaceRig,
  buildSafeBodyMask,
  placeAndStampFace,
  type FacePlacementResult,
} from './face'
import { apply, bendNormal, clamp, deform, dot, headBasis, invert, smooth, type Deform, type V3 } from './math'
import { SKINS, SPEC, rimBand, tinted, tone, toneColor, type Skin } from './shade'
import { Tail, tubeAt, type Ball, type TailPose } from './tail'
import {
  selectSemaTier,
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
  /** Quantized integer look offset in art pixels. */
  lookX?: number
  lookY?: number
  /** Subtle head tilt in art pixels (0 on smallest tiers or reduced motion). */
  headTiltX?: number
  headTiltY?: number
}

export interface HeadArtResult {
  art: Art
  body: Uint8Array
  safeBody: Uint8Array
  ax: number
  ay: number
  headAt: { x: number; y: number }
  face: FacePlacementResult | null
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
  lastFaceResult: FacePlacementResult | null = null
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

  /**
   * Render Sema's head and face directly to an offscreen Art grid without
   * writing to DOM canvases. Useful for pixel-grid invariant tests.
   */
  renderHeadArt(r: RigFrame, e: Extras, v: View): HeadArtResult {
    const tier = e.tier ?? selectSemaTier(128)
    const variant: SemaVariant = e.variant ?? 'full'
    const skin = tinted(SKINS[e.skin] ?? SKINS.blueberry!, !!r.f.tintHex)
    const M = deform(r.angle, r.stretch, r.pokeX, r.pokeY)
    const inv = invert(M)
    const unit = v.px / v.scale
    const amount = clamp((r.stretch - 1) / .24)
    const talk = r.speak > 0 ? (.5 + .5 * Math.sin(r.clock * 15) * Math.sin(r.clock * 6.3 + 1)) * r.speak * .3 : 0
    const key = r.dragging && amount > .12 ? (amount > .72 ? 'strain' : amount > .4 ? 'scared' : 'gasp') : r.reacting ? r.expr : e.face ?? r.expr
    this.face.step(key, r.dt, { x: Math.cos(r.angle), y: Math.sin(r.angle), amount }, r.pokeY, talk,
      Math.max(0, ...r.f.eyes.map(eye => eyeSize(numbers(eye.d)).hh / 100)))
    return this.buildHeadArt(r, e, v, skin, M, inv, unit, tier, variant)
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
    const res = this.buildHeadArt(r, e, v, skin, M, inv, unit, tier, variant)
    this.headAt = res.headAt
    this.lastFaceResult = res.face
    this.head.show(res.art, res.ax, res.ay, res.headAt.x, res.headAt.y, v)
  }

  private buildHeadArt(
    r: RigFrame,
    e: Extras,
    v: View,
    skin: Skin,
    M: Deform,
    inv: Deform,
    unit: number,
    tier: SemaTier,
    _variant: SemaVariant,
  ): HeadArtResult {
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
    // Keep the crisp 1-art-pixel selective-color outline in both full and face avatar modes.
    if (tier.outlineWidth > 0) {
      this.addOutline(art, tones, W, H, skin, f.bodyAlpha, e.dark)
    }
    const onBody = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && body[y * W + x] === 1
    const safeBody = buildSafeBodyMask(body, W, H)

    let faceResult: FacePlacementResult | null = null
    if (hasFace) {
      // Determine per-eye blink state (supports full blink, half-blink, and single-eye wink).
      const activeEyes = f.eyes.filter(eye => eye.alpha >= 0.4)
      const eyeH0 = activeEyes[0] ? eyeSize(numbers(activeEyes[0].d)).hh : 20
      const eyeH1 = activeEyes[1] ? eyeSize(numbers(activeEyes[1].d)).hh : eyeH0
      const lid = clamp(Math.max(e.lid, this.face.lids.x), 0, 1)
      const resolveBlink = (hh: number): 'open' | 'half' | 'closed' => {
        if (lid >= 0.65 || hh < 5.2) return 'closed'
        if (lid >= 0.28 || hh < 9.5) return 'half'
        return 'open'
      }
      // Moods with intentionally narrow/curved eyes should not trigger auto-blink from eye height.
      const mKey = this.face.mood
      const skipAutoBlink =
        mKey === 'happy' ||
        mKey === 'sleepy' ||
        mKey === 'unimpressed' ||
        mKey === 'angry' ||
        mKey === 'sad' ||
        mKey === 'suspicious'
      const leftBlink = skipAutoBlink
        ? (lid >= 0.65 ? 'closed' : lid >= 0.28 ? 'half' : 'open')
        : resolveBlink(eyeH0)
      const rightBlink = skipAutoBlink
        ? (lid >= 0.65 ? 'closed' : lid >= 0.28 ? 'half' : 'open')
        : resolveBlink(eyeH1)

      const fallbackLookX = clamp(
        Math.round((f.pose3d.yaw / 28) * tier.lookRangeX[1]),
        tier.lookRangeX[0],
        tier.lookRangeX[1],
      )
      const fallbackLookY = clamp(
        Math.round((-f.pose3d.pitch / 28) * Math.max(Math.abs(tier.lookRangeY[0]), Math.abs(tier.lookRangeY[1]))),
        tier.lookRangeY[0],
        tier.lookRangeY[1],
      )

      faceResult = placeAndStampFace({
        art,
        body,
        W,
        H,
        tier,
        mood: mKey,
        skin,
        lookX: e.lookX ?? fallbackLookX,
        lookY: e.lookY ?? fallbackLookY,
        leftBlink,
        rightBlink,
        talking: r.speak > 0.25 && Math.sin(r.clock * 15) > 0,
        stretch: r.stretch,
        pokeY: r.pokeY,
      })
    }

    if (f.checkDraw > .01) this.drawCheck(art, f.checkDraw, unit, toArt, onBody)
    if (f.notif) sphere(f.notif.x, f.notif.y, f.notif.r, 1, { ...skin, ramp: ['#7c1f52', '#a72a5b', '#d93d63', '#f75f70', '#ff8d88', '#ffc0ad'], bounce: '#a72a5b', rim: '#ff8d88' })
    if (!f.dotsBehind) dots()
    arcs('front')

    const baseHeadAt = this.toScreen(r, M, v, cx, cy)
    const tiltX = (e.headTiltX ?? 0) * v.px
    const tiltY = (e.headTiltY ?? 0) * v.px
    const headAt = { x: baseHeadAt.x + tiltX, y: baseHeadAt.y + tiltY }

    return { art, body, safeBody, ax, ay, headAt, face: faceResult }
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
