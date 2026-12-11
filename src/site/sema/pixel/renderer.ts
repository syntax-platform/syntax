import { toPoints, type BotFrame, type RenderedEye } from '../bloub'
import { Art, cleanup, dissolve, pixelLine } from './art'
import { FaceRig } from './face'
import { FaceQuantizer, RETURN_SEC, faceKey, sameApartFromGaze, type FaceState, type RigName } from './faceState'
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

/** The smooth rim's width in art cells: thinner than the one-cell pixel outline so it reads as a clean edge, not a border. */
export const SMOOTH_RIM_CELLS = .75

/** Bloub's eye, a little fuller. Eyes that are already huge keep their size so they never crowd the mouth. */
/** Eye capsule sizes by their path string: an expression has a few, so each is parsed once. */
const eyeSizes = new Map<string, { hw: number; hh: number }>()
function eyeSizeOf(d: string) {
  let size = eyeSizes.get(d)
  if (!size) {
    size = eyeSize(numbers(d))
    if (eyeSizes.size > 256) eyeSizes.clear()
    eyeSizes.set(d, size)
  }
  return size
}

function eyeSize(shape: number[]) {
  const hw = -shape[0]!, hh = -shape[8]!
  return { hw: hw * (1.34 - .42 * smooth(10, 18, hw)), hh: hh * (1.12 - .36 * smooth(21, 30, hh)) }
}

/**
 * A clean pixel eye, w by h art pixels, upright on the grid. Its corners round off by size, and a tilt (radians, positive
 * leans the top edge down to the right) cuts the lid on a staircase. Every row and every column is one run, and the rows
 * nest outward from the widest, so no frame can make an S, a Z or a loose pixel.
 */
export function eyeSprite(w: number, h: number, tilt = 0): { cells: [number, number][] } {
  const corner = w >= 4 && h >= 4 ? (Math.min(w, h) >= 7 ? 2 : 1) : w === 3 && h >= 4 ? 1 : 0
  const trim = (x: number) => { const d = Math.min(x, w - 1 - x); return corner === 2 ? (d === 0 ? 2 : d === 1 ? 1 : 0) : corner === 1 && d === 0 ? 1 : 0 }
  const slope = Math.tan(clamp(tilt, -.9, .9)), maxCut = Math.max(0, Math.floor((h - 2) / 2))
  const lidCut = (x: number) => Math.min(maxCut, Math.round(slope > 0 ? slope * x : -slope * (w - 1 - x)))
  const cells: [number, number][] = []
  for (let x = 0; x < w; x++) {
    const t = Math.max(trim(x), lidCut(x)), b = trim(x)
    for (let y = t; y < h - b; y++) cells.push([x, y])
  }
  return { cells }
}

/**
 * A closed eye's lash, about 2*half pixels across, symmetric on the grid: arched up into a soft cap when happy, bowed
 * down into a resting curve otherwise. One pixel thick (two on a wide lash), and each column one run, so it never kinks.
 */
export function lashCells(cx: number, cy: number, half: number, happy: boolean): [number, number][] {
  const n = Math.max(3, Math.round(half * 2)), x0 = Math.round(cx - n / 2), y0 = Math.round(cy), mid = (n - 1) / 2
  const depth = n >= 8 ? 2 : 1, thick = n >= 9 ? 2 : 1, out: [number, number][] = []
  for (let i = 0; i < n; i++) {
    const d = mid ? Math.abs(i - mid) / mid : 0
    const drop = Math.round(depth * d * d * 1.3 - .15)
    const y = y0 + (happy ? Math.max(0, drop) : -Math.max(0, drop))
    for (let k = 0; k < thick; k++) out.push([x0 + i, y + k])
  }
  return out
}

/** Reads a curve given as points at any x, by straight lines between them, clamped at its ends. */
function curveAt(points: { x: number; y: number }[]) {
  const pts = [...points].sort((p, q) => p.x - q.x)
  const lo = pts[0]?.x ?? 0, hi = pts.at(-1)?.x ?? 0
  const at = (x: number) => {
    if (!pts.length) return 0
    if (x <= lo) return pts[0]!.y
    for (let i = 1; i < pts.length; i++) if (pts[i]!.x >= x) { const a = pts[i - 1]!, b = pts[i]!; return a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x || 1) }
    return pts.at(-1)!.y
  }
  return { lo, hi, at }
}

/** Flattens a one-column bump or dent inside a run of columns (five or more): a drawn curve never has a lone notch. */
function despike(v: number[]) {
  if (v.length < 5) return v
  const out = v.slice()
  for (let i = 1; i + 1 < out.length; i++) if (out[i - 1] === out[i + 1] && out[i] !== out[i - 1]) out[i] = out[i - 1]!
  return out
}

/**
 * A closed mouth as one pixel per column, read off the curve at each column's centre and joined where it steps more
 * than a pixel. A smile, a frown or a skewed line stays one smooth stroke: the curve is a bow plus a slope, so the
 * columns rise and fall at most once, and rounding keeps that.
 */
export function mouthLine(points: { x: number; y: number }[]): [number, number][] {
  if (!points.length) return []
  const c = curveAt(points), x0 = Math.floor(c.lo), x1 = Math.floor(c.hi)
  const ys = despike(Array.from({ length: x1 - x0 + 1 }, (_, i) => Math.floor(c.at(Math.min(c.hi, Math.max(c.lo, x0 + i + .5))))))
  const out: [number, number][] = []
  ys.forEach((y, i) => {
    const prev = ys[i - 1]
    if (prev !== undefined && Math.abs(y - prev) > 1) for (let k = prev + Math.sign(y - prev); k !== y; k += Math.sign(y - prev)) out.push([x0 + i, k])
    out.push([x0 + i, y])
  })
  return out
}

/** An open mouth as columns between its upper and lower lip curves: every column one run, no lone notch in either lip. */
export function mouthBlock(upper: { x: number; y: number }[], lower: { x: number; y: number }[]): [number, number][] {
  if (!upper.length || !lower.length) return []
  const u = curveAt(upper), l = curveAt(lower)
  const x0 = Math.floor(Math.min(u.lo, l.lo)), x1 = Math.floor(Math.max(u.hi, l.hi)), n = x1 - x0 + 1
  const mid = (i: number) => x0 + i + .5
  const tops = despike(Array.from({ length: n }, (_, i) => Math.floor(u.at(mid(i)))))
  const lows = despike(Array.from({ length: n }, (_, i) => Math.floor(l.at(mid(i)))))
  const out: [number, number][] = []
  for (let i = 0; i < n; i++) {
    const t = Math.min(tops[i]!, lows[i]!), b = Math.max(tops[i]!, lows[i]!)
    for (let y = t; y <= b; y++) out.push([x0 + i, y])
  }
  return out
}

/**
 * Seats a mouth or a lash on the body whole: it slides sideways up to three pixels (or one down) to fit, and if it still does not,
 * it keeps its longest run of whole columns that fit, so a mouth is shortened at its ends but never broken in the middle.
 */
function fitFeature(cells: [number, number][], safe: (x: number, y: number) => boolean): [number, number][] {
  const whole = fitWhole(cells, safe)
  if (whole) return whole
  const cols = [...new Set(cells.map(c => c[0]))].sort((a, b) => a - b)
  const ok = new Set(cols.filter(x => cells.every(([cx, cy]) => cx !== x || safe(cx, cy))))
  let best: number[] = [], run: number[] = []
  for (const x of cols) { if (ok.has(x) && (!run.length || x === run.at(-1)! + 1)) run.push(x); else run = ok.has(x) ? [x] : []; if (run.length > best.length) best = run.slice() }
  const keep = new Set(best)
  return cells.filter(([x]) => keep.has(x))
}

