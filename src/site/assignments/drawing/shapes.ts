// What a drawing is made of, and the rules of its snapping tools. One unit is one square of the paper, so a drawing is
// the same on a phone and on a computer. Nothing here knows about the screen.

export type Pt = readonly [x: number, y: number]
export const COLOURS = ['ink', 'blue', 'red', 'green'] as const
export type Colour = (typeof COLOURS)[number]
export const STEPS = [1, 2, 5, 10] as const

interface Any { id: string; colour: Colour }
/** Handwriting: x, y and how hard the pen was pressed, over and over. Without `pressed` it is as wide all along. */
export interface Ink extends Any { t: 'ink'; pts: number[]; wide: boolean; pressed: boolean }
export interface Point extends Any { t: 'point'; at: Pt; name: string }
export interface Line extends Any { t: 'line'; a: Pt; b: Pt; whole: boolean; dashed: boolean }
export interface Circle extends Any { t: 'circle'; c: Pt; through: Pt; dashed: boolean }
/** `step` is what one square counts for. */
export interface Axes extends Any { t: 'axes'; at: Pt; step: number }
export interface Label extends Any { t: 'label'; at: Pt; text: string }
export type Mark = Ink | Point | Line | Circle | Axes | Label

export const far = (p: Pt, q: Pt): number => Math.hypot(p[0] - q[0], p[1] - q[1])
export const same = (p: Pt, q: Pt): boolean => far(p, q) < 1e-6
const tidy = (n: number) => Math.round(n * 1e4) / 1e4
const half = (n: number) => Math.round(n * 2) / 2

/** The places of a mark that others can meet at, and that can be taken hold of. */
export function corners(mark: Mark): Pt[] {
  if (mark.t === 'point') return [mark.at]
  if (mark.t === 'line') return [mark.a, mark.b]
  if (mark.t === 'circle') return [mark.c, mark.through]
  return []
}

// ---- Snapping --------------------------------------------------------------------------------

/** Where two marks cross. A line that goes on crosses past its ends too. */
export function crossings(one: Mark, other: Mark): Pt[] {
  if (one.t === 'circle' && other.t === 'line') return crossings(other, one)
  if (one.t === 'line' && other.t === 'line') {
    const [d, e] = [[one.b[0] - one.a[0], one.b[1] - one.a[1]], [other.b[0] - other.a[0], other.b[1] - other.a[1]]] as const
    const by = d[0] * e[1] - d[1] * e[0]
    if (Math.abs(by) < 1e-9) return []
    const w = [other.a[0] - one.a[0], other.a[1] - one.a[1]] as const
    const s = (w[0] * e[1] - w[1] * e[0]) / by, u = (w[0] * d[1] - w[1] * d[0]) / by
    return within(one, s) && within(other, u) ? [[one.a[0] + s * d[0], one.a[1] + s * d[1]]] : []
  }
  if (one.t === 'line' && other.t === 'circle') {
    const d = [one.b[0] - one.a[0], one.b[1] - one.a[1]] as const, f = [one.a[0] - other.c[0], one.a[1] - other.c[1]] as const
    const a = d[0] ** 2 + d[1] ** 2, b = 2 * (f[0] * d[0] + f[1] * d[1]), c = f[0] ** 2 + f[1] ** 2 - far(other.c, other.through) ** 2
    const under = b * b - 4 * a * c
    if (a < 1e-9 || under < -1e-9) return []
    const root = Math.sqrt(Math.max(0, under))
    return [(-b - root) / (2 * a), (-b + root) / (2 * a)].filter(s => within(one, s)).map(s => [one.a[0] + s * d[0], one.a[1] + s * d[1]] as const)
  }
  if (one.t === 'circle' && other.t === 'circle') {
    const r = far(one.c, one.through), q = far(other.c, other.through), d = far(one.c, other.c)
    if (d < 1e-9 || d > r + q + 1e-9 || d < Math.abs(r - q) - 1e-9) return []
    const along = (d * d + r * r - q * q) / (2 * d), up = Math.sqrt(Math.max(0, r * r - along * along))
    const u = [(other.c[0] - one.c[0]) / d, (other.c[1] - one.c[1]) / d] as const
    const at = [one.c[0] + along * u[0], one.c[1] + along * u[1]] as const
    return [[at[0] - up * u[1], at[1] + up * u[0]], [at[0] + up * u[1], at[1] - up * u[0]]]
  }
  return []
}
const within = (line: Line, s: number) => line.whole || (s > -1e-9 && s < 1 + 1e-9)

/**
 * Where a hand at `at` means: a corner of something drawn, then where two things cross, then the paper's own corners and
 * the middles between them. `reach` is how near counts, in squares: more for a finger than for a mouse.
 */
