// The marker. It reads two courses for the same request side by side and never learns who made either. What is known
// about judging with a model shaped it (docs/running/course-bench.md): it must point at faults before it gives a mark,
// each mark has examples of what it means, every pair is read both ways round, and a fault counts only when its quote
// is really in the course.
import { ask, type Tokens } from './ai.ts'
import { measure, type Counts } from './measure.ts'
import { asText, clean, type Plain } from './plain.ts'

/** Each part: what it asks, then what a 2, a 5 and an 8 look like. */
export const PARTS = {
  path: ['The way through the subject: where it starts, what comes next and why, one step at a time, with nothing the request needs left out or rushed.',
    '2: lessons are chapters of a textbook in any order. 5: a sensible order, but a lesson holds three ideas or repeats another. 8: each lesson needs exactly what the last one gave, and takes one step.'],
  found: ['Whether the learner finds each idea or is told it.',
    '2: "Evaporation is when a liquid becomes a gas", then "What is evaporation?". 5: two sentences of telling, then a new case to use them on. 8: the learner first predicts who gets colder, the wet swimmer or the dry one, sees that they were right or wrong, works out why, and only then meets the word.'],
  climb: ['The climb: each question asks a little more than the one before, and the last ones bend the idea.',
    '2: every question could stand in any place. 5: easy, then a bit less easy, and a last page that repeats. 8: the same situation with one thing changed each time, up to a question where the usual shortcut gives the wrong answer.'],
  doing: ['What the learner does with their head and hands.',
    '2: recognising the sentence just read. 5: picking the right one of three in a small new case. 8: building, moving, predicting, repairing or working something out, where guessing does not get you there.'],
  replies: ['What happens after an answer: a wrong one, and a right one.',
    '2: "Incorrect", and the rule again. 5: a hint that would fit any mistake, and a fair explanation after. 8: the reply knows which mistake was made and gives the next thought without the answer, and the explanation uses the numbers and things of this very question.'],
  wanted: ['Whether you would turn the page: real situations, a reason to care, a small surprise, a warm start, no filler.',
    '2: a worksheet. 5: pleasant, and you could stop at any page. 8: every page leaves something you want to know.'],
  names: ['The name of the course and of its lessons.',
    '2: "Introduction to X", "Lesson 3: Basics Part 2". 5: clear and dull. 8: short, plain, and it says what you will be able to do or makes you curious, and the names read well as a list.'],
} as const
export type Part = keyof typeof PARTS
/** `truth` and `words` are worked out here, from faults that were found and words that were counted. FACE: a cover or an icon would be one more line. */
export type Mark = Part | 'truth' | 'words'
export const MARKS: Mark[] = [...Object.keys(PARTS) as Part[], 'truth', 'words']

export const WRONG = {
  key: 'the answer marked right is wrong',
  refused: 'another answer is just as right and is not accepted',
  false: 'something said is not true',
  early: 'it needs a word, sign or idea that no earlier page gave and that cannot be worked out there',
  missing: 'what is needed to answer is not on the page',
} as const
/** How much each weighs. */
const WEIGHT: Record<keyof typeof WRONG, number> = { key: 2, false: 2, refused: 1, early: 1, missing: 1 }

export interface Fault { page: string; quote: string; why: string }
export interface Read { wrong: (Fault & { is: keyof typeof WRONG })[]; worst: Fault[]; marks: Record<Part, number> }
export interface Judged { marks: Record<Mark, number>; score: number; wrong: Read['wrong']; worst: Fault[]; dropped: number; counts: Counts }
export interface Reader { model: string; effort: string }

const fault = { page: { type: 'string' }, quote: { type: 'string' }, why: { type: 'string' } }
const object = (properties: Record<string, unknown>) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false })
const readShape = object({
  wrong: { type: 'array', items: object({ is: { enum: Object.keys(WRONG) }, ...fault }) },
  worst: { type: 'array', items: object(fault) },
  marks: object(Object.fromEntries(Object.keys(PARTS).map(part => [part, { type: 'number' }]))),
})
const SHAPE = object({ first: readShape, second: readShape })

