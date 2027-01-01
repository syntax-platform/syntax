// What a person is asked before a new course is planned, and what each length of course is. The card in the chat, the
// message of an AI without a card (packages/mcp/src/first-questions.ts) and the check of a plan are all made from this.
import type { Problem } from './problems.js'

export const EXPERIENCES = ['new', 'some', 'well'] as const
export type Experience = (typeof EXPERIENCES)[number]
export const LENGTHS = ['short', 'medium', 'long', 'very-long', 'extreme'] as const
export type Length = (typeof LENGTHS)[number]

/** So long that the person is asked once more before they start. */
export const asksTwice = (length: Length | undefined): boolean => length === 'very-long' || length === 'extreme'

/** Where "just start" begins. */
export const USUAL_LENGTH: Length = 'medium'

/** `learner`: what a plan says of them. `level`: the starting point, where a course is not made for a school year. */
export const EXPERIENCE: Record<Experience, { name: string; said: string; learner: string; level: 'beginner' | 'intermediate' | 'advanced' }> = {
  new: { name: 'Not at All', said: 'not at all', learner: 'New to it.', level: 'beginner' },
  some: { name: 'A Little', said: 'a little', learner: 'Knows a little of it.', level: 'intermediate' },
  well: { name: 'Well', said: 'well', learner: 'Knows it well.', level: 'advanced' },
}

type Span = readonly [least: number, most: number]
/** A course of several parts is planned and written a part at a time. `minutes` is about what its learner needs, at four
 *  minutes a lesson. */
export const LENGTH: Record<Length, { name: string; minutes: number; parts: number; lessons: Span }> = {
  short: { name: 'Short', minutes: 5, parts: 1, lessons: [1, 2] },
  medium: { name: 'Medium', minutes: 15, parts: 1, lessons: [3, 5] },
  long: { name: 'Long', minutes: 30, parts: 2, lessons: [3, 4] },
  'very-long': { name: 'XL', minutes: 45, parts: 3, lessons: [3, 4] },
  extreme: { name: 'Extreme', minutes: 60, parts: 4, lessons: [4, 5] },
}

export const QUESTIONS = {
  experience: (topic: string) => `How well do you know ${topic}?`,
  length: 'How long should it be?',
  sure: 'Are you sure?',
  notAdvised: 'not recommended',
  /** Between stars is in italics. */
  experimental: 'XL and Extreme are experimental, take a long time, and often will not finish on *non-paid* accounts. Use at your own discretion.',
} as const
export type Question = 'experience' | 'length'

/** What the card in the chat is given. A question whose answer the person already gave is not in `asks`. */
export interface FirstQuestions { topic: string; asks: Question[]; experience?: Experience; length?: Length }

/** What the person says in the chat when they press Start in the card. */
export function answerSaid({ experience, length, topic }: { experience?: Experience; length: Length; topic: string }): string {
  return [
    !experience ? 'Just start.' : experience === 'new' ? `I am new to ${topic}.` : `I know ${topic} ${EXPERIENCE[experience].said}.`,
    `${LENGTH[length].name}, about ${LENGTH[length].minutes} minutes.`,
    ...(asksTwice(length) ? ['I am sure.'] : []),
  ].join(' ')
}

const span = ([least, most]: Span) => `${least} ${most - least > 1 ? 'to' : 'or'} ${most}`
export const partsOf = (n: number) => `${n} part${n === 1 ? '' : 's'}`

/** "3 to 5 lessons", for one part of the course. */
export const lessonsInPart = (length: Length) => `${span(LENGTH[length].lessons)} lessons`

/** What is wrong with the size of a plan, and exactly what to change. `isLater`: one part of a course that has begun. */
export function lengthProblems(length: Length, lessons: number, units: readonly string[] = [], isLater = false): Problem[] {
  const { name, parts: all, lessons: [least, most] } = LENGTH[length]
  const found: Problem[] = []
  const more = all - 1
  const add = (at: string, message: string, fix: string) => void found.push({ at, code: 'plan-length', message, fix })
  const about = `${name} is ${partsOf(all)}${all > 1 ? ', each' : ''} of ${lessonsInPart(length)}`
  if (lessons > most) {
    const extra = lessons - most
    add('lessons', `This part has ${lessons} lessons. ${about}.`, `Take out ${extra}: ${more && !isLater ? 'move what they teach into the parts named in "units"' : 'keep the ones the goal needs, and name the rest in "later"'}.`)
  }
  if (lessons < least) add('lessons', `This part has ${lessons} lesson${lessons === 1 ? '' : 's'}. ${about}.`, `Add ${least - lessons}, each with an idea or a kind of practice the others do not have. Do not cut one lesson in two.`)
  if (!isLater && units.length !== more) {
    add('units', `"units" names ${partsOf(units.length)}. ${about}, and "lessons" is the first of them.`, more ? `Name exactly ${more} in "units", in teaching order.` : 'Leave "units" out. What goes further is for "later".')
  }
  return found
}
