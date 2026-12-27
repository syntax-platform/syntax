// A circuit drawn from the formulas of its lamps. "main and (left or right)" is a switch in a row with two side by side,
// so the drawing can never say anything the formulas do not. Where nothing drawn could be true to them (a switch that
// would have to stand in two places, a "not") there is no drawing, and the page shows plain switches and lamps.
import type { Formula, Values } from './formula.js'

export type Net =
  | { t: 'switch' | 'lamp'; name: string }
  | { t: 'row' | 'split'; parts: Net[] }

/** Lines are in columns and rows, not pixels. `on` when current runs through it. */
export interface Wire { x1: number; y1: number; x2: number; y2: number; on: boolean }
export interface Placed { t: 'switch' | 'lamp'; name: string; x: number; y: number; w: number; on: boolean }
export interface Drawing { wide: number; tall: number; wires: Wire[]; parts: Placed[]; on: boolean }

/** Room on each side of wires that split. */
const SIDE = 0.22
/** Room under the wire the battery stands on. */
export const FOOT = 0.35
/** As wide as a phone can show it. */
const MOST_WIDE = 5.5

const join = (t: 'row' | 'split', parts: Net[]): Net => {
  const flat = parts.flatMap(part => (part.t === t ? (part as { parts: Net[] }).parts : [part]))
  return flat.length === 1 ? flat[0]! : { t, parts: flat }
}
const same = (a: Net, b: Net) => JSON.stringify(a) === JSON.stringify(b)

function netOf(formula: Formula, isSwitch: (name: string) => boolean): Net | null {
  if (formula.t === 'name') return isSwitch(formula.name) ? { t: 'switch', name: formula.name } : null
  if (formula.t !== 'and' && formula.t !== 'or') return null
  const [a, b] = [netOf(formula.a, isSwitch), netOf(formula.b, isSwitch)]
  return a && b && join(formula.t === 'and' ? 'row' : 'split', [a, b])
}

/** Branches side by side, with what several of them share pulled out in front of those. */
function gather(branches: Net[][]): Net {
  const items = branches.flat()
  const uses = (item: Net) => branches.filter(branch => branch.some(one => same(one, item))).length
  const most = items.reduce((best, item) => (uses(item) > uses(best) ? item : best))
  if (uses(most) < 2) return join('split', branches.map(branch => join('row', branch)))
  const shared = branches.filter(branch => branch.some(one => same(one, most)))
  const own = branches.filter(branch => !shared.includes(branch))
  const together = join('row', [most, gather(shared.map(branch => branch.filter(one => !same(one, most))))])
  return own.length ? join('split', [together, gather(own)]) : together
}

const switchesIn = (net: Net): string[] => ('parts' in net ? net.parts.flatMap(switchesIn) : net.t === 'switch' ? [net.name] : [])
const width = (net: Net): number => (net.t === 'row' ? net.parts.reduce((sum, part) => sum + width(part), 0) : net.t === 'split' ? Math.max(...net.parts.map(width)) + SIDE * 2 : 1)
const height = (net: Net): number => (net.t === 'row' ? Math.max(...net.parts.map(height)) : net.t === 'split' ? net.parts.reduce((sum, part) => sum + height(part), 0) : 1)

/** The circuit for these lamps, with every switch in it once, or null when none can be drawn. */
export function circuitFor(lamps: readonly { name: string; formula: Formula }[], switches: readonly string[]): Net | null {
  const branches: Net[][] = []
  for (const { name, formula } of lamps) {
    const net = netOf(formula, one => switches.includes(one))
    if (!net) return null
    branches.push([...(net.t === 'row' ? net.parts : [net]), { t: 'lamp', name }])
  }
  const net = gather(branches)
  const drawn = switchesIn(net)
  const once = drawn.length === switches.length && new Set(drawn).size === drawn.length
  return once && width(net) <= MOST_WIDE ? net : null
}

function conducts(net: Net, values: Values): boolean {
  if (net.t === 'lamp') return true
  if (net.t === 'switch') return values[net.name] === true
  return net.t === 'row' ? net.parts.every(part => conducts(part, values)) : (net as { parts: Net[] }).parts.some(part => conducts(part, values))
}

/** Where everything stands and where current runs, for one setting of the switches. */
export function drawCircuit(net: Net, values: Values): Drawing {
  const wires: Wire[] = []
  const parts: Placed[] = []
  const line = (x1: number, y1: number, x2: number, y2: number, on: boolean) => { wires.push({ x1, y1, x2, y2, on }) }
  const draw = (one: Net, x: number, y: number, w: number, live: boolean) => {
    const on = live && conducts(one, values)
    if (one.t === 'row') {
      let at = x
      const stretch = w / width(one)
      for (const part of one.parts) {
        const own = width(part) * stretch
        draw(part, at, y, own, on)
        at += own
      }
    } else if (one.t === 'split') {
      const [left, right] = [x + SIDE, x + w - SIDE]
      line(x, y, left, y, on)
      line(right, y, x + w, y, on)
      const rows = one.parts.reduce<number[]>((tops, part) => [...tops, tops.at(-1)! + height(part)], [y])
      one.parts.forEach((part, i) => {
        draw(part, left, rows[i]!, right - left, on)
        if (!i) return
        const below = on && one.parts.slice(i).some(later => conducts(later, values))
        line(left, rows[i - 1]!, left, rows[i]!, below)
        line(right, rows[i - 1]!, right, rows[i]!, below)
      })
    } else {
      line(x, y, x + w, y, on)
      parts.push({ t: one.t as 'switch' | 'lamp', name: (one as { name: string }).name, x: x + w / 2, y, w, on: one.t === 'lamp' ? on : values[(one as { name: string }).name] === true })
    }
  }
  const on = conducts(net, values)
  const wide = width(net) + SIDE * 2
  const tall = height(net) + 0.7
  const [left, right, foot] = [SIDE / 2, wide - SIDE / 2, tall - FOOT]
  draw(net, left, 0.5, right - left, true)
  line(left, 0.5, left, foot, on)
  line(right, 0.5, right, foot, on)
  line(left, foot, right, foot, on)
  return { wide, tall, wires, parts, on }
}
