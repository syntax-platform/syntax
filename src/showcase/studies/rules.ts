// The rules the studies play by, with nothing drawn: orbits, light, sound, logic, sorting and colour.
import type { Point } from './Scene'

/* Orbit */
export const STAR: Point = { x: 300, y: 225 }
export const STAR_SIZE = 26
export const LAUNCH: Point = { x: 84, y: 340 }
export const RING: Point = { x: 492, y: 128 }
export const RING_SIZE = 28
export const GRAVITY = { light: 2.4e6, standard: 4.2e6, heavy: 7e6 } as const
export type Gravity = keyof typeof GRAVITY
export interface Probe extends Point { vx: number; vy: number }

export const launched = (tip: Point): Probe => ({ ...LAUNCH, vx: (tip.x - LAUNCH.x) * 3, vy: (tip.y - LAUNCH.y) * 3 })

export function drift(probe: Probe, pull: number, seconds: number): Probe {
  const force = (x: number, y: number) => {
    const dx = STAR.x - x
    const dy = STAR.y - y
    const near = dx * dx + dy * dy + 220
    const size = pull / (near * Math.sqrt(near))
    return [dx * size, dy * size] as const
  }
  const [ax, ay] = force(probe.x, probe.y)
  const [bx, by] = force(probe.x + (probe.vx * seconds) / 2, probe.y + (probe.vy * seconds) / 2)
  return {
    x: probe.x + (probe.vx + (ax * seconds) / 2) * seconds,
    y: probe.y + (probe.vy + (ay * seconds) / 2) * seconds,
    vx: probe.vx + bx * seconds,
    vy: probe.vy + by * seconds,
  }
}

const away = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
export function flight(probe: Probe): 'flying' | 'hit' | 'star' | 'lost' {
  if (away(probe, RING) < RING_SIZE) return 'hit'
  if (away(probe, STAR) < STAR_SIZE) return 'star'
  return probe.x < -160 || probe.x > 760 || probe.y < -160 || probe.y > 610 ? 'lost' : 'flying'
}

/* Light through a prism */
export const GLASS = { water: { bend: 1.33, split: 0.06 }, glass: { bend: 1.52, split: 0.14 }, diamond: { bend: 1.9, split: 0.2 } } as const
export type Glass = keyof typeof GLASS
export const RAINBOW = ['#ff5f48', '#ff9640', '#f5d45e', '#7de09b', '#58c7e8', '#6b94ff', '#b47bff']

interface Crossing extends Point { nx: number; ny: number; far: number }

export function prism(centre: Point, turn: number, size = 104): Point[] {
  return [0, 1, 2].map(corner => {
    const angle = turn - Math.PI / 2 + (corner * Math.PI * 2) / 3
    return { x: centre.x + Math.cos(angle) * size, y: centre.y + Math.sin(angle) * size }
  })
}

function crossing(from: Point, dx: number, dy: number, a: Point, b: Point): Crossing | null {
  const sx = b.x - a.x
  const sy = b.y - a.y
  const slant = dx * sy - dy * sx
  if (Math.abs(slant) < 1e-6) return null
  const far = ((a.x - from.x) * sy - (a.y - from.y) * sx) / slant
  const along = ((a.x - from.x) * dy - (a.y - from.y) * dx) / slant
  if (far < 1e-3 || along < 0 || along > 1) return null
  const length = Math.hypot(sx, sy)
  return { x: from.x + dx * far, y: from.y + dy * far, nx: -sy / length, ny: sx / length, far }
}

/** Snell's law as a direction. Null when all the light is thrown back inside. */
export function bent(dx: number, dy: number, nx: number, ny: number, ratio: number): readonly [number, number] | null {
  const facing = dx * nx + dy * ny
  const [ux, uy, cos] = facing > 0 ? [-nx, -ny, facing] : [nx, ny, -facing]
  const left = 1 - ratio * ratio * (1 - cos * cos)
  if (left < 0) return null
  const push = ratio * cos - Math.sqrt(left)
  return [ratio * dx + push * ux, ratio * dy + push * uy]
}

export interface Beam { white: Point; rays: { colour: string; inside: Point; end: Point; leaves: boolean }[] }

