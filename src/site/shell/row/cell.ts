/**
 * The left end of the row of places as one living shape (Row.tsx). `p` is how far the house has divided from the names:
 * 0, one ground with the left hook of the S on it; 1, a ground of its own with a house on it, beside the names. Every
 * value in between is a whole shape too, so it can stop, turn round or be pulled at anywhere. All numbers are pixels from
 * the left edge of the open row and from the edge of the window it hangs from.
 */
export interface CellSize {
  /** How far the ground comes out of the edge of the window. */
  high: number
  /** Its round corners. */
  round: number
  /** Where the names' own ground begins once they are apart. */
  names: number
  /** The house's ground: how wide, and how far from the names. */
  isle: number
  gap: number
  /** The hook: the middle of its box, and pixels for each unit of the S. */
  hook: { x: number; y: number; unit: number }
  /** The house: its middle and the width of its drawing. */
  house: { x: number; y: number; size: number }
}

/** The thread at the edge of the window breaks here. */
const BREAKS = 0.8
/** The ground goes on past the edge of the window. */
export const PAST = 26
/** The path ends here, on the names' ground, where the rest of the row takes over. */
export const reach = (size: CellSize): number => size.names + size.round + 24

const clamp = (value: number) => Math.min(1, Math.max(0, value))
const mix = (from: number, to: number, at: number) => from + (to - from) * at
const smooth = (at: number) => at * at * (3 - 2 * at)
/** How far a part of the whole has come. */
const part = (p: number, from: number, to: number) => smooth(clamp((p - from) / (to - from)))
const n = (value: number) => value.toFixed(2)
/** How far a curve's handles reach for a quarter of a circle. */
const K = 0.5523

/** Where the ground starts. The house's side is pulled out first, and the waist forms behind it. */
export const leftEdge = ({ names, gap, isle }: CellSize, p: number): number => mix(0, names - gap - isle, part(p, 0, 0.62)) - Math.max(0, p - 1) * 14

type Point = readonly [x: number, y: number]
/** Three curves end to end, each by its two handles and its end. */
type Side = readonly Point[]

const between = (a: Point, b: Point, at: number): Point => [mix(a[0], b[0], at), mix(a[1], b[1], at)]

/** One curve cut in three, so it can turn into a side made of three. */
function cut([a, b, c, d]: readonly [Point, Point, Point, Point]): Side {
  const split = (p: readonly [Point, Point, Point, Point], at: number) => {
    const [ab, bc, cd] = [between(p[0], p[1], at), between(p[1], p[2], at), between(p[2], p[3], at)]
    const [abc, bcd] = [between(ab, bc, at), between(bc, cd, at)]
    const middle = between(abc, bcd, at)
    return [[p[0], ab, abc, middle], [middle, bcd, cd, p[3]]] as const
  }
  const [first, rest] = split([a, b, c, d], 0.36)
  const [second, third] = split(rest, 0.55)
  return [...first, ...second.slice(1), ...third.slice(1)]
}

/**
 * One side of the waist, from the bottom edge up to the middle of the thread, as distances from the middle of the gap. It
 * starts as a soft wave in the edge and straightens into the wall of a ground of its own.
 */
function sideOf(size: CellSize, p: number): Side {
  const { high: H, round: r, gap } = size
  const past = Math.max(0, p - 1)
  const climb = part(p, 0.2, BREAKS)
  const top = H * (1 - climb)
  const half = mix(6, gap / 2, part(p, 0.5, 1)) + past * 22
  const wide = mix(15, r + half, climb)
  const wave = cut([[wide, H], [wide * mix(0.55, 0.12, climb), H], [mix(9, half * 1.25, climb), top], [0, top]])
  // What was the thread draws back into the wall once it has let go.
  const back = part(p, BREAKS, 1)
  const [at, tip] = [mix(0, half, back), mix(14, 0, back)]
  const wall: Side = [
    [half + r, H], [half + r * (1 - K), H], [half, H - r * (1 - K)], [half, H - r],
    [half, mix(H - r, tip, 0.33)], [half, mix(H - r, tip, 0.67)], [half, tip],
    [half, tip * (1 - K)], [mix(at, half, K), 0], [at, 0],
  ]
  const stands = part(p, 0.45, 0.86)
  return wave.map((point, i) => between(point, wall[i]!, stands))
}

