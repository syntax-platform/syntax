import type { BotFrame, RenderedEye } from '../bloub'
import { Art, cleanup, dissolve, pixelLine, seams } from './art'
import { FaceRig } from './face'
import { FaceQuantizer, GridCell, RETURN_SEC, faceKey, sameApartFromGaze, type FaceState, type RigName } from './faceState'
import { apply, bendNormal, clamp, deform, dot, headBasis, invert, norm, smooth, type Deform, type V3 } from './math'
import { SKINS, SPEC, edgeLight, tinted, tone, toneColor, type Skin } from './shade'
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
  return { hw, hh }
}

/**
 * A clean pixel eye, w by h art pixels, upright on the grid. Its corners round off by size, and a tilt (radians, positive
 * leans the top edge down to the right) cuts the lid on a staircase. Every row and every column is one run, and the rows
 * nest outward from the widest, so no frame can make an S, a Z or a loose pixel.
 */
export function eyeSprite(w: number, h: number, tilt = 0): { cells: [number, number][] } {
  const big = Math.min(w, h) >= 7, side = big ? 2 : w >= 4 && h >= 4 ? 1 : 0
  const trim = (x: number) => { const d = Math.min(x, w - 1 - x); return d === 0 ? side : big && d === 1 ? 1 : 0 }
  // A low, wide eye is half shut: its lid is a straight line over a round bottom.
  const halfShut = w >= 4 && !tilt && (h === 3 || h === 4)
  const slope = clamp(Math.tan(tilt), -.5, .5), maxCut = Math.max(0, h - 3)
  const lidCut = (x: number) => Math.min(maxCut, Math.round(Math.abs(slope) * (slope > 0 ? x : w - 1 - x) - .25))
  const cells: [number, number][] = []
  for (let x = 0; x < w; x++) {
    const edge = halfShut && (x === 0 || x === w - 1) ? 1 : trim(x), t = Math.max(halfShut || tilt ? 0 : edge, lidCut(x)), b = edge
    for (let y = t; y < h - b; y++) cells.push([x, y])
  }
  return { cells }
}

/**
 * Colours finished eyes: dark all over, a soft iris low inside, and one shine upper left, toward the light. Iris and shine
 * go only where dark surrounds them, so an eye always keeps its whole outline, and an eye two pixels wide is solid dark.
 * A half shut or scowling eye keeps its shine, so it never looks empty. Shines come as a pair: an upright eye with no room for one leaves the other without it too. There is never a second
 * shine lower down: it made each eye read white, black, white (owner, N112).
 */
export function paintEyes(art: Art, eyes: readonly (readonly [number, number])[][], skin: Skin) {
  const shines: { x: number; y: number; size: number }[] = []
  let paired = true
  for (const cells of eyes) {
    const taken = new Set(cells.map(([x, y]) => `${x},${y}`)), inside = (x: number, y: number) => taken.has(`${x},${y}`)
    const interior = (x: number, y: number) => inside(x, y) && inside(x - 1, y) && inside(x + 1, y) && inside(x, y - 1) && inside(x, y + 1)
    const xs = cells.map(c => c[0]), ys = cells.map(c => c[1]), top = Math.min(...ys), low = Math.max(...ys)
    const tall = low - top + 1, wide = Math.max(...xs) - Math.min(...xs) + 1
    const glow = wide >= 4 && tall >= 6 ? (tall >= 10 ? 2 : 1) : -1
    for (const [x, y] of cells) art.set(x, y, y >= low - glow && interior(x, y) ? skin.iris : skin.eye)
    const size = tall >= 7 && wide >= 5 ? 2 : 1
    const spot = tall >= 3 && [...cells].sort((p, q) => p[1] - q[1] || p[0] - q[0])
      .find(([x, y]) => interior(x, y) && interior(x + size - 1, y) && interior(x, y + size - 1) && interior(x + size - 1, y + size - 1))
    if (spot) shines.push({ x: spot[0], y: spot[1], size })
    else if (tall > wide) paired = false
  }
  if (paired) for (const { x, y, size } of shines) for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) art.set(x + i, y + j, skin.glint)
}

