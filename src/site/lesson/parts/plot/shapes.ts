// Turns a shape from the course into what is drawn, in drawing units, and where its name can stand.
import type { PlacedShape } from '@syntax-platform/course'
import type { Blot, Label, Spot } from './labels'
import { format, type View } from './view'

export interface Drawn {
  line: string
  dotted?: boolean
  fill?: string
  circle?: { x: number; y: number; r: number }
  labels: Label[]
  blots: Blot[]
}

type At = [number, number]
const SMALL = 13

export function blotsAlong(a: At, b: At, r = 1): Blot[] {
  const steps = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 7))
  return Array.from({ length: steps + 1 }, (_, i) => ({ x: a[0] + ((b[0] - a[0]) * i) / steps, y: a[1] + ((b[1] - a[1]) * i) / steps, r }))
}

const beside = (a: At, b: At): Spot[] => {
  const far = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  const [nx, ny] = [-(b[1] - a[1]) / far, (b[0] - a[0]) / far]
  return [0.5, 0.36, 0.64].flatMap((part, i) => [15, -15].map(off => {
    const x = a[0] + (b[0] - a[0]) * part + nx * off
    const anchor = Math.abs(nx) < 0.45 ? 'middle' as const : nx * off > 0 ? 'start' as const : 'end' as const
    return { x: anchor === 'middle' ? x : x - Math.sign(nx * off) * 5, y: a[1] + (b[1] - a[1]) * part + ny * off, anchor, cost: i * 3 }
  }))
}

/** `underHandle` is an angle whose corner is covered by something to hold, so it is drawn further out. `real` is the shape at the learner's real numbers, which is what it says; `at` is where it is on its way. */
export function drawShape(id: string, view: View, at: PlacedShape, real: PlacedShape, underHandle: boolean): Drawn {
  const px = at.at.map(([x, y]): At => [view.sx(x), view.sy(y)])
  const [a, b, c] = px as [At, At, At]
  const [p, q, s] = real.at as [At, At, At]
  const says = (amount: string) => [at.label, at.measure ? amount : ''].filter(Boolean).join(' ')
  const label = (text: string, spots: Spot[], tag = ''): Label[] => (text ? [{ id: id + tag, text, size: SMALL, spots }] : [])
  const path = (points: At[]) => points.map((point, i) => `${i ? 'L' : 'M'}${point[0].toFixed(2)} ${point[1].toFixed(2)}`).join('')
  switch (at.shape) {
    case 'segment':
      return { line: path([a, b]), labels: label(says(format(Math.hypot(q[0] - p[0], q[1] - p[1]))), beside(a, b)), blots: blotsAlong(a, b) }
    case 'line': {
      const far = 2000 / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1)
      const reach = (part: number): At => [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part]
      return { line: path([reach(-far), reach(1 + far)]), labels: label(says(''), beside(a, b)), blots: blotsAlong(reach(-2), reach(3)) }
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
      const real1 = Math.atan2(p[1] - q[1], p[0] - q[0])
      const real2 = Math.atan2(s[1] - q[1], s[0] - q[0])
      const open = Math.abs(((((real2 - real1) * 180) / Math.PI + 540) % 360) - 180)
      const from = turn(b, a)
      const sweep = ((((turn(b, c) - from) * 180) / Math.PI + 540) % 360) - 180
      const by = (deg: number, far: number): At => [b[0] + far * Math.cos(from + (deg * Math.PI) / 180), b[1] - far * Math.sin(from + (deg * Math.PI) / 180)]
      const square = Math.abs(open - 90) < 0.05
      const size = square ? (underHandle ? 24 : 12) : underHandle ? 32 : 22
      const [s1, s2] = [by(0, size), by(sweep, size)]
      const middle = by(sweep / 2, size + (square ? 22 : 18))
      return {
        line: square ? path([s1, [s1[0] + s2[0] - b[0], s1[1] + s2[1] - b[1]], s2]) : `M${s1[0]} ${s1[1]}A${size} ${size} 0 0 ${sweep > 0 ? 0 : 1} ${s2[0]} ${s2[1]}`,
        labels: label(says(`${format(Math.round(open * 10) / 10)}°`), [{ x: middle[0], y: middle[1], anchor: 'middle' }]),
        blots: square ? [] : [0.2, 0.5, 0.8].map(part => { const [x, y] = by(sweep * part, size); return { x, y, r: 3 } }),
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
          ...label(run && wide ? `run ${format(run)}` : '', [0.5, 0.62, 0.74].flatMap((part, i) => [1, -1].map(side => ({ x: a[0] + (b[0] - a[0]) * part, y: a[1] + (above ? 15 : -15) * side, anchor: 'middle' as const, cost: i * 2 + (side < 0 ? 6 : 0) }))), ' run'),
          ...label(rise && tall ? `rise ${format(rise)}` : '', [{ x: b[0] + (outside ? 12 : -12), y: (a[1] + b[1]) / 2, anchor: outside ? 'start' : 'end' }], ' rise'),
        ],
        blots: [...blotsAlong(a, corner), ...blotsAlong(corner, b)],
      }
    }
  }
}
