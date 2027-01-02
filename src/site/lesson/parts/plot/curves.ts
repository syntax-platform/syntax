// A curve as it is drawn: its places on the plane, and what a name has to keep clear of.
import { firstLine, folded, widthOf, type Blot, type Box, type Label, type Spot } from './labels'
import { blotsAlong } from './shapes'
import { clamp, format, type View } from './view'

/** The last stretch of a curve that stops between two samples (half a circle), out to where it stops, in the order it is drawn. */
function endOf(drawn: (x: number) => boolean, inside: number, outside: number): number[] {
  let on = inside, off = outside
  for (let i = 0; i < 40; i += 1) {
    const middle = (on + off) / 2
    if (drawn(middle)) on = middle
    else off = middle
  }
  // A curve can stop very steeply, so the samples crowd towards the end.
  const steps = [0.64, 0.36, 0.16, 0.04, 0].map(part => on + (inside - on) * part)
  return outside < inside ? steps.reverse() : steps
}

/** A curve in the drawing's own places, in as many runs as it has pieces. */
export function sampled(fn: (x: number) => number, { y: up, sx, sy, toX, left, right }: View): [number, number][][] {
  const [from, to] = [toX(left), toX(right)]
  const span = up.max - up.min
  const runs: [number, number][][] = []
  // A jump bigger than the plane (1/x near 0) lifts the pen instead of drawing a wall.
  const breaks = (y: number) => !Number.isFinite(y) || Math.abs(y) > span * 50
  let last = NaN
  const draw = (x: number, y = fn(x)) => {
    const here = !breaks(y)
    if (here && (!runs.length || !Number.isFinite(last) || Math.abs(y - last) > span * 2)) runs.push([])
    if (here) runs.at(-1)!.push([sx(x), sy(y)])
    last = here ? y : NaN
  }
  const at = (i: number) => from + ((to - from) * i) / 220
  for (let i = 0; i <= 220; i += 1) {
    const x = at(i), y = fn(x), here = !breaks(y)
    if (i > 0 && here !== Number.isFinite(last)) endOf(value => !breaks(fn(value)), here ? x : at(i - 1), here ? at(i - 1) : x).forEach(value => draw(value))
    draw(x, y)
  }
  return runs
}

/** A line as it is drawn: it may stop before the edge. */
export const runsOf = ({ to }: { to?: number }, fn: (x: number) => number, view: View) => sampled(to === undefined ? fn : x => (x <= to + 1e-9 ? fn(x) : NaN), view)

/** How clear of its line a name stands. */
const OFF_LINE = 11
/** Where the name of a line can stand: along it, near its ends first, on either side, with its nearest corner just clear. */
export function alongLine(runs: [number, number][][], { left, right, top, bottom }: View, wide: number, high: number): Spot[] {
  const seen = runs.flat().filter(([x, y]) => x >= left && x <= right && y >= top && y <= bottom)
  if (seen.length < 8) return []
  const share = (part: number) => Math.sign(part) * Math.min(1, Math.abs(part) / 0.35)
  return [0.95, 0.05, 0.87, 0.13, 0.78, 0.22, 0.68, 0.32, 0.58, 0.42].flatMap((part, i) => {
    const at = Math.round(part * (seen.length - 1))
    const [x, y] = seen[at]!
    const [from, to] = [seen[Math.max(0, at - 3)]!, seen[Math.min(seen.length - 1, at + 3)]!]
    const far = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1
    const [nx, ny] = [(to[1] - from[1]) / far, -(to[0] - from[0]) / far]
    return [1, -1].map((side, k): Spot => {
      const [mx, my] = [x + side * (nx * OFF_LINE + share(nx) * wide / 2), y + side * (ny * OFF_LINE + share(ny) * high / 2)]
      const past = Math.max(0, left - mx + wide / 2, mx + wide / 2 - right, top - my + high / 2, my + high / 2 - bottom)
      return { x: mx, y: my, anchor: 'middle', cost: i * 1.5 + k + past }
    })
  })
}

export const byHand = (id: string, size: number, text: string, { x, y }: { x: number; y: number }, first: Spot[] = []): Label => ({
  id, text, size,
  spots: [...first, { x, y: y - 40, anchor: 'middle', cost: -12 }, { x: x + 18, y: y - 38, anchor: 'start', cost: -9 }, { x: x - 18, y: y - 38, anchor: 'end', cost: -8 }, { x: x + 34, y, anchor: 'start', cost: -4 }, { x: x - 34, y, anchor: 'end', cost: -4 }, { x, y: y + 44, anchor: 'middle' }, { x: x + 18, y: y + 42, anchor: 'start' }, { x: x - 18, y: y + 42, anchor: 'end' }],
})

/** A handle's name and number. Where a line runs through every place beside the hand, it looks further, in two lines if it is
 *  long, and always inside the sheet. */
export function handleName(id: string, size: number, { label, min, max }: { label: string; min: number; max: number }, value: number, hand: { x: number; y: number }, edge: Box): Label {
  const says = (of: number) => ` = ${format(of)}`
  const near = byHand(id, size, label + says(value), hand)
  const longest = [says(min), says(max)].reduce((one, other) => (other.length > one.length ? other : one))
  const more: Label = { ...near, lines: folded(label, says(value), longest, size) }
  const half = Math.max(...(more.lines ?? [more.text]).map(line => widthOf(line, size))) / 2
  const grown = -firstLine(more)
  const middleOf = ({ x, anchor }: Spot) => (anchor === 'start' ? x + half : anchor === 'end' ? x - half : x)
  const inside = (spot: Spot): Spot => {
    const middle = middleOf(spot)
    const x = clamp(middle, edge.x1 + half, edge.x2 - half)
    const y = clamp(spot.y + Math.sign(spot.y - hand.y) * grown, edge.y1 + grown + size / 2, edge.y2 - grown - size / 2)
    return x === middle ? { ...spot, y } : { ...spot, x, y, anchor: 'middle' }
  }
  const further = [60, 80, 100].flatMap((far, i) => [-1, 1].flatMap(way => [0, 40, -40, 80, -80].map((off, j): Spot => (
    { x: hand.x + off, y: hand.y + way * far, anchor: 'middle', cost: 4 + i * 6 + j * 2 + (way > 0 ? 3 : 0) }))))
  /** Pushed in from the edge, a place can come to lie over the hand itself. It stays in the list, or a low sheet has none left. */
  const offHand = (spot: Spot): Spot => (Math.abs(middleOf(spot) - hand.x) >= half + 26 || Math.abs(spot.y - hand.y) >= grown + size / 2 + 26 ? spot : { ...spot, cost: 200 })
  return { ...near, more: { ...more, spots: [...near.spots, ...further].map(inside).map(offHand) } }
}

export const blotsOf = (runs: [number, number][][]): Blot[] =>
  runs.flatMap(run => run.slice(1).flatMap((to, i) => (i % 2 && Math.abs(to[1] - run[i]![1]) < 7 ? [] : blotsAlong(run[i]!, to).slice(1))))