/**
 * A closed eye's lash, about 2*half pixels across, symmetric on the grid: arched up into a soft cap when happy, bowed
 * down into a resting curve otherwise. One pixel thick (two on a wide lash), and each column one run, so it never kinks.
 */
export function lashCells(cx: number, cy: number, half: number, happy: boolean): [number, number][] {
  const n = Math.max(3, Math.round(half * 2)), x0 = Math.round(cx - n / 2), y0 = Math.round(cy), mid = (n - 1) / 2
  const depth = n >= 8 || (happy && n >= 6) ? 2 : 1, thick = n >= 5 ? 2 : 1, out: [number, number][] = []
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

/**
 * An open mouth, w by h art pixels, the same on both sides: a smile is a bowl with a straight top lip and a round bottom
 * one, anything else is a round mouth.
 */
export function openMouth(w: number, h: number, smiling: boolean): [number, number][] {
  if (!smiling) return eyeSprite(w, h).cells
  const out: [number, number][] = []
  for (let x = 0; x < w; x++) {
    const d = Math.min(x, w - 1 - x), up = d === 0 ? Math.floor(h / 2) : d === 1 && w >= 6 && h >= 4 ? 1 : 0
    for (let y = 0; y < h - up; y++) out.push([x, y])
  }
  return out
}

const SIDEWAYS: readonly (readonly [number, number])[] = [[0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0], [0, 1], [-1, 1], [1, 1], [-3, 0], [3, 0]]
/** A mouth drops clear of the eyes before it leaves their middle. */
const DOWN: readonly (readonly [number, number])[] = [[0, 0], [0, 1], [0, 2], [-1, 0], [1, 0], [-1, 1], [1, 1], [-1, 2], [1, 2], [-2, 1], [2, 1]]

/**
 * Seats a mouth or a lash on the body whole: it moves a few pixels to fit, and if it still does not,
 * it keeps its longest run of whole columns that fit, so a mouth is shortened at its ends but never broken in the middle.
 */
function fitFeature(cells: [number, number][], safe: (x: number, y: number) => boolean, moves = SIDEWAYS): [number, number][] {
  if (!cells.length) return cells
  for (const [dx, dy] of moves) {
    if (cells.every(([x, y]) => safe(x + dx, y + dy))) return dx || dy ? cells.map(([x, y]) => [x + dx, y + dy] as [number, number]) : cells
  }
  const cols = [...new Set(cells.map(c => c[0]))].sort((a, b) => a - b)
  const ok = new Set(cols.filter(x => cells.every(([cx, cy]) => cx !== x || safe(cx, cy))))
  let best: number[] = [], run: number[] = []
  for (const x of cols) { if (ok.has(x) && (!run.length || x === run.at(-1)! + 1)) run.push(x); else run = ok.has(x) ? [x] : []; if (run.length > best.length) best = run.slice() }
  const keep = new Set(best)
  return cells.filter(([x]) => keep.has(x))
}

/** The anchor points of bloub's closed curve. */
function anchors(path: string) {
  const n = numbers(path), out: Pt[] = []
  for (let i = 6; i + 1 < n.length; i += 6) out.push({ x: n[i]!, y: n[i + 1]! })
  return out
}

/**
 * Body pixels kept between the stretched face and the outline. A head under 18 art pixels across on its narrow side
 * (a Sema under about 40px, or one pulled thin) cannot hold two 2px eyes and a mouth inside 2, so it keeps 1, and under 12
 * the face only has to stay on the body.
 */
export const faceMargin = (headArtDiameter: number) => headArtDiameter >= 18 ? 2 : headArtDiameter >= 12 ? 1 : 0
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

/** One face as drawn for one face state: its cells, its parts for tests, and the seat when stretched. */
interface FaceDrawn { cells: [number, number, string][]; sig: string; parts: { eyes: [number, number][][]; mouth: [number, number][] }; seat: FaceSeat | null }

/** The last stretched face as drawn, for tests: art grid cells only. */
export interface FaceSeat { W: number; H: number; margin: number; body: Uint8Array; dx: number; dy: number; dropped: number; face: [number, number][]; eyes: [number, number][][] }

export class LitRenderer {
  readonly face = new FaceRig()
  lastSeat: FaceSeat | null = null
  private eyeCells: [number, number][][] = []
  /** Whether both eyes were last drawn open, which lets the mouth sit closer. */
  private openEyes = true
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
  /** The face as drawn last frame, in art cells of the head layer: each eye's cells and the mouth's. For tests and the dev page. */
  faceParts: { eyes: [number, number][][]; mouth: [number, number][] } = { eyes: [], mouth: [] }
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
    const hasFace = f.eyes.some(eye => eye.alpha > .4)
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
    seams(tones, lights, W, H)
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
    const onBody = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && body[y * W + x] === 1

    this.faceParts = { eyes: [], mouth: [] }
    this.lastBody = { W, H, body }
    this.faceKey = ''
    if (hasFace && this.faceState) {
      // The face comes only from the discrete face state (faceState.ts): drawn once per state, then stamped as is.
      const s = this.faceState, rig = this.quant.rig(this.face), shape = this.quant.shape(mean, least)
      const rest = { x: f.face.rest.x * 100, y: f.face.rest.y * 100 }
      const centre = this.quant.centre((cx - rest.x) / unit, (cy - rest.y) / unit)
      const blush = this.face.blush.x > .4
      const k = faceKey(s, rig, [shape.mean, shape.least, centre.x, centre.y, W, unit.toFixed(4), skin.eye, skin.iris, e.lid, blush].join(','))
      let drawn = this.faceCache.get(k)
      if (drawn) {
        this.faceCache.delete(k)
      } else {
        drawn = this.drawFace({ s, rig, shape, rest, centre, unit, W, H, ax, ay, body, onBody, skin, lid: e.lid, radius, blush })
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
      for (const [x, y, c] of drawn.cells) art.set(x, y, c)
      this.faceParts = drawn.parts
      this.lastSeat = drawn.seat
    } else {
      this.lastSeat = null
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

  /**
   * Draws one face from its discrete state alone: cell-centre gaze, blink, sizes, pull, poke and mouth springs. The live
   * body is read only to keep the face inside the outline, and that choice is kept with the face in the cache.
   */
  private drawFace(o: { s: FaceState; rig: Record<RigName, number>; shape: { mean: number; least: number }; rest: Pt; centre: Pt
    unit: number; W: number; H: number; ax: number; ay: number; body: Uint8Array; onBody: (x: number, y: number) => boolean; skin: Skin; lid: number; radius: (x: number, y: number) => number; blush: boolean }): FaceDrawn {
    const { s, rig, shape, rest, centre, unit, W, H, ax, ay, body, onBody, skin, radius } = o
    const Mq = deform(s.angle, s.stretch, s.pokeX, s.pokeY)
    const toArt = (x: number, y: number) => { const p = apply(Mq, x - rest.x, y - rest.y); return { x: ax + p.x / unit - centre.x, y: ay + p.y / unit - centre.y } }
    const basis = headBasis(s.gaze.yaw, s.gaze.pitch, s.gaze.roll)
    const lid = Math.max(o.lid, clamp(rig.lids), smooth(.25, .85, rig.arch))
    // On a head with deep notches (the Jenson Star, the triangle, the cloud) a face turned to one side would fall into a
    // notch: it draws closer to the centre by how much narrower the head is at its narrowest. A round head is unchanged.
    const hug = shape.mean > 1 ? clamp(shape.least / shape.mean, .72, 1) : 1
    const faceArt = hug < 1 ? (x: number, y: number) => toArt(rest.x + (x - rest.x) * hug, rest.y + (y - rest.y) * hug) : toArt
    const eyes = this.faceEyes
    const sheet = new Art(W, H)
    let parts: FaceDrawn['parts']
    let seatOut: FaceSeat | null = null
    if (s.stretch > 1) {
      // Stretched: draw the face unclipped on its own sheet, then seat it inside the body as one piece.
      const inGrid = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H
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
    } else {
      const eyeLow = this.drawEyes(sheet, s, rig, eyes, unit, ax, ay, faceArt, onBody, skin, lid)
      const mouthSheet = new Art(W, H)
      this.drawMouth(mouthSheet, rig, basis, rest, radius, unit, faceArt, onBody, skin, eyeLow)
      const mouth: [number, number][] = []
      mouthSheet.cells.forEach((c, i) => { if (c) { sheet.cells[i] = c; mouth.push([i % W, Math.floor(i / W)]) } })
      parts = { eyes: this.eyeCells.filter(c => c.length), mouth }
    }
    if (o.blush) this.drawCheeks(sheet, parts.eyes, 200 / unit, onBody, skin)
    const cells: [number, number, string][] = []
    sheet.cells.forEach((c, i) => { if (c) cells.push([i % W, Math.floor(i / W), c]) })
    return { cells, parts, seat: seatOut, sig: cells.map(c => c.join(',')).join(';') }
  }

  /** Cheeks: one small block under each eye's outer corner, so they belong to the eyes and turn with them. */
  private drawCheeks(sheet: Art, eyes: [number, number][][], headArtDiameter: number, onBody: (x: number, y: number) => boolean, skin: Skin) {
    if (eyes.length !== 2 || headArtDiameter < 15) return
    const boxes = eyes.map(cells => { const xs = cells.map(c => c[0]), ys = cells.map(c => c[1]); return { x0: Math.min(...xs), x1: Math.max(...xs), low: Math.max(...ys) } })
    const [l, r] = boxes[0]!.x0 <= boxes[1]!.x0 ? [boxes[0]!, boxes[1]!] : [boxes[1]!, boxes[0]!]
const full = headArtDiameter >= 20 ? 3 : 2, tall = headArtDiameter >= 20 ? 2 : 1, low = Math.max(l.low, r.low) + 1
    const free = (x: number, y: number) => onBody(x - 1, y) && onBody(x + 1, y) && onBody(x, y + 1) && !sheet.cells[y * sheet.w + x]
    // A cheek is whole or it is not there: near the outline it steps in under the eye, then draws a pixel narrower.
    for (const [outer, inward] of [[l.x0 + 1, 1], [r.x1 - 1, -1]] as const) seat: for (const wide of [full, 2]) for (const step of [0, 1, 2]) {
      const cells = Array.from({ length: wide * tall }, (_, i): [number, number] => [outer + inward * (step - 1 - i % wide) + inward, low + Math.floor(i / wide)])
      if (!cells.every(([x, y]) => free(x, y))) continue
      for (const [x, y] of cells) sheet.set(x, y, skin.blush)
      break seat
    }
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

  private drawEyes(art: Art, s: FaceState, rig: Record<RigName, number>, eyes: RenderedEye[], unit: number, ax: number, ay: number,
    toArt: (x: number, y: number) => Pt, onBody: (x: number, y: number) => boolean, skin: Skin, lid: number, matchEyes = false, shrink = 1): number {
    const happy = rig.arch > .4
    const headArtDiameter = 200 / unit
    const protectEdge = headArtDiameter >= 12
    // Keep eyes crisp and un-sheared during elastic stretch: position follows the stretched body via toArt(),
    // while eye shape takes only gentle axis-aligned poke and damped stretch scaling.
    const stretchExcess = Math.max(0, s.stretch - 1)
    const pullCos = Math.abs(Math.cos(s.angle))
    const pullSin = Math.abs(Math.sin(s.angle))
    const eyeScaleX = clamp(s.pokeX * (1 + stretchExcess * (0.28 * pullCos - 0.12 * pullSin)), 0.85, 1.18)
    const eyeScaleY = clamp(s.pokeY * (1 + stretchExcess * (0.28 * pullSin - 0.12 * pullCos)), 0.85, 1.18)
    const seat = (n: number, dim: number) => (dim % 2 ? Math.floor(n) + .5 : Math.round(n))
    let maxEyeLow = -Infinity
    this.openEyes = true
    const target = art, drawn: Art[] = []
    // The head turning makes the far eye narrower on the sphere. On a pixel grid that turns two matching eyes into two
    // different shapes, which reads as a squint or a broken eye, not as a turn. So both eyes take the nearer eye's width and height: each
    // keeps the shape its expression gives it, and the turn shows in where they sit (plan/design/sema.md, "Eyes").
    const shown = eyes.filter((_, i) => s.eyes[i]?.shown)
    const middle = (eye: RenderedEye) => { const n = numbers(eye.matrix); return toArt(n[4]!, n[5]!).x }
    const spans = shown.map(eye => { const [a, b, c, g] = numbers(eye.matrix); return [Math.hypot(a!, b!), Math.hypot(c!, g!)] })
    const shared = spans.length ? [Math.max(...spans.map(v => v[0]!)), Math.max(...spans.map(v => v[1]!))] : [1, 1]
    /** How far apart the two eyes' middles are, in art pixels. */
    const apart = shown.length === 2 ? Math.abs(middle(shown[0]!) - middle(shown[1]!)) : Infinity
    for (const [index, eye] of eyes.entries()) {
      const cell = s.eyes[index]
      if (!cell?.shown) continue
      // Each eye paints its own sheet so a stretched face can give both eyes one shape.
      art = new Art(target.w, target.h)
      drawn.push(art)
      const fit = { hw: cell.hw, hh: cell.hh }, baseHh = fit.hh * shrink
      const [a, b, c, g, ex, ey] = numbers(eye.matrix) as [number, number, number, number, number, number]
      const open = Math.max(.02, 1 - lid)
      let A = eyeScaleX * a, B = eyeScaleY * b, C = eyeScaleX * c, D = eyeScaleY * g
      // A pixel eye is never rotated: it stands upright on the grid, and a real lean shows as a sloped lid instead,
      // so every frame is one clean block (a rotated pill turns into an S or Z of loose pixels on a small grid).
      const lean = Math.atan2(-C, D), tilt = lean * smooth(.27, .5, Math.abs(lean))
      const sx = shared[0]! * Math.hypot(eyeScaleX * a, eyeScaleY * b) / (Math.hypot(a, b) || 1)
      const sy = shared[1]! * Math.hypot(eyeScaleX * c, eyeScaleY * g) / (Math.hypot(c, g) || 1)
      // Every input here is a cell centre from the face state, so no rounding below can flip on a creeping value.
      const raw = toArt(ex, ey)
      const rawHalf = fit.hh * sy / unit * open * shrink
      const rawHalfWide = fit.hw * sx / unit * shrink
      const closing = lid > .55 || open < .45
      // Shrinking to fit never shuts an open eye: the open or closed choice is made at full size.
      if (closing && rawHalf / shrink < 1.45 || (!closing && rawHalf / shrink < .85 && baseHh / shrink < 12)) {
        this.openEyes = false
        // Closed: one drawn lash, bowed up when happy and down when resting, symmetric on the grid.
        // It leaves room for the other eye's, and where the head is too narrow for it, it is drawn a pixel shorter rather than cut.
        let half = Math.min(Math.max(2.4, rawHalfWide * 1.15), apart / 2 - .75), cells = lashCells(raw.x, raw.y, half, happy), seated = fitFeature(cells, onBody)
        while (seated.length < cells.length && half > 1.5) { half -= .5; cells = lashCells(raw.x, raw.y, half, happy); seated = fitFeature(cells, onBody) }
        for (const [x, y] of seated) {
          art.set(x, y, skin.eye)
          if (y > maxEyeLow) maxEyeLow = y
        }
        continue
      }
      // Keep open squinting/angry/small eyes solid on the pixel grid instead of collapsing into 1px speckles.
      let targetW = Math.max(2, Math.round(Math.max(.95, rawHalfWide) * 2))
      let targetH = Math.max(2, Math.round(Math.max(closing ? 0 : 1.15, rawHalf) * 2))
      // A narrowed eye keeps room for its shine, and a scowling or pleading one for its slope.
      if (!closing && targetW >= 3) targetH = Math.max(targetH, tilt ? targetW : 3)
      // The small face is drawn for its size, not shrunk into it: an open eye is a tall bead, 3 by 5, 3 by 4, 2 by 4 or 2 by 3.
      if (headArtDiameter < 20 && shrink === 1 && !closing && !tilt && targetH >= 3 && baseHh >= 20) {
        targetW = headArtDiameter >= 12 ? 3 : 2
        targetH = headArtDiameter >= 15 ? 5 : headArtDiameter >= 10 ? 4 : 3
      }
      const seatAt = (n: number, dim: number) => (dim % 2 ? Math.floor(n) - (dim - 1) / 2 : Math.round(n) - dim / 2)
      // The whole eye stays a body pixel away from the outline: it steps toward the head's centre rather than being cut,
      // and only when no step fits does it draw a size smaller. It is never clipped into a broken shape.
      const clear = (x: number, y: number) => onBody(x, y) && (!protectEdge || (onBody(x - 1, y) && onBody(x + 1, y) && onBody(x, y - 1) && onBody(x, y + 1)))
      let cells: [number, number][] = []
      for (let w = targetW, h = targetH; !cells.length; w = Math.max(2, w - 1), h = Math.max(2, h - 1)) {
        const sprite = eyeSprite(w, h, tilt)
        const x0 = seatAt(raw.x, w), y0 = seatAt(raw.y, h)
        const fitsAt = (dx: number, dy: number) => sprite.cells.every(([x, y]) => clear(x0 + dx + x, y0 + dy + y))
        const toward = (d: number, c: number) => (d > c + .5 ? -1 : d < c - .5 ? 1 : 0)
        const stepX = toward(x0 + w / 2, ax), stepY = toward(y0 + h / 2, ay)
        const tries: [number, number][] = [[0, 0]]
        for (let k = 1; k <= 4; k++) tries.push([stepX * k, stepY * k], [stepX * k, 0], [0, stepY * k], [stepX * k, stepY * (k - 1)], [stepX * (k - 1), stepY * k])
        const move = tries.find(([mx, my]) => fitsAt(mx, my))
        if (move) cells = sprite.cells.map(([x, y]) => [x0 + move[0] + x, y0 + move[1] + y] as [number, number])
        else if (w === 2 && h === 2) { cells = sprite.cells.map(([x, y]) => [x0 + x, y0 + y] as [number, number]).filter(([x, y]) => onBody(x, y)); break }
      }
      if (!cells.length) continue
      for (const [x, y] of cells) {
        art.set(x, y, skin.eye)
        if (y > maxEyeLow) maxEyeLow = y
      }
    }
    art = target
    const sheets = drawn.map(sheet => sheet.cells.flatMap((c, i) => c ? [[i % art.w, Math.floor(i / art.w)] as [number, number]] : []))
      .filter(cells => cells.length)
    // Two eyes always keep a clear pixel between them: the one with more face beside it steps aside, and only when neither
    // can does the side of one that faces the other give way, a column at a time.
    const shapeOf = (cells: readonly (readonly [number, number])[]) => {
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
      const aside = (k: number) => {
        const d = k === l ? -1 : 1
        if (!sheets[k]!.every(([x, y]) => onBody(x + d, y) && onBody(x + d * 2, y))) return false
        sheets[k] = sheets[k]!.map(([x, y]) => [x + d, y])
        return true
      }
      const inner = [...sheets[l]!, ...sheets[r]!].reduce((t, c) => t + c[0] + .5 - ax, 0) > 0 ? l : r
      for (let guard = 0; guard < 6 && touching(); guard++) {
        if (aside(inner) || aside(inner === l ? r : l)) continue
        const k = span(l) >= span(r) ? l : r
        if (span(k) <= 1) break
        const edge = k === l ? Math.max(...sheets[k]!.map(c => c[0])) : Math.min(...sheets[k]!.map(c => c[0]))
        sheets[k] = sheets[k]!.filter(c => c[0] !== edge)
        gaveWay = true
      }
    }
    if ((matchEyes || (twins && gaveWay)) && sheets.length > 1) {
      // Both eyes take the smaller eye's pixels, each seated on its own centre: a squint, never a lopsided pair.
      const centre = (cells: typeof sheets[number]) => {
        const xs = cells.map(c => c[0]), ys = cells.map(c => c[1])
        return [Math.min(...xs) + Math.max(...xs), Math.min(...ys) + Math.max(...ys)] as const
      }
      const model = sheets.reduce((a, b) => b.length < a.length ? b : a), [mx, my] = centre(model)
      const offsets = sheets.map(cells => { const [sx, sy] = centre(cells); return [Math.round((sx - mx) / 2), Math.round((sy - my) / 2)] as [number, number] })
      // The shared shape can be wider than the eye it replaces: the pair moves apart until a clear pixel is between them.
      if (offsets.length === 2) {
        const [l, r] = offsets[0]![0] <= offsets[1]![0] ? [0, 1] : [1, 0]
        const near = () => {
          const set = new Set(model.map(([x, y]) => (y + offsets[l]![1]) * art.w + x + offsets[l]![0]))
          return model.some(([x, y]) => { const X = x + offsets[r]![0], Y = y + offsets[r]![1]; return [[0, 0], [-1, 0], [0, -1], [0, 1]].some(([i, j]) => set.has((Y + j!) * art.w + X + i!)) })
        }
        for (let k = 0; k < 4 && near(); k++) offsets[k % 2 ? l : r]![0] += k % 2 ? -1 : 1
      }
      this.eyeCells = offsets.map(([dx, dy]) => model.map(([x, y]) => [x + dx, y + dy] as [number, number]))
      maxEyeLow = Math.max(...this.eyeCells.flat().map(c => c[1]))
    } else this.eyeCells = sheets
    paintEyes(art, this.eyeCells, skin)
    return maxEyeLow
  }

  private drawMouth(art: Art, rig: Record<RigName, number>, b: ReturnType<typeof headBasis>, off: Pt, radius: (x: number, y: number) => number,
    unit: number, toArt: (x: number, y: number) => Pt, onBody: (x: number, y: number) => boolean, skin: Skin, eyeLow: number, shrink = 1) {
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
    // The mouth centres under the eyes as they were drawn, so an eye that stepped in from the outline takes it along.
    const eyeXs = this.eyeCells.flat().map(c => c[0])
    if (this.eyeCells.length === 2) {
      const dx = clamp((Math.min(...eyeXs) + Math.max(...eyeXs) + 1) / 2 - mid[N / 2]!.x, -4, 4)
      for (const line of [upper, mid, lower]) for (const p of line) p.x += dx
    }
    const headArtDiameter = 200 / unit
    // The mouth sits close under the eyes, in the row after their last one; under shut eyes it leaves a row,
    // so a lash and a smile never run together.
    const minMouthY = Number.isFinite(eyeLow) ? eyeLow + (headArtDiameter >= 20 && this.openEyes ? 1 : 2) : -Infinity
    const eyeSet = new Set(this.eyeCells.flat().map(([x, y]) => y * art.w + x))
    const nearEye = (x: number, y: number) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => eyeSet.has((y + j!) * art.w + x + i!))
    const safeMouthCell = (x: number, y: number) => !nearEye(x, y) && onBody(x, y) && (headArtDiameter < 14 || onBody(x, y + 1))
    const gap = Math.hypot(lower[N / 2]!.x - upper[N / 2]!.x, lower[N / 2]!.y - upper[N / 2]!.y)
    if (gap < 2.2) {
      const pts = mid.filter(p => p.z > .08)
      if (!pts.length) return
      // For gentle closed smiles/frowns on chunky grids, draw a clean symmetric pixel arc so it never stair-steps into a lopsided notch.
      const spanPx = Math.hypot(pts.at(-1)!.x - pts[0]!.x, pts.at(-1)!.y - pts[0]!.y)
      if (Math.abs(effCurve) >= .035 && Math.abs(m.skew.x) < .018 && spanPx <= 14) {
        const centerPt = mid[N / 2]!
        const baseW = Math.max(shrink < .35 ? 2 : shrink < 1 ? 3 : headArtDiameter >= 20 ? 5 : 4, Math.round(spanPx) + 1)
        const xStart = Math.round(centerPt.x - baseW / 2)
        const baseY = Math.max(minMouthY, Math.round(centerPt.y))
        const liftDir = effCurve > 0 ? -1 : 1
        // Its corners turn up (or down) a pixel, two on a wide mouth.
        const rise = baseW >= 8 ? 2 : 1, drop = Math.max(0, minMouthY - Math.min(baseY, baseY + liftDir * rise))
        const arc: [number, number][] = []
        for (let i = 0; i < baseW; i++) arc.push([xStart + i, baseY + drop + liftDir * Math.max(0, rise - Math.min(i, baseW - 1 - i))])
        for (const [x, y] of fitFeature(arc, safeMouthCell, DOWN)) art.set(x, y, skin.mouth)
        return
      }
      const lineCells = mouthLine(pts)
      const shiftY = lineCells.length ? Math.max(0, minMouthY - Math.min(...lineCells.map(p => p[1]))) : 0
      for (const [x, y] of fitFeature(lineCells.map(([x, y]) => [x, y + shiftY] as [number, number]), safeMouthCell, DOWN)) art.set(x, y, skin.mouth)
      return
    }
    const at = (['x', 'y'] as const).map(k => (upper[N / 2]![k] + lower[N / 2]![k]) / 2)
    const openW = Math.max(headArtDiameter >= 20 ? 4 : 3, Math.round(Math.abs(mid[N]!.x - mid[0]!.x))), openH = Math.max(3, Math.round(gap))
    const block = openMouth(openW, openH, effCurve > .03).map(([x, y]) => [x + Math.round(at[0]! - openW / 2), y + Math.round(at[1]! - openH / 2)] as [number, number])
    const blockTop = Math.min(...block.map(p => p[1]))
    // Below the eyes by a whole shift, never cut by them, so the lips keep their shape.
    const drop = Math.max(0, minMouthY - blockTop)
    const cells = new Map<number, [number, number]>()
    for (const [x, y] of fitFeature(block.map(([x, y]) => [x, y + drop] as [number, number]), safeMouthCell, DOWN)) cells.set(y * art.w + x, [x, y])
    const has = (x: number, y: number) => cells.has(y * art.w + x)
    const xs = [...cells.values()].map(p => p[0]), ys = [...cells.values()].map(p => p[1])
    if (!xs.length) return
    const x0 = Math.min(...xs), x1 = Math.max(...xs)
    const tx = (x0 + x1 + 1) / 2, deepest = Math.max(...ys) + 1
    for (const [x, y] of cells.values()) {
      const edge = !has(x - 1, y) || !has(x + 1, y) || !has(x, y - 1) || !has(x, y + 1)
      const tongue = !edge && effCurve > .03 && gap > 3.6 && ((x + .5 - tx) / ((x1 - x0 + 1) * .36)) ** 2 + ((y + .5 - deepest) / (gap * .6)) ** 2 < 1
      art.set(x, y, edge ? skin.mouth : tongue ? skin.tongue : skin.inside)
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
