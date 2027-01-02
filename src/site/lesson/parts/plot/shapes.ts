// Turns a shape from the course into what is drawn, in drawing units, and where its name can stand.
import type { PlacedShape } from '@syntax-platform/course'
import { mathsWidth, widthOf, type Blot, type Label, type Spot } from './labels'
import { format, type View } from './view'

export interface Drawn {
  line: string
  /** The thin line with two ends that says how far a length goes, where a shorter side lies on the same line. */
  measure?: string
  dotted?: boolean
  fill?: string
  circle?: { x: number; y: number; r: number }
  labels: Label[]
  blots: Blot[]
}

type At = [number, number]

export function blotsAlong(a: At, b: At, r = 1): Blot[] {
  const steps = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 7))
  return Array.from({ length: steps + 1 }, (_, i) => ({ x: a[0] + ((b[0] - a[0]) * i) / steps, y: a[1] + ((b[1] - a[1]) * i) / steps, r }))
}

/** At either side of a line, as clear of it at every slant. */
const beside = (a: At, b: At, wide: number, high: number): Spot[] => {
  const far = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  const [nx, ny] = [-(b[1] - a[1]) / far, (b[0] - a[0]) / far]
  const off = 9 + (Math.abs(nx) * wide + Math.abs(ny) * high) / 2
  return [0.5, 0.36, 0.64].flatMap((part, i) => [off, -off].map(off => (
    { x: a[0] + (b[0] - a[0]) * part + nx * off, y: a[1] + (b[1] - a[1]) * part + ny * off, anchor: 'middle' as const, cost: i * 3 })))
}

/** Straight out from the middle of a side, away from the figure it belongs to, and just as clear of it at every slant. It leaves the middle, and above all its own side of the line, only for a good reason. */
function outside(a: At, b: At, inner: At, wide: number, high: number, within: boolean, low = false): Spot[] {
  const far = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  let [nx, ny] = [-(b[1] - a[1]) / far, (b[0] - a[0]) / far]
  if (((inner[0] - a[0]) * nx + (inner[1] - a[1]) * ny > 0) !== within) [nx, ny] = [-nx, -ny]
  const off = (low ? 5 : within ? 8 : 11) + (wide / 2) * Math.abs(nx) + (high / 2) * Math.abs(ny)
  // Inside a small figure there is only room towards its wide end, so a little way along costs almost nothing.
  const parts = within ? [0.5, 0.56, 0.62, 0.44, 0.38] : [0.5, 0.4, 0.6]
  const at = (part: number, out: number, cost: number): Spot => ({ x: a[0] + (b[0] - a[0]) * part + nx * out, y: a[1] + (b[1] - a[1]) * part + ny * out, anchor: 'middle', cost })
  // On a short side the handle covers the place beside its middle, so its length stands a little farther out.
  const clear = within ? [] : [[0.5, 16], [0.36, 16], [0.5, 26]].map(([part, more], i) => at(part!, off + more!, 22 + i * 4))
  return [...parts.map((part, i) => at(part, off, i * (within ? 3 : 25))), ...clear, ...parts.map((part, i) => at(part, -off, i * (within ? 3 : 25) + 300))]
}

/** The figure a side belongs to: where its middle is, and whether the length stands within it instead of outside. */
export interface Around { middle: At; within: boolean; /** A shorter side lies on it, so what its length measures has to be drawn. */ measured?: boolean }
const middleOf = (all: readonly At[]): At => [all.reduce((sum, at) => sum + at[0], 0) / all.length, all.reduce((sum, at) => sum + at[1], 0) / all.length]

/** Whether a place has corners on every side of it, so that there is no outside there for a number to stand in. */
const isIn = ([x, y]: At, corners: readonly At[]) => {
  const turns = corners.map(([cx, cy]) => Math.atan2(cy - y, cx - x)).sort((a, b) => a - b)
  return turns.every((turn, i) => (turns[i + 1] ?? turns[0]! + 2 * Math.PI) - turn < Math.PI - 1e-6)
}
/** Whether one level side is a part of another. */
const liesOn = ([a, b]: readonly At[], [c, d]: readonly At[]) =>
  a![1] === b![1] && c![1] === d![1] && a![1] === c![1] && Math.min(a![0], b![0]) >= Math.min(c![0], d![0]) && Math.max(a![0], b![0]) <= Math.max(c![0], d![0]) && Math.abs(a![0] - b![0]) < Math.abs(c![0] - d![0])

