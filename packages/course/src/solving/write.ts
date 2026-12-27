// Writes the working of each line of a plan, as a teacher does on the board: the numbers put in, what they come to, and
// what was found. It is LaTeX, with `\own{A}{...}` round what came from a point or a line that has a colour on the graph.
import { ratio, type Ratio } from '../parts/keypad/exact.js'
import { entryLatex, type Row } from '../parts/keypad/entry.js'
import { decimalOf } from '../parts/keypad/judge.js'
import { toPlaces } from '../parts/keypad/rounded.js'
import { namesIn, parseFormula } from '../lesson-types/formula.js'
import { asNumber, foundIn, less, lineRow, minus, nought, pairOf, plus, same, steepness, times, type Found, type Known, type Line, type Place, type Solved } from './find.js'
import type { ProblemInput } from './given.js'

/** Marks what belongs to something drawn in a colour of its own. */
export type Own = (name: string, latex: string) => string

/** A decimal that ends soon is written as one, as a mark on a grid is read. */
function endsSoon(r: Ratio): string | null {
  if (r.d === 1n) return r.n.toString()
  for (const places of [1, 2]) if ((r.n * 10n ** BigInt(places)) % r.d === 0n) return asNumber(r).toFixed(places)
  return null
}
const fraction = (r: Ratio) => (r.d === 1n ? r.n.toString() : `${r.n < 0n ? '-' : ''}\\frac{${r.n < 0n ? -r.n : r.n}}{${r.d}}`)
/** A place on the grid, or a number on the way to another. */
export const onGrid = (r: Ratio): string => endsSoon(r) ?? fraction(r)
const held = (r: Ratio, say = onGrid) => (r.n < 0n ? `(${say(r)})` : say(r))
export const placeLatex = ({ x, y }: Place): string => `(${onGrid(x)}, ${onGrid(y)})`
/** A place in words a learner reads, with a true minus, and never broken over two lines. */
export const placeInWords = (place: Place): string => placeLatex(place).replace(/-?\\frac\{(\d+)\}\{(\d+)\}/g, (whole, n: string, d: string) => `${whole.startsWith('-') ? '-' : ''}${n}/${d}`).replace(/-/g, '\u2212').replace(' ', '\u00a0')

/** A name as it is written in maths: m, m2 as m₂, and mp as the slope at right angles to m. */
export const nameLatex = (name: string): string => (/^[a-z]p$/.test(name) ? `${name[0]}_{\\perp}` : /^[a-z]\d+$/.test(name) ? `${name[0]}_{${name.slice(1)}}` : name.length > 1 ? `\\text{${name}}` : name)

export const calledLatex = (found: Found): string => ('called' in found && found.called) || nameLatex(found.name)

export const lineLatex = (line: Line): string => entryLatex(lineRow(line) as Row)
export const lineName = (line: Line): string => ('at' in line ? 'x' : 'y')

/** The value of a number, rounded where the plan says so. */
export function numberLatex(found: Found, to?: number): string {
  if (found.is !== 'number') return '\\text{undefined}'
  const n = decimalOf(found.value)
  return to === undefined ? entryLatex(found.row) : toPlaces(n, to)
}

/** What was rounded is not said to be equal. */
const equals = (found: Found, to?: number) => (found.is !== 'number' || to === undefined || Math.abs(decimalOf(found.value) - Number(numberLatex(found, to))) < 1e-9 ? '=' : '\\approx')

/** What a line of the plan found, as it stands beside its words once it is done. */
/** A length or a slope by the two points it belongs to. */
const ofPair = ({ finds, step }: Solved, at: number) => (finds === 'length' ? pairOf(step, at)! : `m_{${pairOf(step, at)!}}`)
export function resultsOf(solved: Solved, own: Own = (_, latex) => latex): string[] {
  const all = foundIn(solved)
  if (!solved.more) return all.map(found => oneLatex(found, solved.step, own))
  // Three or four are compared by the sides they belong to: "AB = BC = CD = DA = 5" says that all are one length.
  const said = all.map((found, i) => ({ name: found.name, pair: ofPair(solved, i), value: numberLatex(found, solved.step.to), equals: equals(found, solved.step.to) }))
  return said.filter(({ value }, i) => said.findIndex(one => one.value === value) === i)
    .map(({ name, value, equals }) => own(name, `${said.filter(one => one.value === value).map(({ pair }) => pair).join(' = ')} ${equals} ${value}`))
}
export const foundLatex = (solved: Solved): string => resultsOf(solved).join(',\\ \\ ')
function oneLatex(found: Found, step: Solved['step'], own: Own): string {
  switch (found.is) {
    case 'point': return own(found.name, `${found.name}${placeLatex(found.place)}`)
    case 'line': return own(found.name, `${lineName(found.line)} = ${lineLatex(found.line)}`)
    case 'upright': return own(found.name, `${calledLatex(found)}\\ \\text{undefined}`)
    case 'circle': return own(found.name, circleLatex(found.centre, onGrid(found.square)))
    case 'picks': return found.picks.filter(pick => pick.true).map(pick => `\\text{${pick.say}}`).join(',\\ ')
    case 'number': return own(found.name, `${calledLatex(found)} ${equals(found, step.to)} ${numberLatex(found, step.to)}`)
  }
}

