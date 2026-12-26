// Which one picture a page is. It is read from what the numbers do at every stop, never from how a formula is written.
import { aimsOf, kindOfControl, labelOf, resultsAt, spanOf, stopsOfControl, type ChangeAndSeeControl, type ChangeAndSeeInput, type Setting } from '@syntax-platform/course'

/** Something with a name and a size: a control, or a result. */
export interface Amount { name: string; label: string; unit?: string }
export type Scene =
  /** Results in one unit that grow with one control: lines on one graph. */
  | { is: 'lines'; by: ChangeAndSeeControl; lines: Amount[]; high: number; goals: number[] }
  /** So far from a place on a number line: "-3 + change". */
  | { is: 'walk'; by: ChangeAndSeeControl; from: number; way: 1 | -1; to: Amount; low: number; high: number; goals: number[] }

const near = (a: number, b: number) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b))
const amount = ({ name, label, unit }: Amount | ChangeAndSeeControl | ChangeAndSeeInput['results'][number]): Amount => ({ name, label: labelOf({ name, label, unit }), unit })

const goalsOf = (input: ChangeAndSeeInput, name: string) =>
  aimsOf(input).flatMap(aim => (aim?.name === name && typeof aim.value === 'number' && !aim.best && aim.op !== '!=' ? [aim.value] : []))

function find(input: ChangeAndSeeInput): Scene | null {
  const { controls: [by, more], results } = input
  if (input.cover || input.circuit || input.play || !by || more || kindOfControl(by) !== 'number') return null
  const seen = stopsOfControl(by).map(stop => resultsAt(input, { [by.name]: stop }))
  if (seen.length < 3 || results.some(({ name }) => seen.some(one => typeof one[name] !== 'number'))) return null
  const at = (one: Setting, name: string) => one[name] as number
  const goals = results.flatMap(({ name }) => goalsOf(input, name))
  const [first] = results

  if (results.length === 1 && (first!.unit ?? '') === (by.unit ?? '')) {
    const way = ([1, -1] as const).find(one => seen.every(now => near(at(now, first!.name) - one * at(now, by.name), at(seen[0]!, first!.name) - one * at(seen[0]!, by.name))))
    if (way) {
      const from = at(seen[0]!, first!.name) - way * at(seen[0]!, by.name)
      const all = [0, from, ...seen.map(one => at(one, first!.name))]
      return { is: 'walk', by, from, way, to: amount(first!), low: Math.min(...all), high: Math.max(...all), goals }
    }
  }
  if (results.length >= 2 && results.length <= 3 && results.every(({ name, unit }) => unit === first!.unit && seen.every(one => at(one, name) >= 0))) {
    return { is: 'lines', by, lines: results.map(amount), high: Math.max(...results.map(({ name }) => spanOf(input, name)?.[1] ?? 0)), goals }
  }
  return null
}

const cache = new WeakMap<ChangeAndSeeInput, Scene | null>()
export function sceneOf(input: ChangeAndSeeInput): Scene | null {
  if (!cache.has(input)) cache.set(input, find(input))
  return cache.get(input)!
}

/** A few round numbers along a scale, and the ends it needs for them. */
export function ruler(low: number, high: number, most: number): { low: number; high: number; at: number[] } {
  const reach = high - low || 1
  const ten = 10 ** Math.floor(Math.log10(reach / most))
  const step = [1, 2, 5, 10].map(part => part * ten).find(one => Math.ceil(high / one - 1e-9) - Math.floor(low / one + 1e-9) <= most) ?? 20 * ten
  const from = Math.floor(low / step + 1e-9)
  const count = Math.ceil(high / step - 1e-9) - from
  const at = Array.from({ length: count + 1 }, (_, i) => Number(((from + i) * step).toPrecision(12)))
  return { low: at[0]!, high: at.at(-1)!, at }
}