export function beam(from: Point, towards: Point, corners: readonly Point[], kind: Glass): Beam {
  const long = Math.hypot(towards.x - from.x, towards.y - from.y) || 1
  const dx = (towards.x - from.x) / long
  const dy = (towards.y - from.y) / long
  const faces = corners.map((corner, i) => [corner, corners[(i + 1) % 3]!] as const)
  const first = faces
    .map((face, i) => ({ i, hit: crossing(from, dx, dy, ...face) }))
    .filter((found): found is { i: number; hit: Crossing } => !!found.hit)
    .sort((a, b) => a.hit.far - b.hit.far)[0]
  if (!first) return { white: { x: from.x + dx * 900, y: from.y + dy * 900 }, rays: [] }
  const { bend, split } = GLASS[kind]
  const rays = RAINBOW.flatMap((colour, i) => {
    const index = bend + (i / 6 - 0.5) * split
    const into = bent(dx, dy, first.hit.nx, first.hit.ny, 1 / index)
    if (!into) return []
    const out = faces.flatMap((face, at) => (at === first.i ? [] : crossing(first.hit, ...into, ...face) ?? [])).sort((a, b) => a.far - b.far)[0]
    if (!out) return []
    const facing = into[0] * out.nx + into[1] * out.ny
    const leaves = bent(...into, out.nx, out.ny, index)
    const [ex, ey] = leaves ?? [into[0] - 2 * facing * out.nx, into[1] - 2 * facing * out.ny]
    const reach = leaves ? 700 : 60
    return [{ colour, inside: { x: out.x, y: out.y }, end: { x: out.x + ex * reach, y: out.y + ey * reach }, leaves: !!leaves }]
  })
  return { white: { x: first.hit.x, y: first.hit.y }, rays }
}

/* Waves */
export const CHORDS = { pure: [0.66, 0, -0.66], minor: [0.72, -0.18, -0.68], fifth: [-0.58, 0.62, -0.54] } as const
export type Chord = keyof typeof CHORDS
export const closeness = (nodes: readonly number[], target: readonly number[]) =>
  Math.max(0, 1 - nodes.reduce((sum, node, i) => sum + Math.abs(node - target[i]!), 0) / 2.2)

export function smooth(points: readonly Point[]): string {
  return points.slice(0, -1).reduce((path, p1, i) => {
    const p0 = points[Math.max(0, i - 1)]!
    const p2 = points[i + 1]!
    const p3 = points[Math.min(points.length - 1, i + 2)]!
    return `${path}C${p1.x + (p2.x - p0.x) / 6} ${p1.y + (p2.y - p0.y) / 6} ${p2.x - (p3.x - p1.x) / 6} ${p2.y - (p3.y - p1.y) / 6} ${p2.x} ${p2.y}`
  }, `M${points[0]!.x} ${points[0]!.y}`)
}

/* Logic */
export const GATES = { AND: (a: boolean, b: boolean) => a && b, OR: (a: boolean, b: boolean) => a || b, XOR: (a: boolean, b: boolean) => a !== b } as const
export type Gate = keyof typeof GATES

/* A program, one line at a time */
export const PROGRAM = ['let x = 2', 'let y = 3', 'x = x + y', 'y = x * 2']
export const TRACE: { x: number | null; y: number | null; why: string }[] = [
  { x: null, y: null, why: 'Nothing has run yet.' },
  { x: 2, y: null, why: 'x now holds 2.' },
  { x: 2, y: 3, why: 'y now holds 3.' },
  { x: 5, y: 3, why: '2 + 3 is 5, and x keeps it.' },
  { x: 5, y: 10, why: 'x is 5 by now, so y becomes 10.' },
]

/* Sorting: every state the row goes through */
export interface SortStep { row: number[]; touching: number[] }

export function insertionSteps(start: readonly number[]): SortStep[] {
  const row = [...start]
  const steps: SortStep[] = [{ row: [...row], touching: [] }]
  for (let i = 1; i < row.length; i += 1) {
    for (let at = i; at > 0 && row[at - 1]! > row[at]!; at -= 1) {
      ;[row[at - 1], row[at]] = [row[at]!, row[at - 1]!]
      steps.push({ row: [...row], touching: [at - 1, at] })
    }
  }
  return steps
}

export function quickSteps(start: readonly number[]): SortStep[] {
  const row = [...start]
  const steps: SortStep[] = [{ row: [...row], touching: [] }]
  const sort = (low: number, high: number) => {
    if (low >= high) return
    const pivot = row[high]!
    let wall = low
    for (let at = low; at <= high; at += 1) {
      if (at < high && row[at]! >= pivot) continue
      if (at !== wall) {
        ;[row[wall], row[at]] = [row[at]!, row[wall]!]
        steps.push({ row: [...row], touching: [wall, at] })
      }
      wall += 1
    }
    sort(low, wall - 2)
    sort(wall, high)
  }
  sort(0, row.length - 1)
  return steps
}

/* Colour: a full hue, white and black, mixed by weight */
export type Rgb = readonly [number, number, number]
export function hueRgb(hue: number): Rgb {
  const part = (shift: number) => {
    const k = (shift + hue / 60) % 6
    return Math.round(255 * (1 - Math.max(0, Math.min(k, 4 - k, 1))))
  }
  return [part(5), part(3), part(1)]
}
export const mixed = (hue: number, pure: number, white: number): Rgb =>
  hueRgb(hue).map(part => Math.round(part * pure + 255 * white)) as unknown as Rgb
export const nearness = (a: Rgb, b: Rgb) => Math.max(0, 1 - Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 260)
export const hex = (colour: Rgb) => `#${colour.map(part => part.toString(16).padStart(2, '0')).join('')}`