/** The feature slid (up to three pixels sideways or one down) to where all of it fits, or null when no slide fits it whole. */
function fitWhole(cells: [number, number][], safe: (x: number, y: number) => boolean): [number, number][] | null {
  if (!cells.length) return cells
  for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0], [0, 1], [-1, 1], [1, 1], [-3, 0], [3, 0]] as const) {
    if (cells.every(([x, y]) => safe(x + dx, y + dy))) return dx || dy ? cells.map(([x, y]) => [x + dx, y + dy] as [number, number]) : cells
  }
  return null
}

/** The feature stepped whole toward the head's centre (up to six pixels) to where all of it fits, or null. */
function stepToward(cells: [number, number][], safe: (x: number, y: number) => boolean, ax: number, ay: number): [number, number][] | null {
  if (!cells.length) return cells
  const mx = cells.reduce((t, c) => t + c[0] + .5, 0) / cells.length, my = cells.reduce((t, c) => t + c[1] + .5, 0) / cells.length
  const toward = (d: number, c: number) => (d > c + .5 ? -1 : d < c - .5 ? 1 : 0)
  const sx = toward(mx, ax), sy = toward(my, ay)
  for (let k = 1; k <= 6; k++) for (const [dx, dy] of [[sx * k, sy * k], [sx * k, 0], [0, sy * k], [sx * k, sy * (k - 1)], [sx * (k - 1), sy * k]] as const) {
    if (cells.every(([x, y]) => safe(x + dx, y + dy))) return cells.map(([x, y]) => [x + dx, y + dy] as [number, number])
  }
  return null
}

/** True when the pixel square at x, y lies inside the closed polygon with at least `pad` cells between it and the edge. */
function squareInside(poly: Pt[], x: number, y: number, pad: number) {
  for (const [px, py] of [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]] as const) {
    let inside = false, near = Infinity
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i]!, b = poly[j]!
      if ((a.y > py) !== (b.y > py) && px < (b.x - a.x) * (py - a.y) / (b.y - a.y) + a.x) inside = !inside
      const ex = b.x - a.x, ey = b.y - a.y, t = clamp(((px - a.x) * ex + (py - a.y) * ey) / (ex * ex + ey * ey || 1))
      near = Math.min(near, Math.hypot(px - a.x - ex * t, py - a.y - ey * t))
    }
    if (!inside || near < pad) return false
  }
  return true
}

/** Samples around a head's outline (the body and the rest outline are both read with this many). */
const STEPS = 128

/**
 * A closed outline as radii around its centroid, on STEPS even angles from -pi: how both the live body and the rest
 * outline the face is fitted in are measured, so the two agree to the pixel.
 */
function polarRadii(pts: Pt[]) {
  let cx = 0, cy = 0
  for (const p of pts) { cx += p.x / pts.length; cy += p.y / pts.length }
  const radii = new Float32Array(STEPS)
  let mean = 0, least = Infinity, most = 0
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
      most = Math.max(most, value)
    }
  }
  const radius = (x: number, y: number) => {
    const t = (Math.atan2(y, x) / (Math.PI * 2) + .5) * STEPS, i = Math.floor(t)
    const a = radii[i % STEPS]!, b = radii[(i + 1) % STEPS]!
    return a + (b - a) * (t - i)
  }
  return { cx, cy, radii, mean, least, most, radius }
}

/**
 * How far inside the rest outline the face is fitted, in bloub units: more than breathing (half a percent of the radius)
 * and the idle drift (under a unit) together ever move the live outline, so a face that fits the rest outline with a
 * pixel to spare keeps that pixel on every breath.
 */
const REST_INSET = 1.5

/** The rest outline as the face sees it: a mask of the cells it may use, and its radius in any direction. */
interface RestHead { key: string; safe: Uint8Array; radius: (x: number, y: number) => number; cx: number; cy: number; hug: number }

/**
 * Body pixels kept between the stretched face and the outline. A head under 18 art pixels across on its narrow side
 * (a Sema under about 40px, or one pulled thin) cannot hold two 2px eyes and a mouth inside 2, so it keeps 1, and under 12
 * the face only has to stay on the body.
 */
export const faceMargin = (headArtDiameter: number) => headArtDiameter >= 18 ? 2 : headArtDiameter >= 12 ? 1 : 0
/** Below this diameter a two-pixel mouth is used when there is no room for a curve. */
const SMALL_FACE_DIAMETER = 12
type Cell = [number, number, string]
/** Cells at least `margin` body pixels away from any non-body pixel. */
function innerMask(body: Uint8Array, W: number, H: number, margin: number) {
  const inner = new Uint8Array(W * H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let ok = body[y * W + x] === 1
    for (let j = -margin; ok && j <= margin; j++) for (let i = -margin; ok && i <= margin; i++) {
      const X = x + i, Y = y + j
      ok = X >= 0 && Y >= 0 && X < W && Y < H && body[Y * W + X] === 1
    }
    inner[y * W + x] = ok ? 1 : 0
  }
  return inner
}
/** Small moves first, leaning toward the head's centre, so the face still leans with the stretch but never past the margin. */
function movesToward(cells: Cell[], ax: number, ay: number, W: number, H: number) {
  if (!cells.length) return [[0, 0]] as [number, number][]
  const fx = cells.reduce((s, c) => s + c[0], 0) / cells.length - ax, fy = cells.reduce((s, c) => s + c[1], 0) / cells.length - ay
  const moves: [number, number, number][] = [], reach = Math.min(12, Math.ceil(Math.max(W, H) / 3))
  for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) moves.push([dx, dy, dx * dx + dy * dy + .01 * (dx * fx + dy * fy)])
  return moves.sort((p, q) => p[2] - q[2]).map(([dx, dy]) => [dx, dy] as [number, number])
}
const fits = (cells: Cell[], [dx, dy]: [number, number], inner: Uint8Array, W: number, H: number, minY = -Infinity) =>
  cells.filter(([x, y]) => { const X = x + dx, Y = y + dy; return Y >= minY && X >= 0 && Y >= 0 && X < W && Y < H && inner[Y * W + X] === 1 }).length

/**
 * Seats a stretched face inside the body. The eyes and mouth move together when they can; when they cannot, the mouth
 * finds its own spot a row below the eyes. Whatever still does not fit is left off rather than drawn on the outline.
 */
function seatFace(art: Art, eyes: Cell[], mouth: Cell[], body: Uint8Array, W: number, H: number, ax: number, ay: number, margin: number) {
  const inner = innerMask(body, W, H, margin), all = [...eyes, ...mouth]
  const eyeMoves = movesToward(all, ax, ay, W, H)
  let best = { eyes: [0, 0] as [number, number], mouth: [0, 0] as [number, number], fit: -1 }
  const consider = (e: [number, number], m: [number, number], fit: number) => { if (fit > best.fit) best = { eyes: e, mouth: m, fit } }
  for (const mv of eyeMoves) {
    consider(mv, mv, fits(eyes, mv, inner, W, H) + fits(mouth, mv, inner, W, H))
    if (best.fit === all.length) break
  }
  if (best.fit < all.length && eyes.length && mouth.length) {
    const mouthMoves = movesToward(mouth, ax, ay, W, H)
    for (const mv of eyeMoves) {
      if (fits(eyes, mv, inner, W, H) < eyes.length) continue
      const below = Math.max(...eyes.map(c => c[1] + mv[1])) + 2
      for (const mm of mouthMoves) {
        const fit = eyes.length + fits(mouth, mm, inner, W, H, below)
        consider(mv, mm, fit)
        if (fit === all.length) break
      }
      if (best.fit === all.length) break
    }
  }
  const placed: [number, number][] = []
  const put = (cells: Cell[], [dx, dy]: [number, number], minY = -Infinity) => {
    for (const [x, y, c] of cells) {
      const X = x + dx, Y = y + dy
      if (Y >= minY && X >= 0 && Y >= 0 && X < W && Y < H && inner[Y * W + X]) { art.set(X, Y, c); placed.push([X, Y]) }
    }
  }
  const apart = best.eyes[0] !== best.mouth[0] || best.eyes[1] !== best.mouth[1]
  put(eyes, best.eyes)
  put(mouth, best.mouth, apart && eyes.length ? Math.max(...eyes.map(c => c[1] + best.eyes[1])) + 2 : -Infinity)
  return { dx: best.eyes[0], dy: best.eyes[1], dropped: all.length - placed.length, placed }
}

