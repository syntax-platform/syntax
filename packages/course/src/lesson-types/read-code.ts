// Read a piece of code one note at a time. Each note opens in the code, under the part it explains.
import { z } from 'zod'
import type { LessonType } from '../lesson-types.js'
import { checkNotes, CodeLanguage, CodeNotes } from '../parts/core/code.js'

export const readCodeInput = z
  .strictObject({
    title: z.string().max(80).optional(),
    body: z.string().min(1).max(400, 'Keep the words above the code under 400 characters. The rest belongs in the notes.').optional()
      .describe('One or two sentences above the code: what this program is for.'),
    language: CodeLanguage,
    code: z.string().min(1, 'A read-code page needs code.').max(1600, 'Keep the code under 1600 characters; split it into two pages.')
      .describe('The whole program or the part to read, with its line breaks and indents.'),
    notes: CodeNotes.min(1, 'Give at least one note. Code with nothing to explain is a figure.'),
  })
  .superRefine((input, ctx) => checkNotes(input.code, input.notes, ctx))

export type ReadCodeInput = z.infer<typeof readCodeInput>

export const readCodeType: LessonType<ReadCodeInput> = {
  kind: 'read-code',
  name: 'Read Code',
  does: null,
  purpose: 'The learner reads code one note at a time. Each note opens inside the code, under the exact part it explains.',
  task: 'Step through the code',
  input: readCodeInput,
  example: {
    title: 'Adding Up a List',
    body: '`sum([2, 3, 4])` adds 2, 3 and 4 and prints 9.',
    language: 'javascript',
    code: 'function sum(numbers) {\n  let total = 0\n  for (const n of numbers) {\n    total += n\n  }\n  return total\n}\n\nconsole.log(sum([2, 3, 4]))',
    notes: [
      { on: 'let total = 0', say: 'This keeps the running total. It starts at 0 because nothing has been added yet.' },
      { on: 'const n of numbers', say: 'The loop hands you one number at a time and calls it `n`: first 2, then 3, then 4.' },
      { on: 'total += n', say: 'This adds `n` to what is already there, so the total goes 0, 2, 5, 9.', try: { put: 'total = n', see: 'Now each number replaces the total instead of joining it, so it prints 4, the last one.' } },
      { on: 'return total', say: 'The total is whole only once the loop has added every number, so this line comes after the loop closes.' },
    ],
  },
  advice: [
    'Point each note with "on": copy the piece of code it explains, exactly. Add "nth" if that piece appears more than once.',
    'Put notes in the order to read them, which is often the order the program runs, not top to bottom.',
    'One idea in each note. Say what the part is for, not what its symbols are called.',
    'Give one note a "try": a small change the learner can switch on to see what that part controls.',
    'Follow it with a page where the learner uses the code, such as write-code.',
  ],
}