export function snap(at: Pt, marks: readonly Mark[], reach: number): Pt {
  const shapes = marks.filter(mark => mark.t === 'line' || mark.t === 'circle' || mark.t === 'point')
  const nearest = (places: Pt[]) => places.reduce<Pt | null>((best, p) => (far(p, at) <= reach && (!best || far(p, at) < far(best, at)) ? p : best), null)
  const corner = nearest(shapes.flatMap(corners))
  if (corner) return corner
  // Only what the hand is on can cross under it.
  const under = shapes.filter(mark => mark.t !== 'point' && awayFrom(mark, at) <= reach)
  const cross = nearest(under.flatMap((mark, i) => under.slice(i + 1).flatMap(other => crossings(mark, other))))
  if (cross) return [tidy(cross[0]), tidy(cross[1])]
  // A corner of the paper is meant more often than the middle of a square, so it draws from further off.
  const whole: Pt = [Math.round(at[0]), Math.round(at[1])], between: Pt = [half(at[0]), half(at[1])]
  return far(whole, at) * 0.62 <= far(between, at) ? whole : between
}

// ---- What is under a hand ----------------------------------------------------------------------

function fromPart(p: Pt, a: Pt, b: Pt, whole = false): number {
  const d = [b[0] - a[0], b[1] - a[1]] as const
  const long = d[0] ** 2 + d[1] ** 2
  const s = long ? ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / long : 0
  const at = whole ? s : Math.min(1, Math.max(0, s))
  return far(p, [a[0] + at * d[0], a[1] + at * d[1]])
}

/** How wide a label stands, near enough to be pressed. */
export const LETTER = 0.8
const labelBox = (mark: Label) => [Math.max(1, mark.text.length * LETTER * 0.56) / 2, LETTER * 0.62] as const

/** How far a place is from a mark, in squares. */
export function awayFrom(mark: Mark, p: Pt): number {
  switch (mark.t) {
    case 'point': return far(mark.at, p)
    case 'line': return fromPart(p, mark.a, mark.b, mark.whole)
    case 'circle': return Math.min(Math.abs(far(mark.c, p) - far(mark.c, mark.through)), far(mark.c, p))
    case 'axes': return Math.min(Math.abs(mark.at[0] - p[0]), Math.abs(mark.at[1] - p[1]))
    case 'label': {
      const [w, h] = labelBox(mark)
      return Math.hypot(Math.max(0, Math.abs(mark.at[0] - p[0]) - w), Math.max(0, Math.abs(mark.at[1] - p[1]) - h))
    }
    case 'ink': {
      const { pts } = mark
      if (pts.length === 3) return far([pts[0]!, pts[1]!], p)
      let least = Infinity
      for (let i = 3; i < pts.length; i += 3) least = Math.min(least, fromPart(p, [pts[i - 3]!, pts[i - 2]!], [pts[i]!, pts[i + 1]!]))
      return least
    }
  }
}

/** The mark a hand is on: the smallest things first, since they lie on the others. */
export function markAt(marks: readonly Mark[], p: Pt, reach: number): Mark | null {
  const order: Mark['t'][] = ['point', 'label', 'ink', 'line', 'circle', 'axes']
  let best: { mark: Mark; rank: number; away: number } | null = null
  for (const mark of marks) {
    const away = awayFrom(mark, p), rank = order.indexOf(mark.t)
    if (away <= reach && (!best || rank < best.rank || (rank === best.rank && away <= best.away))) best = { mark, rank, away }
  }
  return best?.mark ?? null
}

/** The corner a hand is on, for taking hold of it. */
export const cornerAt = (marks: readonly Mark[], p: Pt, reach: number): Pt | null =>
  marks.flatMap(corners).reduce<Pt | null>((best, c) => (far(c, p) <= reach && (!best || far(c, p) < far(best, p)) ? c : best), null)

// ---- Moving ------------------------------------------------------------------------------------

const plus = (p: Pt, d: Pt): Pt => [tidy(p[0] + d[0]), tidy(p[1] + d[1])]

/** Everything that meets at one place goes with it, so a triangle stays a triangle. */
export function moveCorner(marks: readonly Mark[], from: Pt, to: Pt): Mark[] {
  const go = (p: Pt) => (same(p, from) ? to : p)
  const d: Pt = [to[0] - from[0], to[1] - from[1]]
  return marks.map(mark => {
    if (!corners(mark).some(p => same(p, from))) return mark
    if (mark.t === 'point') return { ...mark, at: go(mark.at) }
    if (mark.t === 'line') return { ...mark, a: go(mark.a), b: go(mark.b) }
    // A circle taken by its middle keeps its size.
    if (mark.t === 'circle') return same(mark.c, from) ? { ...mark, c: to, through: plus(mark.through, d) } : { ...mark, through: to }
    return mark
  })
}