/** How the eyes give room to a mouth that does not fit below them: as they are, a pixel or two higher, then a step smaller. */
const EYE_FITS: readonly { shrink: number; lift: number }[] = [1, .85, .7, .55, .4].flatMap(shrink => [0, 1, 2].map(lift => ({ shrink, lift })))
const SMALL_EYE_FITS = [...EYE_FITS, { shrink: .4, lift: 3 }]

/** One face as drawn for one face state: its cells, its parts for tests, and the seat when stretched. */
interface FaceDrawn {
  cells: [number, number, string][]
  cheeks: [number, number][]
  mouthCut: boolean
  /** The eye and mouth pixels: what the no-return rule compares (a face that only moved its cheeks back is still a return). */
  sig: string
  parts: { eyes: [number, number][][]; mouth: [number, number][] }
  seat: FaceSeat | null
}

/** The last stretched face as drawn, for tests: art grid cells only. */
export interface FaceSeat { W: number; H: number; margin: number; body: Uint8Array; dx: number; dy: number; dropped: number; face: [number, number][]; eyes: [number, number][][] }

export class LitRenderer {
  readonly face = new FaceRig()
  lastSeat: FaceSeat | null = null
  private eyeCells: [number, number][][] = []
  /** The one place the face's continuous inputs become cells (faceState.ts). */
  private quant = new FaceQuantizer()
  private faceState: FaceState | null = null
  private faceEyes: RenderedEye[] = []
  /** Faces already drawn, by face key: a face is drawn once per state and then only stamped. */
  private faceCache = new Map<string, FaceDrawn>()
  /** The key of the face drawn last frame (PixelSema shows it as data-sema-face). */
  faceKey = ''
  private shownFace: { key: string; drawn: FaceDrawn } | null = null
  /** The pixels of each face shown lately, and when it was left. */
  private leftFaces = new Map<string, number>()
  /** The rest outline the face is fitted in, kept while the head shape, pose and squash cells stay the same. */
  private rest: RestHead | null = null
  /** The cheek cells drawn last frame, in art cells of the head layer. For tests and the dev page. */
  cheekCells: [number, number][] = []
  /** True when last frame's mouth had to be cut short at its ends to fit (it never should: see drawMouth). For tests. */
  mouthCut = false
  /** The smooth silhouette drawn last frame (edge="smooth"), in art cells, or null for the pixel outline. For tests. */
  lastOutline: Pt[] | null = null
  /** The face as drawn last frame, in art cells of the head layer: each eye's cells and the mouth's. For tests and the dev page. */
  faceParts: { eyes: [number, number][][]; mouth: [number, number][] } = { eyes: [], mouth: [] }
  /** The head's body cells last frame (the outline and the face excluded), for tests. */
  lastBody: { W: number; H: number; body: Uint8Array } | null = null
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
    // Every face input becomes a cell here, through the quantizer and nowhere else; the face rig then aims at
    // targets made only of cells, so its springs settle on exact faces (faceState.ts).
    const src = r.f.face
    const state = this.quant.step({
      key: '', stateId: r.f.pose3d.stateId, morph: src.morph, gaze: src.gaze, lid: src.lid,
      eyes: (gaze, lid) => {
        this.faceEyes = src.eyesAt(gaze, lid)
        return this.faceEyes.map(eye => ({ ...eyeSizeOf(eye.d), shown: eye.alpha >= .4, shape: eye.d }))
      },
      pokeY: r.pokeY, stretch: r.stretch, angle: r.angle, dragging: r.dragging,
    }, r.clock)
    const amount = clamp((state.stretch - 1) / .24)
    const talk = this.quant.talk(r.speak > 0 ? (.5 + .5 * Math.sin(r.clock * 15) * Math.sin(r.clock * 6.3 + 1)) * r.speak * .3 : 0)
    const key = state.dragging && amount > .12 ? (amount > .72 ? 'strain' : amount > .4 ? 'scared' : 'gasp') : r.reacting ? r.expr : e.face ?? r.expr
    state.key = key
    this.faceState = state
    this.face.step(key, r.dt, { x: Math.cos(state.angle), y: Math.sin(state.angle), amount }, state.pokeY, talk,
      Math.max(0, ...state.eyes.map(eye => eye.hh / 100)))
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
    // Only the balls whose box holds a point can touch it; tubeAt gets them in their own order, so its sums are the same.
    const balls = this.balls
    let bx0 = Infinity, bx1 = -Infinity, by0 = Infinity, by1 = -Infinity
    // (Boxes a hair wider than the balls, so rounding can never leave out a ball that touches.)
    const reach = (b: Ball) => b.r * 1.000001 + 1e-6
    for (const b of balls) { const k = reach(b); bx0 = Math.min(bx0, b.x - k); bx1 = Math.max(bx1, b.x + k); by0 = Math.min(by0, b.y - k); by1 = Math.max(by1, b.y + k) }
    const near: Ball[] = []
    if (r.tail.alpha > .02) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = (x + .5 - ax) * unit, dy = (y + .5 - ay) * unit
      const px = root.x + inv.a * dx + inv.c * dy, py = root.y + inv.b * dx + inv.d * dy
      if (px <= bx0 || px >= bx1 || py <= by0 || py >= by1) continue
      near.length = 0
      for (const b of balls) { const k = reach(b); if (px > b.x - k && px < b.x + k && py > b.y - k && py < b.y + k) near.push(b) }
      if (!near.length) continue
      const hit = tubeAt(near, px, py)
      if (!hit) continue
      const n = bendNormal(inv, hit.n)
      // The head hangs above the dot and blocks its sky light: real contact, not a painted stripe.
      const tx = C.x - px, ty = C.y - py, tz = -hit.z
      const far = Math.hypot(tx, ty, tz)
      const facing = n[0] * (tx / far) + n[1] * (ty / far) + n[2] * (tz / far)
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

