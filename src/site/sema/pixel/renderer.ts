import type { BotFrame } from '../bloub'
import { Art, cleanup, dissolve, pixelLine } from './art'
import { FaceRig } from './face'
import { apply, bendNormal, clamp, deform, dot, headBasis, invert, smooth, type Deform, type V3 } from './math'
import { SKINS, SPEC, tinted, tone, toneColor, type Skin } from './shade'
import { Tail, tubeAt, type Ball, type TailPose } from './tail'

/** What the build's read only hook reports after every tick of the untouched original rig. */
export interface RigFrame {
  f: BotFrame; clock: number; dt: number
  headX: number; headY: number; angle: number; stretch: number; pokeX: number; pokeY: number
  expr: string; dragging: boolean; reacting: boolean; speak: number
  tail: TailPose & { alpha: number }
}
export interface Extras { skin: string; face: string | null; lid: number; flick: number; grab: { x: number; y: number }; dark: boolean; faceOnly?: boolean }
export interface View { ox: number; oy: number; scale: number; px: number; dpr: number; left: number; top: number }
type Pt = { x: number; y: number }

class Layer {
  ctx: CanvasRenderingContext2D | null
  constructor(readonly canvas: HTMLCanvasElement) { this.ctx = canvas.getContext('2d') }
  /** The art keeps one stable pixel pattern; the whole sprite then glides on device pixels. */
  show(art: Art, ax: number, ay: number, x: number, y: number, v: View) {
    if (!this.ctx) return
    const dpr = Math.max(1, v.dpr || 1)
    const cellDevicePx = Math.max(1, Math.round(v.px * dpr))
    const backingW = art.w * cellDevicePx
    const backingH = art.h * cellDevicePx
    if (this.canvas.width !== backingW || this.canvas.height !== backingH) {
      this.canvas.width = backingW
      this.canvas.height = backingH
    }
    art.put(this.ctx, cellDevicePx)
    const cssPx = cellDevicePx / dpr
    this.canvas.style.width = art.w * cssPx + 'px'
    this.canvas.style.height = art.h * cssPx + 'px'
    const snap = (n: number, origin: number) => Math.round((n + origin) * dpr) / dpr - origin
    this.canvas.style.transform = `translate(${snap(x - ax * cssPx, v.left)}px, ${snap(y - ay * cssPx, v.top)}px)`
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
    const skin = tinted(SKINS[e.skin] ?? SKINS.blueberry!, !!r.f.tintHex)
    const M = deform(r.angle, r.stretch, r.pokeX, r.pokeY)
    const inv = invert(M)
    const unit = v.px / v.scale // bloub units per art pixel
    const amount = clamp((r.stretch - 1) / .24)
    const talk = r.speak > 0 ? (.5 + .5 * Math.sin(r.clock * 15) * Math.sin(r.clock * 6.3 + 1)) * r.speak * .3 : 0
    const key = r.dragging && amount > .12 ? (amount > .72 ? 'strain' : amount > .4 ? 'scared' : 'gasp') : r.reacting ? r.expr : e.face ?? r.expr
    this.face.step(key, r.dt, { x: Math.cos(r.angle), y: Math.sin(r.angle), amount }, r.pokeY, talk,
      Math.max(0, ...r.f.eyes.map(eye => eyeSize(numbers(eye.d)).hh / 100)))
    if (!e.faceOnly) {
      this.tail.push({ ...r.tail })
      this.drawTail(r, e, v, skin, M, inv, unit)
    }
    this.drawHead(r, e, v, skin, M, inv, unit)
    if (!e.faceOnly) {
      this.drawGround(r, v, M, e.dark)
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

  private drawTail(r: RigFrame, e: Extras, v: View, skin: Skin, M: Deform, inv: Deform, unit: number) {
    this.balls = this.tail.balls(e.flick, e.grab)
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
      tones[y * W + x] = tone(n, ao, hit.s < .45)
    }
    cleanup(tones, W, H, 2, ay + 2)
    const art = new Art(W, H)
    tones.forEach((t, i) => { if (t >= 0 && dissolve(i % W, Math.floor(i / W), r.tail.alpha)) art.cells[i] = toneColor(skin, t) })
    this.addOutline(art, tones, W, H, skin, r.tail.alpha, e.dark)
    const tailGapShift = unit > 11 ? Math.max(0, 2 * unit - 26) : 0
    const at = this.toScreen(r, M, v, root.x, root.y + tailGapShift)
    this.hook.show(art, ax, ay, at.x, at.y, v)
  }

  private drawHead(r: RigFrame, e: Extras, v: View, skin: Skin, M: Deform, inv: Deform, unit: number) {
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
      tones[i] = tone(n, smooth(.72, 1, n[1]) * .25 * r.tail.alpha, mean > 40)
      if (!hasFace) continue
      // Cheeks live on the head's sphere, so they turn, foreshorten and stretch with it.
      const R = radius(X, Y), d: V3 = [X / R, Y / R, z]
      if (dot(d, basis.f) <= 0) continue
      const a = dot(d, basis.right), b = dot(d, basis.down)
      for (const side of [-1, 1]) if (((a - side * .5) / .125) ** 2 + ((b - .3) / .075) ** 2 < this.face.blush.x - .04 && this.face.blush.x > .4) cheeks[i] = 1
    }
    cleanup(tones, W, H)
    const body = new Uint8Array(W * H)
    tones.forEach((t, i) => {
      if (t < 0 || !dissolve(i % W, Math.floor(i / W), f.bodyAlpha)) return
      body[i] = 1
      art.cells[i] = cheeks[i] && t <= 5 ? skin.blush[t]! : toneColor(skin, t)
    })
    this.addOutline(art, tones, W, H, skin, f.bodyAlpha, e.dark)
    const onBody = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && body[y * W + x] === 1

    if (hasFace) {
      const lid = Math.max(e.lid, clamp(this.face.lids.x), smooth(.25, .85, this.face.arch.x))
      if (r.dragging || r.stretch > 1.005) {
        this.drawStretchedFace(art, r, f, basis, radius, unit, toArt, onBody, skin, lid)
      } else {
        const eyeLow = this.drawEyes(art, r, f, unit, ax, ay, toArt, onBody, skin, lid)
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

  private drawEyes(art: Art, r: RigFrame, f: BotFrame, unit: number, ax: number, ay: number, toArt: (x: number, y: number) => Pt,
    onBody: (x: number, y: number) => boolean, skin: Skin, lid: number): number {
    const happy = this.face.arch.x > .4
    const headArtDiameter = 200 / unit
    const protectEdge = headArtDiameter >= 18
    // Keep eyes crisp and un-sheared during elastic stretch: position follows the stretched body via toArt(),
    // while eye shape takes only gentle axis-aligned poke and damped stretch scaling.
    const stretchExcess = Math.max(0, r.stretch - 1)
    const pullCos = Math.abs(Math.cos(r.angle))
    const pullSin = Math.abs(Math.sin(r.angle))
    const eyeScaleX = clamp(r.pokeX * (1 + stretchExcess * (0.28 * pullCos - 0.12 * pullSin)), 0.85, 1.18)
    const eyeScaleY = clamp(r.pokeY * (1 + stretchExcess * (0.28 * pullSin - 0.12 * pullCos)), 0.85, 1.18)
    const seat = (n: number, dim: number) => (dim % 2 ? Math.floor(n) + .5 : Math.round(n))
    let maxEyeLow = -Infinity
    for (const eye of f.eyes) {
      if (eye.alpha < .4) continue
      const { hw: baseHw, hh: baseHh } = eyeSize(numbers(eye.d))
      const [a, b, c, g, ex, ey] = numbers(eye.matrix) as [number, number, number, number, number, number]
      const open = Math.max(.02, 1 - lid)
      let A = eyeScaleX * a, B = eyeScaleY * b, C = eyeScaleX * c, D = eyeScaleY * g
      // A few degrees of lean only makes a ragged edge, so small leans stand upright and real ones keep their angle.
      const lean = Math.atan2(-C, D), fix = -lean * (1 - smooth(.27, .5, Math.abs(lean)))
      const fc = Math.cos(fix), fs = Math.sin(fix)
      ;[A, B, C, D] = [A * fc - B * fs, A * fs + B * fc, C * fc - D * fs, C * fs + D * fc]
      const det = A * D - B * C || 1e-6
      const raw = toArt(ex, ey)
      const rawHalf = Math.hypot(baseHw * B, baseHh * D) / unit * open
      const rawHalfWide = Math.hypot(baseHw * A, baseHh * C) / unit
      const closing = lid > .55 || open < .45
      if (closing && rawHalf < 1.45 || (!closing && rawHalf < .85 && baseHh < 12)) {
        // Closed: one drawn lash, bowed up when happy and down when resting.
        const x0 = Math.round(raw.x), y0 = Math.round(raw.y)
        const w = Math.max(2.4, rawHalfWide * 1.15), bow = happy ? -2.6 : 1.6, slope = clamp(B / (A || 1e-6), -.6, .6)
        const line = Array.from({ length: 17 }, (_, i) => { const t = i / 8 - 1; return { x: x0 + t * w, y: y0 + t * w * slope + bow * (.5 - t * t) } })
        for (const [x, y] of pixelLine(line)) for (const row of happy ? [0, 1] : [0]) if (onBody(x, y + row)) {
          art.set(x, y + row, skin.eye)
          if (y + row > maxEyeLow) maxEyeLow = y + row
        }
        continue
      }
      // Keep open squinting/angry/small eyes solid on the pixel grid instead of collapsing into 1px speckles.
      const minHalfPx = closing ? 0 : 1.15
      const hhScale = rawHalf > 0 && rawHalf < minHalfPx ? minHalfPx / rawHalf : 1
      const hwScale = rawHalfWide > 0 && rawHalfWide < .95 ? .95 / rawHalfWide : 1
      const hw = baseHw * hwScale
      const hh = baseHh * hhScale
      const half = rawHalf * hhScale
      const halfWide = rawHalfWide * hwScale
      const targetW = Math.max(2, Math.round(halfWide * 2))
      const targetH = Math.max(2, Math.round(half * 2))
      let x0 = seat(raw.x, targetW), y0 = seat(raw.y, targetH)
      const key = (x: number, y: number) => y * art.w + x
      const spanX = Math.ceil(hw * Math.abs(A) / unit + hh * Math.abs(C) / unit) + 1
      const spanY = Math.ceil((hw * Math.abs(B) + hh * Math.abs(D)) / unit) + 1
      const rr = Math.min(hw, hh)
      const rasterize = (cx0: number, cy0: number) => {
        const out: [number, number][] = []
        const set = new Set<number>()
        let touchesEdge = false
        for (let y = Math.floor(cy0) - spanY; y <= cy0 + spanY; y++) for (let x = Math.floor(cx0) - spanX; x <= cx0 + spanX; x++) {
          const dx = (x + .5 - cx0) * unit, dy = (y + .5 - cy0) * unit / open
          const lx = (D * dx - C * dy) / det, ly = (-B * dx + A * dy) / det
          const qx = Math.max(0, Math.abs(lx) - (hw - rr)), qy = Math.max(0, Math.abs(ly) - (hh - rr))
          if (qx * qx + qy * qy <= rr * rr && onBody(x, y)) {
            out.push([x, y])
            set.add(key(x, y))
            if (protectEdge && (!onBody(x - 1, y) || !onBody(x + 1, y) || !onBody(x, y - 1) || !onBody(x, y + 1))) {
              touchesEdge = true
            }
          }
        }
        return { out, set, touchesEdge }
      }
      let { out: cells, set: taken, touchesEdge } = rasterize(x0, y0)
      if (protectEdge && touchesEdge && cells.length > 0) {
        const stepX = x0 > ax + 1 ? -1 : x0 < ax - 1 ? 1 : 0
        const stepY = y0 > ay + 1 ? -1 : y0 < ay - 1 ? 1 : 0
        for (let tries = 0; tries < 2 && touchesEdge && (stepX || stepY); tries++) {
          const cand = rasterize(x0 + stepX, y0 + stepY)
          if (cand.out.length >= cells.length) {
            x0 += stepX
            y0 += stepY
            cells = cand.out
            taken = cand.set
            touchesEdge = cand.touchesEdge
          } else {
            break
          }
        }
      }
      if (!cells.length) continue
      let top = Math.min(...cells.map(p => p[1])), low = Math.max(...cells.map(p => p[1]))
      let left = Math.min(...cells.map(p => p[0])), right = Math.max(...cells.map(p => p[0]))
      let tall = low - top + 1, wide = right - left + 1
      // Trim the four bounding corners if rasterization produced a harsh solid rectangle on a pill eye.
      // Skip 3x4 so compact eyes stay pill-shaped instead of collapsing into a '+' cross.
      if (((wide >= 4 && tall >= 4) || (wide === 3 && tall >= 5)) && cells.length === wide * tall) {
        const corners = new Set([key(left, top), key(right, top), key(left, low), key(right, low)])
        for (let i = cells.length - 1; i >= 0; i--) {
          const k = key(cells[i]![0], cells[i]![1])
          if (corners.has(k)) { taken.delete(k); cells.splice(i, 1) }
        }
        top = Math.min(...cells.map(p => p[1])); low = Math.max(...cells.map(p => p[1]))
        left = Math.min(...cells.map(p => p[0])); right = Math.max(...cells.map(p => p[0]))
        tall = low - top + 1; wide = right - left + 1
      }
      if (low > maxEyeLow) maxEyeLow = low
      const inside = (x: number, y: number) => taken.has(key(x, y))
      for (const [x, y] of cells) art.set(x, y, skin.eye)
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
      if (wide === 3 && tall <= 4 && inside(left + 1, glintY)) gx = left + 1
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

  /**
   * Renders a unified stretched face whose eyes match in shape and size and whose
   * entire eye+mouth layout stays inside the head with at least 2 art pixels of
   * body color between every face pixel and the outline.
   */
  private drawStretchedFace(
    art: Art,
    r: RigFrame,
    f: BotFrame,
    b: ReturnType<typeof headBasis>,
    radius: (x: number, y: number) => number,
    unit: number,
    toArt: (x: number, y: number) => Pt,
    onBody: (x: number, y: number) => boolean,
    skin: Skin,
    lid: number,
  ) {
    const W = art.w, H = art.h
    const safe = new Uint8Array(W * H)
    let safeCount = 0, safeSumX = 0, safeSumY = 0
    let safeMinX = W, safeMaxX = -1, safeMinY = H, safeMaxY = -1
    for (let y = 2; y < H - 2; y++) {
      for (let x = 2; x < W - 2; x++) {
        let ok = true
        for (let dy = -2; dy <= 2 && ok; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            if (!onBody(x + dx, y + dy)) { ok = false; break }
          }
        }
        if (ok) {
          safe[y * W + x] = 1
          safeCount++
          safeSumX += x
          safeSumY += y
          if (x < safeMinX) safeMinX = x
          if (x > safeMaxX) safeMaxX = x
          if (y < safeMinY) safeMinY = y
          if (y > safeMaxY) safeMaxY = y
        }
      }
    }
    if (safeCount === 0) return
    const isSafe = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && safe[y * W + x] === 1
    const safeCx = safeSumX / safeCount
    const safeCy = safeSumY / safeCount
    const safeW = safeMaxX - safeMinX + 1
    const safeH = safeMaxY - safeMinY + 1

    const visEyes = f.eyes.filter(eye => eye.alpha >= .4)
    if (visEyes.length === 0) return

    const headArtDiameter = 200 / unit
    const stretchExcess = Math.max(0, r.stretch - 1)
    const pullCos = Math.abs(Math.cos(r.angle))
    const pullSin = Math.abs(Math.sin(r.angle))
    const eyeScaleX = clamp(r.pokeX * (1 + stretchExcess * (0.22 * pullCos - 0.1 * pullSin)), 0.88, 1.14)
    const eyeScaleY = clamp(r.pokeY * (1 + stretchExcess * (0.22 * pullSin - 0.1 * pullCos)), 0.88, 1.14)
    const open = Math.max(.02, 1 - lid)
    const closing = lid > .55 || open < .45
    const happy = this.face.arch.x > .4

    let sumHalfW = 0, sumHalfH = 0, sumX = 0, sumY = 0
    const rawPts: Pt[] = []
    for (const eye of visEyes) {
      const { hw: baseHw, hh: baseHh } = eyeSize(numbers(eye.d))
      const [a, b0, c, g, ex, ey] = numbers(eye.matrix) as [number, number, number, number, number, number]
      const A = eyeScaleX * a, B = eyeScaleY * b0, C = eyeScaleX * c, D = eyeScaleY * g
      sumHalfW += Math.hypot(baseHw * A, baseHh * C) / unit
      sumHalfH += Math.hypot(baseHw * B, baseHh * D) / unit * open
      const pt = toArt(ex, ey)
      rawPts.push(pt)
      sumX += pt.x
      sumY += pt.y
    }
    const nEyes = visEyes.length
    const avgHalfW = sumHalfW / nEyes
    const avgHalfH = sumHalfH / nEyes
    const rawMidX = sumX / nEyes
    const rawMidY = sumY / nEyes

    const isClosed = closing && avgHalfH < 1.35
    const maxEyeW = Math.max(2, Math.round(headArtDiameter * 0.22))
    const maxEyeH = Math.max(2, Math.round(headArtDiameter * 0.24))
    let eyeW = isClosed
      ? clamp(Math.round(avgHalfW * 2.1), 2, Math.max(2, Math.floor(safeW / 3)))
      : clamp(Math.round(Math.max(.95, avgHalfW) * 2), 2, maxEyeW)
    let eyeH = isClosed
      ? (happy ? 2 : 1)
      : clamp(Math.round(Math.max(1.05, avgHalfH) * 2), 2, maxEyeH)

    const rawSep = rawPts.length >= 2 ? Math.abs(rawPts[1]!.x - rawPts[0]!.x) : eyeW * 2
    let sep = Math.max(eyeW + 1, Math.round(rawSep))

    // Mouth sizing from FaceRig, capped to stay cute and proportional to the eyes.
    const m = this.face
    const R = radius(b.f[0] * .93 + b.down[0] * .366, b.f[1] * .93 + b.down[1] * .366)
    let effCurve = m.curve.x
    const mOpen = Math.max(0, m.open.x)
    if (mOpen < .05 && Math.abs(effCurve) >= .035 && R > 1) {
      const minRad = (unit * 1.25) / R
      if (Math.abs(effCurve) < minRad) effCurve = Math.sign(effCurve) * minRad
    }
    const desiredMouthW = clamp(Math.round(clamp(m.width.x, .04, .32) * R * 2 / unit), 3, Math.max(3, Math.round(sep * 0.95)))
    const openGapPx = mOpen * R * 1.35 / unit
    let openMouth = openGapPx >= 2.2
    let mouthW = desiredMouthW
    let mouthH = openMouth
      ? clamp(Math.round(openGapPx), 3, Math.max(3, Math.round(headArtDiameter * 0.16)))
      : (Math.abs(effCurve) >= .035 && mouthW >= 3 ? 2 : 1)
    let eyeGap = headArtDiameter >= 22 ? 2 : 1

    // Gentle lean toward the stretch direction, bounded inside the safe interior.
    const desiredCx = safeCx + clamp(rawMidX - safeCx, -safeW * 0.22, safeW * 0.22)
    const desiredEyeCy = safeCy + clamp(rawMidY - safeCy, -safeH * 0.26, safeH * 0.12)

    const buildEyeMask = (w: number, h: number, closed: boolean): [number, number][] => {
      const cells: [number, number][] = []
      if (closed) {
        if (happy && h >= 2 && w >= 3) {
          for (let ix = 0; ix < w; ix++) {
            const iy = ix === 0 || ix === w - 1 ? 1 : 0
            cells.push([ix, iy])
          }
        } else {
          for (let ix = 0; ix < w; ix++) cells.push([ix, 0])
        }
        return cells
      }
      if (w >= 7 && h >= 7) {
        const hw = w / 2, hh = h / 2, rr = Math.min(hw, hh)
        for (let iy = 0; iy < h; iy++) for (let ix = 0; ix < w; ix++) {
          const qx = Math.max(0, Math.abs(ix + .5 - hw) - (hw - rr))
          const qy = Math.max(0, Math.abs(iy + .5 - hh) - (hh - rr))
          if (qx * qx + qy * qy <= rr * rr + 1e-6) cells.push([ix, iy])
        }
        return cells
      }
      const trimCorners = (w >= 4 && h >= 4) || (w === 3 && h >= 5) || (h === 3 && w >= 5)
      for (let iy = 0; iy < h; iy++) for (let ix = 0; ix < w; ix++) {
        if (trimCorners && (ix === 0 || ix === w - 1) && (iy === 0 || iy === h - 1)) continue
        cells.push([ix, iy])
      }
      return cells
    }

    const buildMouthCells = (mw: number, mh: number, isOpen: boolean): [number, number, string][] => {
      const cells: [number, number, string][] = []
      if (mw <= 0 || mh <= 0) return cells
      if (!isOpen || mh <= 2) {
        if (mh >= 2 && Math.abs(effCurve) >= .035 && mw >= 3) {
          const endY = effCurve > 0 ? 0 : 1
          const midY = effCurve > 0 ? 1 : 0
          for (let ix = 0; ix < mw; ix++) {
            cells.push([ix, ix === 0 || ix === mw - 1 ? endY : midY, skin.mouth])
          }
        } else {
          for (let ix = 0; ix < mw; ix++) cells.push([ix, 0, skin.mouth])
        }
        return cells
      }
      const set = new Set<number>()
      const raw: [number, number][] = []
      const trimCorners = mw >= 4 && mh >= 3
      for (let iy = 0; iy < mh; iy++) for (let ix = 0; ix < mw; ix++) {
        if (trimCorners && (ix === 0 || ix === mw - 1) && (iy === 0 || iy === mh - 1)) continue
        raw.push([ix, iy])
        set.add(iy * mw + ix)
      }
      const has = (x: number, y: number) => x >= 0 && y >= 0 && x < mw && y < mh && set.has(y * mw + x)
      for (const [ix, iy] of raw) {
        const edge = !has(ix - 1, iy) || !has(ix + 1, iy) || !has(ix, iy - 1) || !has(ix, iy + 1)
        const tongue = !edge && mh >= 4 && iy === mh - 2 && ix > 0 && ix < mw - 1
        cells.push([ix, iy, edge ? skin.mouth : tongue ? skin.tongue : skin.inside])
      }
      return cells
    }

    const tryPlace = (
      ew: number,
      eh: number,
      s: number,
      gap: number,
      mw: number,
      mh: number,
      isOpen: boolean,
    ) => {
      const eyeMask = buildEyeMask(ew, eh, isClosed)
      const mouthCells = buildMouthCells(mw, mh, isOpen)
      const eyesSpanW = s + ew
      const layoutW = Math.max(eyesSpanW, mw)
      const eyeLeftOff = Math.floor((layoutW - eyesSpanW) / 2)
      const mouthLeftOff = Math.round((layoutW - mw) / 2)
      const mouthTopOff = eh + gap
      const layoutH = mouthCells.length > 0 ? mouthTopOff + mh : eh

      if (layoutW > safeW || layoutH > safeH) return null

      const allPts: [number, number][] = []
      for (const [ix, iy] of eyeMask) {
        allPts.push([eyeLeftOff + ix, iy])
        allPts.push([eyeLeftOff + s + ix, iy])
      }
      for (const [ix, iy] of mouthCells) {
        allPts.push([mouthLeftOff + ix, mouthTopOff + iy])
      }

      const wantX = Math.round(desiredCx - layoutW / 2)
      const wantY = Math.round(desiredEyeCy - eh / 2)
      const fitsAt = (ox: number, oy: number) => {
        for (let i = 0; i < allPts.length; i++) {
          if (!isSafe(ox + allPts[i]![0], oy + allPts[i]![1])) return false
        }
        return true
      }

      if (fitsAt(wantX, wantY)) {
        return { ox: wantX, oy: wantY, eyeLeftOff, mouthLeftOff, mouthTopOff, eyeMask, mouthCells, ew, eh, s }
      }

      let bestX = 0, bestY = 0, bestScore = Infinity
      const minOx = safeMinX, maxOx = safeMaxX - layoutW + 1
      const minOy = safeMinY, maxOy = safeMaxY - layoutH + 1
      for (let oy = minOy; oy <= maxOy; oy++) {
        for (let ox = minOx; ox <= maxOx; ox++) {
          if (!fitsAt(ox, oy)) continue
          const dWant = (ox - wantX) ** 2 + (oy - wantY) ** 2
          const dCenter = ((ox + layoutW / 2) - safeCx) ** 2 + ((oy + layoutH / 2) - safeCy) ** 2
          const score = dWant + dCenter * 0.001
          if (score < bestScore) {
            bestScore = score
            bestX = ox
            bestY = oy
          }
        }
      }
      if (!Number.isFinite(bestScore)) return null
      return { ox: bestX, oy: bestY, eyeLeftOff, mouthLeftOff, mouthTopOff, eyeMask, mouthCells, ew, eh, s }
    }

    let placed = tryPlace(eyeW, eyeH, sep, eyeGap, mouthW, mouthH, openMouth)
    for (let step = 0; !placed && step < 24; step++) {
      if (openMouth && mouthH > 2) {
        mouthH -= 1
        if (mouthH <= 2) openMouth = false
      } else if (mouthH > 1) {
        mouthH = 1
      } else if (eyeGap > 1) {
        eyeGap = 1
      } else if (mouthW > 3) {
        mouthW -= 1
      } else if (sep > eyeW + 1) {
        sep -= 1
      } else if (eyeH > 2) {
        eyeH -= 1
      } else if (eyeW > 2) {
        eyeW -= 1
        sep = Math.min(sep, eyeW + 1)
      } else if (mouthW > 2) {
        mouthW -= 1
      } else if (eyeH > 1) {
        eyeH = 1
      } else if (eyeW > 1) {
        eyeW = 1
        sep = Math.max(2, Math.min(sep, 2))
      } else {
        break
      }
      placed = tryPlace(eyeW, eyeH, sep, eyeGap, mouthW, mouthH, openMouth)
    }
    if (!placed) {
      // Extreme tiny fallback: place just the two matching eyes inside safe interior.
      placed = tryPlace(Math.min(eyeW, 2), 1, Math.min(sep, 3), 0, 0, 0, false)
        ?? tryPlace(1, 1, 2, 0, 0, 0, false)
    }
    if (!placed) return

    const { ox, oy, eyeLeftOff, mouthLeftOff, mouthTopOff, eyeMask, mouthCells, ew, eh, s } = placed
    const paintEye = (ex0: number, ey0: number) => {
      const taken = new Set<number>()
      for (const [ix, iy] of eyeMask) {
        art.set(ex0 + ix, ey0 + iy, skin.eye)
        taken.add(iy * ew + ix)
      }
      if (isClosed) return
      const has = (ix: number, iy: number) => ix >= 0 && iy >= 0 && ix < ew && iy < eh && taken.has(iy * ew + ix)
      if (eh >= 4 && ew >= 3) {
        const glow = Math.max(1, Math.round(eh * .24))
        for (const [ix, iy] of eyeMask) {
          if (iy < eh - 1 && iy >= eh - 1 - glow && has(ix - 1, iy) && has(ix + 1, iy)) {
            art.set(ex0 + ix, ey0 + iy, skin.iris)
          }
        }
        if (ew === 3 && eh <= 5 && has(1, eh - 2)) {
          art.set(ex0 + 1, ey0 + eh - 2, skin.iris)
        }
      }
      if (eh < 3 || ew < 2) return
      const glintSize = eh >= 7 && ew >= 5 ? 2 : 1
      const glintY = eh >= 4 ? 1 : 0
      const rowXs = eyeMask.filter(([, iy]) => iy === glintY).map(([ix]) => ix)
      let gx = (rowXs.length ? Math.min(...rowXs) : 0) + (ew >= 4 && rowXs.length >= 4 ? 1 : 0)
      if (ew === 3 && eh <= 4 && has(1, glintY)) gx = 1
      if (!has(gx, glintY) && rowXs.length) gx = Math.min(...rowXs)
      for (let j = 0; j < glintSize; j++) for (let i = 0; i < glintSize; i++) {
        if (has(gx + i, glintY + j)) art.set(ex0 + gx + i, ey0 + glintY + j, skin.glint)
      }
      const footY = eh >= 6 ? eh - 3 : eh - 2
      const footXs = eyeMask.filter(([, iy]) => iy === footY).map(([ix]) => ix)
      if (eh >= 5 && ew >= 4 && footXs.length >= 2) {
        const fx = Math.max(...footXs) - (footXs.length >= 4 ? 1 : 0)
        if (has(fx, footY) && (fx !== gx || footY !== glintY)) {
          art.set(ex0 + fx, ey0 + footY, skin.glint)
        }
      }
    }

    paintEye(ox + eyeLeftOff, oy)
    paintEye(ox + eyeLeftOff + s, oy)
    for (const [ix, iy, color] of mouthCells) {
      art.set(ox + mouthLeftOff + ix, oy + mouthTopOff + iy, color)
    }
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
    const headArtDiameter = 200 / unit
    const eyeGap = headArtDiameter >= 22 ? 2 : 1
    const minMouthY = Number.isFinite(eyeLow) ? eyeLow + eyeGap : -Infinity
    const safeMouthCell = (x: number, y: number) => onBody(x, y) && (headArtDiameter < 14 || onBody(x, y + 1))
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
          if (safeMouthCell(x, y)) art.set(x, y, skin.mouth)
        }
        return
      }
      const lineCells = pixelLine(pts)
      const shiftY = lineCells.length ? Math.max(0, minMouthY - Math.min(...lineCells.map(p => p[1]))) : 0
      for (const [x, y] of lineCells) if (safeMouthCell(x, y + shiftY)) art.set(x, y + shiftY, skin.mouth)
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
    const add = (x: number, y: number) => { if (y >= minMouthY && safeMouthCell(x, y)) cells.set(y * art.w + x, [x, y]) }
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
    // Account for the 1-art-px outline below lowY plus 1.5 art px above shadow center,
    // capped so small Semas never push the shadow outside the stage.
    const contactGap = clamp((Math.floor(ryEstimate) + 1.5) * unit, 14, 28)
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
