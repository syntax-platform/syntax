// A small program, asked about in one of two ways. Without a hole the learner works out what it prints and types it, and
// it runs once they are right. With one to four holes they finish it, and Check runs what they made, the wrong one too, so
// the reply to an answer is the program itself.
import { z } from 'zod'
import type { LessonType } from '../lesson-types.js'
import type { Verdict } from '../parts/core/contract.js'
import { shortHash } from '../parts/core/signature.js'
import { advice } from '../problems.js'

const HOLE = /_{3,}/
const Piece = z.string().trim().min(1, 'An answer needs words.').max(24, 'An answer is at most 24 characters. Leave the rest of the line in "code".')
/** The longest line that is asked for. */
export const MOST_PRINTED = 24

export const runCodeFixes = {
  'program-does-not-run': 'Change the program, or that answer, so that it runs to its end.',
  'mistake-does-the-same': 'Take a mistake that shows something else, or change the program so that this one does.',
  'reply-prints-wrong': 'Say what the program really prints with that answer, and why: the reply is read by someone who just saw it run.',
  'program-prints-more': `Let it print one line of at most ${MOST_PRINTED} characters: what it all comes to.`,
  'program-asks': 'Give the value in the first line of the program, and name another one in the question if you like.',
  'mistake-is-right': 'Leave this mistake out, or put right what it types.',
  'mistakes-with-holes': 'With a ___ in the program, write what each wrong answer does in "holes". Leave "mistakes" out.',
  'program-not-run': 'Run `syntax-course work <file>`. Never write "worked" by hand.',
}

const shape = {
  prompt: z.string().min(1, 'The question cannot be empty.').max(300).describe('What does it print? With holes: what the program should do.'),
  language: z.literal('python'),
  code: z.string().min(1, 'Write the program.').max(500, 'Keep the program under 500 characters.')
    .describe('The whole program. It prints one short line, which the learner types. Or ___ for each hole they fill.'),
  mistakes: z.array(z.strictObject({
    entry: z.string().trim().min(1).max(40).describe('A wrong answer a learner really types.'),
    say: z.string().trim().min(1).max(160).describe('The line they missed or misread, in one short sentence.'),
  })).max(4).default([]).describe('Only without a hole.'),
  holes: z.array(z.strictObject({
    answer: Piece.describe('What belongs in this hole.'),
    others: z.array(z.strictObject({
      put: Piece.describe('A mistake a learner really makes. The program still runs with it.'),
      say: z.string().trim().min(1).max(160).describe('What the program then does, in one short sentence.'),
    })).min(1).max(3),
  })).max(4).default([]).describe('In the order they stand in the program.'),
  why: z.string().max(400).optional().describe('Shown after a right answer: why this is right.'),
}
type Written = z.infer<z.ZodObject<typeof shape>>
/** What a program printed when it was run, and the mark of the program that printed it. */
export type RunCodeInput = Written & { worked?: { prints: string; ran: string } }

const holds = (q: Written, ctx: z.core.$RefinementCtx) => {
  const holes = q.code.split(HOLE).length - 1
  if (holes !== q.holes.length) ctx.addIssue({ code: 'custom', path: ['code'], message: `The program has ${holes} ${holes === 1 ? 'hole' : 'holes'} (___) and "holes" has ${q.holes.length}.` })
  if (q.holes.length && q.mistakes.length) ctx.addIssue({ code: 'custom', params: advice(runCodeFixes, 'mistakes-with-holes'), path: ['mistakes'], message: 'This program has a hole, so nothing is typed.' })
  q.holes.forEach(({ answer, others }, i) => {
    if (new Set([answer, ...others.map(one => one.put)]).size !== others.length + 1) ctx.addIssue({ code: 'custom', path: ['holes', i], message: 'Two answers for this hole are the same.' })
  })
}

/** What the author writes. "worked" is not theirs. */
export const writtenRunCode = z.strictObject(shape).superRefine(holds)
export const programMark = (code: string): string => shortHash(code)

export const runCodeInput: z.ZodType<RunCodeInput> = z
  .strictObject({ ...shape, worked: z.strictObject({ prints: z.string().min(1), ran: z.string() }).optional() })
  .superRefine((q, ctx) => {
    holds(q, ctx)
    if (!HOLE.test(q.code) && q.worked?.ran !== programMark(q.code)) ctx.addIssue({ code: 'custom', params: advice(runCodeFixes, 'program-not-run'), path: ['worked'], message: 'This program has not been run as it stands, so what it prints is not known.' })
  })

/** What stands in each hole, or null for one that is still open. */
export type RunCodePut = (string | null)[]
/** `first` is the hole whose mistake is the first to be seen when the program runs, where more than one is wrong.
 *  `typed` is what the learner says it prints, and `missed` what they said before and was wrong. */
export interface RunCodeAnswer { put: RunCodePut; first?: number; typed?: string; missed?: string }

