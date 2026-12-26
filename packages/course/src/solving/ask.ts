// What the learner types for a line of the plan, and what is said to a wrong one. The usual mistakes of each sort of line
// are worked out from the same numbers, so they are named without the author's help.
import { asRatio, exactOf, ratio, sqrt, type Ratio } from '../parts/keypad/exact.js'
import { keypadEntry, type KeypadInput, type KeypadState, type Pad } from '../parts/keypad/declaration.js'
import { isBox, readTyped, type Row } from '../parts/keypad/entry.js'
import { decimalOf, readEntry, sameForEveryValue, valueAt, type Node } from '../parts/keypad/judge.js'
import type { Verdict } from '../parts/core/contract.js'
import { asNumber, foundIn, heightAt, isOn, less, lineRow, minus, nought, over, pairOf, plus, rowOf, same, slopeOf, steepness, times, HALF, type Found, type Known, type Line, type Place, type Solved } from './find.js'
import { circleLatex, lineName, nameLatex, numberLatex, onGrid, placeInWords } from './write.js'

const MOVES = ['left', 'right', 'delete']
const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']
const boxesIn = (row: Row): string[] => row.flatMap(item => (isBox(item) ? [item.box, ...item.rows.flatMap(boxesIn)] : []))

/** The keys that all these answers together need, so that the keypad is the same from line to line. */
function keysFor(rows: Row[]): string[] {
  const line = rows.some(row => row.includes('x')), boxes = rows.flatMap(boxesIn)
  return [...DIGITS, '.', 'minus', 'fraction', ...(line ? ['plus', 'x'] : []), ...(boxes.includes('root') ? ['root'] : []), ...MOVES]
}

/** One box of a line: what goes into it, and whose number it is. A point has two, and so has a line that finds two. */
interface Cell { found: Found; row: Row; axis?: 'x' | 'y' }
function cellsOf(solved: Solved): Cell[] {
  return foundIn(solved).flatMap((found): Cell[] => {
    switch (found.is) {
      case 'point': return [{ found, row: rowOf(found.place.x), axis: 'x' }, { found, row: rowOf(found.place.y), axis: 'y' }]
      case 'line': return [{ found, row: lineRow(found.line) }]
      case 'number': return [{ found, row: found.row }]
      case 'circle': return [{ found, row: rowOf(found.square) }]
      default: return []
    }
  })
}
const places = ({ step, found }: { step: Solved['step']; found: Found }): Row | null => (found.is === 'number' && step.to !== undefined ? [...numberLatex(found, step.to)] : null)

/** Whether a line of the plan can be answered in boxes: no slope of an upright line can be typed. */
export const isTyped = (solved: Solved): boolean => !solved.more && foundIn(solved).every(({ is }) => is !== 'upright' && is !== 'picks')

/** The boxes of a line, each a keypad question of its own. */
export function boxesOf(solved: Solved, among: readonly Solved[]): KeypadInput[] {
  const { step } = solved
  const keys = keysFor(among.flatMap(one => cellsOf(one).map(cell => cell.row)))
  const pad: Pad = keys.includes('x') || keys.includes('root') ? 'expressions' : 'numbers'
  const rounded = step.to !== undefined
  return cellsOf(solved).map(({ found, row, axis }) => ({
    prompt: axis ? `${step.do}: ${axis}` : step.do,
    before: axis ? undefined : found.is === 'circle' ? `${circleLatex(found.centre, '')} =` : found.is === 'line' ? `${lineName(found.line)} =` : `${nameLatex(found.name)} ${rounded ? '\\approx' : '='}`,
    sameAs: '', form: rounded ? 'rounded' : found.is === 'line' ? 'expanded' : boxesIn(row).includes('root') ? 'any' : 'number',
    ...(rounded ? { to: step.to } : {}),
    mistakes: axis || solved.second ? [] : (step.wrong ?? []).map(({ answer, say }) => ({ entry: answer, say })),
    worked: { target: row, shown: places({ step, found }) ?? row, letters: keys.includes('x') ? ['x'] : [], pad, keys },
  } as KeypadInput))
}