  private drawHead(r: RigFrame, e: Extras, v: View, skin: Skin, M: Deform, inv: Deform, stageUnit: number) {
    const f = r.f
    // At the minimum full size, give the head room for the face without changing the two-CSS-pixel grid.
    const unit = e.faceOnly ? stageUnit : Math.min(stageUnit, 200 / 11)
    const headScale = stageUnit / unit
    const anchor = { x: f.face.rest.x * 100, y: f.face.rest.y * 100 }
    const centre = apply(M, anchor.x, anchor.y)
    const halfSpan = Math.max(20, Math.min(68, Math.ceil(185 / unit)))
    const W = halfSpan * 2, H = halfSpan * 2, ax = halfSpan, ay = halfSpan
    const art = new Art(W, H)
    const pts = f.bodyPoints
    if (pts.length > 0) {
      let minX = Infinity, maxX = -Infinity, bottomY = -Infinity
      for (const p of pts) {
        const dp = apply(M, p.x, p.y)
        const bx = r.headX + centre.x + (dp.x - centre.x) * headScale
        const by = r.headY + centre.y + (dp.y - centre.y) * headScale
        if (bx < minX) minX = bx
        if (bx > maxX) maxX = bx
        if (by > bottomY) bottomY = by
      }
      this.headBounds = { minX, maxX, bottomY }
    } else {
      const rx = 100 * headScale * Math.hypot(M.a, M.c)
      const ry = 100 * headScale * Math.hypot(M.b, M.d)
      this.headBounds = { minX: r.headX - rx, maxX: r.headX + rx, bottomY: r.headY + ry }
    }
    // The art grid is anchored on the head's rest centre, not on the live body (faceState.ts rule 6): breathing and the
    // idle drift move the body's pixels around a fixed grid, and the face, drawn from that same point, always lands on
    // the same sub-pixel phase. The whole sprite still glides on device pixels with the head.
    const local = (x: number, y: number) => {
      const dx = (x + .5 - ax) * unit, dy = (y + .5 - ay) * unit
      return { x: anchor.x + inv.a * dx + inv.c * dy, y: anchor.y + inv.b * dx + inv.d * dy }
    }
    const toArt = (x: number, y: number) => { const p = apply(M, x - anchor.x, y - anchor.y); return { x: ax + p.x / unit, y: ay + p.y / unit } }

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
    const { cx, cy, radii, mean, least, most: maxR, radius } = polarRadii(pts)
    const rho = (x: number, y: number) => (x * x + y * y) / (radius(x, y) ** 2 || 1)
    const depth = Math.min(mean, least * 1.25)
    const tones = new Int16Array(W * H).fill(-1)
    const hasFace = f.eyes.some(eye => eye.alpha > .4)
    // A point at least the head's largest radius from its centre is off the body whatever its direction (rho >= 1), so
    // it is skipped before the direction is worked out; inside, the radius in its direction is worked out once.
    const maxR2 = maxR ** 2 * 1.000001 + 1e-9
    if (f.bodyAlpha > .02 && mean > 1) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const ldx = (x + .5 - ax) * unit, ldy = (y + .5 - ay) * unit
      const lpx = anchor.x + inv.a * ldx + inv.c * ldy, lpy = anchor.y + inv.b * ldx + inv.d * ldy
      const X = lpx - cx, Y = lpy - cy, d2 = X * X + Y * Y
      if (d2 >= maxR2) continue
      const rAt = radius(X, Y), q = d2 / (rAt ** 2 || 1)
      if (q >= 1 || (f.notch && Math.hypot(lpx - f.notch.x, lpy - f.notch.y) < f.notch.r)) continue
      const z = Math.sqrt(1 - q), h = 1.5
      const slopeX = (rho(X + h, Y) - rho(X - h, Y)) / (2 * h), slopeY = (rho(X, Y + h) - rho(X, Y - h)) / (2 * h)
      const n = bendNormal(inv, [slopeX * depth / 2, slopeY * depth / 2, z])
      tones[y * W + x] = tone(n, smooth(.72, 1, n[1]) * .25 * r.tail.alpha, mean > 40)
    }
    cleanup(tones, W, H)
    const body = new Uint8Array(W * H)
    tones.forEach((t, i) => {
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
    this.lastOutline = outline
    const onBody = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && body[y * W + x] === 1

    this.faceParts = { eyes: [], mouth: [] }
    this.cheekCells = []
    this.mouthCut = false
    this.lastBody = { W, H, body }
    this.faceKey = ''
    if (hasFace && this.faceState) {
      // The face comes only from the discrete face state (faceState.ts): drawn once per state, then stamped as is.
      const s = this.faceState, rig = this.quant.rig(this.face)
      const Mq = deform(s.angle, s.stretch, s.pokeX, s.pokeY)
      const restHead = this.restHead(f.face.sil, Mq, unit, W, H, ax, ay, anchor, outline ? smoothContour : null)
      const k = faceKey(s, rig, [restHead.key, skin.eye, skin.iris, e.lid].join(','))
      let drawn = this.faceCache.get(k)
      if (drawn) {
        this.faceCache.delete(k)
      } else {
        drawn = this.drawFace({ s, rig, rest: anchor, restHead, Mq, unit, W, H, ax, ay, body, skin, lid: e.lid, eyesAt: g => f.face.eyesAt(g, 1) })
        if (this.faceCache.size >= 128) this.faceCache.delete(this.faceCache.keys().next().value!)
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
      // Cheeks take the light of the skin under them; where they sit is part of the face.
      for (const [x, y] of drawn.cheeks) {
        const i = y * W + x, t = tones[i]!
        if (body[i] && t >= 0 && t <= 5) art.cells[i] = skin.blush[t]!
      }
      for (const [x, y, c] of drawn.cells) art.set(x, y, c)
      this.faceParts = drawn.parts
      this.cheekCells = drawn.cheeks
      this.mouthCut = drawn.mouthCut
      this.lastSeat = drawn.seat
    } else {
      this.lastSeat = null
    }
    if (f.checkDraw > .01) this.drawCheck(art, f.checkDraw, unit, toArt, onBody)
    if (f.notif) sphere(f.notif.x, f.notif.y, f.notif.r, 1, { ...skin, ramp: ['#7c1f52', '#a72a5b', '#d93d63', '#f75f70', '#ff8d88', '#ffc0ad'], bounce: '#a72a5b', rim: '#ff8d88' })
    if (!f.dotsBehind) dots()
    arcs('front')
    this.headAt = this.toScreen(r, M, v, anchor.x, anchor.y)
    const finish: Finish | undefined = outline
      ? { key: outline.map(p => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' '), draw: (ctx, s) => smoothEdgeFinish(ctx, s, outline, skin) }
      : undefined
    this.head.show(art, ax, ay, this.headAt.x, this.headAt.y, v, finish)
  }

  /**
   * The rest outline in the face's own frame (the grid anchored on the rest centre, through the face's own squash and
   * stretch cells): the cells the face may use, at least REST_INSET inside it and, on a smooth edge, inside the smooth
   * silhouette too. It depends only on discrete things, so it is worked out again only when the head shape, the state's
   * pose or a squash cell changes.
   */
  private restHead(sil: BotFrame['face']['sil'], Mq: Deform, unit: number, W: number, H: number, ax: number, ay: number, anchor: Pt,
    smooth: typeof smoothContour | null): RestHead {
    let h = 0
    for (let i = 0; i < sil.radii.length; i++) h = (h * 31 + Math.round(sil.radii[i]! * 1e4)) % 1000000007
    const key = [h, sil.rot, sil.sx, sil.sy, sil.cx, sil.cy, Mq.a, Mq.b, Mq.c, Mq.d, unit, W, anchor.x, anchor.y, smooth ? 's' : 'p']
      .map(n => typeof n === 'number' ? Math.round(n * 1e4) : n).join(',')
    if (this.rest?.key === key) return this.rest
    const { cx, cy, radii, radius, mean, least } = polarRadii(toPoints(sil, 100))
    const iq = invert(Mq)
    const restTones = new Int16Array(W * H).fill(-1)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = (x + .5 - ax) * unit, dy = (y + .5 - ay) * unit
      const X = anchor.x + iq.a * dx + iq.c * dy - cx, Y = anchor.y + iq.b * dx + iq.d * dy - cy
      const rr = radius(X, Y) - REST_INSET
      if (rr > 0 && X * X + Y * Y < rr * rr) restTones[y * W + x] = 0
    }
    // The body raster removes unsupported edge pixels, including at the tips of stars and inside narrow notches.
    // Run the same cleanup before reserving room around each feature, so those pixels cannot count as padding.
    cleanup(restTones, W, H)
    const safe = Uint8Array.from(restTones, tone => tone >= 0 ? 1 : 0)
    if (smooth) {
      // A smooth edge clips the art to a softened outline and strokes a rim over its inside: the face keeps clear of both.
      const toArtQ = (x: number, y: number) => { const p = apply(Mq, x - anchor.x, y - anchor.y); return { x: ax + p.x / unit, y: ay + p.y / unit } }
      const poly = smooth(radii, STEPS, cx, cy, toArtQ), rim = SMOOTH_RIM_CELLS / 2
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x
        if (safe[i] && !squareInside(poly, x, y, rim)) safe[i] = 0
      }
    }
    // Deep notches bring the features closer to the centre. Use only the resting shape so breathing cannot move them.
    const hug = mean > 1 ? clamp(least / mean, .72, 1) : 1
    this.rest = { key, safe, radius, cx, cy, hug }
    return this.rest
  }

