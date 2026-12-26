// An answer that may be rounded: "how tall is the tree, to one decimal place?". The author writes the calculation from
// the question, \sin and \pi included, and it is worked out here. A learner types the number, or the calculation itself:
// setting it up is the hard part, so the page is their calculator. The slips everybody makes (a calculator in radians,
// sine for cosine, multiplied for divided) are worked out from the same calculation and named without the author's help.
import type { FnBox, Row } from './entry.js'
import { isBox, isFn } from './entry.js'
import { decimalOf, valueAt, type Node } from './judge.js'

/** The places a number is rounded to where the author does not say. */
export const USUAL_PLACES = 1

/** Rounded for reading: "6.9", "7.0", "-3". */
export function toPlaces(n: number, places: number): string {
  const text = (Math.sign(n) * (Math.round(Math.abs(n) * 10 ** places * (1 + 1e-12)) / 10 ** places)).toFixed(places)
  return /^-0(?:\.0*)?$/.test(text) ? text.slice(1) : text
}

export const placesInWords = (places: number) => (places === 0 ? 'to the nearest whole number' : `to ${places} decimal ${places === 1 ? 'place' : 'places'}`)

const any = (row: Row, test: (item: Row[number]) => boolean): boolean => row.some(item => test(item) || (isBox(item) && item.rows.some(inner => any(inner, test))))
/** Whether a calculation needs more than a number pad: a sine, π, a root or a power. */
export const needsCalculator = (row: Row) => any(row, item => item === 'π' || (isBox(item) && item.box !== 'fraction'))
export const hasFnOrPi = (row: Row) => any(row, item => item === 'π' || isFn(item))

const ANGLE_KEYS = ['sin', 'cos', 'tan', 'asin', 'acos', 'atan']
/** What a calculator pad has for this calculation on top of its usual keys. Angles bring all six, so that no key gives the answer away. */
export const extraKeys = (row: Row): string[] => [...(any(row, isFn) ? ANGLE_KEYS : []), ...(!any(row, isFn) || any(row, item => item === 'π') ? ['pi'] : [])]

const FOR_LIBRARY: Record<string, string> = { π: '\\pi ', '×': '\\times ', '÷': '\\div ' }
/** The calculation as the maths library reads it: every angle turned from degrees here, where the library thinks in radians. */
export const libraryLatex = (row: Row): string => row.map(item => {
  if (!isBox(item)) return FOR_LIBRARY[item] ?? item
  const [a = '', b = ''] = item.rows.map(libraryLatex)
  if (item.box === 'fraction') return `\\frac{${a}}{${b}}`
  if (item.box === 'power') return `^{${a}}`
  if (item.box === 'root') return `\\sqrt{${a}}`
  return item.box.startsWith('a') ? `(\\frac{180}{\\pi}\\arc${item.box.slice(1)}(${a}))` : `(\\${item.box}(\\frac{\\pi}{180}(${a})))`
}).join('')

/** A number as it was typed, with the places it was given to; null for a calculation. */
function plain(node: Node): { places: number } | null {
  const inner = node.t === 'neg' ? node.a : node
  return inner.t === 'num' ? { places: inner.text.split('.')[1]?.length ?? 0 } : null
}

/** The places a typed number has; null for a calculation. */
export const placesOf = (node: Node) => plain(node)?.places ?? null

interface Slip { value: number; say: string }
const NAMES: Record<string, string> = { sin: '\\sin', cos: '\\cos', tan: '\\tan', asin: '\\sin^{-1}', acos: '\\cos^{-1}', atan: '\\tan^{-1}' }
const number = (n: number): Node => ({ t: 'num', text: String(n), value: { n: BigInt(n), d: 1n } })
const change = (node: Node, how: (node: Node) => Node): Node => {
  const inner = 'b' in node ? { ...node, a: change(node.a, how), b: change(node.b, how) } : 'a' in node ? { ...node, a: change(node.a, how) } : node
  return how(inner as Node)
}
const usedFns = (node: Node, out = new Set<FnBox>()): Set<FnBox> => {
  if (node.t === 'fn') out.add(node.name)
  if ('a' in node) usedFns(node.a, out)
  if ('b' in node) usedFns(node.b, out)
  return out
}
const inRadians = (node: Node): Node => change(node, one => one.t !== 'fn' ? one
  : one.name.startsWith('a') ? { t: 'div', how: 'sign', a: { t: 'mul', how: 'sign', a: one, b: { t: 'pi' } }, b: number(180) }
    : { ...one, a: { t: 'div', how: 'sign', a: { t: 'mul', how: 'sign', a: one.a, b: number(180) }, b: { t: 'pi' } } })
const bare = (node: Node): Node => (node.t === 'group' || node.t === 'plus' ? bare(node.a) : node)

