// The names of the curves: where each can stand, and which find no clear place at some setting of the page.
import { useState } from 'react'
import { curvesAt, settled, shapesAt, solvePlot, startValues, type PlotInput } from '@syntax-platform/course'
import { placeOf, stopsOf, type Handle, type Values } from './grips'
import { around, placeLabels, type Blot, type Label } from './labels'
import { blotsAlong, drawShape } from './shapes'
import { clamp, format, type View } from './view'

/** A name this crowded lies on something else that has to be read. */
const CROWDED = 30
/** So many settings are tried before the first touch, over all that can be moved. */
const TRIES = 24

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

export const byHand = (id: string, size: number, text: string, { x, y }: { x: number; y: number }): Label => ({
  id, text, size,
  spots: [{ x, y: y - 40, anchor: 'middle', cost: -12 }, { x: x + 18, y: y - 38, anchor: 'start', cost: -9 }, { x: x - 18, y: y - 38, anchor: 'end', cost: -8 }, { x: x + 34, y, anchor: 'start', cost: -4 }, { x: x - 34, y, anchor: 'end', cost: -4 }, { x, y: y + 44, anchor: 'middle' }, { x: x + 18, y: y + 42, anchor: 'start' }, { x: x - 18, y: y + 42, anchor: 'end' }],
})

/** A curve's name at its line, or nothing where the curve has none or is hardly seen. */
export function nameOf(curve: PlotInput['curves'][number], runs: [number, number][][], view: View): Label[] {
  const size = view.text
  const run = runs.flat().filter(([, y]) => y > view.top && y < view.bottom)
  if (!curve.label || run.length < 8) return []
  return [{
    id: `c ${curve.name}`,
    text: curve.label,
    size,
    // Best at the end of its line, set against the plane's own edge, then along it, then a little further off.
    spots: [...[1, -1].flatMap(side => {
      const [[ex, ey], [fx, fy]] = [run.at(-1)!, run.at(-Math.min(run.length, 60))!]
      return Math.abs(ey - fy) < (ex - fx) * 0.5 ? [{ x: Math.min(ex, view.right) - 4, y: (side > 0 ? Math.min(ey, fy) : Math.max(ey, fy)) - size * side, anchor: 'end' as const, cost: -2 }] : []
    }), ...[size, size * 1.8].flatMap((off, further) => [0.9, 0.1, 0.8, 0.2, 0.7, 0.3, 0.6, 0.4, 0.5].flatMap((part, order) => {
      const at = Math.round(part * (run.length - 5)) + 2
      const [x, y] = run[at]!
      const [ax, ay] = run[at - 2]!
      const [bx, by] = run[at + 2]!
      const far = Math.hypot(bx - ax, by - ay) || 1
      return [1, -1].flatMap(side => {
        const nx = ((by - ay) / far) * side
        const ny = (-(bx - ax) / far) * side
        const spot = { x: x + nx * off, y: y + ny * off, cost: order * 1.5 + further * 5 }
        const beside = { ...spot, anchor: nx > 0 ? 'start' as const : 'end' as const }
        // Along a gentle slope a long name in the middle would run into its own line.
        return Math.abs(nx) >= 0.4 ? [beside] : Math.abs(nx) > 0.1 ? [{ ...spot, anchor: 'middle' as const }, { ...beside, cost: spot.cost + 0.5 }] : [{ ...spot, anchor: 'middle' as const }]
      })
    }))],
  }]
}

export const blotsOf = (runs: [number, number][][]): Blot[] =>
  runs.flatMap(run => run.slice(1).flatMap((to, i) => (i % 2 && Math.abs(to[1] - run[i]![1]) < 7 ? [] : blotsAlong(run[i]!, to).slice(1))))

