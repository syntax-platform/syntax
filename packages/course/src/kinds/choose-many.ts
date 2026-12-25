// Choose every right answer. The learner is told "Choose all that apply".
import { z } from 'zod'
import { advice } from '../problems.js'
import type { KindDeclaration } from '../kinds.js'
import { numberIn } from '../said-number.js'

export const chooseManyFixes = {
  'choose-many-duplicate-choice': 'Give each choice a unique id.',
  'choose-many-answer-not-an-option': 'Use only ids from choices in answers.',
  'choose-many-duplicate-answer': 'List each right choice once.',
  'choose-many-all-right': 'Leave at least one choice out of answers.',
}

const Label = z.string().trim().min(1, 'A choice needs a label.').max(400, 'A choice is at most 400 characters. A few words is best.')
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
      .array(z.object({ id: ChoiceId, label: Label, hint: z.string().min(1).max(200).optional() }).strict())
      .min(3, 'Give at least 3 choices.')
      .max(6, 'Give at most 6 choices.'),
    answers: z.array(z.string().min(1)).min(1, 'Name at least one right choice in "answers".'),
    why: z.string().max(400).optional(),
  })
  .strict()
  .superRefine((input, ctx) => {
    const ids = input.choices.map(choice => choice.id)
    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({ code: 'custom', params: advice(chooseManyFixes, 'choose-many-duplicate-choice'), path: ['choices'], message: 'Two choices share an id. Give each choice its own id.' })
    }
    const seen = new Set<string>()
    input.answers.forEach((answer, index) => {
      if (!ids.includes(answer)) {
        ctx.addIssue({
          code: 'custom', params: advice(chooseManyFixes, 'choose-many-answer-not-an-option'),
          path: ['answers', index],
          message: `"answers" names "${answer}", which is not a choice. Use one of: ${ids.join(', ')}.`,
        })
      }
      if (seen.has(answer)) {
        ctx.addIssue({ code: 'custom', params: advice(chooseManyFixes, 'choose-many-duplicate-answer'), path: ['answers', index], message: `The choice "${answer}" is listed twice in "answers". List each right choice once.` })
      }
      seen.add(answer)
    })
    if (input.answers.length >= input.choices.length) {
      ctx.addIssue({
        code: 'custom', params: advice(chooseManyFixes, 'choose-many-all-right'),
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

function whatIsWrong(wrong: ChooseManyInput['choices'], missing: number): string {
  return [
    wrong.length ? wrong.find(c => c.hint)?.hint || `${wrong.length} ${wrong.length === 1 ? 'choice is' : 'choices are'} not right.` : '',
    missing ? `${missing} right ${missing === 1 ? 'choice is' : 'choices are'} missing.` : '',
  ].filter(Boolean).join(' ')
}

const said = (choices: ChooseManyInput['choices']) => choices.map(({ label }) => numberIn(label) ?? label)

export const chooseManyKind: KindDeclaration<ChooseManyInput, string[]> = {
  kind: 'choose-many',
  name: 'Choose Many',
  does: 'Choose Several',
  purpose: 'The learner selects every right choice. They are told "Choose all that apply".',
  task: 'Choose all that apply',
  warnWithoutWhy: true,
  input: chooseManyInput,
  question: {
    first: 'Pick an Answer First',
    inParts: true,
    answer: z.array(z.string()),
    begin: () => [],
    valid: (q, a) => new Set(a).size === a.length && a.every(id => q.choices.some(c => c.id === id)),
    canCheck: (_, a) => a.length > 0,
    judge(q, a) {
      if (judge(q, new Set(a)).right) return { outcome: 'right' }
      const wrong = q.choices.filter(c => a.includes(c.id) && !q.answers.includes(c.id))
      return { outcome: 'wrong', note: whatIsWrong(wrong, q.answers.filter(id => !a.includes(id)).length) }
    },
    rightWords: q => judge(q, new Set(q.answers)).rightAnswer,
    rightAnswer: q => q.answers,
    says: (q, a) => said(q.choices.filter(choice => a.includes(choice.id))),
    missed: (q, a) => said(q.choices.filter(choice => a.includes(choice.id) && !q.answers.includes(choice.id))),
    why: q => q.why ?? '',
    everyNote(q) {
      const wrong = q.choices.filter(c => !q.answers.includes(c.id))
      // Something was picked, so either a right choice is there or a wrong one is.
      return [whatIsWrong([], q.answers.length - 1), ...wrong.map(c => whatIsWrong([c], q.answers.length)), whatIsWrong(wrong, q.answers.length)]
    },
  },
  example: {
    prompt: 'Which of these numbers are even?',
    choices: [
      { id: 'two', label: '2' },
      { id: 'three', label: '3', hint: 'Try to share 3 between two people. One is left over.' },
      { id: 'four', label: '4' },
    ],
    answers: ['two', 'four'],
    why: '2 and 4 can be split into twos. 3 cannot.',
  },
  advice: [
    'The learner is told "Choose all that apply".',
    'Mark every right choice in "answers", and leave at least one choice out.',
    'Every choice should be a real candidate, not a joke.',
    'Give each wrong choice a "hint" about the mistake behind it.',
    'Say why in "why"; the learner sees it after answering.',
  ],
}
