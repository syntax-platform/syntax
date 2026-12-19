// Shared checks for Sema's pixel face: every eye and mouth frame must be one clean, outlined pixel shape.
import {
  BotEngine,
  DEMI_VIEWBOX,
  RAYON_BOULE,
  resolveExpression,
  resolveShapeRadii,
  resolveTailProfile,
  type SemaExpressionName,
  type SemaShapeName,
  type SemaTailName,
} from '../sema/bloub'
import { FACE_FILL, chooseArtPixelSize, type PixelSemaVariant } from '../sema/pixel/PixelSema'
import { LitRenderer, type Extras, type RigFrame, type View } from '../sema/pixel/renderer'
import { SKINS } from '../sema/pixel/shade'
import { makeSemaCanvasSink } from './sema-renderer-frames'

export const ALL_SHAPES: SemaShapeName[] = ['classic', 'jenson', 'squircle', 'circle', 'pebble', 'capsule', 'triangle', 'hexagon', 'cloud', 'droplet']

/** Where Sema appears on the site: the top bar button, Home (phone and desktop), the Profile orbit centre, Settings, onboarding. */
export const SITE_SIZES: { name: string; size: number; variant: PixelSemaVariant }[] = [
  { name: 'top bar', size: 42, variant: 'face' },
  { name: 'home phone', size: 64, variant: 'full' },
  { name: 'home', size: 88, variant: 'full' },
  { name: 'course loading', size: 96, variant: 'full' },
  { name: 'profile orbit', size: 136, variant: 'face' },
  { name: 'settings', size: 168, variant: 'full' },
]

export type Cell = [number, number]
type Grid = { w: number; cells: (string | null)[] }

const keyOf = (w: number) => ([x, y]: Cell) => y * w + x

function components(cells: Cell[], w: number, diagonal: boolean) {
  const key = keyOf(w), all = new Map(cells.map(c => [key(c), c])), seen = new Set<number>(), out: Cell[][] = []
  for (const [k, c] of all) {
    if (seen.has(k)) continue
    const part: Cell[] = [], stack = [c]
    seen.add(k)
    while (stack.length) {
      const [x, y] = stack.pop()!
      part.push([x, y])
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        if ((!i && !j) || (!diagonal && i && j)) continue
        const n = key([x + i, y + j])
        if (all.has(n) && !seen.has(n)) { seen.add(n); stack.push(all.get(n)!) }
      }
    }
    out.push(part)
  }
  return out
}

function runs(cells: Cell[], axis: 0 | 1) {
  const by = new Map<number, number[]>()
  for (const c of cells) { const k = c[1 - axis]!; by.set(k, [...(by.get(k) ?? []), c[axis]!]) }
  return [...by.entries()].sort((a, b) => a[0] - b[0]).map(([at, v]) => ({ at, lo: Math.min(...v), hi: Math.max(...v), n: v.length }))
}
const contiguous = (r: { lo: number; hi: number; n: number }[]) => r.every(q => q.hi - q.lo + 1 === q.n)
/** Values that fall then rise (or rise then fall), never both twice: no S. */
function unimodal(v: number[]) {
  const steps = v.slice(1).map((y, i) => Math.sign(y - v[i]!)).filter(Boolean)
  let turns = 0
  for (let i = 1; i < steps.length; i++) if (steps[i] !== steps[i - 1]) turns++
  return turns <= 1
}

/**
 * Why a face part is not a clean pixel shape, or null. A line (a lash or a closed mouth: no column over two pixels) must be
 * one 8-connected stroke whose columns rise and fall at most once. A block (an open eye or mouth) must be 4-connected, every
 * row and column one run, the rows nesting outward from the widest, and its outline drawn in the part's dark colour.
 */