/** What a line of the plan found on the way to its answer, where the answer itself stands somewhere else. */
export const restLatex = ({ found }: Solved): string | null => (found.is === 'line' && 'm' in found.line ? `b = ${fraction(found.line.b)}` : null)

/** "(x - 1)^2 + y^2 = 25". */
export function circleLatex({ x, y }: Place, square: string): string {
  const side = (letter: string, at: Ratio) => (nought(at) ? `${letter}^2` : `(${letter} ${at.n > 0n ? '-' : '+'} ${onGrid(at.n > 0n ? at : minus(at))})^2`)
  return `${side('x', x)} + ${side('y', y)}${square ? ` = ${square}` : ''}`
}

const joined = (parts: string[]) => parts.filter((part, i) => part !== parts[i - 1]).join(' = ')
/** So many x, written as nobody writes 1x. */
const manyX = (m: Ratio) => (same(m, ratio(1n)) ? 'x' : same(m, ratio(-1n)) ? '-x' : `${fraction(m)}x`)
const sideLatex = (line: { m: Ratio; b: Ratio }) => (nought(line.m) ? fraction(line.b) : `${manyX(line.m)}${nought(line.b) ? '' : line.b.n > 0n ? ` + ${fraction(line.b)}` : ` - ${fraction(minus(line.b))}`}`)

/** The point at the right first, so that the bottom of a slope is never negative. */
export function leftToRight(pair: string, known: Known): [left: string, right: string] {
  const [a, b] = [pair[0]!, pair[1]!]
  return less(known.points[b]!.x, known.points[a]!.x).n < 0n ? [b, a] : [a, b]
}

/** Why each thing that can be picked is so or is not, in words. */
export const reasonsOf = ({ found }: Solved): string[] => (found.is === 'picks' ? found.picks.filter(pick => pick.true).flatMap(pick => pick.reasons ?? [pick.why]) : [])

/** The working of one line, a row for each step of it, up to what it finds (foundLatex), which stands beside its words. */
export const workingOf = (solved: Solved, known: Known, own: Own = (_, latex) => latex): string[] => foundIn(solved).slice(0, solved.more ? 1 : 2).flatMap((found, at) => oneWorking({ ...solved, found, second: undefined, more: undefined }, known, own, at))
  .map(line => (solved.more ? line.replace(/^[^=]+(?==)/, `${ofPair(solved, 0)} `) : line))