const asTyped = (text: string) => text.trim().replace(/\s+/g, ' ').replace(/[\u2212\u2013]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').toLowerCase()
const QUOTED = /^(["'])(.*)\1$/
const NUMBER = /^-?(?:\d+\.?\d*|\.\d+)$/
export const isNumber = (text: string) => NUMBER.test(asTyped(text))
/** The same line on the screen. A capital or a second space is not what is asked. */
export const printsTheSame = (typed: string, prints: string) => asTyped(typed) === asTyped(prints)

/** The answers for one hole, in an order that says nothing about which is right. */
export const holeOptions = ({ answer, others }: RunCodeInput['holes'][number]): string[] =>
  [answer, ...others.map(one => one.put)].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))

/** The program cut at its holes: one more piece than there are holes. */
export const aroundHoles = (code: string): string[] => code.split(HOLE)

export const withHoles = (q: Pick<RunCodeInput, 'code'>, put: RunCodePut): string =>
  aroundHoles(q.code).map((piece, i) => piece + (put[i] ?? '')).join('')

const NOT_ASKED = 'That is not what was asked. Watch it run once more.'
const NOT_PRINTED = 'Go through it one line at a time, and write down what each name holds.'
const NOT_CHANGED = 'You checked this one just now. Change it, then check it again.'
const QUOTES_OFF = 'The words are right. `print` leaves the quotes off the screen, so type it without them.'
const WITH_POINT = 'The number is right. Python prints this one with a decimal point.'
const AS_PRINTED = 'The number is right. Python prints it without the extra zero.'

/** What is said to a typed answer. One that is right but written another way is not a miss. */
function judgeTyped(q: RunCodeInput, typed: string): Verdict {
  const { prints } = q.worked!
  if (printsTheSame(typed, prints)) return { outcome: 'right' }
  const quoted = QUOTED.exec(asTyped(typed))
  if (quoted && printsTheSame(quoted[2]!, prints)) return { outcome: 'undecided', note: QUOTES_OFF }
  if (isNumber(typed) && isNumber(prints) && Number(asTyped(typed)) === Number(prints)) return { outcome: 'undecided', note: prints.includes('.') && !typed.includes('.') ? WITH_POINT : AS_PRINTED }
  return { outcome: 'wrong', note: q.mistakes.find(({ entry }) => printsTheSame(entry, typed))?.say ?? NOT_PRINTED }
}

const EXAMPLE = {
  prompt: 'A parcel comes to $18. What does this program print?',
  language: 'python' as const,
  code: 'total = 18\nif total > 20:\n    delivery = 0\nelse:\n    delivery = 4\nprint(total + delivery)',
  mistakes: [
    { entry: '18', say: 'You left delivery out. Which of the two lines sets it when total is 18?' },
    { entry: '4', say: 'That is only the delivery. Look at what the last line adds together.' },
  ],
  why: '18 is not over 20, so the `else` part runs and delivery is 4. Then 18 + 4 is 22.',
}

export const runCodeType: LessonType<RunCodeInput, RunCodeAnswer> = {
  kind: 'run-code',
  name: 'Read a Program',
  purpose: 'The learner works out what a small program prints and types it, then watches it run with each value beside its line. Or they fill the holes in it, and watch their own program run.',
  task: 'Work out what it prints',
  input: runCodeInput,
  authoring: { input: writtenRunCode, example: EXAMPLE },
  question: {
    first: 'Finish Your Answer First',
    inParts: true,
    answer: z.strictObject({ put: z.array(z.string().nullable()), first: z.number().int().min(0).optional(), typed: z.string().max(60).optional(), missed: z.string().max(60).optional() }),
    begin: q => ({ put: q.holes.map(() => null) }),
    valid: (q, { put: all }) => all.length === q.holes.length && all.every((put, i) => put === null || holeOptions(q.holes[i]!).includes(put)),
    canCheck: (q, a) => (q.holes.length ? a.put.every(put => put !== null) : !!a.typed?.trim()),
    judge(q, a) {
      if (!q.holes.length) return !a.typed?.trim() ? null : a.typed === a.missed ? { outcome: 'undecided', note: NOT_CHANGED } : judgeTyped(q, a.typed)
      const missed = q.holes.flatMap((hole, i) => (a.put[i] === hole.answer ? [] : [i]))
      if (!missed.length) return { outcome: 'right' }
      const wrong = missed.includes(a.first ?? -1) ? a.first! : missed[0]!
      return { outcome: 'wrong', note: q.holes[wrong]!.others.find(one => one.put === a.put[wrong])?.say ?? NOT_ASKED }
    },
    retry: (q, a) => (q.holes.length ? { put: a.put.map((put, i) => (put === q.holes[i]!.answer ? put : null)) } : { put: [], typed: a.typed, missed: a.typed }),
    reveal: q => (q.holes.length ? { put: q.holes.map(hole => hole.answer) } : { put: [], typed: q.worked!.prints }),
    rightWords: q => (q.holes.length ? q.holes.map(hole => `\`${hole.answer}\``).join(', ') : `\`${q.worked!.prints}\``),
    why: q => q.why ?? '',
    everyNote: q => (q.holes.length ? [NOT_ASKED, ...q.holes.flatMap(hole => hole.others.map(one => one.say))] : [NOT_PRINTED, QUOTES_OFF, ...q.mistakes.map(({ say }) => say)]),
  },
  example: { ...EXAMPLE, holes: [], worked: { prints: '22', ran: programMark(EXAMPLE.code) } },
  advice: [
    'Ask what it prints first. A hole is for afterwards, when they have seen how it works.',
    'Let the program print once, at its end, so that they have to follow every line to know it.',
    'Choose values that take the less obvious way through: a total just under the limit, a loop that stops one run early.',
    'In "mistakes", give what comes out when one line is missed or misread, and name that line.',
    'With a hole, every wrong answer is a program that runs and visibly does something else. Print inside the loop, so that every run leaves something on the screen.',
    'Say "runs" or "times" for how often a loop ran. The name of the loop counts from 0, so its value is another number.',
  ],
}