const exactIn = (node: Node, x?: Ratio): Ratio | null => {
  const value = valueAt(node, x ? { x } : {})
  return value.is === 'exact' ? asRatio(value.v) : null
}
const lineIn = (node: Node): Line | null => {
  const [low, high, far] = [0n, 1n, 2n].map(n => exactIn(node, ratio(n)))
  if (!low || !high || !far || !same(less(far, high), less(high, low))) return null
  return { m: less(high, low), b: low }
}
const way = (n: Ratio, more: string, fewer: string) => `${n.n < 0n ? fewer : more} ${onGrid(n.n < 0n ? minus(n) : n)}`
const says = (r: Ratio) => `$${onGrid(r)}$`

/** The numbers of a line of the plan, for what is said about it. `open` is whether the learner may be told the numbers
 *  that lines before it found: not where only the last answer is asked for. */
interface Told { solved: Solved; known: Known; open: boolean }

/** Every usual mistake of one box, and what it is called. */
function slips({ solved: { step, found, second, finds }, known, open }: Told, box: number): [answer: Ratio, say: string][] {
  const at = (letter: string) => known.points[letter]!
  switch (finds) {
    case 'midpoint': {
      const axis = box ? 'y' : 'x', [a, b] = [at(step.midpoint![0]!)[axis], at(step.midpoint![1]!)[axis]]
      const half = times(less(b, a), HALF)
      const apart = `That is half the distance. Add the two ${axis} numbers, then halve.`
      return [[half, apart], [minus(half), apart], [plus(a, b), `You added the two ${axis} numbers. Now halve that.`]]
    }
    case 'slope': {
      const m = slopeOf(box ? second! : found)!, [a, b] = [...pairOf(step, box)!].sort((p, q) => asNumber(less(at(p).x, at(q).x)))
      const [up, across] = [less(at(b!).y, at(a!).y), less(at(b!).x, at(a!).x)]
      return [
        [minus(m), `Check the sign. From ${a} to ${b} you go right ${onGrid(across)} and ${way(up, 'up', 'down')}, so this line ${up.n < 0n ? 'falls' : 'rises'}.`],
        ...(nought(m) ? [] : [[over(ratio(1n), m), 'That is run over rise. The change in y goes on top.'], [over(ratio(-1n), m), 'The change in y goes on top. Then check the sign.']] as [Ratio, string][]),
      ]
    }
    case 'perpendicular': {
      const m = steepness(known, step.perpendicular!)?.m
      if (!m || nought(m)) return []
      // 1 and -1 are themselves turned over, so only the sign can be missing.
      if (same(times(m, m), ratio(1n))) return [[m, 'Now change its sign.']]
      return [
        [over(ratio(1n), m), 'You flipped it. Now change its sign as well.'],
        [minus(m), 'You changed the sign. Now flip it as well.'],
        [m, open ? 'That is the slope you started from. Flip it and change its sign.' : 'That is the slope of the first line. Flip it and change its sign.'],
      ]
    }
    case 'length': {
      const [a, b] = [...pairOf(step, box)!].map(at) as [Place, Place]
      const [across, up] = [less(b.x, a.x), less(b.y, a.y)].map(r => (r.n < 0n ? minus(r) : r)) as [Ratio, Ratio]
      return [
        [plus(times(across, across), times(up, up)), 'That is the length squared. Take the square root of it.'],
        [plus(across, up), 'That adds the two sides. Square each one, add them, and then take the root.'],
      ]
    }
    case 'circle': {
      const { square } = found as Found & { is: 'circle' }, root = asRatio(sqrt(exactOf(square))!)
      return root ? [[root, 'That is the radius. The equation has the radius squared.']] : []
    }
    default: return []
  }
}

/** The x has slipped into the bottom of a fraction. */
const sunk = (item: Row[number]): boolean => isBox(item) && item.box === 'fraction' && item.rows[1]!.includes('x')
const SUNK = 'Your x is under the fraction line. Write it after the fraction.'
const ROUNDED = 'That is rounded. Leave it as a fraction.'

const BENT = 'That is not a straight line. It has the form mx + b.'
function lineSlip({ solved: { step }, known, open }: Told, typed: Line | null, right: Line): string | null {
  const { through } = step.line!, p = known.points[through]!
  const put = `${through}${placeInWords(p)}`
  if ('at' in right) return null
  if (!typed || 'at' in typed) return BENT
  if (same(typed.m, right.m)) return `The slope is right. Now b: put ${put} into y = mx + b.`
  if (isOn(typed, p)) return open ? `Your line goes through ${put}, but its slope is not the one you found.` : `Your line goes through ${put}. Check its slope.`
  return `Your line misses ${put}: at $x = ${onGrid(p.x)}$ it is at ${says(heightAt(typed, p.x)!)}.`
}