  /**
   * Draws one face from its discrete state alone: the eye gaze and face turn cells, blink, sizes, pull, poke, and the mouth
   * and cheek springs, in the face's own frame (the grid anchored on the rest centre). Unstretched, it fits inside the
   * rest outline (RestHead) with a pixel to spare, so it is a pure function of the state; stretched, it is seated in the
   * live stretched body, and that seat is kept with the face in the cache.
   */
  private drawFace(o: { s: FaceState; rig: Record<RigName, number>; rest: Pt; restHead: RestHead; Mq: Deform
    unit: number; W: number; H: number; ax: number; ay: number; body: Uint8Array; skin: Skin; lid: number; /** The eyes, open, at a gaze. */ eyesAt: (gaze: FaceState['turn']) => RenderedEye[] }): FaceDrawn {
    const { s, rig, rest, restHead, Mq, unit, W, H, ax, ay, body, skin } = o
    const toArt = (x: number, y: number) => { const p = apply(Mq, x - rest.x, y - rest.y); return { x: ax + p.x / unit, y: ay + p.y / unit } }
    const turn = headBasis(s.turn.yaw, s.turn.pitch, s.turn.roll)
    const lid = Math.max(o.lid, clamp(rig.lids), smooth(.25, .85, rig.arch))
    const { radius, hug } = restHead
    const faceArt = hug < 1 ? (x: number, y: number) => toArt(rest.x + (x - rest.x) * hug, rest.y + (y - rest.y) * hug) : toArt
    const eyes = this.faceEyes
    const inGrid = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H
    // A whole pixel of head remains around each feature, including on the minimum-size sprite.
    const safe = restHead.safe
    const inSafe = (x: number, y: number) => inGrid(x, y) && safe[y * W + x] === 1
    const clear = (x: number, y: number) => {
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (!inSafe(x + i, y + j)) return false
      return true
    }
    // Cheeks face with the coarse turn. Reserve their cells before the eyes move on the finer gaze grid.
    let cheeks: [number, number][] = []
    if (rig.blush > .4) {
      const edge = rig.blush - .04, iq = invert(Mq)
      const cheekFits = s.stretch > 1 ? inSafe : clear
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (!inSafe(x, y)) continue
        const dx = (x + .5 - ax) * unit, dy = (y + .5 - ay) * unit
        const X = rest.x + iq.a * dx + iq.c * dy - restHead.cx, Y = rest.y + iq.b * dx + iq.d * dy - restHead.cy
        const R = radius(X, Y), q = (X * X + Y * Y) / (R * R || 1)
        if (q >= 1) continue
        const d: V3 = [X / R, Y / R, Math.sqrt(1 - q)]
        if (dot(d, turn.f) <= 0) continue
        const a = dot(d, turn.right), b = dot(d, turn.down)
        if ([-1, 1].some(side => ((a - side * .5) / .125) ** 2 + ((b - .3) / .075) ** 2 < edge) && cheekFits(x, y)) cheeks.push([x, y])
      }
    }
    const sheet = new Art(W, H)
    let parts: FaceDrawn['parts']
    let seatOut: FaceSeat | null = null
    let mouthWhole = true
    if (s.stretch > 1) {
      // Stretched: draw the face unclipped on its own sheet, then seat it inside the body as one piece.
      const basis = headBasis(s.gaze.yaw, s.gaze.pitch, s.gaze.roll)
      // A face too big for the stretched body shrinks a step at a time until it fits.
      // Full margin first; a head pulled thin drops to what its narrow side can hold only when nothing else fits.
      let bx0 = W, bx1 = -1, by0 = H, by1 = -1
      body.forEach((b, i) => { if (b) { const x = i % W, y = Math.floor(i / W); bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); by0 = Math.min(by0, y); by1 = Math.max(by1, y) } })
      const widest = faceMargin(200 / unit), narrowest = Math.min(widest, faceMargin(Math.min(bx1 - bx0 + 1, by1 - by0 + 1)))
      let margin = widest
      let eyeCells: Cell[] = [], mouth: Cell[] = []
      found: for (margin = widest; margin >= narrowest; margin--) for (const shrink of [1, .85, .7, .55, .4, .3]) {
        const trial = new Art(W, H)
        const eyeLow = this.drawEyes(trial, s, rig, eyes, unit, ax, ay, faceArt, inGrid, skin, lid, true, shrink)
        const isEye = new Set(this.eyeCells.flat().map(([x, y]) => y * W + x))
        this.drawMouth(trial, rig, basis, rest, radius, unit, faceArt, inGrid, skin, eyeLow, shrink)
        eyeCells = []; mouth = []
        trial.cells.forEach((c, i) => { if (c) (isEye.has(i) ? eyeCells : mouth).push([i % W, Math.floor(i / W), c]) })
        const inner = innerMask(body, W, H, margin), together = movesToward([...eyeCells, ...mouth], ax, ay, W, H)
        if (together.some(mv => fits(eyeCells, mv, inner, W, H) + fits(mouth, mv, inner, W, H) === eyeCells.length + mouth.length)) break found
      }
      margin = Math.max(margin, narrowest)
      const seat = seatFace(sheet, eyeCells, mouth, body, W, H, ax, ay, margin)
      const placedSet = new Set(seat.placed.map(([x, y]) => y * W + x))
      const seatedEyes = this.eyeCells.map(cells => cells.map(([x, y]) => [x + seat.dx, y + seat.dy] as [number, number]).filter(([x, y]) => placedSet.has(y * W + x)))
      const eyeSet = new Set(seatedEyes.flat().map(([x, y]) => y * W + x))
      parts = { eyes: seatedEyes.filter(c => c.length), mouth: seat.placed.filter(([x, y]) => !eyeSet.has(y * W + x)) }
      seatOut = { W, H, margin, body, dx: seat.dx, dy: seat.dy, dropped: seat.dropped, face: seat.placed,
        eyes: this.eyeCells.map(cells => cells.map(([x, y]) => [x + seat.dx, y + seat.dy] as [number, number])) }
      // The cheeks move with the seated face and stay on the stretched body.
      const inner = innerMask(body, W, H, 1)
      cheeks = cheeks.map(([x, y]): [number, number] => [x + seat.dx, y + seat.dy])
        .filter(([x, y]) => inGrid(x, y) && inner[y * W + x] === 1)
    } else {
      // The mouth faces where the head turns (the coarse turn cell) and sits below the eyes as they are at that turn; the
      // eyes then look on their fine cells but never come down to the mouth: a small look moves the eyes alone.
      // The mouth's floor is read off the eyes open, so a blink never moves the mouth. A turn so far that even a narrow
      // mouth would leave the head brings the mouth back toward the front a quarter of the turn at a time, until it fits
      // whole.
      // On a head with little room under the eyes (the capsule in the top bar button), the eyes sit a pixel or two higher,
      // and then draw a step smaller, until the whole mouth fits below them. That fit is chosen once with the face turned to
      // the front, so it belongs to the head and the expression: a look or a turn never lifts or shrinks the eyes.
      const tryMouth = (fitting: { shrink: number; lift: number }, k: number, sheet: Art) => {
        const g = { yaw: s.turn.yaw * k, pitch: s.turn.pitch * k, roll: s.turn.roll }
        const eyeLowAtTurn = this.drawEyes(new Art(W, H), s, rig, o.eyesAt(g), unit, ax, ay, faceArt, clear, skin, lid, false, fitting.shrink, Infinity, fitting.lift)
        return this.drawMouth(sheet, rig, k === 1 ? turn : headBasis(g.yaw, g.pitch, g.roll), rest, radius, unit, faceArt, clear, skin, eyeLowAtTurn)
      }
      const fits = 200 / unit < SMALL_FACE_DIAMETER ? SMALL_EYE_FITS : EYE_FITS
      const eyeFit = fits.find(fitting => tryMouth(fitting, 0, new Art(W, H))) ?? fits[0]!
      let mouthSheet = new Art(W, H)
      for (const k of [1, .75, .5, .25, 0]) {
        mouthSheet = new Art(W, H)
        mouthWhole = tryMouth(eyeFit, k, mouthSheet)
        if (mouthWhole) break
      }
      if (!mouthWhole) {
        // Seat the compact mouth first when a tiny face needs the eyes to move farther up.
        mouthSheet = new Art(W, H)
        if (200 / unit < SMALL_FACE_DIAMETER) {
          mouthWhole = this.drawMouth(mouthSheet, rig, headBasis(0, 0, s.turn.roll), rest, radius, unit, faceArt, clear, skin, ay - 2)
        } else {
          tryMouth(eyeFit, 1, mouthSheet)
        }
      }
      const mouth: [number, number][] = []
      mouthSheet.cells.forEach((c, i) => { if (c) mouth.push([i % W, Math.floor(i / W)]) })
      const mouthTop = mouth.length ? Math.min(...mouth.map(c => c[1])) : Infinity
      const cheekKeys = new Set(cheeks.map(([x, y]) => y * W + x))
      const eyeFits = (x: number, y: number) => clear(x, y) && !cheekKeys.has(y * W + x)
      this.drawEyes(sheet, s, rig, eyes, unit, ax, ay, faceArt, eyeFits, skin, lid, false, eyeFit.shrink, mouthTop - 2, eyeFit.lift)
      mouthSheet.cells.forEach((c, i) => { if (c) sheet.cells[i] = c })
      parts = { eyes: this.eyeCells.filter(c => c.length), mouth }
    }
    const cells: [number, number, string][] = []
    sheet.cells.forEach((c, i) => { if (c) cells.push([i % W, Math.floor(i / W), c]) })
    return { cells, parts, cheeks, mouthCut: !mouthWhole, seat: seatOut, sig: cells.map(c => c.join(',')).join(';') }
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

  /**
   * Draws both eyes. `fit` says which cells an eye may use (the face's margin is already in it); an eye steps toward the
   * head's centre to fit, and draws a size smaller only when no step fits. No eye cell goes below `maxLow`.
   */
  private drawEyes(art: Art, s: FaceState, rig: Record<RigName, number>, eyes: RenderedEye[], unit: number, ax: number, ay: number,
    toArt: (x: number, y: number) => Pt, fit: (x: number, y: number) => boolean, skin: Skin, lid: number, matchEyes = false, shrink = 1, maxLow = Infinity, lift = 0): number {
    const happy = rig.arch > .4
    // Keep eyes crisp and un-sheared during elastic stretch: position follows the stretched body via toArt(),
    // while eye shape takes only gentle axis-aligned poke and damped stretch scaling.
    const stretchExcess = Math.max(0, s.stretch - 1)
    const pullCos = Math.abs(Math.cos(s.angle))
    const pullSin = Math.abs(Math.sin(s.angle))
    const eyeScaleX = clamp(s.pokeX * (1 + stretchExcess * (0.28 * pullCos - 0.12 * pullSin)), 0.85, 1.18)
    const eyeScaleY = clamp(s.pokeY * (1 + stretchExcess * (0.28 * pullSin - 0.12 * pullCos)), 0.85, 1.18)
    const tiny = 200 / unit < SMALL_FACE_DIAMETER
    let maxEyeLow = -Infinity
    const target = art, drawn: Art[] = []
    for (const [index, eye] of eyes.entries()) {
      const cell = s.eyes[index]
      if (!cell?.shown) continue
      // Each eye paints its own sheet so a stretched face can give both eyes one shape.
      art = new Art(target.w, target.h)
      drawn.push(art)
      const eyeSize = { hw: cell.hw, hh: cell.hh }, baseHh = eyeSize.hh * shrink
      const [a, b, c, g, ex, ey] = numbers(eye.matrix) as [number, number, number, number, number, number]
      const open = Math.max(.02, 1 - lid)
      let A = eyeScaleX * a, B = eyeScaleY * b, C = eyeScaleX * c, D = eyeScaleY * g
      // A pixel eye is never rotated: it stands upright on the grid, and a real lean shows as a sloped lid instead,
      // so every frame is one clean block (a rotated pill turns into an S or Z of loose pixels on a small grid).
      const lean = Math.atan2(-C, D), tilt = lean * smooth(.27, .5, Math.abs(lean))
      const sx = Math.hypot(A, B), sy = Math.hypot(C, D)
      // Every input here is a cell centre from the face state, so no rounding below can flip on a creeping value.
      const at = toArt(ex, ey), raw = { x: at.x, y: at.y - lift }
      const smallestEye = (): [number, number][] => {
        if (!tiny) return []
        const dot: [number, number][] = [[Math.floor(raw.x), Math.min(maxLow, Math.floor(raw.y))]]
        const other = drawn.at(-2)?.cells
        const free = (x: number, y: number) => y <= maxLow && fit(x, y) && !other?.[y * target.w + x]
        return fitWhole(dot, free) ?? stepToward(dot, free, ax, ay) ?? []
      }
      const rawHalf = eyeSize.hh * sy / unit * open * shrink
      const rawHalfWide = eyeSize.hw * sx / unit * shrink
      const closing = lid > .55 || open < .45
      // Shrinking to fit never shuts an open eye: the open or closed choice is made at full size.
      if (closing && rawHalf / shrink < 1.45 || (!closing && rawHalf / shrink < .85 && baseHh / shrink < 12)) {
        // Closed: one drawn lash, bowed up when happy and down when resting, symmetric on the grid.
        const minHalfWidth = tiny ? 1.5 : 2.4
        let cells = lashCells(raw.x, raw.y, Math.max(minHalfWidth, rawHalfWide * 1.15), happy)
        const over = Math.max(...cells.map(c => c[1])) - maxLow
        if (over > 0) cells = cells.map(([x, y]) => [x, y - over] as [number, number])
        const lashFit = (x: number, y: number) => y <= maxLow && fit(x, y)
        const placed = fitWhole(cells, lashFit) ?? stepToward(cells, lashFit, ax, ay) ?? fitFeature(cells, lashFit)
        for (const [x, y] of placed.length ? placed : smallestEye()) {
          art.set(x, y, skin.eye)
          if (y > maxEyeLow) maxEyeLow = y
        }
        continue
      }
      // Keep open squinting/angry/small eyes solid on the pixel grid instead of collapsing into 1px speckles.
      const targetW = Math.max(2, Math.round(Math.max(.95, rawHalfWide) * 2))
      const targetH = Math.max(2, Math.round(Math.max(closing ? 0 : 1.15, rawHalf) * 2))
      const seatAt = (n: number, dim: number) => (dim % 2 ? Math.floor(n) - (dim - 1) / 2 : Math.round(n) - dim / 2)
      // The whole eye stays inside its margin: it steps toward the head's centre rather than being cut, and only when no
      // step fits does it draw a size smaller. It is never clipped into a broken shape.
      let cells: [number, number][] = []
      for (let w = targetW, h = targetH; !cells.length; w = Math.max(2, w - 1), h = Math.max(2, h - 1)) {
        const sprite = eyeSprite(w, h, tilt)
        const x0 = seatAt(raw.x, w), y0 = Math.min(seatAt(raw.y, h), maxLow - h + 1)
        const fitsAt = (dx: number, dy: number) => y0 + dy + h - 1 <= maxLow && sprite.cells.every(([x, y]) => fit(x0 + dx + x, y0 + dy + y))
        const toward = (d: number, c: number) => (d > c + .5 ? -1 : d < c - .5 ? 1 : 0)
        const stepX = toward(x0 + w / 2, ax), stepY = toward(y0 + h / 2, ay)
        const tries: [number, number][] = [[0, 0]]
        for (let k = 1; k <= 4; k++) tries.push([stepX * k, stepY * k], [stepX * k, 0], [0, stepY * k], [stepX * k, stepY * (k - 1)], [stepX * (k - 1), stepY * k])
        if (w === 2 && h === 2 && tiny) {
          // A cheek can block the last inward seat on a shallow head. Try a whole eye farther to its own side.
          const outward = index === 0 ? -1 : 1
          for (let k = 1; k <= 3; k++) tries.push([outward * k, 0], [outward * k, stepY], [outward * k, stepY * 2])
        }
        const move = tries.find(([mx, my]) => fitsAt(mx, my))
        if (move) cells = sprite.cells.map(([x, y]) => [x0 + move[0] + x, y0 + move[1] + y] as [number, number])
        else if (w === 2 && h === 2) { cells = sprite.cells.map(([x, y]) => [x0 + x, y0 + y] as [number, number]).filter(([x, y]) => fit(x, y)); break }
      }
      if (!cells.length) cells = smallestEye()
      if (!cells.length) continue
      const key = (x: number, y: number) => y * art.w + x
      const taken = new Set(cells.map(([x, y]) => key(x, y)))
      const inside = (x: number, y: number) => taken.has(key(x, y))
      const interior = (x: number, y: number) => inside(x, y) && inside(x - 1, y) && inside(x + 1, y) && inside(x, y - 1) && inside(x, y + 1)
      const top = Math.min(...cells.map(p => p[1])), low = Math.max(...cells.map(p => p[1]))
      const left = Math.min(...cells.map(p => p[0])), right = Math.max(...cells.map(p => p[0]))
      const tall = low - top + 1, wide = right - left + 1
      if (low > maxEyeLow) maxEyeLow = low
      for (const [x, y] of cells) art.set(x, y, skin.eye)
      if (tall >= 4 && wide >= 3) {
        const glow = Math.max(1, Math.round(tall * .24))
        for (const [x, y] of cells) if (y >= low - glow && interior(x, y)) art.set(x, y, skin.iris)
      }
      if (tall < 3 || wide < 2) continue
      // The main glint faces the key light, so it stays upper left whichever way Sema looks. It sits inside the
      // eye's dark edge whenever the eye has an inside, so the eye always keeps its outline.
      const size = tall >= 7 && wide >= 5 ? 2 : 1
      let glint: [number, number] | null = null
      for (let y = top; y <= low && !glint; y++) for (let x = left; x <= right && !glint; x++) {
        let ok = true
        for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) ok &&= interior(x + i, y + j)
        if (ok) glint = [x, y]
      }
      if (!glint && wide < 3) {
        const row = cells.filter(p => p[1] === top + 1).map(p => p[0])
        if (row.length) glint = [Math.min(...row), top + 1]
      }
      if (glint) for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) art.set(glint[0] + i, glint[1] + j, skin.glint)
      const footY = tall >= 6 ? low - 2 : low - 1
      const foot = cells.filter(p => p[1] === footY && interior(p[0], p[1])).map(p => p[0])
      if (tall >= 5 && wide >= 4 && foot.length >= 1) {
        const fx = Math.max(...foot)
        if (!glint || Math.abs(fx - glint[0]) > size || Math.abs(footY - glint[1]) > size) art.set(fx, footY, skin.glint)
      }
    }
    art = target
    const sheets = drawn.map(sheet => sheet.cells.flatMap((c, i) => c ? [[i % art.w, Math.floor(i / art.w), c] as const] : []))
      .filter(cells => cells.length)
    // Two eyes always keep a clear pixel between them: the side of each that faces the other gives way a column at a time.
    const shapeOf = (cells: readonly (readonly [number, number, string])[]) => {
      const x0 = Math.min(...cells.map(c => c[0])), y0 = Math.min(...cells.map(c => c[1]))
      return cells.map(c => `${c[0] - x0},${c[1] - y0}`).sort().join(' ')
    }
    // Two eyes of one shape that have to give way still end as one shape, the same pair a stretched face draws, so the
    // face does not change the moment a spring's last bit of stretch runs out.
    const twins = sheets.length === 2 && shapeOf(sheets[0]!) === shapeOf(sheets[1]!)
    let gaveWay = false
    if (sheets.length === 2) {
      const [l, r] = (sheets[0]!.reduce((t, c) => t + c[0], 0) / sheets[0]!.length) <= (sheets[1]!.reduce((t, c) => t + c[0], 0) / sheets[1]!.length) ? [0, 1] : [1, 0]
      const touching = () => {
        const set = new Set(sheets[l]!.map(c => c[1] * art.w + c[0]))
        return sheets[r]!.some(([x, y]) => set.has(y * art.w + x) || set.has(y * art.w + x - 1) || set.has((y - 1) * art.w + x) || set.has((y + 1) * art.w + x))
      }
      const span = (k: number) => { const xs = sheets[k]!.map(c => c[0]); return Math.max(...xs) - Math.min(...xs) + 1 }
      for (let guard = 0; guard < 6 && touching(); guard++) {
        const k = span(l) >= span(r) ? l : r
        if (span(k) <= 1) break
        const edge = k === l ? Math.max(...sheets[k]!.map(c => c[0])) : Math.min(...sheets[k]!.map(c => c[0]))
        sheets[k] = sheets[k]!.filter(c => c[0] !== edge)
        gaveWay = true
      }
    }
    // Whatever gave way, an eye's edge is its dark colour: a highlight or iris never sits on the outline.
    for (const cells of sheets) {
      const xs = cells.map(c => c[0]), set = new Set(cells.map(c => c[1] * art.w + c[0]))
      if (Math.max(...xs) - Math.min(...xs) < 2) continue
      for (const c of cells) {
        const [x, y] = c
        if (!set.has(y * art.w + x - 1) || !set.has(y * art.w + x + 1) || !set.has((y - 1) * art.w + x) || !set.has((y + 1) * art.w + x)) (c as [number, number, string])[2] = skin.eye
      }
    }
    // Both eyes take the smaller eye's pixels, each seated on its own centre: a squint, never a lopsided pair. Each seat
    // must fit (a pixel nudge toward the head's centre is allowed); when one cannot, the eyes stay as drawn.
    const centre = (cells: typeof sheets[number]) => {
      const xs = cells.map(c => c[0]), ys = cells.map(c => c[1])
      return [Math.min(...xs) + Math.max(...xs), Math.min(...ys) + Math.max(...ys)] as const
    }
    const model = sheets.length > 1 ? sheets.reduce((a, b) => b.length < a.length ? b : a) : []
    const fitsAt = (o: [number, number]) => model.every(([x, y]) => fit(x + o[0], y + o[1]))
    let offsets: [number, number][] | null = null
    if ((matchEyes || (twins && gaveWay)) && sheets.length > 1) {
      const [mx, my] = centre(model)
      offsets = sheets.map(cells => {
        const [sx, sy] = centre(cells), o: [number, number] = [Math.round((sx - mx) / 2), Math.round((sy - my) / 2)]
        if (fitsAt(o)) return o
        const cx = (sx / 2 + .5), cy = (sy / 2 + .5), tx = cx > ax ? -1 : 1, ty = cy > ay ? -1 : 1
        for (const [i, j] of [[tx, 0], [0, ty], [tx, ty]] as const) { const n: [number, number] = [o[0] + i, o[1] + j]; if (fitsAt(n)) return n }
        return null
      }) as [number, number][]
      if (offsets.some(o => !o)) offsets = null
    }
    // The shared shape can be wider than the eye it replaces: the pair moves apart until a clear pixel is between them,
    // each step moving the eye that still fits there. A pair that cannot part stays as drawn.
    if (offsets && offsets.length === 2) {
      const o = offsets
      const [l, r] = o[0]![0] <= o[1]![0] ? [0, 1] : [1, 0]
      const near = () => {
        const set = new Set(model.map(([x, y]) => (y + o[l]![1]) * art.w + x + o[l]![0]))
        return model.some(([x, y]) => { const X = x + o[r]![0], Y = y + o[r]![1]; return [[0, 0], [-1, 0], [0, -1], [0, 1]].some(([i, j]) => set.has((Y + j!) * art.w + X + i!)) })
      }
      const tryMove = (e: number) => {
        const moved: [number, number] = [o[e]![0] + (e === r ? 1 : -1), o[e]![1]]
        if (!fitsAt(moved)) return false
        o[e] = moved
        return true
      }
      for (let k = 0; k < 4 && near(); k++) if (!tryMove(k % 2 ? l : r) && !tryMove(k % 2 ? r : l)) break
      if (near()) offsets = null
    }
    if (offsets) {
      maxEyeLow = -Infinity
      this.eyeCells = []
      for (const [dx, dy] of offsets) {
        this.eyeCells.push(model.map(([x, y]) => [x + dx, y + dy]))
        for (const [x, y, c] of model) {
          art.set(x + dx, y + dy, c)
          maxEyeLow = Math.max(maxEyeLow, y + dy)
        }
      }
    } else {
      this.eyeCells = sheets.map(cells => cells.map(([x, y]) => [x, y] as [number, number]))
      for (const cells of sheets) for (const [x, y, c] of cells) art.set(x, y, c)
    }
    return maxEyeLow
  }

  /**
   * Draws the mouth. `fit` says which cells it may use (the face's margin is already in it). A mouth that does not fit
   * whole first slides a little, then draws narrower, a step at a time; it is cut short at its ends only when even the
   * narrowest does not fit, so a mouth is never cut off by the head's edge while a smaller whole one would fit.
   */
  private drawMouth(art: Art, rig: Record<RigName, number>, b: ReturnType<typeof headBasis>, off: Pt, radius: (x: number, y: number) => number,
    unit: number, toArt: (x: number, y: number) => Pt, fit: (x: number, y: number) => boolean, skin: Skin, eyeLow: number, shrink = 1): boolean {
    const steps = [1, .85, .7, .55, .4]
    for (const [n, k] of steps.entries()) {
      const out = this.mouthCells(rig, b, off, radius, unit, toArt, fit, skin, eyeLow, shrink * k)
      if (out.whole || n === steps.length - 1) {
        for (const [x, y, c] of out.cells) art.set(x, y, c)
        return out.whole
      }
    }
    return true
  }

  /** The mouth's cells at one width, and whether they all fit without cutting any off. */
  private mouthCells(rig: Record<RigName, number>, b: ReturnType<typeof headBasis>, off: Pt, radius: (x: number, y: number) => number,
    unit: number, toArt: (x: number, y: number) => Pt, fit: (x: number, y: number) => boolean, skin: Skin, eyeLow: number, shrink: number): { cells: Cell[]; whole: boolean } {
    const none = { cells: [] as Cell[], whole: true }
    const tiny = 200 / unit < SMALL_FACE_DIAMETER
    const seat = (cells: [number, number][]) => {
      // A mouth that does not fit where it hangs may also rise toward the eyes, a row at a time, never into the empty
      // row under them (the narrow lower half of the Jenson star in the top bar button).
      const raised = () => {
        if (!cells.length) return null
        const top = Math.min(...cells.map(c => c[1]))
        for (let up = 1; up <= 3 && top - up >= minMouthY; up++) {
          const whole = fitWhole(cells.map(([x, y]) => [x, y - up] as [number, number]), fit)
          if (whole && Math.min(...whole.map(c => c[1])) >= minMouthY) return whole
        }
        return null
      }
      // On the smallest heads, try a whole two-pixel stroke all the way up to the row below the eyes.
      const compact = () => {
        if (!tiny) return null
        const x = Math.round(centre.x)
        const y = Math.max(Math.floor(centre.y), minMouthY)
        const top = Math.max(y - 4, minMouthY)
        for (let row = y; row >= top; row--) {
          const whole = fitWhole([[x - 1, row], [x, row]], fit)
          if (whole) return whole
        }
        return null
      }
      const whole = (cells.length ? fitWhole(cells, fit) ?? raised() : null) ?? compact()
      return { cells: whole ?? fitFeature(cells, fit), whole: !!whole }
    }
    const m = Object.fromEntries(Object.entries(rig).map(([k, v]) => [k, { x: v }])) as Record<RigName, { x: number }>
    const w = clamp(m.width.x * shrink, .04, .5), open = Math.max(0, m.open.x)
    // One size for the whole mouth, so an uneven silhouette never warps the smile.
    const R = radius(b.f[0] * .93 + b.down[0] * .366, b.f[1] * .93 + b.down[1] * .366)
    // Preserve gentle smiles and frowns on chunkier grids so they curve by at least one art pixel instead of flattening.
    let effCurve = m.curve.x
    if (open < .05 && Math.abs(effCurve) >= .035 && R > 1) {
      const minRad = (unit * 1.25) / R
      if (Math.abs(effCurve) < minRad) effCurve = Math.sign(effCurve) * minRad
    }
    /** Wraps a mouth point around the head, then through the face's squash and stretch. */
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
    if (mid[N / 2]!.z < .12) return none
    const centre = mid[N / 2]!
    // A full empty row between the eyes and the mouth at every size, so they never touch.
    const eyeGap = 2
    const minMouthY = Number.isFinite(eyeLow) ? eyeLow + eyeGap : -Infinity
    const gap = Math.hypot(lower[N / 2]!.x - upper[N / 2]!.x, lower[N / 2]!.y - upper[N / 2]!.y)
    const paint = (out: { cells: [number, number][]; whole: boolean }, color: (x: number, y: number) => string) =>
      ({ cells: out.cells.map(([x, y]) => [x, y, color(x, y)] as Cell), whole: out.whole })
    if (gap < 2.2) {
      const pts = mid.filter(p => p.z > .08)
      if (!pts.length) return none
      // For gentle closed smiles/frowns on chunky grids, draw a clean symmetric pixel arc so it never stair-steps into a lopsided notch.
      const spanPx = Math.hypot(pts.at(-1)!.x - pts[0]!.x, pts.at(-1)!.y - pts[0]!.y)
      if (Math.abs(effCurve) >= .035 && Math.abs(m.skew.x) < .018 && spanPx <= 6.5) {
        const centerPt = mid[N / 2]!
        const baseW = Math.max(shrink < .35 ? 2 : shrink < 1 ? 3 : 4, Math.min(6, Math.round(spanPx) + 1))
        const xStart = Math.round(centerPt.x - baseW / 2)
        const baseY = Math.max(minMouthY, Math.round(centerPt.y))
        const liftDir = effCurve > 0 ? -1 : 1
        const cornerY = baseY + liftDir
        const safeShift = Math.max(0, minMouthY - Math.min(baseY, cornerY))
        const rowMid = baseY + safeShift
        const rowEnd = cornerY + safeShift
        const arc: [number, number][] = []
        for (let i = 0; i < baseW; i++) arc.push([xStart + i, i === 0 || i === baseW - 1 ? rowEnd : rowMid])
        return paint(seat(arc), () => skin.mouth)
      }
      const lineCells = mouthLine(pts)
      const shiftY = lineCells.length ? Math.max(0, minMouthY - Math.min(...lineCells.map(p => p[1]))) : 0
      return paint(seat(lineCells.map(([x, y]) => [x, y + shiftY] as [number, number])), () => skin.mouth)
    }
    const block = mouthBlock(upper, lower)
    const blockTop = Math.min(...block.map(p => p[1]))
    // Below the eyes by a whole shift, never cut by them, so the lips keep their shape.
    const drop = Math.max(0, minMouthY - blockTop)
    const placed = seat(block.map(([x, y]) => [x, y + drop] as [number, number]))
    const cells = new Map<number, [number, number]>()
    for (const [x, y] of placed.cells) cells.set(y * 4096 + x, [x, y])
    const has = (x: number, y: number) => cells.has(y * 4096 + x)
    const xs = [...cells.values()].map(p => p[0]), ys = [...cells.values()].map(p => p[1])
    if (!xs.length) return { cells: [], whole: placed.whole }
    const x0 = Math.min(...xs), x1 = Math.max(...xs)
    const tx = (x0 + x1 + 1) / 2, deepest = Math.max(...ys) + 1
    return paint(placed, (x, y) => {
      const edge = !has(x - 1, y) || !has(x + 1, y) || !has(x, y - 1) || !has(x, y + 1)
      const tongue = !edge && gap > 3.6 && ((x + .5 - tx) / ((x1 - x0 + 1) * .36)) ** 2 + ((y + .5 - deepest) / (gap * .6)) ** 2 < 1
      return edge ? skin.mouth : tongue ? skin.tongue : skin.inside
    })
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