export function faceShapeFault(cells: Cell[], grid: Grid, dark: string, kind: 'eye' | 'mouth' = 'eye'): string | null {
  if (!cells.length) return null
  const cols = runs(cells, 1), rows = runs(cells, 0)
  if (!contiguous(cols)) return 'a column with a gap'
  const line = cols.every(c => c.n <= 2) && rows.length <= 4
  const spiky = (v: number[]) => v.length >= 5 && v.some((y, i) => i > 0 && i + 1 < v.length && v[i - 1] === v[i + 1] && y !== v[i - 1])
  if (line || kind === 'mouth') {
    if (components(cells, grid.w, true).length !== 1) return 'a broken line'
    if (!unimodal(cols.map(c => c.lo)) || !unimodal(cols.map(c => c.hi))) return 'a line that kinks like an S'
    if (spiky(cols.map(c => c.lo)) || spiky(cols.map(c => c.hi))) return 'a lone notch'
    if (line) return null
    const key = keyOf(grid.w), set = new Set(cells.map(key))
    for (const [x, y] of cells) {
      const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => !set.has(key([x + i!, y + j!])))
      if (edge && grid.cells[y * grid.w + x] !== dark) return `its outline broken at ${x},${y}`
    }
    return null
  }
  if (components(cells, grid.w, false).length !== 1) return 'pieces that do not touch'
  if (!contiguous(rows)) return 'a row with a gap'
  const widest = Math.max(...rows.map(r => r.hi - r.lo + 1))
  const first = rows.findIndex(r => r.hi - r.lo + 1 === widest)
  let last = first
  rows.forEach((r, i) => { if (r.hi - r.lo + 1 === widest) last = i })
  const within = (a: { lo: number; hi: number }, b: { lo: number; hi: number }) => a.lo >= b.lo && a.hi <= b.hi
  for (let i = first - 1; i >= 0; i--) if (!within(rows[i]!, rows[i + 1]!)) return 'rows that slide sideways (an S or Z)'
  for (let i = last + 1; i < rows.length; i++) if (!within(rows[i]!, rows[i - 1]!)) return 'rows that slide sideways (an S or Z)'
  for (let i = first; i <= last; i++) if (!within(rows[i]!, rows[first]!)) return 'rows that slide sideways (an S or Z)'
  if (widest >= 3) {
    const key = keyOf(grid.w), set = new Set(cells.map(key))
    for (const [x, y] of cells) {
      const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => !set.has(key([x + i!, y + j!])))
      if (edge && grid.cells[y * grid.w + x] !== dark) return `its outline broken at ${x},${y}`
    }
  }
  return null
}

export interface Probe {
  renderer: LitRenderer
  frames: { art: Grid; seat: boolean }[]
  view: View
}

export function viewFor(size: number, variant: PixelSemaVariant, dpr = 1): View {
  const face = variant === 'face'
  const stage = face ? size : Math.round(size * 1.28)
  const scale = face ? Math.max(16, size - 4) * FACE_FILL / RAYON_BOULE : stage / 456
  return { ox: face ? size / 2 : DEMI_VIEWBOX * scale, oy: face ? size / 2 : 130 * scale, scale, px: chooseArtPixelSize(2 * RAYON_BOULE * scale, dpr), dpr, left: 0, top: 0 }
}

/** A renderer whose head layer is read back as art cells after every draw. */
export function probeRenderer() {
  const renderer = new LitRenderer(makeSemaCanvasSink(false).canvas, makeSemaCanvasSink(false).canvas, makeSemaCanvasSink(false).canvas)
  let last: Grid = { w: 0, cells: [] }
  const head = (renderer as unknown as { head: { show: (art: { w: number; cells: (string | null)[] }) => void } }).head
  head.show = art => { last = { w: art.w, cells: art.cells.slice() } }
  const tailLayer = (renderer as unknown as { hook: { show: (art: { w: number; h: number; cells: (string | null)[] }) => void } }).hook
  let tail: { w: number; h: number; cells: (string | null)[] } | null = null
  tailLayer.show = art => { tail = { w: art.w, h: art.h, cells: art.cells.slice() } }
  return { renderer, head: () => last, tail: () => tail }
}

export interface Scene {
  size: number
  variant: PixelSemaVariant
  shape?: SemaShapeName
  tail?: SemaTailName
  from: SemaExpressionName
  to?: SemaExpressionName
  /** Frames drawn after the change. */
  frames?: number
  look?: (i: number) => { yaw: number; pitch: number }
  pull?: (i: number) => { dx: number; dy: number }
  skin?: string
}