/** For each segment that closes a figure with others or is a side of a polygon, that figure. Its length stands outside, but within where the numbers of an axis (`ruled`) or a larger figure are outside. On a `low` screen a small figure has room for one number, and the rest stand in the larger one. */
export function aroundOf(shapes: readonly PlacedShape[], ruled: boolean, low = false): (Around | undefined)[] {
  const told = shapes.map(({ shape, measure, label }) => shape === 'segment' && !!(measure || label))
  const corners = shapes.flatMap(({ at }, i) => (told[i] ? at : []))
  return middlesOf(shapes).map((middle, i) => {
    if (!middle) return
    const [a, b] = shapes[i]!.at as [At, At]
    const others = shapes.filter((_, j) => told[i] && told[j] && j !== i)
    const onAxis = (a[0] === 0 && b[0] === 0) || (a[1] === 0 && b[1] === 0)
    return { middle, within: (ruled && onAxis) || (!low && isIn(middleOf([a, b]), corners)) || others.some(({ at }) => liesOn(shapes[i]!.at, at)), measured: !ruled && others.some(({ at }) => liesOn(at, shapes[i]!.at)) }
  })
}

function middlesOf(shapes: readonly PlacedShape[]): (At | undefined)[] {
  const key = (at: At) => at.map(one => one.toFixed(4)).join()
  const sides = shapes.flatMap(({ shape, at }) => (shape === 'segment' ? [{ at }] : shape === 'polygon' ? at.map((from, i) => ({ at: [from, at[(i + 1) % at.length]!] })) : []))
  return shapes.map(one => {
    if (one.shape !== 'segment') return
    const ends = one.at.map(key)
    const own = shapes.find(({ shape, at }) => shape === 'polygon' && at.some((from, i) => ends.includes(key(from)) && ends.includes(key(at[(i + 1) % at.length]!))))
    if (own) return middleOf(own.at)
    const met = new Map(one.at.map(at => [key(at), at]))
    let used = 0
    for (let many = -1; many !== met.size;) {
      many = met.size
      const mine = sides.filter(({ at }) => at.some(end => met.has(key(end))))
      used = mine.length
      for (const at of mine.flatMap(side => side.at)) met.set(key(at), at)
    }
    if (met.size < 3 || used < met.size) return
    return middleOf([...met.values()])
  })
}

