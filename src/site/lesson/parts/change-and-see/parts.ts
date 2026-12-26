// What a number is made of, and which control each part belongs to. It is found by turning the controls on one after the
// other, from nothing: what the number grows by is that control's part. So it holds for any formula, however it is written.
import { kindOfControl, labelOf, resultsAt, sayValue, spanOf, stopsOfControl, type ChangeAndSeeInput, type Setting } from '@syntax-platform/course'

export interface Part {
  /** The control it belongs to, by place, or null for what is always there. */
  of: number | null
  label: string
  size: number
  /** The most it can be. */
  most: number
}

const SETTINGS = 400
const same = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b))

/** The number with only the first so many controls on, for each count of them. */
function growth(input: ChangeAndSeeInput, name: string, setting: Setting): number[] {
  const off: Setting = Object.fromEntries(input.controls.map(control => [control.name, kindOfControl(control) === 'switch' ? false : typeof setting[control.name] === 'number' ? 0 : setting[control.name]!]))
  return [off, ...input.controls.map((_, i) => ({ ...off, ...Object.fromEntries(input.controls.slice(0, i + 1).map(({ name }) => [name, setting[name]!])) }))].map(one => Number(resultsAt(input, one)[name]))
}

/** Settings spread evenly over all there are. */
function* spread(input: ChangeAndSeeInput): Generator<Setting> {
  const stops = input.controls.map(stopsOfControl)
  const all = stops.reduce((product, one) => product * one.length, 1)
  for (let at = 0; at < all; at += Math.max(1, Math.ceil(all / SETTINGS))) {
    let rest = at
    yield Object.fromEntries(input.controls.map(({ name }, i) => {
      const value = stops[i]![rest % stops[i]!.length]!
      rest = Math.floor(rest / stops[i]!.length)
      return [name, value]
    }))
  }
}

interface Plan { fixed: number; shares: { of: number; label: string; most: number }[] }
const plans = new WeakMap<ChangeAndSeeInput, Map<string, Plan | null>>()

/** Which controls have a part of their own in this number, or null when it is no sum of parts: one takes from it, or there is only one. */
function planOf(input: ChangeAndSeeInput, name: string): Plan | null {
  const known = plans.get(input) ?? new Map<string, Plan | null>()
  plans.set(input, known)
  if (known.has(name)) return known.get(name)!
  const own = new Map<number, number>()
  let fixed = 0
  let sound = true
  for (const setting of spread(input)) {
    const grown = growth(input, name, setting)
    if (grown.some(one => !Number.isFinite(one)) || grown[0]! < 0 || grown.some((one, i) => i && one < grown[i - 1]! - 1e-9)) { sound = false; break }
    fixed = Math.max(fixed, grown[0]!)
    grown.forEach((one, i) => { if (i && !same(one, grown[i - 1]!)) own.set(i - 1, Math.max(own.get(i - 1) ?? 0, one - grown[i - 1]!)) })
  }
  // Hours that are worth nothing without a rate belong to the rate's part.
  let waiting: string[] = []
  const shares = input.controls.flatMap((control, i) => {
    if (!own.has(i)) { waiting.push(labelOf(control)); return [] }
    const label = [...waiting, labelOf(control)].join(' × ')
    waiting = []
    return [{ of: i, label, most: own.get(i)! }]
  })
  const plan = sound && shares.length + Number(fixed > 0) > 1 ? { fixed, shares } : null
  known.set(name, plan)
  return plan
}

/** The parts of a number from the ground up, or null when it is one thing. */
export function partsOf(input: ChangeAndSeeInput, name: string, setting: Setting): Part[] | null {
  const plan = planOf(input, name)
  if (!plan) return null
  const grown = growth(input, name, setting)
  return [
    ...(plan.fixed ? [{ of: null, label: 'Fixed', size: grown[0]!, most: plan.fixed }] : []),
    ...plan.shares.map(({ of, label, most }) => ({ of, label, most, size: grown[of + 1]! - grown[of]! })),
  ]
}

export interface Balls {
  /** The control that sets how many balls of each colour there are, or null for those that nobody sets. */
  won: { of: number | null; label: string }
  others: { of: number | null; label: string }[]
  most: number
  /** The most letters the fraction and its value ever have, so that they are written in one size. */
  letters: number
  /** How many of each there are now: the winning ones first. */
  count(setting: Setting): number[]
}
const whole = (value: number) => Number.isInteger(Math.round(value * 1e6) / 1e6)
const DRAWN_FROM = [2, 3, 4, 5, 6, 8, 10, 12, 20, 25, 50, 100]
const MOST_BALLS = 100
const bowls = new WeakMap<ChangeAndSeeInput, Balls | null>()

/** The balls a chance is drawn from: so many of one colour among all there are. Null when no bowl of balls has that chance. */
export function ballsOf(input: ChangeAndSeeInput): Balls | null {
  if (bowls.has(input)) return bowls.get(input)!
  const found = findBalls(input)
  bowls.set(input, found)
  return found
}
function findBalls(input: ChangeAndSeeInput): Balls | null {
  const played = input.results.find(({ name }) => name === input.play)
  if (!played) return null
  const [, high = 0] = spanOf(input, played.name) ?? []
  if (!high) return null
  const per = played.unit === '%' ? 100 : 1
  const settings = [...spread(input)]
  const chances = settings.map(setting => Number(resultsAt(input, setting)[played.name]) / per)
  const written = Math.max(...settings.map(setting => sayValue(resultsAt(input, setting)[played.name]!, played.unit).length))
  const counts = input.controls.flatMap((control, i) => (kindOfControl(control) === 'number' && stopsOfControl(control).every(stop => Number(stop) >= 0 && whole(Number(stop))) ? [i] : []))
  const at = (setting: Setting, i: number) => Number(setting[input.controls[i]!.name])
  const named = (i: number) => ({ of: i, label: labelOf(input.controls[i]!) })
  const topOf = (i: number) => Number(stopsOfControl(input.controls[i]!).at(-1))
  for (const won of counts) for (const others of [counts.filter(i => i !== won), []]) {
    // What is left over must be the same number of balls everywhere: "3 blue ones are in it already".
    let more: number | null = null
    const fits = settings.every((setting, n) => {
      const [red, rest] = [at(setting, won), others.reduce((sum, i) => sum + at(setting, i), 0)]
      if (!chances[n]) return red === 0
      const extra = Math.round((red / chances[n]! - red - rest) * 1e6) / 1e6
      more ??= extra
      return extra === more && extra >= 0 && whole(extra)
    })
    if (!fits || more === null || !(others.length || more)) continue
    const extra: number = more
    const most = [won, ...others].reduce((sum, i) => sum + topOf(i), extra)
    if (most > MOST_BALLS) continue
    return { won: named(won), others: [...others.map(named), ...(extra ? [{ of: null, label: 'Others' }] : [])], most, letters: String(most).length + written, count: setting => [at(setting, won), ...others.map(i => at(setting, i)), ...(extra ? [extra] : [])] }
  }
  const all = DRAWN_FROM.find(many => chances.every(one => whole(one * many)))
  if (!all) return null
  const own = input.controls.length === 1 ? 0 : null
  // Only a slider that counts them says what they are: "were winning tickets", and never "were chance".
  return { won: { of: own, label: own === 0 && !input.controls[0]!.unit ? labelOf(input.controls[0]!) : '' }, others: [{ of: null, label: 'Others' }], most: all, letters: String(all).length + written, count: setting => {
    const red = Math.round((Number(resultsAt(input, setting)[played.name]) / per) * all)
    return [red, all - red]
  } }
}
