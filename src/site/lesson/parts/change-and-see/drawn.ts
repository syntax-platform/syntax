// What a result is drawn as. A course gives only names, units and numbers, so a drawing says no more than its unit does:
// litres stand in a glass, degrees in a thermometer, amperes on a meter. Every other number is a column that is as tall as it is.
import { aimsOf, labelOf, resultsAt, sayAim, spanOf, type ChangeAndSeeInput, type Setting } from '@syntax-platform/course'

export type Look = 'lamp' | 'words' | 'glow' | 'column' | 'glass' | 'coins' | 'whole' | 'area' | 'heat' | 'meter'
/** Where the goal asks a number to be. `side` says on which side of the line its words stand, when there are two. */
export interface Mark { at: number; says: string; side?: 'over' | 'under'; /** It asks for more than this, or for less. Without it, for just this much. */ asks?: '>' | '<' }
export interface Drawn {
  name: string
  label: string
  unit?: string
  look: Look
  /** The ends of what is drawn. */
  low: number
  high: number
  marks: Mark[]
  /** What each thin line across a column is worth, when single ones can be told apart. */
  one?: number
}
/** A formula leaves a crumb behind now and then: 60 is there at 60.00000000000001 too. */
export const isAt = (mark: Mark, value: number) => Math.abs(mark.at - value) <= 1e-9 * Math.max(1, Math.abs(mark.at))