export function groundPath(size: CellSize, p: number): string {
  const { high: H, round: r, names, gap } = size
  const end = reach(size)
  const left = leftEdge(size, p)
  const middle = names - gap / 2
  const start = `M${n(end)} ${-PAST}V${n(H)}`
  const outer = `H${n(left + r)}C${n(left + r - r * K)} ${n(H)} ${n(left)} ${n(H - r + r * K)} ${n(left)} ${n(H - r)}V${-PAST}Z`
  if (part(p, 0.2, BREAKS) <= 0) return start + outer
  const side = sideOf(size, p)
  const curve = (points: Side, way: 1 | -1) =>
    points.map(([x, y]) => `${n(middle + way * x)} ${n(y)}`).reduce((path, point, i) => path + (i % 3 === 0 ? 'C' : ' ') + point, '')
  const [first, last] = [side[0]!, side[9]!]
  const up = `${start}H${n(middle + first[0])}${curve(side.slice(1), 1)}`
  const down = curve([...side].reverse().slice(1), -1)
  // The thread, or land between them up to the edge of the window.
  if (last[1] > 0.01) return `${up}${down}${outer}`
  return `${up}V${-PAST}ZM${n(middle - last[0])} ${-PAST}V0${down}${outer}`
}

/** The left hook of the S from its end at the top right, round, to where it was cut, about the middle of its own box. */
const HOOK: Point[] = (() => {
  const [cx, cy, r] = [25.25, 24.75, 7.25]
  const bend = Array.from({ length: 25 }, (_, i): Point => {
    const a = -Math.PI / 2 - (Math.PI * i) / 24
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)]
  })
  return ([[46, 17.5], ...bend, [32.15, 32]] as Point[]).map(([x, y]) => [x - 29.875, y - 24.75])
})()
export const HOOK_LINE = 8.5

/** The house, one line of the same kind about the middle of a box of 24: its two ends do not meet, and that is the door. */
const HOUSE: Point[] = ([[15.2, 20.6], [20.4, 20.6], [20.4, 10.4], [12, 3.1], [3.6, 10.4], [3.6, 20.6], [8.8, 20.6]] as Point[]).map(([x, y]) => [x - 12, y - 12])
export const HOUSE_LINE = 3.6

/** Where along its line each point is, from 0 to 1. */
function along(line: Point[]): number[] {
  const steps = line.map((point, i) => (i ? Math.hypot(point[0] - line[i - 1]![0], point[1] - line[i - 1]![1]) : 0))
  const whole = steps.reduce((sum, step) => sum + step, 0)
  let at = 0
  return steps.map(step => (at += step) / whole)
}

function pointAt(line: Point[], marks: number[], at: number): Point {
  const i = Math.max(1, marks.findIndex(mark => mark >= at - 1e-9))
  const [from, to] = [line[i - 1]!, line[i]!]
  const k = (at - marks[i - 1]!) / (marks[i]! - marks[i - 1]! || 1)
  return [mix(from[0], to[0], k), mix(from[1], to[1], k)]
}

/** Both lines cut at the same places, so every point of one has its own on the other. */
const PAIRS: Array<readonly [hook: Point, house: Point]> = (() => {
  const [hook, house] = [along(HOOK), along(HOUSE)]
  const cuts = [...new Set([...hook, ...house].map(at => Math.round(at * 1e6) / 1e6))].sort((a, b) => a - b)
  return cuts.map(at => [pointAt(HOOK, hook, at), pointAt(HOUSE, house, at)])
})()

/** The line that is the hook at 0 and the house at 1. It turns as it bends, since the hook opens to the side and the house downwards. */
export function linePath(size: CellSize, p: number): { path: string; width: number } {
  const { hook, house } = size
  const at = part(p, 0.02, 0.66)
  const unit = house.size / 24
  const middle = { x: mix(hook.x, house.x, at), y: mix(hook.y, house.y, at) }
  const turn = (at * Math.PI) / 2
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
  const path = PAIRS.map(([a, b], i) => {
    // The house as it lies before the turn, which at the end stands it up.
    const [bx, by] = [b[1] * unit, -b[0] * unit]
    const [x, y] = [mix(a[0] * hook.unit, bx, at), mix(a[1] * hook.unit, by, at)]
    return `${i ? 'L' : 'M'}${n(middle.x + x * cos - y * sin)} ${n(middle.y + x * sin + y * cos)}`
  }).join('')
  return { path, width: mix(HOOK_LINE * hook.unit, HOUSE_LINE * unit, at) }
}
