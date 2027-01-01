// What a simulation has to show before the page is right, and what is said of one that does not show it yet. Both come from
// the readings of its own file, so nothing here knows any simulation.
import type { Thing } from './define.js'

export type Wanted = number | string | boolean | { from?: number; to?: number }
/** What the simulation answers when it is asked. Null is that it is not there yet. */
export type Reading = number | string | boolean | null

const TERM = /^([+-]?)(\d*)(?:(x)(?:\^(\d))?)?/
/** An expression in x in one order and one spelling: "6+x²+5x" is x^2 + 5x + 6. Null where it is anything else. */
export function tidySum(written: string): string | null {
  let left = written.replace(/[\s$]|\\cdot/g, '').replace(/\u2212/g, '-').replace(/²/g, '^2').replace(/X/g, 'x')
  const terms = new Map<number, number>()
  while (left) {
    const [whole, sign, digits, x, power] = TERM.exec(left)!
    if (!digits && !x) return null
    const at = x ? Number(power ?? 1) : 0
    terms.set(at, (terms.get(at) ?? 0) + (sign === '-' ? -1 : 1) * Number(digits || 1))
    left = left.slice(whole.length)
    if (left && !/^[+-]/.test(left)) return null
  }
  const kept = [...terms].filter(([, many]) => many).sort(([a], [b]) => b - a)
  return kept.map(([power, many], i) => {
    const size = Math.abs(many)
    return `${many < 0 ? (i ? ' - ' : '-') : i ? ' + ' : ''}${size === 1 && power ? '' : size}${power ? 'x' : ''}${power > 1 ? `^${power}` : ''}`
  }).join('') || '0'
}

const isSpan = (wanted: Wanted): wanted is { from?: number; to?: number } => typeof wanted === 'object'

/** What is wrong with asking for this, or nothing. */
export function cannotWant(thing: Thing, wanted: Wanted): string | undefined {
  if (thing.kind === 'number') {
    const ends = isSpan(wanted) ? [wanted.from, wanted.to].filter(end => end !== undefined) : [wanted]
    const fits = ends.length && ends.every(end => typeof end === 'number' && end >= thing.from && end <= thing.to) && !(isSpan(wanted) && wanted.from !== undefined && wanted.to !== undefined && wanted.from > wanted.to)
    return fits ? undefined : `is a number from ${thing.from} to ${thing.to}, or a span of them: { "from": ${thing.from}, "to": ${thing.to} }`
  }
  if (thing.kind === 'switch') return typeof wanted === 'boolean' ? undefined : 'is true or false'
  if (thing.kind === 'choice') return thing.of.includes(wanted as string) ? undefined : `is one of ${thing.of.map(word => `"${word}"`).join(', ')}`
  return typeof wanted === 'string' && tidySum(wanted) ? undefined : `is written like "${thing.kind === 'sum' ? thing.like : ''}"`
}

/** Room for how a computer adds, not for a wrong answer. */
const HAIR = 1e-6
export function meets(thing: Thing, wanted: Wanted, now: Reading | undefined): boolean {
  if (now === null || now === undefined) return false
  if (thing.kind === 'number') {
    if (typeof now !== 'number') return false
    // Asked for 25.5, it has to be 25.5, as near as the last place says.
    const places = typeof wanted === 'number' ? String(wanted).split('.')[1]?.length : undefined
    const near = (places ? Math.min(thing.near, 10 ** -places) : thing.near) + HAIR
    return isSpan(wanted) ? now >= (wanted.from ?? -Infinity) - near && now <= (wanted.to ?? Infinity) + near : Math.abs(now - (wanted as number)) <= near
  }
  if (thing.kind === 'sum') return typeof now === 'string' && typeof wanted === 'string' && tidySum(now) === tidySum(wanted)
  return now === wanted
}

/** What stands in brackets at the end is for the author alone. */
export const nameOf = ({ says }: Thing) => says.replace(/ \([^()]*\)$/, '')
const capital = (said: string) => said.charAt(0).toUpperCase() + said.slice(1)
const numeral = (thing: Thing & { kind: 'number' }, value: number) =>
  String(Number(value.toFixed(thing.whole ? 0 : thing.near < 0.05 ? 2 : 1))).replace(/^-0$/, '0').replace('-', '\u2212') + (Number(value.toFixed(2)) === 1 ? thing.unit.replace(/s$/, '') : thing.unit)
const shown = (thing: Thing, value: string | number | boolean) =>
  thing.kind === 'number' ? numeral(thing, value as number) : thing.kind === 'sum' ? `$${value}$` : String(value)

/** What an `onOff` says, with a word put in: "the laser is not on". Every one of them has an "is" or an "are". */
const but = (says: string, word: string) => says.replace(/\b(is|are)\b/, `$1 ${word}`)

/** What stands there, and which way to go. It never says the answer. */
export function missInWords(thing: Thing, wanted: Wanted, now: Reading | undefined): string {
  if (thing.kind === 'switch') return wanted ? `${capital(but(nameOf(thing), 'not'))} yet.` : `${capital(but(nameOf(thing), 'still'))}.`
  if (now === null || now === undefined) return `${capital(nameOf(thing))} is not there yet.`
  const is = `${capital(nameOf(thing))} is ${shown(thing, now)} now.`
  if (thing.kind !== 'number') return is
  const least = isSpan(wanted) ? wanted.from ?? -Infinity : wanted as number
  return `${is} It has to be ${(now as number) < least ? 'larger' : 'smaller'}.`
}

export function goalInWords(thing: Thing, wanted: Wanted): string {
  if (thing.kind === 'switch') return wanted ? nameOf(thing) : but(nameOf(thing), 'not')
  if (!isSpan(wanted)) return `${nameOf(thing)} is ${shown(thing, thing.kind === 'sum' ? tidySum(wanted as string)! : wanted)}`
  const say = (end: number) => shown(thing, end)
  const { from, to } = wanted
  return `${nameOf(thing)} is ${from === undefined ? `${say(to!)} or less` : to === undefined ? `${say(from)} or more` : `from ${say(from)} to ${say(to)}`}`
}
export const factsInWords = (facts: string[]) => capital(facts.length > 1 ? `${facts.slice(0, -1).join(', ')} and ${facts.at(-1)}` : facts[0]!)
