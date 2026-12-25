import { z } from 'zod'
import { sayNumber } from '../said-number.js'
import type { Said } from '../kinds.js'
import { sumIn, sumInWords, type Walk } from './sum-line.js'

/** So many places still stand apart on a phone. */
const MOST = 40

export const NumberLine = z.strictObject({
  type: z.literal('number-line'),
  low: z.number().describe('The number at the left end.'),
  high: z.number().describe('The number at the right end.'),
  step: z.number().positive().default(1).describe('From one place on the line to the next. 1 where it is left out.'),
  marks: z.array(z.strictObject({
    at: z.number(),
    name: z.string().trim().min(1).max(12, 'A name on the line is at most 12 characters.'),
  })).max(4, 'At most 4 places have a name.').default([]).describe('Places with a name of their own, such as Dawn at -3.'),
  hop: z.strictObject({ from: z.number(), to: z.number() }).optional()
    .describe('The hop that is asked for. The answer is how long it is, and what the learner answers is drawn from the same place.'),
  spot: z.strictObject({ at: z.number(), shown: z.boolean().default(true) }).optional()
    .describe('The place that is asked for, when the answer is a place and not a length. "shown": false leaves it out of the picture until it is found.'),
  sum: z.number().optional().describe('What a sum that the learner builds must come to. Its numbers are laid end to end from 0.'),
  numbers: z.array(z.number()).max(MOST + 1).optional().describe('The only numbers written under the line, such as 0 and 5. Left out, as many are written as there is room for.'),
}).refine(line => line.high > line.low && (line.high - line.low) / line.step <= MOST, `The line goes from "low" up to "high" in at most ${MOST} steps.`)
  .describe('A number line. With "hop" the learner sees where their own answer lands.')
export type NumberLine = z.infer<typeof NumberLine>

/** An answer as lengths on the line, from where the question starts, or null where the line asks for no length. */
export function walkOn({ hop, sum }: NumberLine, said: Said): Walk | null {
  if (sum !== undefined) return sumIn(said)
  if (!hop || typeof said !== 'number') return null
  const end = Number((hop.from + Math.sign(hop.to - hop.from) * said).toPrecision(12))
  return { pieces: [{ from: hop.from, to: end }], end }
}

/** Where an answer lands on the line, or null where the line has nothing to draw it with. */
export function lands(line: NumberLine, said: Said): number | null {
  return walkOn(line, said)?.end ?? (line.spot && typeof said === 'number' ? said : null)
}

const nameAt = ({ marks }: NumberLine, at: number) => marks.find(mark => mark.at === at)?.name ?? sayNumber(at)

export function lineInWords(line: NumberLine): string {
  const { low, high, marks, hop, spot, sum } = line
  return [
    `Number line from ${sayNumber(low)} to ${sayNumber(high)}.`,
    ...marks.map(({ at, name }) => `${name} is at ${sayNumber(at)}.`),
    ...(hop ? [`A hop goes from ${nameAt(line, hop.from)} to ${nameAt(line, hop.to)}.`] : []),
    ...(sum === undefined ? [] : [`The sum has to come to ${sayNumber(sum)}.`]),
    ...(spot?.shown ? ['One place on it is marked with a question mark.'] : []),
  ].join(' ')
}

/** What the picture shows once an answer is drawn into it, for a learner who hears it. */
export function landingInWords(line: NumberLine, said: Said): string {
  const at = lands(line, said)
  if (at === null) return ''
  if (line.sum !== undefined) return sumInWords(walkOn(line, said)!, line.sum)
  if (!line.hop) {
    const off = Number((at - line.spot!.at).toPrecision(12))
    const said = `${sayNumber(at)} is marked on the line`
    return off === 0 ? `${said}, where it was asked for.` : line.spot!.shown ? `${said}, ${sayNumber(Math.abs(off))} to the ${off < 0 ? 'left' : 'right'} of the question mark.` : `${said}.`
  }
  const { from, to } = line.hop
  const left = Number(((to - at) * Math.sign(to - from)).toPrecision(12))
  const end = nameAt(line, to)
  const where = left === 0 ? end : `${sayNumber(at)}, ${sayNumber(Math.abs(left))} ${left > 0 ? 'short of' : 'past'} ${end}`
  return `A hop of ${sayNumber(said as number)} from ${nameAt(line, from)} lands on ${where}.`
}

/** Why this line would show a learner something false, or null. For the maker of a course, never for the reader of one. */
export function lineTrouble(line: NumberLine, right: Said, others: readonly Said[] = []): string | null {
  const on = (at: number) => at >= line.low && at <= line.high && Math.abs((at - line.low) / line.step - Math.round((at - line.low) / line.step)) < 1e-6
  const off = [...line.marks.map(mark => mark.at), ...(line.hop ? [line.hop.from, line.hop.to] : []), ...(line.spot ? [line.spot.at] : []), ...(line.sum === undefined ? [] : [0, line.sum]), ...line.numbers ?? []].find(at => !on(at))
  if (off !== undefined) return `${sayNumber(off)} is not a place on this line from ${sayNumber(line.low)} to ${sayNumber(line.high)} in steps of ${sayNumber(line.step)}.`
  const { hop, spot, sum, numbers } = line
  if ([hop, spot, sum].filter(one => one !== undefined).length > 1) return 'This line asks for more than one of a hop, a place and a sum. A page asks one thing.'
  if (!hop && !spot && sum === undefined) return null
  if (sum === 0) return 'A sum that comes to 0 leaves nothing to see.'
  if (hop && hop.from === hop.to) return 'The hop starts where it ends.'
  const at = lands(line, right)
  if (at === null) return sum === undefined ? 'The line asks for a number, and the right answer is not one number.' : 'The line asks for a sum, and the right answer is not one that can be laid on it.'
  const end = hop ? hop.to : sum ?? spot!.at
  if (at !== end) return `${hop ? 'The hop ends' : spot ? 'The place asked for is' : 'The sum comes to'} ${sum === undefined ? 'on ' : ''}${sayNumber(end)}, and the right answer, ${typeof right === 'number' ? sayNumber(right) : right}, lands on ${sayNumber(at)}.`
  if (spot?.shown && (numbers?.includes(end) || line.marks.some(mark => mark.at === end))) return `The number that is asked for, ${sayNumber(end)}, is written at its place.`
  const lost = [right, ...others].flatMap(one => walkOn(line, one)?.pieces.map(piece => piece.to) ?? lands(line, one) ?? []).find(one => one < line.low || one > line.high)
  return lost === undefined ? null : `An answer lands on ${sayNumber(lost)}, off the end of the line.`
}
