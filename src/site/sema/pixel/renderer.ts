import type { BotFrame } from '../bloub'
import { Art, cleanup, shaveBumps, dissolve, pixelLine, seams } from './art'
import { FaceRig } from './face'
import { Room, seatFace, type FacePose, type SeatedFace } from './faceLayout'
import type { Cell } from './faceSprites'
import { FaceQuantizer, GridCell, RETURN_SEC, faceKey, sameApartFromGaze, type FaceState, type RigName } from './faceState'
import { apply, bendNormal, clamp, deform, dot, invert, norm, RAD, smooth, type Deform, type V3 } from './math'
import { BOUNCE, SKINS, SPEC, edgeLight, tinted, tone, toneColor, type Skin } from './shade'
import { Tail, tubeAt, type Ball, type TailPose } from './tail'

/** What the build's read only hook reports after every tick of the untouched original rig. */
export interface RigFrame {
  f: BotFrame; clock: number; dt: number
  headX: number; headY: number; angle: number; stretch: number; pokeX: number; pokeY: number
  expr: string; dragging: boolean; reacting: boolean; speak: number
  tail: TailPose & { alpha: number }
}
export interface Extras { skin: string; face: string | null; lid: number; flick: number; grab: { x: number; y: number }; dark: boolean; faceOnly?: boolean; edge?: HeadEdge }
/** How the head's outer edge is drawn: the pixel outline, or a smooth anti-aliased silhouette around the same pixel art. */
export type HeadEdge = 'pixel' | 'smooth'
/** Drawn over a layer's pixels at device resolution, after the art is put. */
interface Finish { key: string; draw: (ctx: CanvasRenderingContext2D, cellPx: number) => void }
export interface View { ox: number; oy: number; scale: number; px: number; dpr: number; left: number; top: number }
type Pt = { x: number; y: number }

function sameCells(a: readonly (string | null)[] | null, b: readonly (string | null)[]) {
  if (!a || a.length !== b.length) return false
  for (let i = 0; i < b.length; i++) if (a[i] !== b[i]) return false
  return true
}

class Layer {
  ctx: CanvasRenderingContext2D | null
  private lastCells: readonly (string | null)[] | null = null
  private lastCellPx = 0
  private lastFinish = ''
  constructor(readonly canvas: HTMLCanvasElement) { this.ctx = canvas.getContext('2d') }
  /** The art keeps one stable pixel pattern; the whole sprite then glides on device pixels. */
  show(art: Art, ax: number, ay: number, x: number, y: number, v: View, finish?: Finish) {
    if (!this.ctx) return
    const dpr = Math.max(1, v.dpr || 1)
    const cellDevicePx = Math.max(1, Math.round(v.px * dpr))
    const backingW = art.w * cellDevicePx
    const backingH = art.h * cellDevicePx
    let resized = false
    if (this.canvas.width !== backingW || this.canvas.height !== backingH) {
      this.canvas.width = backingW
      this.canvas.height = backingH
      resized = true
    }
    // Most frames rasterize to exactly the pixels already on the canvas (the
    // motion is in the transform below). A canvas keeps its pixels until it is
    // resized, so the upload is skipped then: same pixels, less work per frame.
    const finishKey = finish?.key ?? ''
    if (resized || cellDevicePx !== this.lastCellPx || finishKey !== this.lastFinish || !sameCells(this.lastCells, art.cells)) {
      art.put(this.ctx, cellDevicePx)
      if (finish) finish.draw(this.ctx, cellDevicePx)
      this.lastCells = art.cells.slice()
      this.lastCellPx = cellDevicePx
      this.lastFinish = finishKey
    }
    const cssPx = cellDevicePx / dpr
    this.canvas.style.width = art.w * cssPx + 'px'
    this.canvas.style.height = art.h * cssPx + 'px'
    const snap = (n: number, origin: number) => Math.round((n + origin) * dpr) / dpr - origin
    this.canvas.style.transform = `translate(${snap(x - ax * cssPx, v.left)}px, ${snap(y - ay * cssPx, v.top)}px)`
  }
}

const numbers = (s: string) => (s.match(/-?\d*\.?\d+(?:e-?\d+)?/gi) ?? []).map(Number)