const LIQUID = /^(?:ml|cl|dl|l|litres?|liters?|pints?|gal|gallons?)$/i
const MONEY = /^(?:£|\$|€|¥|₹|₩|₽|coins?|dollars?|pounds?|euros?)$/i
const AREA = /^(?:[kcm]?m|in|ft)²$/
const HEAT = /^°[CF]$/
const METER = /^(?:[mµk]?A|[mk]?V|[mk]?W|km\/h|mph|m\/s|rpm|k?Hz|bpm|bar|atm|[kh]?Pa|lux|dB)$/
/** Standing on its own, "brightness" is the one word that is a lamp in itself. */
const GLOW = /^(?:[\p{L}']+ )?brightness$/iu
/** Under this share of a whole, a part of it cannot be seen to change. */
const SMALL = 25
/** Things in one unit are drawn to one scale, so that they can be compared, unless one of them would be too small to see. */
const FAR = 12
/** More single ones than this are not told apart. */
const SINGLE = 12

/** Its unit, also where the author wrote it into the label: "Current (A)". */
const unitOf = ({ label, unit }: { label?: string; unit?: string }) => unit || /\(([^()]{1,8})\)$/.exec(label ?? '')?.[1] || ''
const plain = (label: string) => label.replace(/ ?\([^()]*\)$/, '')

/** The next round number a meter would end on. */
export function roundUp(value: number): number {
  if (value <= 0) return 1
  const ten = 10 ** Math.floor(Math.log10(value))
  return Number(([1, 1.5, 2, 3, 4, 5, 6, 8, 10].find(part => part * ten >= value - 1e-9)! * ten).toPrecision(6))
}

function lookOf(input: ChangeAndSeeInput, result: ChangeAndSeeInput['results'][number], [low, high]: [number, number]): Look {
  const unit = unitOf(result)
  if (HEAT.test(unit)) return 'heat'
  if (low < 0) return 'column'
  if (GLOW.test(plain(labelOf(result)))) return 'glow'
  if (METER.test(unit)) return 'meter'
  if (unit === '%' && high <= 100 && (high > SMALL || result.name === input.play)) return 'whole'
  if (AREA.test(unit)) return 'area'
  // It hardly changes beside its own size, so from zero nothing would be seen to move. Beside another in its unit it is the size that counts.
  if (low < high && low / high > 0.7 && !input.results.some(other => other !== result && unitOf(other) === unit)) return 'meter'
  if (LIQUID.test(unit)) return 'glass'
  // Money that can be owed goes under the ground, and then all the money on the page is a column on that ground.
  if (MONEY.test(unit) && !input.results.some(other => unitOf(other) === unit && (spanOf(input, other.name)?.[0] ?? 0) < 0)) return 'coins'
  return 'column'
}

/** A little past the ends, so the highest there is does not say that it is the highest. */
function endsOf(look: Look, low: number, high: number): [number, number] {
  if (look === 'whole') return [0, 100]
  if (look === 'heat') {
    const room = Math.max(1, (high - low) * 0.14)
    return [low - room, high + room]
  }
  if (look === 'meter') return low / high > 0.7 ? [low - (high - low) * 0.2 - 1e-6, high + (high - low) * 0.2 + 1e-6] : [0, roundUp(high * 1.05)]
  if (look === 'glow') return [0, high || 1]
  return [Math.min(0, low * 1.12), Math.max(high * 1.12, low < 0 ? 0 : 1e-6)]
}

const cache = new WeakMap<ChangeAndSeeInput, Drawn[]>()
/** How each result is drawn, in the author's order. */
export function drawnOf(input: ChangeAndSeeInput, setting: Setting): Drawn[] {
  let all = cache.get(input)
  if (all) return all
  const now = resultsAt(input, setting)
  const aims = aimsOf(input)
  all = input.results.map(result => {
    const base = { name: result.name, label: labelOf(result), unit: result.unit, marks: [] as Mark[] }
    if (typeof now[result.name] !== 'number') return { ...base, look: typeof now[result.name] === 'boolean' ? 'lamp' : 'words', low: 0, high: 1 }
    const span = spanOf(input, result.name) ?? [0, 1]
    const look = lookOf(input, result, span)
    const [low, tall] = endsOf(look, ...span)
    // One pile with a line to reach: the line is high in the picture, and there is room for a few words over it.
    const line = Math.max(0, ...aims.map(aim => (aim?.name === result.name && typeof aim.value === 'number' && !aim.best ? aim.value : 0)))
    const high = input.results.length === 1 && low === 0 && line && (look === 'coins' || look === 'column') ? Math.max(span[1] * 1.02, line * 1.14) : tall
    return { ...base, look, low, high }
  })
  // One scale for one unit.
  const standing = (one: Drawn) => one.look === 'column' || one.look === 'glass' || one.look === 'coins' || one.look === 'area' || (one.look === 'meter' && one.low === 0)
  for (const one of all) {
    if (!standing(one)) continue
    const unit = unitOf(input.results.find(({ name }) => name === one.name)!)
    const alike = all.filter(other => other.look === one.look && standing(other) && unitOf(input.results.find(({ name }) => name === other.name)!) === unit)
    const high = Math.max(...alike.map(other => other.high))
    const low = Math.min(...alike.map(other => other.low))
    const reach = Math.max(high, -low)
    if (alike.some(other => Math.max(other.high, -other.low) * FAR < reach)) continue
    for (const other of alike) Object.assign(other, { low, high })
  }
  for (const one of all) {
    if (one.look === 'column' && one.high - one.low <= SINGLE * 1.12) one.one = 1
    if (one.look === 'lamp' || one.look === 'words' || one.look === 'glow') continue
    const marks = aims.flatMap(aim => (aim?.name === one.name && typeof aim.value === 'number' && !aim.best && aim.op !== '!=' && aim.value >= one.low && aim.value <= one.high
      ? [{ at: aim.value, says: sayAim(input, aim), asks: aim.op === '=' ? undefined : (aim.op[0] as '>' | '<') }] : []))
    marks.sort((a, b) => a.at - b.at)
    one.marks = marks.length === 2 ? [{ ...marks[0]!, side: 'under' }, { ...marks[1]!, side: 'over' }] : marks
  }
  cache.set(input, all)
  return all
}

/** How far along its scale a number is, 0 to 1. */
export const partOf = ({ low, high }: Pick<Drawn, 'low' | 'high'>, value: number) => (value - low) / (high - low || 1)

/** The goal sets two of the results against each other, so how level they stand is what to look at. */
export const isLevelling = (input: ChangeAndSeeInput, all: readonly Drawn[]) =>
  aimsOf(input).includes(null) && all.filter(one => one.look === 'column' || one.look === 'coins' || one.look === 'glass').length > 1
