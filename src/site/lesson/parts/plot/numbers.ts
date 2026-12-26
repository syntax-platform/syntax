// Where the numbers of the axes stand: always at their own tick, in their row or on the axis's other side where a line or
// a point is in the way. With no clear side a number stays in its row, over the line, and on a low paper it is left out.
import { clamp, countSize, format, isLow, rulesOf, type View } from './view'

export interface AxisNumber { key: string; text: string; x: number; y: number; anchor: 'start' | 'middle' | 'end' }
type Track = readonly (readonly [x: number, y: number])[]
interface Box { x1: number; x2: number; y1: number; y2: number }

const boxOf = ({ text, x, y, anchor }: AxisNumber, size: number): Box => {
  const wide = text.length * size * 0.58
  const x1 = anchor === 'start' ? x : anchor === 'end' ? x - wide : x - wide / 2
  return { x1: x1 - 3, x2: x1 + wide + 3, y1: y - size * 0.78 - 2, y2: y + 4 }
}

const hits = (a: Box, b: Box) => a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1

/** Whether a stretch between two places passes through a box: what is left of it once each side has cut its part away. */
function passes([ax, ay]: Track[number], [bx, by]: Track[number], box: Box): boolean {
  if ((ax < box.x1 && bx < box.x1) || (ax > box.x2 && bx > box.x2) || (ay < box.y1 && by < box.y1) || (ay > box.y2 && by > box.y2)) return false
  let [from, to] = [0, 1]
  for (const [p, q] of [[ax - bx, ax - box.x1], [bx - ax, box.x2 - ax], [ay - by, ay - box.y1], [by - ay, box.y2 - ay]] as const) {
    if (p === 0) { if (q < 0) return false } else if (p < 0) from = Math.max(from, q / p)
    else to = Math.min(to, q / p)
    if (from > to) return false
  }
  return true
}

export function numbersOf(view: View, tracks: readonly Track[] = [], points: readonly { x: number; y: number; r: number }[] = []): AxisNumber[] {
  const { left, right, top, bottom, sx, sy, under, beside } = view
  const size = countSize(view)
  const { across, up } = rulesOf(view)
  const axisX = clamp(sx(0), left, right)
  const axisY = clamp(sy(0), top, bottom)
  /** A curve is seen on its paper only, so past the edge it is in nobody's way. */
  const crossed = (box: Box) => {
    const seen = { x1: Math.max(box.x1, left), x2: Math.min(box.x2, right), y1: Math.max(box.y1, top), y2: Math.min(box.y2, bottom) }
    return seen.x1 < seen.x2 && seen.y1 < seen.y2 && tracks.some(track => track.some((place, i) => i > 0 && passes(track[i - 1]!, place, seen)))
  }
  const covered = (box: Box) => points.some(({ x, y, r }) => x > box.x1 - r && x < box.x2 + r && y > box.y1 - r && y < box.y2 + r)
  const taken: Box[] = []
  const stand = (home: AxisNumber, other: Partial<AxisNumber> | null, still: Box[] = []): AxisNumber[] => {
    const clear = [home, ...(other ? [{ ...home, ...other }] : [])].filter(one => {
      const box = boxOf(one, size)
      return !crossed(box) && (one === home || (box.x1 > left - 40 && box.x2 < right + 6 && box.y1 > top - 4 && box.y2 < bottom + size + 12 && ![...taken, ...still].some(other => hits(box, other))))
    })
    const place = clear.find(one => !covered(boxOf(one, size))) ?? clear[0] ?? (isLow(view) || (view.sparse && !view.counted) ? undefined : home)
    if (!place) return []
    taken.push(boxOf(place, size))
    return [place]
  }
  const ups = up.numbered.map(y => ({ key: `y${y}`, text: format(y), x: axisX - beside, y: sy(y) + size * 0.35, anchor: 'end' as const }))
  /** Numbers of the two axes that would stand side by side read as one, so the one along the bottom gives way. */
  const meets = (x: number) => sx(x) < axisX && ups.some(one => Math.abs(one.y - axisY - under) < size && Math.abs(one.x - size * 0.5 - sx(x)) < size * 2.8)
  const acrosses = across.numbered.filter(x => !meets(x)).map(x => ({ key: `x${x}`, text: format(x), x: sx(x), y: axisY + under, anchor: 'middle' as const }))
  const zero = view.x.min === 0 && view.y.min === 0 ? [{ key: '0', text: '0', x: axisX - beside, y: axisY + size * 0.35, anchor: 'end' as const }] : []
  /** In a figure the paper ends where it likes, and a number there would stand against the arrow. */
  const roomy = (one: AxisNumber) => !view.figure || (one.key[0] === 'x' ? one.x < right - 16 : one.y > top + 14)
  return [
    ...ups.filter(roomy).flatMap(one => stand(one, axisX > left ? { x: axisX + beside, anchor: 'start' } : null, acrosses.map(other => boxOf(other, size)))),
    ...acrosses.filter(roomy).flatMap(one => stand(one, axisY < bottom ? { y: axisY - 13 } : null)),
    ...zero,
  ]
}
