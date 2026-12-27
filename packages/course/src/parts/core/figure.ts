// A figure that sits above a control. Today two simple ones exist, both drawn by our own code. The
// slot is the point: when the graph and the other lesson types that only show are rebuilt, they go here.
import { z } from 'zod'
import { checkNotes, CodeLanguage, CodeNotes } from './code.js'

const Bars = z.strictObject({
  type: z.literal('bars'),
  title: z.string().min(1).max(80).describe('What the chart shows, in a few words. It is read out to a screen reader.'),
  unit: z.string().max(16).optional().describe('The unit of the values, such as "cups" or "km". Optional.'),
  bars: z
    .array(z.strictObject({
      label: z.string().min(1).max(12).describe('The name under the bar, 12 characters at most.'),
      value: z.number().min(0).describe('The height of the bar. Zero or more.'),
    }))
    .min(2, 'A bar chart needs at least 2 bars.')
    .max(8, 'A bar chart takes at most 8 bars.')
    .describe('The bars, left to right.'),
}).describe('A small bar chart.')

const Code = z.strictObject({
  type: z.literal('code'),
  // 1200 holds a whole small program (a Java class with its main and a loop, about 30 lines); longer is reading, not doing.
  code: z.string().min(1).max(1200).describe('The program text, with its line breaks. 1200 characters at most.'),
  language: CodeLanguage.optional().describe('The language, so the code is coloured. Optional.'),
  notes: CodeNotes.optional(),
}).superRefine((figure, ctx) => checkNotes(figure.code, figure.notes, ctx))
  .describe('A block of program code to read. Add "notes" to explain parts of it where they are.')

export const Figure = z.discriminatedUnion('type', [Bars, Code])
export type Figure = z.infer<typeof Figure>

/** The figure in words, for a screen reader. */
export function figureInWords(figure: Figure): string {
  if (figure.type === 'code') return 'Program code'
  const unit = figure.unit ? ` ${figure.unit}` : ''
  return `Bar chart: ${figure.title}. ${figure.bars.map(b => `${b.label} ${b.value}${unit}`).join(', ')}.`
}