export const question = (pair: [string, string], asked: string, learner: string) => `Two people each made a course for the same learner. The learner is ${learner}, and asked: "${asked}"
You are the strictest reader they have. Mark both.

How to read them: each numbered page is shown alone on a phone. "[On screen]" describes a figure or something to play with, in words, because you cannot see it: judge what it lets the learner do. "[Question, ...]" is answered, a wrong answer gets the reply shown, and "Afterwards" is shown after a right one. Where it says a reply could not be seen, neither praise nor blame. Both courses may be the first part of something longer. Being longer, wordier or more polished is worth nothing by itself.

First work through every question of each course as the learner, before you look at which answer is marked right. Then write down for each course:
- wrong: every real error, and only real ones (an empty list is a fine answer). "is" is one of: ${Object.entries(WRONG).map(([is, means]) => `"${is}" (${means})`).join(', ')}.
- worst: the three things that hurt the learner most, worst first.
In both, "page" is its number such as "2.3", "quote" is copied exactly from that page, 5 to 20 words, and "why" is one plain sentence.
- marks: 0 to 10 for each of these, halves allowed. 10 means no expert could name an improvement, and almost nothing earns it. Judge each part by itself: a course may be a 3 in one and an 8 in another. When the two differ, the marks must differ.
${Object.entries(PARTS).map(([part, [means, levels]]) => `  - ${part}: ${means} ${levels}`).join('\n')}

=== FIRST COURSE ===
${pair[0]}

=== SECOND COURSE ===
${pair[1]}

=== END ===
Answer with the marks of the first course under "first" and of the second under "second".`

const plain = (text: string) => clean(text).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
/** Is it really there? A model that points at something it made up is not believed. */
export const isIn = (quote: string, course: string) => plain(quote).length > 5 && plain(course).includes(plain(quote))

/** 10 up to 20 words a page, and a mark less for every 6 more. A page over 60 words costs half a mark, up to 3. */
export function wordsMark(course: Plain, counts: Counts): number {
  const long = course.lessons.flatMap(lesson => lesson.pages).filter(page => measure({ name: '', lessons: [{ name: '', pages: [page] }] })['most words on a page'] > 60).length
  return Math.max(0, Math.min(10, 10 - Math.max(0, counts['words on a page'] - 20) / 6 - Math.min(3, long / 2)))
}

/** 10 with nothing wrong, 0 when the errors weigh as much as half the questions. In 30 questions, one wrong answer key costs 1.3. */
export const truthMark = (wrong: Read['wrong'], questions: number) => Math.max(0, 10 - (20 * wrong.reduce((sum, one) => sum + WEIGHT[one.is], 0)) / Math.max(1, questions))

export function settle(course: Plain, read: Read): Judged {
  const text = asText(course)
  const counts = measure(course)
  const wrong = read.wrong.filter(one => isIn(one.quote, text))
  const worst = read.worst.filter(one => isIn(one.quote, text))
  const marks = {
    ...Object.fromEntries((Object.keys(PARTS) as Part[]).map(part => [part, Math.max(0, Math.min(10, read.marks[part]))])),
    truth: truthMark(wrong, counts.questions),
    words: wordsMark(course, counts),
  } as Record<Mark, number>
  return { marks, score: scoreOf(marks), wrong, worst, dropped: read.wrong.length + read.worst.length - wrong.length - worst.length, counts }
}

/** Names and word counts are the surface: they are put right in a minute, so they weigh half of what teaches. */
export const HALF: readonly Mark[] = ['names', 'words']
const weight = (mark: Mark) => (HALF.includes(mark) ? 0.5 : 1)
/** Out of 100. */
export const scoreOf = (marks: Record<Mark, number>) => (10 * MARKS.reduce((sum, mark) => sum + weight(mark) * marks[mark], 0)) / MARKS.reduce((sum, mark) => sum + weight(mark), 0)

/** One reading of a pair. `first` and `second` come back in the order they were given. */
export async function readPair(pair: [Plain, Plain], asked: string, learner: string, reader: Reader): Promise<{ read: [Judged, Judged]; dollars: number; tokens: Tokens; seconds: number }> {
  const { text, cost, tokens, seconds } = await ask({ prompt: question([asText(pair[0]), asText(pair[1])], asked, learner), ...reader, shape: SHAPE })
  const { first, second } = JSON.parse(text) as { first: Read; second: Read }
  return { read: [settle(pair[0], first), settle(pair[1], second)], dollars: cost, tokens, seconds }
}
