// Which one picture a page is. It is read from what the numbers do at every stop, never from how a formula is written:
// a result that is always one side times the other is a rectangle, and one that is always its parts together is a jug.
import { aimsOf, kindOfControl, labelOf, resultsAt, spanOf, stopsOfControl, type ChangeAndSeeControl, type ChangeAndSeeInput, type Setting } from '@syntax-platform/course'

/** Something with a name and a size: a control, or a result. */
export interface Amount { name: string; label: string; unit?: string }
/** A side is pulled by a control: its own, or the one it follows from. */
export interface Side extends Amount { by: ChangeAndSeeControl }
export type Scene =
  /** Results in one unit that grow with one control: lines on one graph. */
  | { is: 'lines'; by: ChangeAndSeeControl; lines: Amount[]; high: number; goals: number[] }
  /** One side times the other. */
  | { is: 'rectangle'; across: Side; up: Side; area: Amount; reach: number; high: number; goals: number[] }
  /** Liquids in one jug, and how much of it one of them is. */
  | { is: 'jug'; parts: ChangeAndSeeControl[]; whole: Amount; share?: { of: string; result: Amount; goals: number[] }; high: number; goals: number[] }

const LIQUID = /^(?:ml|cl|dl|l|litres?|liters?)$/i
const near = (a: number, b: number) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b))
const amount = ({ name, label, unit }: Amount | ChangeAndSeeControl | ChangeAndSeeInput['results'][number]): Amount => ({ name, label: labelOf({ name, label, unit }), unit })

/** Enough settings to tell one rule from another: each control at up to seven places from end to end. */
function samples(input: ChangeAndSeeInput): Setting[] {
  let all: Setting[] = [{}]
  for (const control of input.controls) {
    const stops = stopsOfControl(control)
    const some = [...new Set(Array.from({ length: 7 }, (_, i) => stops[Math.round((i / 6) * (stops.length - 1))]!))]
    all = all.flatMap(one => some.map(stop => ({ ...one, [control.name]: stop })))
    if (all.length > 3000) return []
  }
  return all.map(one => resultsAt(input, one))
}

const goalsOf = (input: ChangeAndSeeInput, name: string) =>
  aimsOf(input).flatMap(aim => (aim?.name === name && typeof aim.value === 'number' && !aim.best && aim.op !== '!=' ? [aim.value] : []))

function find(input: ChangeAndSeeInput): Scene | null {
  const { controls, results } = input
  if (input.cover || input.circuit || input.play || controls.some(control => kindOfControl(control) !== 'number')) return null
  const seen = samples(input)
  if (!seen.length || results.some(({ name }) => seen.some(one => typeof one[name] !== 'number' || (one[name] as number) < 0))) return null
  const at = (one: Setting, name: string) => one[name] as number
  const top = (name: string) => spanOf(input, name)?.[1] ?? 0
  const highOf = (name: string) => controls.find(control => control.name === name)?.max ?? top(name)

  if (controls.length <= 2) {
    const sides = [...controls, ...results]
    for (const area of results) {
      for (const [i, a] of sides.entries()) {
        for (const b of sides.slice(i + 1)) {
          if (a.name === area.name || b.name === area.name || !a.unit || a.unit !== b.unit || !/²$/.test(area.unit ?? '')) continue
          if (results.some(({ name }) => ![a.name, b.name, area.name].includes(name))) continue
          if (!seen.every(one => near(at(one, a.name) * at(one, b.name), at(one, area.name)))) continue
          const by = (side: { name: string }) => controls.find(({ name }) => name === side.name) ?? controls[0]!
          if (controls.length === 2 && (by(a) === by(b) || results.some(({ name }) => name === a.name || name === b.name))) continue
          return { is: 'rectangle', across: { ...amount(a), by: by(a) }, up: { ...amount(b), by: by(b) }, area: amount(area), reach: Math.max(highOf(a.name), highOf(b.name)), high: top(area.name), goals: goalsOf(input, area.name) }
        }
      }
    }
  }

  const unit = controls[0]!.unit
  if (controls.length >= 2 && controls.length <= 3 && LIQUID.test(unit ?? '') && controls.every(control => control.unit === unit)) {
    const together = (one: Setting) => controls.reduce((sum, { name }) => sum + at(one, name), 0)
    const whole = results.find(({ name, unit: its }) => its === unit && seen.every(one => near(at(one, name), together(one))))
    const rest = results.filter(result => result !== whole)
    const part = rest.length === 1 && rest[0]!.unit === '%' ? controls.find(({ name }) => seen.every(one => near(at(one, rest[0]!.name) * together(one), at(one, name) * 100))) : undefined
    if (whole && (!rest.length || part)) {
      // What is asked about lies at the bottom, so that it is measured from there.
      const parts = part ? [part, ...controls.filter(control => control !== part)] : [...controls]
      return { is: 'jug', parts, whole: amount(whole), high: top(whole.name), goals: goalsOf(input, whole.name), ...(part ? { share: { of: part.name, result: amount(rest[0]!), goals: goalsOf(input, rest[0]!.name) } } : {}) }
    }
  }

  if (controls.length === 1 && results.length >= 2 && results.length <= 3 && results.every(result => result.unit === results[0]!.unit)) {
    return { is: 'lines', by: controls[0]!, lines: results.map(amount), high: Math.max(...results.map(({ name }) => top(name))), goals: results.flatMap(({ name }) => goalsOf(input, name)) }
  }
  return null
}

const cache = new WeakMap<ChangeAndSeeInput, Scene | null>()
export function sceneOf(input: ChangeAndSeeInput): Scene | null {
  if (!cache.has(input)) cache.set(input, find(input))
  return cache.get(input)!
}

/** A few round numbers from 0 to a little over `high`: every place with a line, and which of them are written. */
export function ruler(high: number, most: number, over = 1.04): { top: number; step: number; at: number[] } {
  const ten = 10 ** Math.floor(Math.log10(high / most))
  const step = Number(([1, 2, 5, 10].find(part => (high * over) / (part * ten) <= most)! * ten).toPrecision(6))
  const count = Math.ceil((high * over) / step - 1e-9)
  return { top: count * step, step, at: Array.from({ length: count + 1 }, (_, i) => Number((i * step).toPrecision(12))) }
}