export function moveMark(mark: Mark, d: Pt): Mark {
  switch (mark.t) {
    case 'point': case 'label': case 'axes': return { ...mark, at: plus(mark.at, d) }
    case 'line': return { ...mark, a: plus(mark.a, d), b: plus(mark.b, d) }
    case 'circle': return { ...mark, c: plus(mark.c, d), through: plus(mark.through, d) }
    case 'ink': return { ...mark, pts: mark.pts.map((n, i) => (i % 3 === 2 ? n : tidy(n + d[i % 3]!))) }
  }
}

export interface Box { x: number; y: number; right: number; bottom: number }
export function boxOf(mark: Mark): Box {
  const round = (places: Pt[], by = 0): Box => ({
    x: Math.min(...places.map(p => p[0])) - by, y: Math.min(...places.map(p => p[1])) - by, right: Math.max(...places.map(p => p[0])) + by, bottom: Math.max(...places.map(p => p[1])) + by,
  })
  switch (mark.t) {
    case 'point': case 'axes': return round([mark.at])
    case 'line': return round([mark.a, mark.b])
    case 'circle': return round([mark.c], far(mark.c, mark.through))
    case 'label': {
      const [w, h] = labelBox(mark)
      return { x: mark.at[0] - w, y: mark.at[1] - h, right: mark.at[0] + w, bottom: mark.at[1] + h }
    }
    case 'ink': {
      const box = { x: Infinity, y: Infinity, right: -Infinity, bottom: -Infinity }
      for (let i = 0; i < mark.pts.length; i += 3) {
        box.x = Math.min(box.x, mark.pts[i]!); box.right = Math.max(box.right, mark.pts[i]!)
        box.y = Math.min(box.y, mark.pts[i + 1]!); box.bottom = Math.max(box.bottom, mark.pts[i + 1]!)
      }
      return box
    }
  }
}

/** The marks wholly inside a frame drawn round them. */
export function inside(marks: readonly Mark[], a: Pt, b: Pt): string[] {
  const [x, right] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])], [y, bottom] = [Math.min(a[1], b[1]), Math.max(a[1], b[1])]
  return marks.filter(mark => {
    const box = boxOf(mark)
    return mark.t !== 'axes' && box.x >= x && box.right <= right && box.y >= y && box.bottom <= bottom
  }).map(mark => mark.id)
}

/** How many squares down the drawing goes. */
export const depthOf = (marks: readonly Mark[]): number => Math.ceil(marks.reduce((most, mark) => Math.max(most, boxOf(mark).bottom), 0))

// ---- Drawing them --------------------------------------------------------------------------------

/** The ends a line is drawn between: a whole line goes on to the edges of the paper. */
export function endsOf(line: Line, width: number, height: number): [Pt, Pt] {
  if (!line.whole || same(line.a, line.b)) return [line.a, line.b]
  const d = [line.b[0] - line.a[0], line.b[1] - line.a[1]] as const
  let [from, to] = [-Infinity, Infinity]
  for (const [i, most] of [[0, width], [1, height]] as const) {
    if (Math.abs(d[i]) < 1e-9) continue
    const [s, u] = [-line.a[i] / d[i], (most - line.a[i]) / d[i]].sort((p, q) => p - q) as [number, number]
    from = Math.max(from, s)
    to = Math.min(to, u)
  }
  return to <= from ? [line.a, line.b] : [plus(line.a, [d[0] * from, d[1] * from]), plus(line.a, [d[0] * to, d[1] * to])]
}

/** The next letter no point has. */
export function nextName(marks: readonly Mark[]): string {
  const used = new Set(marks.flatMap(mark => (mark.t === 'point' ? [mark.name] : [])))
  for (let round = 0; ; round++) for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') if (!used.has(letter + (round || ''))) return letter + (round || '')
}

const ROUND: Pt[] = [[0.7, -0.7], [-0.7, -0.7], [0, -0.95], [0.7, 0.7], [-0.7, 0.7], [0.95, 0], [-0.95, 0], [0, 0.95]]
/** Where a point's letter stands: beside it, on the side nothing is drawn. */
export function namePlace(point: Point, marks: readonly Mark[]): Pt {
  const others = marks.filter(mark => mark.id !== point.id && mark.t !== 'ink')
  let best = ROUND[0]!, room = -1
  for (const d of ROUND) {
    const free = Math.min(0.62, ...others.map(mark => awayFrom(mark, plus(point.at, d))))
    if (free > room + 0.01) [best, room] = [d, free]
  }
  return plus(point.at, best)
}

/** A place as the axes say it, or null when there are none. */
export function readAt(marks: readonly Mark[], at: Pt): Pt | null {
  const axes = marks.find(mark => mark.t === 'axes')
  return axes ? [tidy((at[0] - axes.at[0]) * axes.step), tidy((axes.at[1] - at[1]) * axes.step)] : null
}
const minus = (n: number) => String(Math.round(n * 100) / 100).replace('-', '\u2212')
export const sayAt = (marks: readonly Mark[], at: Pt): string => {
  const read = readAt(marks, at)
  return read ? `(${minus(read[0])}, ${minus(read[1])})` : ''
}