/** Paints each empty cell next to the body with a neighbouring body colour, ring by ring, so a smooth edge laid over the art never shows a gap. */
function growBody(art: Art, body: Uint8Array, W: number, H: number, rings: number) {
  let filled = body.slice()
  for (let ring = 0; ring < rings; ring++) {
    const next = filled.slice()
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x
      if (filled[i]) continue
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1], [x - 1, y - 1], [x + 1, y - 1], [x - 1, y + 1], [x + 1, y + 1]] as const) {
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || !filled[ny * W + nx]) continue
        const color = art.cells[ny * W + nx]
        if (!color) continue
        art.cells[i] = color
        next[i] = 1
        break
      }
    }
    filled = next
  }
}

/** The body's own outline in art cells, its radii softened so the corners round off. */
function smoothContour(radii: Float32Array, steps: number, cx: number, cy: number, toArt: (x: number, y: number) => Pt): Pt[] {
  let ring = Array.from(radii)
  for (let pass = 0; pass < 2; pass++) {
    ring = ring.map((_, i) => {
      let sum = 0
      for (let k = -3; k <= 3; k++) sum += ring[(i + k + steps) % steps]!
      return sum / 7
    })
  }
  return ring.map((rr, i) => {
    const a = -Math.PI + i / steps * Math.PI * 2
    return toArt(cx + rr * Math.cos(a), cy + rr * Math.sin(a))
  })
}

function traceContour(ctx: CanvasRenderingContext2D, points: Pt[], s: number) {
  const n = points.length
  const mid = (i: number) => {
    const a = points[(i + n) % n]!, b = points[(i + 1) % n]!
    return { x: (a.x + b.x) / 2 * s, y: (a.y + b.y) / 2 * s }
  }
  ctx.beginPath()
  const start = mid(-1)
  ctx.moveTo(start.x, start.y)
  for (let i = 0; i < n; i++) {
    const p = points[i]!, m = mid(i)
    ctx.quadraticCurveTo(p.x * s, p.y * s, m.x, m.y)
  }
  ctx.closePath()
}

/** Clips the pixel art to the smooth outline at device resolution, then strokes a thin smooth rim lit like the art (light upper left, dark lower right). */
function smoothEdgeFinish(ctx: CanvasRenderingContext2D, s: number, outline: Pt[], skin: Skin) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const p of outline) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y) }
  ctx.save()
  traceContour(ctx, outline, s)
  ctx.globalCompositeOperation = 'destination-in'
  ctx.fill()
  ctx.globalCompositeOperation = 'source-over'
  const rim = ctx.createLinearGradient(x0 * s, y0 * s, x1 * s, y1 * s)
  rim.addColorStop(0, skin.ramp[2]!)
  rim.addColorStop(1, skin.ramp[0]!)
  ctx.strokeStyle = rim
  ctx.lineWidth = s * SMOOTH_RIM_CELLS
  ctx.lineJoin = 'round'
  ctx.stroke()
  ctx.restore()
}

/** How far the head's light leans from its own outline toward a plain ball: 0 shades every point and notch, 1 a sphere. */
export const FORM = .5

/** How far below its centre the head's shadow falls on the tail, in bloub units: it lies across the top of the dot. */
const CAST = 150

/** Where the tail's dot starts, below the head's centre, in bloub units, and the clear art pixels kept above it. */
const TAIL_TOP = 134, TAIL_GAP = 4

/** The smooth rim's width in art cells: thinner than the one-cell pixel outline so it reads as a clean edge, not a border. */
export const SMOOTH_RIM_CELLS = .75

/** The anchor points of bloub's closed curve. */
function anchors(path: string) {
  const n = numbers(path), out: Pt[] = []
  for (let i = 6; i + 1 < n.length; i += 6) out.push({ x: n[i]!, y: n[i + 1]! })
  return out
}

/** One face as drawn for one face state: its pixels, and its parts for tests and the dev page. */
interface FaceDrawn { cells: [number, number, string][]; sig: string; seat: SeatedFace }
const NO_FACE: FaceDrawn = { cells: [], sig: '', seat: { size: 0, depth: 0, eyes: [], mouth: [], cheeks: [] } }