/** What usually goes wrong with this calculation, each with the number it leads to. */
export function slipsOf(target: Node): Slip[] {
  const top = bare(target), slips: [Node, string][] = []
  const used = [...usedFns(target)]
  if (used.length) slips.push([inRadians(target), 'That is what a calculator set to radians gives. Set it to degrees.'])
  if (used.length === 1) {
    const [mine] = used as [FnBox]
    for (const other of (mine.startsWith('a') ? ['asin', 'acos', 'atan'] : ['sin', 'cos', 'tan']) as FnBox[]) {
      if (other !== mine) slips.push([change(target, one => (one.t === 'fn' ? { ...one, name: other } : one)), `That is what $${NAMES[other]}$ gives. Look again at which two sides the question is about.`])
    }
  }
  if (top.t === 'mul') slips.push([{ ...top, t: 'div' } as Node, 'That comes from dividing. Write down the ratio first, then see how to get the unknown on its own.'])
  if (top.t === 'mul') slips.push([{ t: 'div', how: 'sign', a: top.b, b: top.a }, 'That comes from dividing. Write down the ratio first, then see how to get the unknown on its own.'])
  if (top.t === 'div') slips.push([{ t: 'mul', how: 'sign', a: top.a, b: top.b }, 'That comes from multiplying. Write down the ratio first, then see how to get the unknown on its own.'], [{ ...top, a: top.b, b: top.a }, 'That is the division the other way round.'])
  if (top.t === 'fn' && top.name.startsWith('a')) {
    slips.push([top.a, 'That is the ratio. The question asks for the angle that has it.'])
    const inside = bare(top.a)
    if (inside.t === 'div') slips.push([{ ...top, a: { ...inside, a: inside.b, b: inside.a } }, 'The two sides stand the wrong way round in that ratio.'])
  }
  if (top.t === 'root') {
    slips.push([top.a, 'That is still squared. Take its square root.'])
    const inside = bare(top.a)
    if (inside.t === 'add') slips.push([{ t: 'root', a: { ...inside, t: 'sub' } }, 'That comes from subtracting under the root. Look again at which side is the unknown.'])
    if (inside.t === 'sub') slips.push([{ t: 'root', a: { ...inside, t: 'add' } }, 'That comes from adding under the root. Look again at which side is the unknown.'])
  }
  return slips.map(([node, say]) => ({ value: decimalOf(valueAt(node, {})), say })).filter(({ value }) => Number.isFinite(value))
}

const EARLY = 'Very close. Keep every digit while you work, and round only at the end.'
const CUT = 'Very close. Look at the next digit: from 5 on, it rounds up.'
const fewer = (places: number) => `Right so far. The question asks for it ${placesInWords(places)}.`
export const NOT_ROUNDED = 'It is equal to the answer, but the question asks for a rounded decimal.'

const NO_VALUE = 'That has no value: it divides by zero, takes the root of a number below zero, or asks for an angle that is not there.'

export type Rounded = { is: 'right' } | { is: 'wrong'; say: string } | { is: 'off' }

/** How near a value is before it counts as badly rounded and not as another answer. */
const nearTo = (value: number, places: number) => Math.max(1.5 * 10 ** -places, 0.005 * Math.abs(value))
const fits = (mine: number, places: number, value: number) => Math.abs(mine - value) <= 0.5 * 10 ** -places * (1 + 1e-9)

/** What an entry is against the answer. `named` finds the author's own reply to it, which goes before every other. */
export function judgeRounded(mine: Node, target: Node, places: number, calculator: boolean, named: (value: number, given: number) => string | null): Rounded {
  const value = decimalOf(valueAt(target, {})), said = decimalOf(valueAt(mine, {})), typed = plain(mine)
  if (!Number.isFinite(said)) return { is: 'wrong', say: NO_VALUE }
  const answer = toPlaces(value, places)
  const given = typed ? typed.places : 9
  if (typed ? Math.abs(said - Number(answer)) < 1e-9 || (given >= places && fits(said, given, value)) : calculator && toPlaces(said, places) === answer) return { is: 'right' }
  const own = named(said, given)
  if (own) return { is: 'wrong', say: own }
  if (!typed && toPlaces(said, places) === answer) return { is: 'wrong', say: NOT_ROUNDED }
  if (typed && given < places && fits(said, given, value)) return { is: 'wrong', say: fewer(places) }
  const cut = Math.trunc(value * 10 ** places) / 10 ** places
  if (typed && Math.abs(said - cut) < 1e-9) return { is: 'wrong', say: CUT }
  if (Math.abs(said - value) <= nearTo(value, places)) return { is: 'wrong', say: EARLY }
  // A slip is known by its number, given to at least three figures or to the places that were asked for.
  // Where two different slips lead to the same number, neither is named: a wrong reason is worse than none.
  const slips = slipsOf(target).filter(one => Math.abs(one.value - value) > nearTo(value, places) && (typed ? Math.abs(said - one.value) < 1e-9 || (given >= Math.min(places, 2) && fits(said, given, one.value)) : Math.abs(said - one.value) <= 1e-6 * Math.max(1, Math.abs(one.value))))
  return new Set(slips.map(({ say }) => say)).size === 1 ? { is: 'wrong', say: slips[0]!.say } : { is: 'off' }
}

/** Whether a number stands for this value, as an author's own wrong answer does. */
export const standsFor = (said: number, given: number, value: number) => Math.abs(said - value) < 1e-9 || fits(said, given, value)

export const roundedNotes = (target: Node, places: number): string[] => [NO_VALUE, EARLY, CUT, NOT_ROUNDED, fewer(places), ...slipsOf(target).map(({ say }) => say)]
