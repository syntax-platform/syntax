// What an answer says about a bar chart, so that the chart can draw it: one bar ("Monday", "18"), or a claim that sets
// bars against each other ("Wed > Mon + Thu", "Mon < Tue < Wed", "Tue = 2 x Thu").
import { sayNumber } from '../said-number.js'
import type { Said } from '../lesson-types.js'

export interface Bar { label: string; value: number }
/** One side of a claim: the bars that are put on each other, by their place in the chart, and what they come to. */
export interface Side { bars: number[]; value: number }
export interface Link { left: Side; op: '<' | '>' | '='; right: Side; holds: boolean }

const bare = (words: string) => words.replace(/[$`*]/g, '').trim().toLowerCase()

/** The bar with this name, or with a name it has short ("Mon" for Monday). Null when it is none, or could be two. */
function named(name: string, bars: readonly Bar[]): number | null {
  const said = bare(name)
  const only = (test: (label: string) => boolean) => {
    const found = bars.flatMap((bar, i) => (test(bare(bar.label)) ? [i] : []))
    return found.length === 1 ? found[0]! : null
  }
  return only(label => label === said) ?? only(label => label.length >= 3 && !said.includes(' ') && said.startsWith(label))
}

/** The one bar an answer speaks of, by its name or by its number. */
export function barOf(said: Said, bars: readonly Bar[]): number | null {
  if (typeof said === 'string') return named(said, bars)
  if (typeof said !== 'number') return null
  const name = named(String(said), bars)
  const found = bars.flatMap((bar, i) => (bar.value === said ? [i] : []))
  return name ?? (found.length === 1 ? found[0]! : null)
}

const MOST_TIMES = 5

function sideOf(text: string, bars: readonly Bar[]): Side | null {
  const terms = text.split('+').map(term => term.trim())
  // A number by itself is a level across the chart. On top of a bar it has nothing to be drawn as.
  if (terms.length === 1 && named(terms[0]!, bars) === null && /^\d+(?:\.\d+)?$/.test(terms[0]!)) return { bars: [], value: Number(terms[0]) }
  const side: Side = { bars: [], value: 0 }
  for (const term of terms) {
    const times = /^(\d+)\s*[x×]\s*(.+)$/i.exec(term)
    const at = named(times?.[2] ?? term, bars)
    const count = Number(times?.[1] ?? 1)
    if (at === null || count < 1 || count > MOST_TIMES) return null
    side.bars.push(...Array<number>(count).fill(at))
    side.value += bars[at]!.value * count
  }
  return side
}

const near = (one: number, two: number) => Math.abs(one - two) < 1e-9 * Math.max(1, Math.abs(one), Math.abs(two))

/** The claim an answer makes about these bars, link by link, or null where it makes none. */
export function claimOf(said: Said, bars: readonly Bar[]): Link[] | null {
  if (typeof said !== 'string' || !/[<>=]/.test(said)) return null
  const parts = said.split(/([<>=])/)
  const sides = parts.filter((_, i) => i % 2 === 0).map(part => sideOf(part, bars))
  if (sides.some(side => side === null) || !sides.some(side => side!.bars.length)) return null
  return sides.slice(1).map((right, i) => {
    const left = sides[i]!
    const op = parts[i * 2 + 1] as Link['op']
    const same = near(left.value, right!.value)
    return { left, op, right: right!, holds: op === '=' ? same : !same && (op === '<') === (left.value < right!.value) }
  })
}

/** The links worth drawing: all of a true claim, and of a false one only those that break it. */
export function linksToDraw(links: readonly Link[]): readonly Link[] {
  const broken = links.filter(link => !link.holds)
  return broken.length ? broken : links
}

/** How high the chart must reach for any of these answers. Kept from the start, nothing moves when one is drawn. */
export function reachOf(bars: readonly Bar[], said: readonly Said[]): number {
  return Math.max(1, ...bars.map(bar => bar.value), ...said.flatMap(one => claimOf(one, bars) ?? []).flatMap(link => [link.left.value, link.right.value]))
}

const list = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`)

function sideInWords({ bars: at, value }: Side, bars: readonly Bar[]): string {
  if (!at.length) return sayNumber(value)
  const each = [...new Set(at)].map(i => {
    const times = at.filter(one => one === i).length
    return times > 1 ? `${times} times ${bars[i]!.label}` : bars[i]!.label
  })
  return `${list(each)} ${each.length > 1 ? 'come to' : 'is'} ${sayNumber(value)}`
}

/** What the chart shows once an answer is drawn into it, for a learner who hears it. `names` are the same bars, called
 *  what the question calls them. */
export function claimInWords(said: Said, bars: readonly Bar[], names = bars): string {
  const links = claimOf(said, bars)
  if (!links) {
    const at = barOf(said, bars)
    return at === null ? '' : `${names[at]!.label} is ${sayNumber(bars[at]!.value)}.`
  }
  return linksToDraw(links).map(({ left, right }) => {
    const more = near(left.value, right.value) ? 'the same' : `${sayNumber(Number(Math.abs(left.value - right.value).toPrecision(12)))} ${left.value > right.value ? 'less' : 'more'}`
    return `${sideInWords(left, names)}. ${sideInWords(right, names)}, ${more}.`
  }).join(' ')
}

/** Why the chart would show a learner something false, or null. For the maker of a course, never for the reader of one. */
export function claimTrouble(bars: readonly Bar[], right: string | undefined, others: readonly (string | undefined)[]): string | null {
  const names = bars.map(bar => bar.label).join(', ')
  for (const shows of [right, ...others]) {
    if (shows === undefined || claimOf(shows, bars) || barOf(shows, bars) !== null) continue
    return `"${shows}" is not something this chart can draw. Name a bar, or compare bars with <, > or =, such as "${bars[0]!.label} < ${bars[1]!.label}". Its bars are ${names}.`
  }
  const holds = (shows: string | undefined) => (shows === undefined ? undefined : claimOf(shows, bars)?.every(link => link.holds))
  if (holds(right) === false) return `The right answer shows "${right}", and on this chart that is not true.`
  const also = others.find(shows => holds(shows) === true)
  return also === undefined ? null : `A wrong answer shows "${also}", and on this chart that is true. "shows" is what that answer claims.`
}