export class LitRenderer {
  readonly face = new FaceRig()
  /** The one place the face's continuous inputs become cells (faceState.ts). */
  private quant = new FaceQuantizer()
  private faceState: FaceState | null = null
  /** Faces already drawn, by face key: a face is drawn once per state and then only stamped. */
  private faceCache = new Map<string, FaceDrawn>()
  /** The key of the face drawn last frame (PixelSema shows it as data-sema-face). */
  faceKey = ''
  private shownFace: { key: string; drawn: FaceDrawn } | null = null
  /** The pixels of each face shown lately, and when it was left. */
  private leftFaces = new Map<string, number>()
  /** The face as drawn last frame, in art cells of the head layer, and the size it was seated at. For tests and the dev page. */
  seat: SeatedFace = NO_FACE.seat
  get faceParts(): { eyes: Cell[][]; mouth: Cell[] } {
    const plain = (cells: readonly (readonly [number, number, ...unknown[]])[]) => cells.map(([x, y]): Cell => [x, y])
    return { eyes: this.seat.eyes.map(plain), mouth: plain(this.seat.mouth) }
  }
  /** The head's body cells last frame (the outline and the face excluded), for tests. */
  lastBody: { W: number; H: number; body: Uint8Array } | null = null
  readonly tail = new Tail()
  /** A round head's radius in whole art pixels, held steady while the body breathes. */
  private roundCell = new GridCell(1, .1)
  private dotCell = new GridCell(1, .1)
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
    // Every face input becomes a cell here, through the quantizer and nowhere else; the face rig then aims at
    // targets made only of cells, so its springs settle on exact faces (faceState.ts).
    const src = r.f.face
    const state = this.quant.step({
      key: '', stateId: r.f.pose3d.stateId, morph: src.morph, gaze: src.gaze, lid: src.lid, eyes: src.eyes, split: src.split,
      pokeY: r.pokeY, stretch: r.stretch, angle: r.angle, dragging: r.dragging,
    }, r.clock)
    const amount = clamp((state.stretch - 1) / .24)
    const talk = this.quant.talk(r.speak > 0 ? (.5 + .5 * Math.sin(r.clock * 15) * Math.sin(r.clock * 6.3 + 1)) * r.speak * .3 : 0)
    const key = state.dragging && amount > .12 ? (amount > .72 ? 'strain' : amount > .4 ? 'scared' : 'gasp') : r.reacting ? r.expr : e.face ?? r.expr
    state.key = key
    this.faceState = state
    this.face.step(key, r.dt, { x: Math.cos(state.angle), y: Math.sin(state.angle), amount }, state.pokeY, talk)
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
    const semi = r.f.semicolon
    if (semi) this.tail.shape(semi.from.id, semi.to.id, semi.morphT)
    const pts = r.f.bodyPoints ?? anchors(r.f.bodyPath), low = pts.reduce((m, p) => Math.max(m, p.y), -Infinity) - r.f.pose3d.offY * 100
    // A head with a point below (the star) would touch the dot, so the tail hangs a little lower under it.
    const hang = Number.isFinite(low) ? clamp(low + TAIL_GAP * unit - TAIL_TOP, 0, 20) : 0
    this.balls = this.tail.balls(e.flick, e.grab).map(b => ({ ...b, y: b.y + hang }))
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
    const tones = new Int16Array(W * H).fill(-1), lights = new Int16Array(W * H)
    // Like a round head, the dot is drawn at a size that closes cleanly on the grid, with no nub at its top or side.
    const dot = root.r / unit, step = unit * dot / (Math.max(1, this.dotCell.next(dot - .12)) + .12)
    const C = { x: r.f.pose3d.offX * 100, y: r.f.pose3d.offY * 100 }
    // Only the balls whose box holds a point can touch it; tubeAt gets them in their own order, so its sums are the same.
    const balls = this.balls
    let bx0 = Infinity, bx1 = -Infinity, by0 = Infinity, by1 = -Infinity
    // (Boxes a hair wider than the balls, so rounding can never leave out a ball that touches.)
    const reach = (b: Ball) => b.r * 1.000001 + 1e-6
    for (const b of balls) { const k = reach(b); bx0 = Math.min(bx0, b.x - k); bx1 = Math.max(bx1, b.x + k); by0 = Math.min(by0, b.y - k); by1 = Math.max(by1, b.y + k) }
    const near: Ball[] = []
    if (r.tail.alpha > .02) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = (x + .5 - ax) * step, dy = (y + .5 - ay) * step
      const px = root.x + inv.a * dx + inv.c * dy, py = root.y + inv.b * dx + inv.d * dy
      if (px <= bx0 || px >= bx1 || py <= by0 || py >= by1) continue
      near.length = 0
      for (const b of balls) { const k = reach(b); if (px > b.x - k && px < b.x + k && py > b.y - k && py < b.y + k) near.push(b) }
      if (!near.length) continue
      const hit = tubeAt(near, px, py)
      if (!hit) continue
      const n = bendNormal(inv, hit.n)
      // The head hangs above the dot and throws its round shadow on it, which is what ties the two together.
      const ao = r.f.bodyAlpha > .5 && Math.hypot(px - C.x - 8, py - C.y) < CAST ? .6 : .2
      tones[y * W + x] = tone(n, ao, hit.s < .45)
      lights[y * W + x] = edgeLight(n, ao)
    }
    cleanup(tones, W, H, 2, ay + 2)
    seams(tones, lights, W, H)
    const art = new Art(W, H)
    tones.forEach((t, i) => { if (t >= 0 && dissolve(i % W, Math.floor(i / W), r.tail.alpha)) art.cells[i] = toneColor(skin, t) })
    this.addOutline(art, tones, W, H, skin, r.tail.alpha, e.dark)
    const at = this.toScreen(r, M, v, root.x, root.y)
    this.hook.show(art, ax, ay, at.x, at.y, v)
  }

  private drawHead(r: RigFrame, e: Extras, v: View, skin: Skin, M: Deform, inv: Deform, unit: number) {
    const f = r.f
    const halfSpan = Math.max(20, Math.min(68, Math.ceil(185 / unit)))
    const W = halfSpan * 2, H = halfSpan * 2, ax = halfSpan, ay = halfSpan
    const art = new Art(W, H)
    const pts = f.bodyPoints ?? anchors(f.bodyPath)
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
    // A round head is drawn as a circle that closes cleanly on the grid: at a radius just past a half pixel it would
    // carry a two pixel nub at its top, bottom and sides.
    if (mean > 1 && least / mean > .97) {
      const whole = this.roundCell.next(mean / unit - .4) + .4, k = whole * unit / mean
      for (let i = 0; i < STEPS; i++) radii[i]! *= k
      mean *= k
      least *= k
    }
    const radius = (x: number, y: number) => {
      const t = (Math.atan2(y, x) / (Math.PI * 2) + .5) * STEPS, i = Math.floor(t)
      const a = radii[i % STEPS]!, b = radii[(i + 1) % STEPS]!
      return a + (b - a) * (t - i)
    }
    const rho = (x: number, y: number) => (x * x + y * y) / (radius(x, y) ** 2 || 1)
    const depth = Math.min(mean, least * 1.25)
    const tones = new Int16Array(W * H).fill(-1), lights = new Int16Array(W * H)
    // The face turns out of sight with the head.
    const front = Math.cos(f.face.gaze.yaw * RAD) * Math.cos(f.face.gaze.pitch * RAD)
    const hasFace = f.face.alpha > .4 && front > .25
    // A point at least the head's largest radius from its centre is off the body whatever its direction (rho >= 1), so
    // it is skipped before the direction is worked out; inside, the radius in its direction is worked out once.
    let maxR = 0
    for (let i = 0; i < STEPS; i++) if (radii[i]! > maxR) maxR = radii[i]!
    const maxR2 = maxR ** 2 * 1.000001 + 1e-9
    if (f.bodyAlpha > .02 && mean > 1) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const ldx = (x + .5 - ax) * unit, ldy = (y + .5 - ay) * unit
      const lpx = cx + inv.a * ldx + inv.c * ldy, lpy = cy + inv.b * ldx + inv.d * ldy
      const X = lpx - cx, Y = lpy - cy, d2 = X * X + Y * Y
      if (d2 >= maxR2) continue
      const rAt = radius(X, Y), q = d2 / (rAt ** 2 || 1)
      if (q >= 1 || (f.notch && Math.hypot(lpx - f.notch.x, lpy - f.notch.y) < f.notch.r)) continue
      const z = Math.sqrt(1 - q), h = 1.5
      const slopeX = (rho(X + h, Y) - rho(X - h, Y)) / (2 * h), slopeY = (rho(X, Y + h) - rho(X, Y - h)) / (2 * h)
      const R = rAt, d: V3 = [X / R, Y / R, z]
      // The light reads the big form first: the head's own surface leans toward the ball it is drawn on, so a star's
      // points shade as parts of one solid body instead of separate facets, and the one shine sits where a ball's would
      // (plan/design/sema.md, "Light").
      const ball = bendNormal(inv, d), own = bendNormal(inv, [slopeX * depth / 2, slopeY * depth / 2, z])
      const n = norm([own[0] + (ball[0] - own[0]) * FORM, own[1] + (ball[1] - own[1]) * FORM, own[2] + (ball[2] - own[2]) * FORM])
      const i = y * W + x
      const ao = smooth(.72, 1, n[1]) * .25 * r.tail.alpha
      tones[i] = tone(n, ao, mean > 40, ball)
      lights[i] = edgeLight(n, ao)
    }
    cleanup(tones, W, H)
    shaveBumps(tones, W, H)
    seams(tones, lights, W, H)
    // `solid` is the head as a whole shape, which the face sits in; `body` is what of it shows while it fades.
    const body = new Uint8Array(W * H), solid = new Uint8Array(W * H)
    tones.forEach((t, i) => {
      if (t >= 0) solid[i] = 1
      if (t < 0 || !dissolve(i % W, Math.floor(i / W), f.bodyAlpha)) return
      body[i] = 1
      art.cells[i] = toneColor(skin, t)
    })
    const edge = e.edge ?? 'pixel'
    // A smooth edge needs a whole, solid body; while the body fades or has a notch the pixel outline stays.
    const smoothEdge = edge === 'smooth' && f.bodyAlpha > .98 && pts.length > 2 && !f.notch && mean > 1
    if (smoothEdge) growBody(art, body, W, H, 2)
    else this.addOutline(art, tones, W, H, skin, f.bodyAlpha, e.dark)
    const outline = smoothEdge ? smoothContour(radii, STEPS, cx, cy, toArt) : null
    const onSolid = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && solid[y * W + x] === 1
    const onBody = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && body[y * W + x] === 1

    this.seat = NO_FACE.seat
    this.lastBody = { W, H, body }
    this.faceKey = ''
    if (hasFace && this.faceState) {
      // The face comes only from the discrete face state (faceState.ts): drawn once per state, then stamped as is.
      const s = this.faceState, rig = this.quant.rig(this.face), headMean = this.quant.mean(mean)
      const centre = this.quant.centre(cx / unit - f.face.rest.x * 100 / unit, cy / unit - f.face.rest.y * 100 / unit)
      const blush = this.face.blush.x > .4, room = new Room(W, H, solid)
      const k = faceKey(s, rig, [headMean, centre.x, centre.y, W, unit.toFixed(4), skin.eye, skin.iris, e.lid, blush].join(','))
      let drawn = this.faceCache.get(k)
      if (drawn) this.faceCache.delete(k)
      // A face drawn for this state is used again as it is, unless the head's outline has since moved into it.
      if (!drawn || !drawn.cells.every(([x, y]) => onSolid(x - 1, y) && onSolid(x + 1, y) && onSolid(x, y - 1) && onSolid(x, y + 1))) {
        const stretch = deform(s.angle, s.stretch, s.pokeX, s.pokeY), reach = headMean / unit
        // The face slides over the head as the head turns, and rides its stretch.
        const look = apply(stretch, Math.sin(s.gaze.yaw * RAD) * Math.cos(s.gaze.pitch * RAD) * reach, -Math.sin(s.gaze.pitch * RAD) * reach)
        drawn = this.drawFace(s, rig, e.lid, blush, unit, { x: ax - centre.x + look.x, y: ay - centre.y + look.y }, room, skin)
        if (this.faceCache.size >= 64) this.faceCache.delete(this.faceCache.keys().next().value!)
      }
      this.faceCache.set(k, drawn)
      // On a small grid two gaze cells can draw the same pixels, so a glide that turns a corner could show a face it
      // just left. When only the gaze moved, a face shown less than RETURN_SEC ago is not shown again yet.
      const shown = this.shownFace
      if (shown && shown.drawn !== drawn) {
        const gazeOnly = sameApartFromGaze(shown.key, k)
        const leftAt = this.leftFaces.get(drawn.sig)
        if (gazeOnly && leftAt !== undefined && r.clock - leftAt < RETURN_SEC) {
          drawn = shown.drawn
        } else {
          this.leftFaces.set(shown.drawn.sig, r.clock)
          for (const [sig, at] of this.leftFaces) if (r.clock - at >= RETURN_SEC) this.leftFaces.delete(sig)
          this.shownFace = { key: k, drawn }
        }
      } else {
        this.shownFace = { key: k, drawn }
      }
      this.faceKey = this.shownFace?.key ?? k
      // The light reaches round the mouth, so it reads on the shaded side of every head.
      for (const [mx, my] of drawn.seat.mouth) for (let dy = -2; dy <= 2; dy++) for (let dx = Math.abs(dy) - 2; dx <= 2 - Math.abs(dy); dx++) {
        const x = mx + dx, y = my + dy, t = tones[y * W + x]!
        if (onBody(x, y) && (t < 3 || t === BOUNCE)) art.set(x, y, toneColor(skin, 3))
      }
      for (const [x, y, c] of drawn.cells) art.set(x, y, c)
      this.seat = drawn.seat
    }
    if (f.checkDraw > .01) this.drawCheck(art, f.checkDraw, unit, toArt, onBody)
    if (f.notif) sphere(f.notif.x, f.notif.y, f.notif.r, 1, { ...skin, ramp: ['#7c1f52', '#a72a5b', '#d93d63', '#f75f70', '#ff8d88', '#ffc0ad'], bounce: '#a72a5b', rim: '#ff8d88' })
    if (!f.dotsBehind) dots()
    arcs('front')
    this.headAt = this.toScreen(r, M, v, cx, cy)
    const finish: Finish | undefined = outline
      ? { key: outline.map(p => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' '), draw: (ctx, s) => smoothEdgeFinish(ctx, s, outline, skin) }
      : undefined
    this.head.show(art, ax, ay, this.headAt.x, this.headAt.y, v, finish)
  }

  /** Draws one face: turns the discrete state into the controls of the layout, seats it, and gives each ink its colour. */
  private drawFace(s: FaceState, rig: Record<RigName, number>, lid: number, blush: boolean, unit: number, want: Pt, room: Room, skin: Skin): FaceDrawn {
    // Lids come down for a blink, for a mood that rests with its eyes shut, and before happy eyes turn into arches.
    const held = Math.max(lid, clamp(rig.lids), smooth(.25, .85, rig.arch))
    const pull = Math.max(0, s.stretch - 1), along = Math.abs(Math.cos(s.angle)), across = Math.abs(Math.sin(s.angle))
    const pose: FacePose = {
      across: 200 / unit,
      eyes: s.eyes.map(eye => ({ w: eye.w, h: eye.h, tilt: eye.tilt, shut: Math.max(1 - eye.open, held) })),
      spread: Math.sin(s.split * RAD), roll: s.gaze.roll, happy: rig.arch > .4, blush,
      mouth: { width: rig.width, curve: rig.curve, open: rig.open, skew: rig.skew },
      scaleX: clamp(s.pokeX * (1 + pull * (.28 * along - .12 * across)), .85, 1.18),
      scaleY: clamp(s.pokeY * (1 + pull * (.28 * across - .12 * along)), .85, 1.18),
    }
    const seat = seatFace(pose, want, room)
    if (!seat) return NO_FACE
    const cells = [...seat.cheeks.flat(), ...seat.eyes.flat(), ...seat.mouth].map(([x, y, ink]): [number, number, string] => [x, y, skin[ink]])
    return { cells, seat, sig: cells.join(';') }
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
