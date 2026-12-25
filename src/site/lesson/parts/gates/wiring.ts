// Where the gates stand and how the wires run. A circuit is laid out in columns, one for each gate a signal goes
// through. In the gap between two columns every wire turns once, and the turns are put in the order that crosses least.
import { gateDepths, type LogicGatesInput } from '@syntax-platform/course'

export interface Box { x: number; y: number; w: number; h: number }
/** One wire through one gap: from a thing in column `gap` to every place in the next column that takes its signal. */
export interface Wire { from: string; gap: number; paths: string[]; dots: [x: number, y: number][] }
export interface Circuit { width: number; height: number; columns: number; inputs: Box[]; gates: (Box & { column: number })[]; outputs: Box[]; wires: Wire[] }
export interface Sizes { width: number; bit: number; asked: number; gate: readonly [w: number, h: number]; /** The least room between two that stand over one another, and what the inputs get. */ between: number; apart: number }

/** Room for a wire to turn in, on each side of a gate. */
const TURN = 22
const ROUND = 8
interface Node { key: string; w: number; h: number; from: string[]; y: number }
/** A wire that passes a column has a place in it as a gate does, only thinner. */
const PASSING = 6

/** As near to where each wants to stand as their heights allow, in the order they want. */
function settle(nodes: Node[], between: number) {
  const row = [...nodes].sort((a, b) => a.y - b.y)
  // Those that press on each other stand together round the middle of what they want.
  const groups: { nodes: Node[]; middle: number; tall: number }[] = []
  const room = (a: Node, b: Node) => (a.h === PASSING && b.h === PASSING ? 14 : between)
  const tallOf = (all: Node[]) => all.reduce((sum, node, i) => sum + node.h + (i ? room(all[i - 1]!, node) : 0), 0)
  for (const node of row) {
    let group = { nodes: [node], middle: node.y, tall: node.h }
    for (let last = groups.at(-1); last && last.middle + last.tall / 2 + room(last.nodes.at(-1)!, group.nodes[0]!) > group.middle - group.tall / 2; last = groups.at(-1)) {
      groups.pop()
      const all = [...last.nodes, ...group.nodes]
      group = { nodes: all, middle: (last.middle * last.nodes.length + group.middle * group.nodes.length) / all.length, tall: tallOf(all) }
    }
    groups.push(group)
  }
  for (const { nodes: all, middle, tall } of groups) {
    let y = middle - tall / 2
    all.forEach((node, i) => { if (i) y += room(all[i - 1]!, node); node.y = y + node.h / 2; y += node.h })
  }
}

const mean = (all: number[]) => all.reduce((sum, one) => sum + one, 0) / all.length
const orders = (n: number): number[][] => (n <= 1 ? [[...Array(n).keys()]] : orders(n - 1).flatMap(one => Array.from({ length: n }, (_, at) => [...one.slice(0, at), n - 1, ...one.slice(at)])))

/** From a place on the left to one on the right, by way of the turn at x. */
function bend(x1: number, y1: number, x: number, x2: number, y2: number): string {
  const by = y2 - y1
  if (Math.abs(by) < 0.5) return `M${x1} ${y1}H${x2}`
  const r = Math.min(ROUND, Math.abs(by) / 2, x - x1, x2 - x)
  const s = Math.sign(by) * r
  return `M${x1} ${y1}H${x - r}Q${x} ${y1} ${x} ${y1 + s}V${y2 - s}Q${x} ${y2} ${x + r} ${y2}H${x2}`
}

