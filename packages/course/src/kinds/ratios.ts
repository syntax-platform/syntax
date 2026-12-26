// The live maths under a graph: one length over another and what they make, "sin 30° = 4.5/9 = 0.5", worked out again for every place the learner drags to.
import { z } from 'zod'

const Formula = z.string().trim().min(1).max(120)
const Colour = z.enum(['blue', 'teal', 'orange', 'violet', 'gray']).optional()
const Part = z
  .object({
    value: Formula.describe('A formula of the points, or a number: "P.y", "4".'),
    name: z.string().trim().min(1).max(14).optional().describe('What it is, in a word: "opposite". Shown beside the number where the ratio has a label, and always read aloud.'),
    color: Colour.describe('The colour of the line it measures. Pointing at the number lights that line.'),
    equals: z.number().finite().optional().describe('The number the learner is asked for. It turns green there.'),
  })
  .strict()

export const Ratio = z
  .object({
    label: z.string().trim().min(1).max(12).optional().describe('What the ratio is called: "sin 30°".'),
    color: Colour.describe('The colour of the label, such as that of its angle.'),
    over: Part,
    under: Part,
    equals: z.number().finite().optional().describe('The result the learner is asked for. It turns green there.'),
  })
  .strict()
export type Ratio = z.infer<typeof Ratio>

export interface NumberNow { text: string; name?: string; color?: Ratio['color']; met: boolean }
export interface RatioNow { label?: string; color?: Ratio['color']; over: NumberNow; under: NumberNow; sign: '=' | '≈'; result: NumberNow; value: number; words: string }

/** Every formula a ratio works out, and where it stands. */
export const formulasOf = ({ over, under }: Ratio): [formula: string, at: 'over' | 'under'][] => [[over.value, 'over'], [under.value, 'under']]

const NEAR = 1e-6
const short = (value: number) => (Number.isFinite(value) ? String(Math.round(value * 100) / 100 || 0).replace('-', '\u2212') : '?')
const met = (value: number, equals: number | undefined) => equals !== undefined && Math.abs(value - equals) < NEAR

/** What a ratio says now. A result that had to be rounded is never said to be equal. */
export function ratioNow({ label, color, over, under, equals }: Ratio, work: (formula: string) => number): RatioNow {
  const [top, bottom] = [work(over.value), work(under.value)]
  const value = top / bottom
  const part = (from: Ratio['over'], amount: number): NumberNow => ({ text: short(amount), ...(from.name ? { name: from.name } : {}), ...(from.color ? { color: from.color } : {}), met: met(amount, from.equals) })
  const sign = !Number.isFinite(value) || Math.abs(value * 100 - Math.round(value * 100)) < NEAR * 100 ? '=' : '≈'
  const now = { over: part(over, top), under: part(under, bottom), result: { text: short(value), met: met(value, equals) } }
  const said = (one: NumberNow) => [one.name, one.text].filter(Boolean).join(' ')
  return { ...(label ? { label } : {}), ...(color ? { color } : {}), ...now, sign, value, words: `${label ? `${label} ${sign} ` : ''}${said(now.over)} over ${said(now.under)} ${label || sign === '=' ? '=' : sign} ${now.result.text}` }
}
