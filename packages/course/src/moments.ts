// What a robot says to an answer, and at the end: one list of moments. What it says when a page opens is in aloud.ts. What is
// seen and what is said are both in the sentence.
import { aloud, ownLine, pageAloud, saidOf, sayings, type AloudSentence } from './aloud.js'
import type { PageDoc } from './doc.js'
import { sameWriting } from './point.js'
import { repliesOf } from './lesson.js'
import type { LessonTypes } from './lesson-types.js'
import { wordCount } from './said.js'

export const MOMENTS = ['right', 'right-at-last', 'all-right', 'wrong', 'first-wrong', 'second-wrong', 'guessing', 'help', 'shown', 'finished'] as const
export type Moment = (typeof MOMENTS)[number]

/** Syntax's own words, short, and more than one where somebody hears them often. It makes up no question of its own. */
export const OWN_WORDS: Readonly<Record<Exclude<Moment, 'help'>, readonly string[]>> = {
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
const WRONG: ReadonlySet<Moment> = new Set(['wrong', 'first-wrong', 'second-wrong'])
/** The page's own reply is said there, after the first few words. */
const REPLIES: ReadonlySet<Moment> = new Set([...WRONG, 'right', 'right-at-last', 'all-right', 'shown'])

/** A reply of more words is read, and not listened to. */
const LONGEST_REPLY = 20
/** It says that the answer is wrong, and nothing else. */
const EMPTY = /^(?:sorry|oops)?(?:(?:that|this)(?:answer)?(?:is|s)?)?(?:incorrect|wrong|notright|notcorrect|notquite|notyet|notit)?(?:(?:please)?tryagain|readthequestiononcemore)?$/
/** The reply on the page, when it is worth saying. */
const worthSaying = (reply = '') => (wordCount(reply) <= LONGEST_REPLY && !EMPTY.test(sameWriting(reply)) ? aloud(reply) : [])

/** What is said at a moment of this page: `reply` is what the page says to the answer, and `turn` counts up, so that the
 *  same words do not come twice in a row. After an answer a few words come first, then what there is to say about it, and
 *  then, for somebody who is stuck (`stuck`), the question of the author's that gets them going again. */
export function saidAt(moment: Moment, page: PageDoc, { reply, turn = 0, stuck }: { reply?: string; turn?: number; stuck?: boolean } = {}): AloudSentence[] {
  const back = page.help ? ownLine(page.help.ask, page.help.point) : []
  if (moment === 'help') return back
  const own = OWN_WORDS[moment], first = ownLine(own[turn % own.length]!)
  const all = [...first, ...(REPLIES.has(moment) ? worthSaying(reply) : []), ...(stuck ? back : [])]
  return all.map((one, n) => (n === all.length - 1 ? { ...one, rest: 0 } : one.rest ? one : { ...one, rest: first[0]!.rest || BETWEEN }))
}
const BETWEEN = 450

/** What came before an answer: wrong answers to this question, questions of this lesson that were missed, and wrong answers ever. */
export interface SoFar { wrongHere: number; missedInLesson: number; wrongEver: number; /** It is the lesson's last question. */ last?: boolean; /** They answer faster than they can read. */ guesses?: boolean }
export const momentOfAnswer = (right: boolean, { wrongHere, missedInLesson, wrongEver, last, guesses }: SoFar): Moment =>
  right ? (wrongHere ? 'right-at-last' : last && !missedInLesson ? 'all-right' : 'right')
    : guesses && wrongHere ? 'guessing' : wrongEver === 0 ? 'first-wrong' : wrongEver === 1 ? 'second-wrong' : 'wrong'

/** They were wrong about this question before, and are again, and did not just guess. */
export const isStuck = (moment: Moment, { wrongHere }: Pick<SoFar, 'wrongHere'>): boolean => WRONG.has(moment) && wrongHere > 0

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
  return [...new Set([...pageAloud(page), ...saidAt('help', page), ...texts.filter(Boolean).flatMap(aloud)].map(saidOf))]
}