/** `underHandle` is an angle whose corner is covered by something to hold, so it is drawn further out. `real` is the shape at the learner's real numbers, which is what it says; `at` is where it is on its way. */
export function drawShape(id: string, view: View, at: PlacedShape, real: PlacedShape, underHandle: boolean, around?: Around, size = view.text): Drawn {
  const px = at.at.map(([x, y]): At => [view.sx(x), view.sy(y)])
  const [a, b, c] = px as [At, At, At]
  const [p, q, s] = real.at as [At, At, At]
  const says = (amount: string) => [at.label, at.measure ? amount : ''].filter(Boolean).join(' ')
  const label = (text: string, spots: Spot[], tag = ''): Label[] => (text ? [{ id: id + tag, text, size, spots, ...(around ? { half: 0.4, wide: mathsWidth(text, size) } : {}) }] : [])
  const path = (points: At[]) => points.map((point, i) => `${i ? 'L' : 'M'}${point[0].toFixed(2)} ${point[1].toFixed(2)}`).join('')
  switch (at.shape) {
    case 'segment': {
      const text = says(format(Math.hypot(q[0] - p[0], q[1] - p[1])))
      if (around?.measured) {
        const [y, half, middle] = [a[1] + 23, mathsWidth(text, size) / 2 + 7, (a[0] + b[0]) / 2]
        const [from, to] = [Math.min(a[0], b[0]) + 1, Math.max(a[0], b[0]) - 1]
        return { line: path([a, b]), measure: `M${from} ${y - 5}v10M${from} ${y}H${middle - half}M${middle + half} ${y}H${to}M${to} ${y - 5}v10`, labels: label(text, [{ x: middle, y, anchor: 'middle' }]), blots: blotsAlong(a, b) }
      }
      return { line: path([a, b]), labels: label(text, around ? outside(a, b, [view.sx(around.middle[0]), view.sy(around.middle[1])], mathsWidth(text, size), size * 0.68, around.within, view.low) : beside(a, b, widthOf(text, size), size * 0.72)), blots: blotsAlong(a, b) }
    }
    case 'line': {
      const far = 2000 / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1)
      const reach = (part: number): At => [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part]
      return { line: path([reach(-far), reach(1 + far)]), labels: label(says(''), beside(a, b, widthOf(says(''), size), size * 0.72)), blots: blotsAlong(reach(-2), reach(3)) }
    }
    case 'polygon': {
      const middle: At = [px.reduce((sum, one) => sum + one[0], 0) / px.length, px.reduce((sum, one) => sum + one[1], 0) / px.length]
      const area = Math.abs(real.at.reduce((sum, one, i) => { const next = real.at[(i + 1) % real.at.length]!; return sum + one[0] * next[1] - next[0] * one[1] }, 0)) / 2
      return { line: `${path(px)}Z`, fill: `${path(px)}Z`, labels: label(says(format(area)), [{ x: middle[0], y: middle[1], anchor: 'middle' }]), blots: px.flatMap((one, i) => blotsAlong(one, px[(i + 1) % px.length]!)) }
    }
    case 'circle': {
      const r = Math.hypot(b[0] - a[0], b[1] - a[1])
      const rim = (turn: number): At => [a[0] + r * Math.cos(turn), a[1] - r * Math.sin(turn)]
      return {
        line: '',
        circle: { x: a[0], y: a[1], r },
        labels: label(says(format(Math.hypot(q[0] - p[0], q[1] - p[1]))), [0.8, 2.3, 5.5, 3.9].map((turn, i) => {
          const [x, y] = rim(turn)
          return { x: x + Math.cos(turn) * 10, y: y - Math.sin(turn) * 12, anchor: Math.cos(turn) > 0 ? 'start' : 'end', cost: i }
        })),
        blots: Array.from({ length: 48 }, (_, i) => { const [x, y] = rim((i / 24) * Math.PI); return { x, y, r: 1 } }),
      }
    }
    case 'angle': {
      const turn = (from: At, to: At) => Math.atan2(-(to[1] - from[1]), to[0] - from[0])
      const openOf = ([one, corner, two]: readonly (readonly number[])[]) => Math.abs((((Math.atan2(two![1]! - corner![1]!, two![0]! - corner![0]!) - Math.atan2(one![1]! - corner![1]!, one![0]! - corner![0]!)) * 180) / Math.PI + 540) % 360 - 180)
      const open = openOf([p, q, s])
      const from = turn(b, a)
      const sweep = ((((turn(b, c) - from) * 180) / Math.PI + 540) % 360) - 180
      const by = (deg: number, far: number): At => [b[0] + far * Math.cos(from + (deg * Math.PI) / 180), b[1] - far * Math.sin(from + (deg * Math.PI) / 180)]
      // The square belongs to what is drawn: on its way to 90 it is still an arc.
      const square = Math.abs(openOf(at.at) - 90) < 0.05
      const arc = underHandle ? (view.sparse ? 38 : 46) : view.low ? 20 : view.figure ? 34 : 28
      // Where the angle can change, the corner of its square lies on the arc it takes the place of, so nothing round it moves.
      const ring = underHandle || (!!at.measure && !view.figure)
      const reach = !square ? arc : ring ? arc * Math.SQRT1_2 : Math.max(8, Math.min(view.figure ? 14 : 16, Math.min(Math.hypot(a[0] - b[0], a[1] - b[1]), Math.hypot(c[0] - b[0], c[1] - b[1])) / 4))
      const [s1, s2] = [by(0, reach), by(sweep, reach)]
      const text = says(`${format(Math.round(open * 10) / 10)}°`)
      // In a narrow angle its degrees stand farther out, where they are clear of both arms.
      const half = Math.abs(sweep) * Math.PI / 360
      // How far out its box is clear of each arm, whichever way that arm runs.
      const free = [0, sweep].map(deg => { const run = from + (deg * Math.PI) / 180; return ((view.low ? 3 : 6) + (mathsWidth(text, size) / 2) * Math.abs(Math.sin(run)) + size * 0.36 * Math.abs(Math.cos(run))) / Math.sin(half) })
      const clear = view.figure ? Math.max(...free) : (size * 0.38) / Math.tan(half) + widthOf(text, size) / 2 + 5.5 / Math.sin(half)
      const arm = Math.min(Math.hypot(a[0] - b[0], a[1] - b[1]), Math.hypot(c[0] - b[0], c[1] - b[1]))
      // Its degrees stand clear of the mark whichever way they lie from the corner.
      const past = (deg: number) => {
        if (view.figure) return underHandle ? 12 + mathsWidth(text, size) / 2 : view.low ? 12 : 18
        const run = from + (deg * Math.PI) / 180
        return 7 + ((view.sparse ? widthOf(text, size) : mathsWidth(text, size)) / 2) * Math.abs(Math.cos(run)) + size * 0.36 * Math.abs(Math.sin(run))
      }
      const inside = by(sweep / 2, square && !ring ? reach + 22 : Math.max(arc + past(sweep / 2), Math.min(view.figure ? arm * 0.62 : arc + 50, clear)))
      // In an angle too narrow for its degrees at any place, they stand over the second arm, near the corner. A letter would name that arm there.
      const over = by(sweep, reach + 16 + mathsWidth(text, size) / 2)
      const [x, y] = view.figure && !square && text.includes('°') && open < 25 && clear > arm * 0.62 ? [over[0] + (size + 2) * Math.sin(from + (sweep * Math.PI) / 180) * -Math.sign(sweep), over[1] - (size + 2) * Math.cos(from + (sweep * Math.PI) / 180) * Math.sign(sweep)] : inside
      // On a quiet graph it goes round a number of an axis, or a name, and stays within its own arms.
      const beyond = [0, 13, 26].flatMap((more, i) => [0.5, 0.36, 0.64, 0.22, 0.78].map((part, k): Spot => { const [x, y] = by(sweep * part, arc + past(sweep * part) + more); return { x, y, anchor: 'middle', cost: 1 + i * 4 + k } }))
      return {
        line: square ? path([s1, [s1[0] + s2[0] - b[0], s1[1] + s2[1] - b[1]], s2]) : `M${s1[0]} ${s1[1]}A${reach} ${reach} 0 0 ${sweep > 0 ? 0 : 1} ${s2[0]} ${s2[1]}`,
        ...(square || !view.figure ? {} : { fill: `M${b[0]} ${b[1]}L${s1[0]} ${s1[1]}A${reach} ${reach} 0 0 ${sweep > 0 ? 0 : 1} ${s2[0]} ${s2[1]}Z` }),
        labels: label(text, [{ x, y, anchor: 'middle' }, ...(ring || (view.sparse && !square) ? beyond : [])]),
        blots: square ? [{ x: (s1[0] + s2[0]) / 2, y: (s1[1] + s2[1]) / 2, r: reach * 0.72, weight: 5, quiet: true }] : [0.2, 0.5, 0.8].map(part => { const [x, y] = by(sweep * part, reach); return { x, y, r: 3 } }),
      }
    }
    case 'rise': {
      const corner: At = [b[0], a[1]]
      const [run, rise] = [q[0] - p[0], q[1] - p[1]]
      const above = b[1] < a[1]
      const outside = b[0] >= a[0]
      const wide = Math.abs(b[0] - a[0]) > 22
      const tall = Math.abs(b[1] - a[1]) > 16
      return {
        line: path([a, corner, b]),
        dotted: true,
        fill: `${path([a, corner, b])}Z`,
        labels: [
          ...label(run && wide ? `run ${format(run)}` : '', [0.5, 0.62, 0.74].flatMap((part, i) => [1, -1].map(side => ({ x: a[0] + (b[0] - a[0]) * part, y: a[1] + (above ? 19 : -19) * side, anchor: 'middle' as const, cost: i * 2 + (side < 0 ? 6 : 0) }))), ' run'),
          ...label(rise && tall ? `rise ${format(rise)}` : '', [
            ...[0.5, 0.3, 0.7, 0.1, 0.9].map((part, i) => ({ x: b[0] + (outside ? 12 : -12), y: a[1] + (b[1] - a[1]) * part, anchor: outside ? 'start' as const : 'end' as const, cost: i })),
            // Past its corner, and then within the triangle, where a point's name has the place beside it.
            { x: b[0] + (outside ? 6 : -6), y: a[1] + (above ? 19 : -19), anchor: outside ? 'start' as const : 'end' as const, cost: 6 },
            ...[0.5, 0.36, 0.24].map((part, i) => ({ x: b[0] + (outside ? -8 : 8), y: a[1] + (b[1] - a[1]) * part, anchor: outside ? 'end' as const : 'start' as const, cost: 12 + i })),
          ], ' rise'),
        ],
        blots: [...blotsAlong(a, corner), ...blotsAlong(corner, b)],
      }
    }
  }
}
