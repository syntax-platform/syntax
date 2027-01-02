// What a robot says, and when: one list of moments. An author may write a line for some of them (`when` in doc.ts), and for
// every other one there are the page's own words or Syntax's. What is seen and what is said are both in the sentence.
import { aloud, ownLine, pageAloud, saidOf, sayings, type AloudSentence } from './aloud.js'
import type { AuthoredMoment, PageDoc } from './doc.js'
import { sameWriting } from './extras.js'
import { repliesOf } from './lesson.js'
import type { LessonTypes } from './lesson-types.js'

export const MOMENTS = ['hello', 'opened', 'right', 'right-at-last', 'all-right', 'wrong', 'first-wrong', 'second-wrong', 'guessing', 'help', 'shown', 'finished'] as const
export type Moment = (typeof MOMENTS)[number]

/** Syntax's own words, short, and more than one where somebody hears them often. It makes up no question of its own. */
export const OWN_WORDS: Readonly<Record<Exclude<Moment, 'opened' | 'help'>, readonly string[]>> = {
  hello: ["Hello. Let's begin."],
  right: ["Yes, that's right.", 'Correct.', "That's it."],
  'right-at-last': ['Yes, you worked it out.', "That's it now."],
  'all-right': ["That's right, and you got every question on your first try."],
  wrong: ['Not yet.', 'Not quite.', "That isn't it."],
  'first-wrong': ["Not yet. That's fine, you can try again."],
  'second-wrong': ["Not yet. Take your time, there's no hurry."],
  guessing: ['Slow down for this one. Read the question again before you answer.'],
  shown: ["Here's the answer."],
  finished: ["That's the end of this lesson."],
}
/** Which line of the author's belongs to it. */
const AUTHORS: Partial<Record<Moment, AuthoredMoment>> = { hello: 'hello', right: 'right', 'right-at-last': 'right', 'all-right': 'right', wrong: 'wrong', 'first-wrong': 'wrong', 'second-wrong': 'wrong' }

/** A longer reply is read, and not listened to. */
const LONGEST_REPLY = 200
/** It says that the answer is wrong, and nothing else. */
const EMPTY = /^(?:sorry|oops)?(?:(?:that|this)(?:answer)?(?:is|s)?)?(?:incorrect|wrong|notright|notcorrect|notquite|notyet|notit)?(?:(?:please)?tryagain|readthequestiononcemore)?$/
/** The reply on the page, when it is worth saying. */
const worthSaying = (reply = '') => (reply.trim().length <= LONGEST_REPLY && !EMPTY.test(sameWriting(reply)) ? aloud(reply) : [])

/** What is said at a moment of this page: `reply` is what the page says to the answer, and `turn` counts up, so that the
 *  same words do not come twice in a row. After an answer a few words come first, then what there is to say about it, and
 *  then, for somebody who is stuck (`stuck`), the question of the author's that gets them going again. */
export function saidAt(moment: Moment, page: PageDoc, { reply, turn = 0, stuck }: { reply?: string; turn?: number; stuck?: boolean } = {}): AloudSentence[] {
  if (moment === 'opened') return pageAloud(page)
  const written = (wanted: AuthoredMoment) => (page.aloud ?? []).filter(({ when }) => when === wanted).flatMap(ownLine)
  if (moment === 'help') return written('help')
  const own = OWN_WORDS[moment], first = ownLine(own[turn % own.length]!)
  const kind = AUTHORS[moment], authors = kind ? written(kind) : []
  if (kind === 'hello') return authors.length ? authors : first
  // The reply to this very answer knows more than a line for any wrong one.
  const about = kind === 'wrong' ? [worthSaying(reply), authors].find(all => all.length) ?? [] : authors.length ? authors : kind || moment === 'shown' ? worthSaying(reply) : []
  const all = [...first, ...about, ...(stuck ? written('help') : [])]
  return all.map((one, n) => (n === all.length - 1 ? { ...one, rest: 0 } : one.rest ? one : { ...one, rest: first[0]!.rest || BETWEEN }))
}
const BETWEEN = 450

/** What came before an answer: wrong answers to this question, questions of this lesson that were missed, and wrong answers ever. */
export interface SoFar { wrongHere: number; missedInLesson: number; wrongEver: number; /** It is the lesson's last question. */ last?: boolean; /** They answer faster than they can read. */ guesses?: boolean }
export const momentOfAnswer = (right: boolean, { wrongHere, missedInLesson, wrongEver, last, guesses }: SoFar): Moment =>
  right ? (wrongHere ? 'right-at-last' : last && !missedInLesson ? 'all-right' : 'right')
    : guesses && wrongHere ? 'guessing' : wrongEver === 0 ? 'first-wrong' : wrongEver === 1 ? 'second-wrong' : 'wrong'

/** They were wrong about this question before, and are again, and did not just guess. */
export const isStuck = (moment: Moment, { wrongHere }: Pick<SoFar, 'wrongHere'>): boolean => AUTHORS[moment] === 'wrong' && wrongHere > 0

/** What the lesson prints under any question, whatever it asks. */
const PRINTED = ["You'll see this one again at the end.", "That's not it. Read the question once more."]
/** Everything a voice can have to say on a page, each once: at every moment of it, its notes on code, its hints, and what
 *  it says to an answer. */
export function allAloud(page: PageDoc, types: LessonTypes): string[] {
  const texts = [...Object.values(OWN_WORDS).flat(), ...PRINTED, ...sayings((page.input as { notes?: unknown } | undefined)?.notes)]
  const question = types.get(page.kind)?.question
  if (question) {
    try {
      const why = question.why(page.input)
      texts.push(why, question.after?.(why) ?? '', ...repliesOf(question, page))
    } catch { /* A page that cannot be judged still has its own words. */ }
  }
  const authors = (page.aloud ?? []).filter(({ when }) => when && when !== 'opened').flatMap(ownLine)
  return [...new Set([...pageAloud(page), ...authors, ...texts.filter(Boolean).flatMap(aloud)].map(saidOf))]
}