/** The settings a name must have a place at: along each slider and each point's way, two sliders at their ends, and the answer. */
function settingsOf(input: PlotInput): { at: Values; over: boolean }[] {
  const start = startValues(input)
  const ways = [
    ...input.sliders.map(slider => stopsOf(slider).map((value): Values => ({ [slider.name]: value }))),
    ...input.points.filter(point => point.drag !== 'none').flatMap(({ name, drag }) => (['x', 'y'] as const).filter(axis => drag !== (axis === 'x' ? 'y' : 'x'))
      .map(axis => [0, 0.25, 0.5, 0.75, 1].map((part): Values => ({ [`${name}.${axis}`]: input[axis].min + (input[axis].max - input[axis].min) * part })))),
  ]
  const each = Math.max(2, Math.floor(TRIES / Math.max(1, ways.length)))
  const some = ways.flatMap(way => (way.length <= each ? way : Array.from({ length: each }, (_, i) => way[Math.round(i * (way.length - 1) / (each - 1))]!)))
  const [one, other] = input.sliders
  const ends = one && other ? [one.min, one.max].flatMap(a => [other.min, other.max].map((b): Values => ({ [one.name]: a, [other.name]: b }))) : []
  const answer = input.goal ? solvePlot(input).values : null
  return [{ at: start, over: false }, ...[...some, ...ends].map(value => ({ at: settled(input, { ...start, ...value }), over: false })), ...(answer ? [{ at: answer, over: true }] : [])]
}

/** The curves whose name finds no clear place at one of those settings. They are named over the plane from the start,
 *  so nothing moves when a curve is. */
export function namesWithoutPlace(input: PlotInput, view: View, handles: readonly Handle[]): string[] {
  const named = input.curves.filter(curve => curve.label)
  if (!named.length) return []
  const { sx, sy, text: size } = view
  const axisX = clamp(sx(0), view.left, view.right)
  const axisY = clamp(sy(0), view.top, view.bottom)
  const axes = [...blotsAlong([view.left, axisY], [view.right, axisY]), ...blotsAlong([axisX, view.top], [axisX, view.bottom])].map(blot => ({ ...blot, weight: 1.6 }))
  const lost = new Set<string>()
  for (const { at, over } of settingsOf(input)) {
    const curves = curvesAt(input, at)
    const runs = input.curves.map(curve => (curve.after && !over ? [] : sampled(curves[curve.name] ?? (() => NaN), view)))
    const shapes = shapesAt(input, at).map((shape, i) => drawShape(`s${i}`, view, shape, shape, false))
    const held = handles.map(handle => { const place = placeOf(input, at, handle); return { handle, x: sx(place.x), y: sy(place.y) } })
    const points = input.points.map(point => ({ point, x: sx(at[`${point.name}.x`]!), y: sy(at[`${point.name}.y`]!) }))
    const labels = [
      ...held.map(({ handle, ...place }) => byHand(`h ${handle.slider}`, size, `${input.sliders.find(slider => slider.name === handle.slider)!.label} = ${format(at[handle.slider]!)}`, place)),
      ...points.flatMap(({ point, x, y }) => (point.label === undefined && point.drag === 'none' ? [] : [{ id: `p ${point.name}`, text: point.label ?? point.name, size, spots: around(x, y, point.drag === 'none' ? 24 : 38) }])),
      ...shapes.flatMap(shape => shape.labels),
      ...input.curves.flatMap((curve, i) => (lost.has(curve.name) ? [] : nameOf(curve, runs[i]!, view))),
    ]
    const blots = [
      ...runs.flatMap(blotsOf), ...shapes.flatMap(shape => shape.blots), ...axes,
      ...held.map(({ x, y }) => ({ x, y, r: 21, weight: 8 })),
      ...points.map(({ point, x, y }) => (point.drag === 'none' ? { x, y, r: 7, weight: 6 } : { x, y, r: 21, weight: 8 })),
    ]
    const spots = placeLabels(labels, blots, { x1: 4, x2: view.width - 4, y1: 6, y2: view.bottom - 4 }, new Map())
    for (const { name } of named) if ((spots[`c ${name}`]?.crowded ?? 0) > CROWDED) lost.add(name)
  }
  return [...lost]
}

/** Which curves are named over the plane. The row makes the plane lower, which can cost another name its place but never
 *  gives one back, so the set only grows for as long as the page is as wide. */
export function useKeyed(input: PlotInput, view: View, handles: readonly Handle[]): ReadonlySet<string> {
  const [found, setFound] = useState<{ view: View | null; input: PlotInput; names: ReadonlySet<string> }>({ view: null, input, names: new Set() })
  if (found.view === view && found.input === input) return found.names
  const same = found.input === input && found.view?.width === view.width
  const names = new Set([...(same ? found.names : []), ...namesWithoutPlace(input, view, handles)])
  setFound({ view, input, names })
  return names
}