function oneWorking(solved: Solved, known: Known, own: Own, which: number): string[] {
  const { step, found, finds } = solved
  const at = (letter: string) => known.points[letter]!
  const name = calledLatex(found)
  const [end] = resultsOf(solved, own)
  switch (finds) {
    case 'midpoint': {
      const [a, b] = [step.midpoint![0]!, step.midpoint![1]!]
      const half = (axis: 'x' | 'y') => `\\frac{${own(a, onGrid(at(a)[axis]))} + ${own(b, held(at(b)[axis]))}}{2}`
      return [`${found.name} = \\left(${half('x')},\\ ${half('y')}\\right)`]
    }
    case 'slope': {
      const [a, b] = leftToRight(pairOf(step, which)!, known)
      const [up, across] = [less(at(b).y, at(a).y), less(at(b).x, at(a).x)]
      const from = (axis: 'x' | 'y') => `${own(b, onGrid(at(b)[axis]))} - ${own(a, held(at(a)[axis]))}`
      const first = `\\frac{${from('y')}}{${from('x')}}`, then = `\\frac{${onGrid(up)}}{${onGrid(across)}}`
      if (found.is !== 'number') return [`${name} = ${first} = ${then}`]
      return [`${name} = ${joined([first, ...(then === numberLatex(found) || (across.d === 1n && across.n === 1n) ? [] : [then])])}`]
    }
    case 'perpendicular': {
      const m = steepness(known, step.perpendicular!)!.m
      const was = `${step.perpendicular! in known.numbers ? calledLatex(known.numbers[step.perpendicular!]!) : 'm'}${m === null ? '\\ \\text{undefined}' : ` = ${fraction(m)}`}`
      return [`${was} \\ \\rightarrow\\ ${end}`]
    }
    case 'line': {
      const { line } = found as Found & { is: 'line' }
      const { through } = step.line!, p = at(through)
      if ('at' in line || nought(line.m)) return []
      const along = times(line.m, p.x)
      return [
        `${own(through, onGrid(p.y))} = ${fraction(line.m)}(${own(through, onGrid(p.x))}) + b`,
        `b = ${joined([...(nought(p.x) || nought(p.y) ? [] : [`${onGrid(p.y)} ${along.n < 0n ? '+' : '-'} ${fraction(along.n < 0n ? minus(along) : along)}`]), fraction(line.b)])}`,
      ]
    }
    case 'meet': {
      const { place } = found as Found & { is: 'point' }
      const lines = step.meet!.map(which => ({ which, line: known.lines[which]! }))
      const upright = lines.find(({ line }) => 'at' in line)
      const sloped = lines.filter((one): one is { which: string; line: { m: Ratio; b: Ratio } } => 'm' in one.line)
      const { m, b } = sloped[0]!.line
      const put = nought(m) ? `y = ${onGrid(place.y)}` : `y = ${joined([`${fraction(m)}(${onGrid(place.x)})${nought(b) ? '' : ` ${b.n > 0n ? '+' : '-'} ${onGrid(b.n > 0n ? b : minus(b))}`}`, onGrid(place.y)])}`
      if (upright) return [`x = ${onGrid(place.x)}`, put]
      const [p, q] = sloped as [typeof sloped[number], typeof sloped[number]]
      const turned = less(p.line.m, q.line.m).n < 0n
      const [many, rest] = [less(p.line.m, q.line.m), less(q.line.b, p.line.b)].map(r => (turned ? minus(r) : r)) as [Ratio, Ratio]
      return [
        `${own(p.which, sideLatex(p.line))} = ${own(q.which, sideLatex(q.line))}`,
        `${same(many, ratio(1n)) ? '' : `${manyX(many)} = ${fraction(rest)} \\ \\rightarrow\\ `}x = ${onGrid(place.x)}`, put,
      ]
    }
    case 'length': {
      const [a, b] = leftToRight(pairOf(step, which)!, known)
      const [across, up] = [less(at(b).x, at(a).x), less(at(b).y, at(a).y)]
      const from = (axis: 'x' | 'y') => `(${own(b, onGrid(at(b)[axis]))} - ${own(a, held(at(a)[axis]))})^2`
      const squared = plus(times(across, across), times(up, up))
      return [`${name} = \\sqrt{${from('x')} + ${from('y')}}`, `${name} = \\sqrt{${onGrid(times(across, across))} + ${onGrid(times(up, up))}} = \\sqrt{${onGrid(squared)}}`]
    }
    case 'isolate': {
      return known.said[step.isolate!] ? [writtenLine(known, step.isolate!)] : []
    }
    case 'point': {
      const { sums } = found as Found & { is: 'point' }
      return [`${found.name} = \\left(${entryLatex(sums![0])},\\ ${entryLatex(sums![1])}\\right)`]
    }
    case 'circle': {
      const { centre, through } = step.circle!, { square } = found as Found & { is: 'circle' }
      const from = (axis: 'x' | 'y') => `(${own(through, onGrid(at(through)[axis]))} - ${own(centre, held(at(centre)[axis]))})^2`
      return [`r^2 = ${from('x')} + ${from('y')} = ${onGrid(square)}`]
    }
    case 'choose': return []
    case 'value': {
      const { sum } = found as Found & { is: 'number' }
      return sum ? [`${name} = ${entryLatex(sum)}`] : []
    }
  }
}

