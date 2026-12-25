import { z } from 'zod'
import { sayNumber } from '../said-number.js'
import type { Said } from '../kinds.js'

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
}).refine(line => line.high > line.low && (line.high - line.low) / line.step <= MOST, `The line goes from "low" up to "high" in at most ${MOST} steps.`)
  .describe('A number line. With "hop" the learner sees where their own answer lands.')
export type NumberLine = z.infer<typeof NumberLine>

/** Where an answer lands on the line, or null where the line has nothing to draw it with. */
export function lands({ hop }: NumberLine, said: Said): number | null {
  if (!hop || typeof said !== 'number') return null
  return Number((hop.from + Math.sign(hop.to - hop.from) * said).toPrecision(12))
}

const nameAt = ({ marks }: NumberLine, at: number) => marks.find(mark => mark.at === at)?.name ?? sayNumber(at)

export function lineInWords(line: NumberLine): string {
  const { low, high, marks, hop } = line
  return [
    `Number line from ${sayNumber(low)} to ${sayNumber(high)}.`,
    ...marks.map(({ at, name }) => `${name} is at ${sayNumber(at)}.`),
    ...(hop ? [`A hop goes from ${nameAt(line, hop.from)} to ${nameAt(line, hop.to)}.`] : []),
  ].join(' ')
}

/** What the picture shows once an answer is drawn into it, for a learner who hears it. */
export function landingInWords(line: NumberLine, said: Said): string {
  const at = lands(line, said)
  if (at === null) return ''
  const { from, to } = line.hop!
  const left = Number(((to - at) * Math.sign(to - from)).toPrecision(12))
  const end = nameAt(line, to)
  const where = left === 0 ? end : `${sayNumber(at)}, ${sayNumber(Math.abs(left))} ${left > 0 ? 'short of' : 'past'} ${end}`
  return `A hop of ${sayNumber(said as number)} from ${nameAt(line, from)} lands on ${where}.`
}

/** Why this line would show a learner something false, or null. For the maker of a course, never for the reader of one. */
export function lineTrouble(line: NumberLine, right: Said, others: readonly Said[] = []): string | null {
  const on = (at: number) => at >= line.low && at <= line.high && Math.abs((at - line.low) / line.step - Math.round((at - line.low) / line.step)) < 1e-6
  const off = [...line.marks.map(mark => mark.at), ...(line.hop ? [line.hop.from, line.hop.to] : [])].find(at => !on(at))
  if (off !== undefined) return `${sayNumber(off)} is not a place on this line from ${sayNumber(line.low)} to ${sayNumber(line.high)} in steps of ${sayNumber(line.step)}.`
  if (!line.hop) return null
  if (line.hop.from === line.hop.to) return 'The hop starts where it ends.'
  const at = lands(line, right)
  if (at === null) return 'The hop asks how long it is, and the right answer is not one number.'
  if (at !== line.hop.to) return `The hop ends on ${sayNumber(line.hop.to)}, and the right answer, ${sayNumber(right as number)}, lands on ${sayNumber(at)}.`
  const lost = others.map(one => lands(line, one)).find(one => one !== null && (one < line.low || one > line.high))
  return lost === undefined ? null : `A wrong answer lands on ${sayNumber(lost!)}, off the end of the line.`
}