/** Runs a scene at 60 frames a second, mirroring PixelSema's drag mapping, and calls back after each drawn frame. */
export function runScene(scene: Scene, each: (info: { i: number; art: Grid; renderer: LitRenderer; stretched: boolean; expr: string }) => void) {
  const view = viewFor(scene.size, scene.variant)
  const face = scene.variant === 'face'
  const engine = new BotEngine(RAYON_BOULE)
  engine.setState('idle', 0)
  engine.setExpression(resolveExpression(scene.from), 0)
  engine.setShape(resolveShapeRadii(scene.shape ?? 'classic'), 0)
  engine.setTail(resolveTailProfile(scene.tail ?? 'jenson'), 0)
  const probe = probeRenderer()
  const settle = 40, total = settle + (scene.frames ?? 36)
  let expr: string = scene.from
  for (let i = 0; i < total; i++) {
    const clock = 1 + i / 60
    if (i === settle && scene.to) { engine.setExpression(resolveExpression(scene.to), clock); expr = scene.to }
    const look = scene.look?.(i) ?? { yaw: 0, pitch: 0 }
    engine.setLook({ yaw: look.yaw, pitch: look.pitch, mix: 1, spin: 0, wander: 0 }, clock)
    const pull = scene.pull?.(i) ?? { dx: 0, dy: 0 }
    const mag = Math.hypot(pull.dx, pull.dy)
    const amount = face ? Math.min(0.12, mag * 0.01) : Math.min(0.24, mag * 0.0044)
    const rig: RigFrame = {
      f: engine.sample(clock), clock, dt: 1 / 60, headX: pull.dx, headY: pull.dy, angle: Math.atan2(pull.dy, pull.dx),
      stretch: amount > 0.002 ? 1 + amount : 1, pokeX: 1, pokeY: 1, expr, dragging: false, reacting: false, speak: 0,
      tail: { t: clock, yaw: 0, pitch: 0, roll: 0, rot: 0, x: 0, y: 0, sx: 1, sy: 1, scale: 1, alpha: face ? 0 : 1 },
    }
    const extras: Extras = { skin: scene.skin ?? 'blueberry', face: null, lid: 0, flick: 0, grab: { x: 0, y: 0 }, dark: false, faceOnly: face }
    probe.renderer.draw(rig, extras, view)
    if (i >= settle - 4) each({ i, art: probe.head(), renderer: probe.renderer, stretched: rig.stretch > 1, expr })
  }
}

/** Every fault in one frame's face: unclean eyes or mouth, parts touching, or a part on the head's outline. */
export function faceFaults(art: Grid, renderer: LitRenderer, skin = 'blueberry') {
  const s = SKINS[skin]!
  const faults: string[] = []
  const { eyes, mouth } = renderer.faceParts
  eyes.forEach((cells, n) => { const f = faceShapeFault(cells, art, s.eye); if (f) faults.push(`eye ${n}: ${f}`) })
  const m = faceShapeFault(mouth, art, s.mouth, 'mouth')
  if (m) faults.push(`mouth: ${m}`)
  const key = keyOf(art.w)
  const near = (a: Cell[], b: Cell[]) => { const set = new Set(a.map(key)); return b.some(([x, y]) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => set.has(key([x + i!, y + j!])))) }
  if (eyes.length === 2 && near(eyes[0]!, eyes[1]!)) faults.push('the eyes touch')
  for (const e of eyes) if (mouth.length && near(e, mouth)) { faults.push('an eye touches the mouth'); break }
  return faults
}

/** Face cells that sit on the head's outline or off the body (the body is any coloured cell that is not the face). */
export function faceOffBody(art: Grid, renderer: LitRenderer) {
  const { eyes, mouth } = renderer.faceParts
  const face = new Set([...eyes.flat(), ...mouth].map(keyOf(art.w)))
  const filled = (x: number, y: number) => x >= 0 && x < art.w && !!art.cells[y * art.w + x]
  const out: Cell[] = []
  for (const [x, y] of [...eyes.flat(), ...mouth]) {
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => !filled(x + i!, y + j!) && !face.has((y + j!) * art.w + x + i!))) out.push([x, y])
  }
  return out
}

/**
 * How much of a Sema sweep runs. `npm test` runs the quick sweep: every head, expression and site is still drawn, but the
 * crossings rotate (each combination is kept by `keep`), so the suite stays fast. `npm run test:full` (SEMA_SWEEP=full)
 * draws every combination; run it before merging any change under src/site/sema.
 */
export const SEMA_SWEEP_FULL = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.SEMA_SWEEP === 'full'

/** Keeps one in `every` of a sweep's combinations, chosen by the indices so the kept set rotates evenly. */
export function keep(every: number, ...indices: number[]) {
  return SEMA_SWEEP_FULL || indices.reduce((a, b) => a + b, 0) % every === 0
}