function meetSlip({ solved: { step }, known }: Told, typed: Place): string | null {
  const [a, b] = step.meet!.map(which => known.lines[which]!) as [Line, Line]
  const [first, second] = [isOn(a, typed), isOn(b, typed)]
  if (first !== second) return `${placeInWords(typed)} is on one of the lines, but not on the other.`
  return `${placeInWords(typed)} is on neither line. Make the right sides equal, and solve for x.`
}

/** Whether a point named by the author is the one that was typed. */
function namedPoint(step: Solved['step'], typed: Place): string | null {
  for (const { answer, say } of step.wrong ?? []) {
    const parts = pairIn(answer)
    if (parts && same(parts[0], typed.x) && same(parts[1], typed.y)) return say
  }
  return null
}
export function pairIn(answer: string): [Ratio, Ratio] | null {
  const parts = /^\(\s*([^,()]+),\s*([^,()]+)\)$/.exec(answer.trim())?.slice(1).map(part => {
    try { const { node } = readEntry(readTyped(part)); return node ? exactIn(node) : null } catch { return null }
  })
  return parts?.[0] && parts[1] ? [parts[0], parts[1]] : null
}

/** What these boxes come to. Null while one of them holds nothing to judge. */
export function judgeBoxes(told: Told, boxes: readonly KeypadInput[], states: readonly KeypadState[]): { verdict: Verdict; wrong: number[] } | null {
  const { solved } = told
  const each = boxes.map((box, i): Verdict | null => {
    const verdict = keypadEntry.judge(box, states[i]!)
    // The exact root says more than its rounded number, so it is right as well.
    const { node } = verdict?.outcome === 'wrong' && box.form === 'rounded' ? readEntry(states[i]!.entry) : { node: null }
    return node && sameForEveryValue(node, readEntry(box.worked.target).node!).outcome === 'same' ? { outcome: 'right' } : verdict
  })
  if (each.some(one => !one)) return null
  const unsure = each.find(one => one!.outcome === 'undecided')
  if (unsure) return { verdict: unsure, wrong: [] }
  const wrong = each.flatMap((one, i) => (one!.outcome === 'wrong' ? [i] : []))
  if (!wrong.length) return { verdict: { outcome: 'right' }, wrong }
  const say = (note: string) => ({ verdict: { outcome: 'wrong' as const, note }, wrong })
  const nodes = states.map(state => readEntry(state.entry).node!)
  const { found, finds, step } = solved
  if (found.is === 'point') {
    const [x, y] = nodes.map(node => exactIn(node))
    const typed = x && y ? { x, y } : null
    const named = typed && namedPoint(step, typed)
    if (named) return say(named)
    if (typed && same(typed.x, found.place.y) && same(typed.y, found.place.x)) return say('Those are the right two numbers, the other way round. x comes first.')
    if (finds === 'meet' && typed && wrong.length === 2) return say(meetSlip(told, typed)!)
    const [at] = wrong as [number]
    const other = wrong.length === 1 ? `${at ? 'x' : 'y'} is right. ` : ''
    const value = at ? y : x
    const [mine, others] = [slips(told, at), slips(told, 1 - at)]
    // The same number can come of two mistakes. The one that both numbers show is the one that was made.
    const shared = typed && wrong.length === 2 ? mine.find(([answer], i) => same(answer, typed.x) && others[i] && same(others[i][0], typed.y)) : undefined
    const slip = (shared ?? (value && mine.find(([answer]) => same(answer, value))))?.[1]
    if (slip) return say(other + slip)
    if (finds === 'meet') return say(`${other}Put it into one of the lines to find ${at ? 'y' : 'x'}.`)
    return say(`${other}Your ${at ? 'y' : 'x'} is ${bigger(nodes[at]!, at ? found.place.y : found.place.x) ? 'too large' : 'too small'}.`)
  }
  const at = wrong[0]!, one = cellsOf(solved)[at]!.found
  /** Of two numbers, the one that is right is said to be. */
  const lead = solved.second && wrong.length === 1 ? `$${nameLatex(foundIn(solved)[1 - at]!.name)}$ is right. ` : solved.second ? `Look at $${nameLatex(one.name)}$ first. ` : ''
  const { note = '', ...rest } = each[at] as Verdict & { general?: true }
  if (!rest.general) return say(lead + note)
  if (found.is === 'line' && states[0]!.entry.some(sunk)) return say(SUNK)
  if (found.is === 'line') return say(lineSlip(told, lineIn(nodes[0]!), found.line) ?? note)
  const typed = exactIn(nodes[at]!)
  const slip = typed && slips(told, at).find(([answer]) => same(answer, typed))?.[1]
  if (slip) return say(lead + slip)
  if (one.is === 'number' && step.to === undefined && Math.abs(decimalOf(valueAt(nodes[at]!, {})) - decimalOf(one.value)) < 0.006) return say(lead + ROUNDED)
  return say(lead + note)
}
const bigger = (node: Node, than: Ratio) => decimalOf(valueAt(node, {})) > decimalOf({ is: 'exact', v: exactOf(than) })

