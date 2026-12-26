import { standsOn, type NumberLine } from '@syntax-platform/course'
import { plain } from '@syntax-platform/course/parts/core/text'

/** The narrowest a line is drawn, on a phone of 320, and what is kept free at each of its ends there. */
export const LEAST = 308
export const EDGE = 34
/** More of it where there is more room, so that a piece at the end leaves the arrow in sight. */
export const edgeOf = (wide: number) => Math.min(60, EDGE + Math.max(0, wide - LEAST) * 0.11)
/** Between two blocks on it. */
export const APART = 3
/** Between a block and the edge of the page. */
export const AIR = 4
/** Half of a bar across the line, and what is free beside it. */
export const BAR = 9

const THIN = /[ijlI.,'():;|! ]/, WIDE = /[mwMW%@]/
/** How wide words stand, in letters of the size they are written in. */
export const wideOf = (text: string) => [...text].reduce((sum, letter) => sum + (THIN.test(letter) ? 0.34 : WIDE.test(letter) ? 0.92 : 0.62), 0)

const LETTER = 18
export const blockOf = (text: string, letter = LETTER) => Math.max(24, Math.ceil(wideOf(text) * letter) + 4)

export interface Answered { low: number; high: number; places: number[]; /** What each block says. */ texts: string[] }

/** Where the answers of a question are places on the line above it: where each stands, and the stretch that shows them.
 *  Null where one has no place of its own, or where two could not stand side by side on the narrowest phone. */
export function answersOn(line: NumberLine, says: readonly (string | number)[], labels: readonly string[], asked: readonly number[]): Answered | null {
  if (line.upright) return null
  const places = says.map(one => standsOn(line, [one])?.stands[0]?.at)
  if (places.includes(undefined) || new Set(places).size !== places.length) return null
  const at = places as number[]
  const texts = labels.map(label => plain(label).replace(/(^|\s)-(?=\d)/g, '$1−'))
  const order = at.map((_, i) => i).sort((a, b) => at[a]! - at[b]!)
  const every = [...at, ...asked, ...line.marks.map(mark => mark.at)]
  let [low, high] = [Math.min(...every), Math.max(...every)]
  const fits = (from: number, to: number) => to > from && order.every((one, i) => {
    const next = order[i + 1], half = blockOf(texts[one]!) / 2
    const along = (value: number) => (value - from) / (to - from) * (LEAST - 2 * EDGE)
    return Math.min(along(at[one]!), along(to) - along(at[one]!)) + EDGE - AIR >= half
      && asked.every(value => value === at[one] || Math.abs(along(value) - along(at[one]!)) >= half + BAR)
      && (next === undefined || along(at[next]!) - along(at[one]!) >= half + blockOf(texts[next]!) / 2 + APART)
  })
  if (!fits(low, high)) [low, high] = [line.low, line.high]
  if (!fits(low, high)) return null
  // One step more at each end, where there is room for it.
  for (const [from, to] of [[low - line.step, high], [low, high + line.step]] as const) {
    const [one, other] = [Math.max(line.low, Math.min(low, from)), Math.min(line.high, Math.max(high, to))]
    if (fits(one, other)) [low, high] = [one, other]
  }
  return { low, high, places: at, texts }
}
