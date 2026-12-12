// Choose every right answer. The learner is told "Choose all that apply".
import { z } from 'zod'
import type { KindDeclaration } from '../kinds.js'

const Label = z.string().trim().min(1, 'A choice needs a label.').max(60, 'A label is at most 60 characters.')
const ChoiceId = z.string().trim().min(1, 'Give this choice an id.')

function listed(parts: readonly string[]): string {
  if (parts.length <= 1) return parts[0] ?? ''
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`
  return `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}`
}

export const chooseManyInput = z
  .object({
    prompt: z.string().min(1, 'The question cannot be empty.').max(400),
    choices: z
      .array(z.object({ id: ChoiceId, label: Label }).strict())
      .min(3, 'Give at least 3 choices.')
      .max(6, 'Give at most 6 choices.'),
    answers: z.array(z.string().min(1)).min(1, 'Name at least one right choice in "answers".'),
    why: z.string().max(400).optional(),
  })
  .strict()
  .superRefine((input, ctx) => {
    const ids = input.choices.map(choice => choice.id)
    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({ code: 'custom', path: ['choices'], message: 'Two choices share an id. Give each choice its own id.' })
    }
    const seen = new Set<string>()
    input.answers.forEach((answer, index) => {
      if (!ids.includes(answer)) {
        ctx.addIssue({
          code: 'custom',
          path: ['answers', index],
          message: `"answers" names "${answer}", which is not a choice. Use one of: ${ids.join(', ')}.`,
        })
      }
      if (seen.has(answer)) {
        ctx.addIssue({ code: 'custom', path: ['answers', index], message: `The choice "${answer}" is listed twice in "answers". List each right choice once.` })
      }
      seen.add(answer)
    })
    if (input.answers.length >= input.choices.length) {
      ctx.addIssue({
        code: 'custom',
        path: ['answers'],
        message: 'Leave at least one choice out of "answers". The learner is told to choose all that apply, so one choice is not right.',
      })
    }
  })

export type ChooseManyInput = z.infer<typeof chooseManyInput>

/** Right when the set of ids is exactly the choices named in "answers". */
export function judge(input: ChooseManyInput, answer: ReadonlySet<string>): { right: boolean; rightAnswer: string } {
  const expected = new Set(input.answers)
  const right = answer.size === expected.size && [...expected].every(id => answer.has(id))
  const labels = input.choices.filter(choice => expected.has(choice.id)).map(choice => choice.label)
  return { right, rightAnswer: listed(labels) }
}

export const chooseManyKind: KindDeclaration<ChooseManyInput> = {
  kind: 'choose-many',
  purpose: 'The learner selects every right choice. They are told "Choose all that apply".',
  task: 'Choose all that apply',
  warnWithoutWhy: true,
  input: chooseManyInput,
  example: {
    prompt: 'Which of these numbers are even?',
    choices: [
      { id: 'two', label: '2' },
      { id: 'three', label: '3' },
      { id: 'four', label: '4' },
    ],
    answers: ['two', 'four'],
    why: '2 and 4 can be split into twos. 3 cannot.',
  },
  advice: [
    'The learner is told "Choose all that apply".',
    'Mark every right choice in "answers", and leave at least one choice out.',
    'Every choice should be a real candidate, not a joke.',
    'Say why in "why"; the learner sees it after answering.',
  ],
}
