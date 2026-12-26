import { sayNumber, standsOn, type NumberLine } from '@syntax-platform/course'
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

const THIN = /[ijlI.,'():;|! ]/, WIDE = /[mwMW%@]/
/** How wide words stand, in letters of the size they are written in. */
export const wideOf = (text: string) => [...text].reduce((sum, letter) => sum + (THIN.test(letter) ? 0.34 : WIDE.test(letter) ? 0.92 : 0.62), 0)

const LETTER = 18
export const blockOf = (text: string, letter = LETTER) => Math.max(24, Math.ceil(wideOf(text) * letter) + 4)

/** The numbers of the strip, one to a cell, and where each answer is. */
export interface Answered { low: number; high: number; step: number; places: number[] }

/** How many cells a strip has on a phone at most, how many it is given where the line has them, and the least a number in it
 *  is written. */
const MOST = 12, GIVEN = 9, SMALL = 14

/** Where the answers of a question are numbers of the line above it: the stretch of whole numbers that shows them, a cell of
 *  one size to each. Null where one is no whole number, where the line has names, or where there are more than a phone holds. */
export function answersOn(line: NumberLine, says: readonly (string | number)[], labels: readonly string[], asked: readonly number[]): Answered | null {
  const { step, marks } = line
  if (line.upright || line.numbers || !Number.isInteger(step) || marks.some(({ name }) => name)) return null
  const places = says.map(one => standsOn(line, [one])?.stands[0]?.at)
  if (places.includes(undefined) || new Set(places).size !== places.length) return null
  const at = places as number[], every = [...at, ...asked, ...marks.map(mark => mark.at)]
  if (at.some((one, i) => plain(labels[i]!).trim().replace('-', '−') !== sayNumber(one)) || every.some(one => !Number.isInteger((one - line.low) / step))) return null
  let [low, high] = [Math.min(...every), Math.max(...every)]
  const count = () => (high - low) / step + 1
  while (count() < GIVEN && (low > line.low || high < line.high)) {
    if (high < line.high) high += step
    if (low > line.low && count() < GIVEN) low -= step
  }
  const cell = (LEAST + 32 - 10 - 3 * (count() - 1)) / count()
  const widest = Math.max(...[low, high].map(one => wideOf(sayNumber(one))))
  return count() <= MOST && widest * SMALL + 4 <= cell ? { low, high, step, places: at } : null
}