/** The working in the two or three lines a phone has room for. The last one is what was found, and nothing is said twice. */
export function briefWorkingOf(solved: Solved, known: Known, own: Own = (_, latex) => latex): string[] {
  // One of three or four is worked out, and the rest go the same way.
  if (solved.more) return [...workingOf(solved, known, own).slice(0, 1), ...resultsOf(solved, own)]
  return foundIn(solved).flatMap((found, at) => {
    const one: Solved = { ...solved, found, second: undefined }, lines = oneWorking(one, known, own, at), [end] = resultsOf(one, own)
    switch (solved.finds) {
      case 'slope': return found.is === 'number' ? [`${lines[0]} = ${numberLatex(found)}`] : [lines[0]!, end!]
      case 'line': return lines.length ? [lines[0]!, restLatex(one)!, end!] : [end!]
      case 'length': {
        // "d = \\sqrt{a + b} = \\sqrt{c}" ends in the root itself.
        const root = lines[1]!.slice(lines[1]!.lastIndexOf('= ') + 2), value = numberLatex(found, solved.step.to)
        return [lines[0]!, `${calledLatex(found)} = ${root}${value === root ? '' : ` ${equals(found, solved.step.to)} ${value}`}`]
      }
      case 'perpendicular': case 'meet': case 'choose': return lines
      default: return [...lines, end!]
    }
  })
}
/** What a line of the plan is worked out from, each with its name: the points, slopes and lines it starts with. */
export function usesOf(solved: Solved, known: Known, own: Own = (_, latex) => latex): { name: string; latex: string }[] {
  const { step, finds } = solved
  const point = (name: string) => ({ name, latex: own(name, `${name}${placeLatex(known.points[name]!)}`) })
  const line = (name: string) => ({ name, latex: own(name, `${lineName(known.lines[name]!)} = ${lineLatex(known.lines[name]!)}`) })
  const number = (name: string) => {
    const found = known.numbers[name]
    return found ? { name, latex: own(name, `${calledLatex(found)}${found.is === 'number' ? ` = ${numberLatex(found)}` : '\\ \\text{undefined}'}`) } : line(name)
  }
  switch (finds) {
    case 'midpoint': return [...step.midpoint!].map(point)
    case 'slope': case 'length': return [...new Set([0, 1, 2, 3].flatMap(at => [...pairOf(step, at) ?? '']))].map(point)
    case 'perpendicular': return [number(step.perpendicular!)]
    case 'line': return [point(step.line!.through), number(step.line!.slope)]
    case 'meet': return step.meet!.map(line)
    case 'isolate': return [{ name: step.isolate!, latex: own(step.isolate!, writtenLine(known, step.isolate!)) }]
    case 'circle': return [step.circle!.centre, step.circle!.through].map(point)
    case 'value': case 'point': return (step.point ?? [step.value!]).flatMap(formula => [...namesIn(parseFormula(formula)).names]).map(name => name.split('.')[0]!).filter((name, i, all) => all.indexOf(name) === i && (name in known.points || name in known.numbers)).map(name => (name in known.points ? point(name) : number(name)))
    // A choice about lines is made from those lines.
    case 'choose': return Object.keys(known.lines).filter(name => step.choose!.some(({ if: fact }) => new RegExp(`(^| )${name}( |$)`).test(fact))).map(line)
  }
}
const writtenLine = (known: Known, name: string) => (known.said[name] ?? '').replace(/(\d+)\s*\/\s*(\d+)/g, '\\frac{$1}{$2}').replace(/\*/g, '')

/** The colours of what is compared, in the order they are given out. */
export const COMPARED: readonly Ink[] = ['teal', 'orange', 'violet', 'blue']

/** The colour that each thing has on the graph and in the working. What is only given is blue, and needs no mark. */
export type Ink = 'blue' | 'orange' | 'teal' | 'violet'
export function inksOf(input: Pick<ProblemInput, 'plan' | 'points' | 'lines'>, solved: readonly Solved[]): Record<string, Ink> {
  const inks: Record<string, Ink> = {}
  const about = input.plan.find(step => step.line)?.line?.through
  if (about && about in input.points) inks[about] = 'orange'
  // Of two lines that are given, the second has a colour of its own.
  const second = Object.keys(input.lines ?? {})[1]
  if (second && !about) inks[second] = 'orange'
  /** Slopes that are compared are one colour only where they are equal, on whichever line of the plan they were found: the
   *  colour says which sides are parallel. The same goes for lengths. */
  const compared: { kind: string; value: string; ink: Ink }[] = []
  const inkFor = (kind: string, value: string): Ink => {
    const had = compared.find(one => one.kind === kind && one.value === value)
    if (had) return had.ink
    const ink = COMPARED.find(one => !compared.some(other => other.ink === one)) ?? COMPARED.find(one => !compared.some(other => other.kind === kind && other.ink === one)) ?? 'blue'
    compared.push({ kind, value, ink })
    return ink
  }
  const next = { point: ['teal', 'violet', 'orange'], line: ['teal', 'violet'] } as { point: Ink[]; line: Ink[] }
  for (const one of solved) {
    const { found } = one
    if (one.second) for (const each of foundIn(one)) inks[each.name] = inkFor(one.finds, numberLatex(each))
    if (found.is === 'point') inks[found.name] = (solved.some(one => one.found.is === 'line') && !solved.some(one => one.finds === 'midpoint') ? 'violet' : next.point.shift()) ?? 'violet'
    if (found.is === 'circle') inks[found.name] = next.line.shift() ?? 'teal'
    if (found.is === 'line' && !(found.name in (input.lines ?? {}))) inks[found.name] = next.line.shift() ?? 'teal'
  }
  return inks
}
