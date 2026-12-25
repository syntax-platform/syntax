// A formula with the learner's own numbers in it: "20 + 5 * visits" is "20 + 5 × 2" while two visits are set.
import { parseRule, shown, type Formula, type Setting } from '@syntax-platform/course'

/** `of` is the name whose number it is, so that it can have that thing's colour. */
export interface Bit { text: string; of?: string }

const SIGN = { '+': ' + ', '-': ' − ', '*': ' × ', '/': ' ÷ ' } as const
const RAISED: Record<number, string> = { 2: '²', 3: '³' }
const strength = (node: Formula) => (node.t === 'bin' ? { '+': 1, '-': 1, '*': 2, '/': 2, '^': 4 }[node.op] : node.t === 'neg' ? 3 : 5)
const say = (value: number) => shown(value).toLocaleString('en-US', { maximumFractionDigits: 12 }).replace('-', '−')

/** One number keeps its colour, brackets and all. */
const wrapped = (bits: Bit[]): Bit[] => (bits.length === 1 ? [{ ...bits[0]!, text: `(${bits[0]!.text})` }] : [{ text: '(' }, ...bits, { text: ')' }])

function write(node: Formula, values: Setting): Bit[] | null {
  if (node.t === 'num') return [{ text: say(node.v) }]
  if (node.t === 'name') return typeof values[node.name] === 'number' ? [{ text: say(values[node.name] as number), of: node.name }] : null
  if (node.t === 'neg') {
    const bits = write(node.a, values)
    return bits && bits.length === 1 ? [{ ...bits[0]!, text: `−${bits[0]!.text}` }] : null
  }
  if (node.t !== 'bin') return null
  const side = (part: Formula, tight: boolean) => {
    const bits = write(part, values)
    // "3 + −5" is two signs in a row, which nobody writes.
    return bits && (tight || (part === node.b && bits[0]!.text.startsWith('−')) ? wrapped(bits) : bits)
  }
  const own = strength(node)
  const a = side(node.a, strength(node.a) < own)
  if (node.op === '^') return a && node.b.t === 'num' && RAISED[node.b.v] ? [...a, { text: RAISED[node.b.v]! }] : null
  const b = side(node.b, strength(node.b) < own || (strength(node.b) === own && (node.op === '-' || node.op === '/')))
  return a && b && [...a, { text: SIGN[node.op] }, ...b]
}

/** Null for a formula that is not plain arithmetic, or that would only say its own answer again. */
export function sumOf(formula: string, values: Setting): Bit[] | null {
  const bits = write(parseRule(formula), values)
  return bits && bits.length > 1 && bits.length <= 15 ? bits : null
}
