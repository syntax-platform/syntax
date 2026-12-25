// The words after a program: what it does, with the program and what it printed still there to look at.
import { z } from 'zod'
import type { KindDeclaration } from '../kinds.js'

export const explainProgramInput = z
  .strictObject({
    language: z.literal('python'),
    code: z.string().min(1).max(500, 'Keep the program under 500 characters.').describe('The whole program the learner has just finished. It prints something.'),
    parts: z.array(z.strictObject({
      say: z.string().trim().min(1).max(220).describe('One idea, in one or two short sentences.'),
      on: z.string().min(1).describe('The code it speaks of, exactly as it stands in the program. Its line is lit.'),
    })).min(1).max(4),
  })
  .superRefine((q, ctx) => q.parts.forEach(({ on }, i) => {
    if (!q.code.includes(on)) ctx.addIssue({ code: 'custom', path: ['parts', i, 'on'], message: `"${on}" is not in the program.` })
  }))

export type ExplainProgramInput = z.infer<typeof explainProgramInput>

/** The line a part speaks of, counted from 1. */
export const lineOfPart = (code: string, on: string): number => code.slice(0, code.indexOf(on)).split('\n').length

export const explainProgramKind: KindDeclaration<ExplainProgramInput> = {
  kind: 'explain-program',
  name: 'Explain a Program',
  does: null,
  purpose: 'The learner reads what a program they have just run did, with the program and its screen beside the words.',
  task: 'Read what it did',
  input: explainProgramInput,
  example: {
    language: 'python',
    code: 'height = 0\nfor turn in range(10):\n    height = height + 5\n    print(height)',
    parts: [
      { say: 'A **`for` loop** runs the lines under it once for each number that `range(10)` hands out.', on: 'range(10)' },
      { say: 'Before each run, the next number goes into `turn`. The first is 0, so the tenth is 9.', on: 'turn' },
      { say: "Each run starts from the `height` the last one left. That's why it climbs by 5 every time.", on: 'height = height + 5' },
    ],
  },
  advice: ['Say one idea in each part, by the names that stand in the program.', 'Leave out what the learner has just shown they know.'],
}