export function wiringOf(q: LogicGatesInput, { width, bit, asked, gate: [most, high], between, apart }: Sizes): Circuit {
  const depth = gateDepths(q)
  const deep = Math.max(...q.gates.map(({ name }) => depth[name]!))
  const sizeOf = (is: unknown) => (is === '?' ? asked : bit)
  const [left, right] = [Math.max(...q.inputs.map(({ is }) => sizeOf(is))), Math.max(...q.outputs.map(({ is }) => sizeOf(is)))]
  const wide = Math.min(most, (width - left - right - (deep + 1) * TURN) / deep)
  const gap = Math.min(110, (width - left - right - deep * wide) / (deep + 1))
  // Narrower than the page lets it be, it stands in the middle.
  const used = left + right + deep * wide + (deep + 1) * gap
  const start = (width - used) / 2

  const columns: Node[][] = Array.from({ length: deep + 2 }, () => [])
  q.inputs.forEach(({ is }, i) => columns[0]!.push({ key: q.inputs[i]!.name, w: sizeOf(is), h: sizeOf(is), from: [], y: 0 }))
  q.gates.forEach(({ name, of }) => columns[depth[name]!]!.push({ key: name, w: wide, h: high, from: [...of], y: 0 }))
  q.outputs.forEach(({ from, is }, i) => columns[deep + 1]!.push({ key: `out ${i}`, w: sizeOf(is), h: sizeOf(is), from: [from], y: 0 }))
  // What a wire goes past, it goes past in a place of its own.
  for (const [name, at] of Object.entries(depth)) {
    const last = Math.max(...columns.flatMap((column, c) => (column.some(({ from }) => from.includes(name)) ? [c] : [])))
    for (let c = at + 1; c < last; c++) columns[c]!.push({ key: `${name} past ${c}`, w: wide, h: PASSING, from: [name], y: 0 })
  }
  /** The thing in column c that carries this signal on. */
  const carrier = (name: string, c: number) => columns[c]!.find(({ key }) => key === name || key === `${name} past ${c}`)!

  let top = 0
  for (const node of columns[0]!) { node.y = top + node.h / 2; top += node.h + apart }
  columns.slice(1).forEach((column, c) => {
    for (const node of column) node.y = mean(node.from.map(name => carrier(name, c).y))
    settle(column, between)
  })
  // The inputs come to stand opposite what they go to, which straightens the wires of a circuit wider in its middle.
  columns[0]!.forEach((node, i) => {
    const goes = columns[1]!.filter(({ from }) => from.includes(node.key))
    if (goes.length) node.y = (node.y + mean(goes.map(({ y }) => y)) + i * 0.01) / 2
  })
  settle(columns[0]!, between)
  // A wire that goes past a gate runs level with where it goes on to, and so does what has one place to go.
  for (let c = deep; c > 0; c--) {
    for (const node of columns[c]!) {
      if (node.h !== PASSING) continue
      const goes = columns[c + 1]!.filter(({ from }) => from.includes(node.from[0]!))
      if (goes.every(({ from }) => from.length === 1)) node.y = mean(goes.map(({ y }) => y))
    }
    settle(columns[c]!, between)
  }
  for (const node of columns[deep + 1]!) node.y = carrier(node.from[0]!, deep).y
  settle(columns[deep + 1]!, between)

  const all = columns.flat()
  const above = Math.min(...all.map(({ y, h }) => y - h / 2))
  for (const node of all) node.y = Math.round(node.y - above)
  const height = Math.max(...all.map(({ y, h }) => y + h / 2))
  const xOf = (c: number) => (c === 0 ? start + left / 2 : c === deep + 1 ? start + used - right / 2 : start + left + c * gap + (c - 0.5) * wide)

  /** Two wires that go into a gate do so over one another, the higher one above. */
  const portsOf = (node: Node, c: number): { name: string; y: number }[] => {
    if (node.from.length < 2) return node.from.map(name => ({ name, y: node.y }))
    const [a, b] = [...node.from].sort((one, other) => carrier(one, c - 1).y - carrier(other, c - 1).y)
    return [{ name: a!, y: node.y - high * 0.23 }, { name: b!, y: node.y + high * 0.23 }]
  }

  const wires: Wire[] = []
  for (let c = 0; c <= deep; c++) {
    const ends = columns[c + 1]!.flatMap(node => portsOf(node, c + 1).map(port => ({ ...port, x: xOf(c + 1) - node.w / 2, passes: node.h === PASSING })))
    const names = [...new Set(ends.map(({ name }) => name))]
    const nets = names.map(name => {
      const node = carrier(name, c)
      const to = ends.filter(end => end.name === name)
      const ys = [node.y, ...to.map(({ y }) => y)]
      return { name, y: node.y, x: xOf(c) + (node.h === PASSING ? wide : node.w) / 2, to, low: Math.min(...ys), high: Math.max(...ys) }
    })
    const turning = nets.filter(({ low, high: up }) => up - low > 0.5)
    /** Crossings, and far worse, wires that would run along each other. */
    const cost = (order: number[]) => {
      let sum = 0
      turning.forEach((a, i) => nets.forEach(b => {
        if (a === b) return
        const j = turning.indexOf(b)
        const meets = (y: number) => y > a.low - 4 && y < a.high + 4
        if (j < 0 || order[j]! > order[i]!) { if (meets(b.y)) sum += 10 }
        if (j >= 0 && order[j]! < order[i]!) sum += 10 * b.to.filter(({ y }) => meets(y)).length
      }))
      return sum
    }
    const best = turning.length > 6 ? turning.map((_, i) => i) : orders(turning.length).reduce((one, other) => (cost(other) < cost(one) ? other : one))
    // Turns that do not reach past one another share a place, so two wires into one gate come in as a pair.
    const lanes: (typeof turning)[] = []
    ;[...turning].sort((a, b) => best[turning.indexOf(a)]! - best[turning.indexOf(b)]!).forEach(net => {
      const last = lanes.at(-1)
      if (last?.every(other => other.high < net.low - 6 || other.low > net.high + 6)) last.push(net)
      else lanes.push([net])
    })
    const [from, to] = [xOf(c) + (c ? wide : left) / 2, xOf(c + 1) - (c === deep ? right : wide) / 2]
    const laneOf = (net: (typeof nets)[number]) => { const at = lanes.findIndex(lane => lane.includes(net)); return from + ((at + 1) * (to - from)) / (lanes.length + 1) }
    for (const net of nets) {
      const x = turning.includes(net) ? laneOf(net) : 0
      const places = [...new Set(net.to.map(({ y }) => y))]
      const splits = [...new Set([net.y, ...places])].filter(y => (y > net.low + 0.5 && y < net.high - 0.5) || (y === net.y && places.includes(y) && places.length > 1))
      // A little under what it comes out of and goes into, so no end of it is seen.
      wires.push({ from: net.name, gap: c, paths: net.to.map(end => bend(net.x - 4, net.y, x, end.x + (end.passes ? wide + 1 : 12), end.y)), dots: splits.map(y => [x, y]) })
    }
  }

  const boxOf = (node: Node, c: number): Box => ({ x: xOf(c), y: node.y, w: node.w, h: node.h })
  return {
    width, height, columns: deep + 1, wires,
    inputs: q.inputs.map((_, i) => boxOf(columns[0]![i]!, 0)),
    gates: q.gates.map(({ name }) => ({ ...boxOf(carrier(name, depth[name]!), depth[name]!), column: depth[name]! })),
    outputs: q.outputs.map((_, i) => boxOf(columns[deep + 1]!.find(({ key }) => key === `out ${i}`)!, deep + 1)),
  }
}