/** Everything that could be said to a wrong answer here, for the page to keep room for the tallest. */
export function everySlip(told: Told, boxes: readonly KeypadInput[]): string[] {
  const { solved } = told, { found, step } = solved
  // What the keypad says of forms that are never asked for here, or of a curve, is never said.
  const own = [...boxes.flatMap(box => keypadEntry.everyNote(box)).filter(note => !/^One thing to know|^Try \$|factored/.test(note)), ...(step.wrong ?? []).map(({ say }) => say)]
  const usual = boxes.flatMap((_, i) => slips(told, i).map(([, say]) => (found.is === 'point' ? `x is right. ${say}` : solved.second ? `Look at $m_{1}$ first. ${say}` : say)))
  if (found.is === 'point') own.push('Those are the right two numbers, the other way round. x comes first.')
  if (found.is === 'number' && step.to === undefined) own.push(ROUNDED)
  if (found.is === 'line') own.push(SUNK)
  if (found.is === 'line' && 'm' in found.line) {
    const far = { m: plus(found.line.m, ratio(7n, 3n)), b: found.line.b }
    const p = known(told, step.line!.through)
    own.push(...[far, { m: found.line.m, b: ratio(99n) }, { m: far.m, b: less(p.y, times(far.m, p.x)) }].flatMap(line => lineSlip(told, line, found.line) ?? []))
  }
  if (solved.finds === 'meet') own.push(meetSlip(told, { x: ratio(-123n, 7n), y: ratio(-123n, 7n) })!)
  return [...own, ...usual]
}
const known = ({ known: { points } }: Told, letter: string) => points[letter]!

/** What was picked, against what is true. */
export function judgePicks({ found }: Solved, picked: readonly number[]): Verdict | null {
  if (found.is !== 'picks' || !picked.length) return null
  const no = picked.map(i => found.picks[i]!).find(pick => !pick.true)
  if (no) return { outcome: 'wrong', note: no.reply ?? no.why }
  return found.picks.filter(pick => pick.true).length === picked.length ? { outcome: 'right' } : { outcome: 'wrong', note: MORE }
}
const MORE = 'What you picked is true. Something else is true as well.'
export const everyPick = ({ found }: Solved): string[] => (found.is === 'picks' ? [MORE, ...found.picks.map(pick => pick.reply ?? pick.why)] : [])

/** How to go about a line, where the author gives no hint. */
export function hintFor({ step, finds }: Solved): string {
  if (step.hint) return step.hint
  switch (finds) {
    case 'midpoint': return 'Add the two x numbers and halve. Then do the same with y.'
    case 'slope': return `Rise over run: from ${pairOf(step)![0]} to ${pairOf(step)![1]}, the change in y over the change in x.`
    case 'perpendicular': return 'At right angles, the slope is flipped over and its sign is changed.'
    case 'line': return `Put the slope and ${step.line!.through} into y = mx + b. Only b is left.`
    case 'meet': return 'Both lines have the same y there. Make the right sides equal, and solve for x.'
    case 'length': return 'How far across, and how far up? Square both, add them, and take the root.'
    case 'point': return 'Work out x and y one after the other. Put the numbers in first.'
    case 'circle': return `The right side is the radius squared: how far ${step.circle!.through} is from ${step.circle!.centre}, squared.`
    case 'isolate': return 'Get y alone: move the rest over, then divide by what is in front of y.'
    case 'choose': return 'Check each one against what you found. More than one can be true.'
    case 'value': return `Put in the numbers you know: ${step.do.replace(/[.]$/, '')}.`
  }
}
