// A small program with one to four holes. Check runs the learner's own program, the wrong one too, and they watch what
// it does. So the reply to an answer is the program itself, and the words only say what was seen.
import { z } from 'zod'
import type { KindDeclaration } from '../kinds.js'

const HOLE = /_{3,}/
const Piece = z.string().trim().min(1, 'An answer needs words.').max(24, 'An answer is at most 24 characters. Leave the rest of the line in "code".')

export const runCodeInput = z
  .strictObject({
    prompt: z.string().min(1, 'The question cannot be empty.').max(300).describe('What the program should do. One or two short sentences.'),
    language: z.literal('python'),
    code: z.string().min(1, 'Write the program, with ___ for each hole.').max(500, 'Keep the program under 500 characters.')
      .describe('The whole program, with ___ (three underscores) for each hole. It prints something.'),
    holes: z.array(z.strictObject({
      answer: Piece.describe('What belongs in this hole.'),
      others: z.array(z.strictObject({
        put: Piece.describe('A mistake a learner really makes here. The program still runs with it.'),
        say: z.string().trim().min(1).max(160).describe('What the program then does, in one short sentence.'),
      })).min(1).max(3),
    })).min(1).max(4).describe('The holes, in the order they stand in the program.'),
    why: z.string().max(300).optional().describe('Shown after a right answer: why this is right.'),
  })
  .superRefine((q, ctx) => {
    const holes = q.code.split(HOLE).length - 1
    if (holes !== q.holes.length) ctx.addIssue({ code: 'custom', path: ['code'], message: `The program has ${holes} ${holes === 1 ? 'hole' : 'holes'} (___) and "holes" has ${q.holes.length}.` })
    q.holes.forEach(({ answer, others }, i) => {
      if (new Set([answer, ...others.map(one => one.put)]).size !== others.length + 1) ctx.addIssue({ code: 'custom', path: ['holes', i], message: 'Two answers for this hole are the same.' })
    })
  })

export type RunCodeInput = z.infer<typeof runCodeInput>
/** What stands in each hole, or null for one that is still open. */
export type RunCodePut = (string | null)[]
/** `first` is the hole whose mistake is the first to be seen when the program runs, where more than one is wrong. */
export interface RunCodeAnswer { put: RunCodePut; first?: number }

/** The answers for one hole, in an order that says nothing about which is right. */
export const holeOptions = ({ answer, others }: RunCodeInput['holes'][number]): string[] =>
  [answer, ...others.map(one => one.put)].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))

/** The program cut at its holes: one more piece than there are holes. */
export const aroundHoles = (code: string): string[] => code.split(HOLE)

export const withHoles = (q: Pick<RunCodeInput, 'code'>, put: RunCodePut): string =>
  aroundHoles(q.code).map((piece, i) => piece + (put[i] ?? '')).join('')

const NOT_ASKED = 'That is not what was asked. Watch it run once more.'

export const runCodeKind: KindDeclaration<RunCodeInput, RunCodeAnswer> = {
  kind: 'run-code',
  name: 'Read a Program',
  purpose: 'The learner fills the holes in a small program, and watches their own program run line by line.',
  task: 'Fill the holes and run it',
  input: runCodeInput,
  question: {
    first: 'Fill Every Hole First',
    inParts: true,
    answer: z.strictObject({ put: z.array(z.string().nullable()), first: z.number().int().min(0).optional() }),
    begin: q => ({ put: q.holes.map(() => null) }),
    valid: (q, { put: all }) => all.length === q.holes.length && all.every((put, i) => put === null || holeOptions(q.holes[i]!).includes(put)),
    canCheck: (_, a) => a.put.every(put => put !== null),
    judge(q, a) {
      const missed = q.holes.flatMap((hole, i) => (a.put[i] === hole.answer ? [] : [i]))
      if (!missed.length) return { outcome: 'right' }
      const wrong = missed.includes(a.first ?? -1) ? a.first! : missed[0]!
      return { outcome: 'wrong', note: q.holes[wrong]!.others.find(one => one.put === a.put[wrong])?.say ?? NOT_ASKED }
    },
    retry: (q, a) => ({ put: a.put.map((put, i) => (put === q.holes[i]!.answer ? put : null)) }),
    reveal: q => ({ put: q.holes.map(hole => hole.answer) }),
    rightWords: q => q.holes.map(hole => `\`${hole.answer}\``).join(', '),
    why: q => q.why ?? '',
    everyNote: q => [NOT_ASKED, ...q.holes.flatMap(hole => hole.others.map(one => one.say))],
  },
  example: {
    prompt: 'The part under `for` runs again and again.\nHow many times must it run to reach 50?',
    language: 'python',
    code: 'height = 0\nfor turn in range(___):\n    height = height + 5\n    print(height)',
    holes: [{
      answer: '10',
      others: [
        { put: '9', say: 'It ran 9 times and stopped at 45. Run 10 never came.' },
        { put: '11', say: 'It ran 11 times and went on to 55. Run 11 was one too many.' },
      ],
    }],
    why: 'Each run adds 5, and ten fives are 50.',
  },
  advice: [
    'Offer numbers one apart for how many times it runs, so that only counting the runs tells which is right.',
    'Make every wrong answer a program that runs and visibly does something else.',
    'Say "runs" or "times" for how often a loop ran. The name of the loop counts from 0, so its value is another number.',
    'Print inside the loop, so that every run leaves something on the screen.',
  ],
}
