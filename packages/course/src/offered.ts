// The lesson types that are finished. Everything an AI is told, shown and allowed to make follows from this one list, so
// a lesson type joins by its name here and nowhere else. A page of any other lesson type still opens, and can still be changed.
import { LessonTypes } from './lesson-types.js'

export const OFFERED: readonly string[] = [
  'text', 'passage', 'choose-one', 'choose-many', 'logic-gates', 'drive-rover', 'match-pairs', 'put-in-order', 'fill-gaps', 'build-from-tiles', 'keypad',
  'plot', 'read-code', 'run-code', 'write-code', 'workspace',
]
export const PAUSED = ['choose-points', 'move-shape', 'change-and-see', 'solve-clues', 'take-hold'] as const
/** A page of these is a whole lesson, so it never stands in for one page among others. */
export const ALONE: readonly string[] = ['workspace']

/** What may be made: a registry holding only that, or the list above. */
export interface Offers { get(kind: string): unknown }
const listed = new Set(OFFERED)
export const ALL_OFFERED: Offers = { get: kind => listed.has(kind) || undefined }

export const offeredOf = (lessonTypes: LessonTypes, names: readonly string[] = OFFERED): LessonTypes =>
  lessonTypes.list().filter(({ kind }) => names.includes(kind)).reduce((some, lessonType) => some.register(lessonType), new LessonTypes())

/** The lesson types on which the learner makes the answer, and what each is for. */
const MAKING = {
  keypad: 'for a number to work out', 'fill-gaps': 'for words or a line of code', 'build-from-tiles': 'for a line of maths',
  'put-in-order': 'for lines or causes where each needs the one before', 'match-pairs': 'to tell things apart', plot: 'for a line or a point to move',
  'change-and-see': 'for something they set up', 'solve-clues': 'for an order or a match', 'run-code': 'for a program they finish and watch', 'write-code': 'for a program', 'take-hold': 'for an idea they can pull, tap or take apart',
} as const
/** How the learner answers on each, for "the answer is typed, built or put in order". */
const DONE: Record<keyof typeof MAKING, string> = {
  keypad: 'typed', 'write-code': 'typed', 'run-code': 'run', 'fill-gaps': 'built', 'build-from-tiles': 'built', 'put-in-order': 'put in order', 'match-pairs': 'matched',
  plot: 'moved into place', 'change-and-see': 'set up', 'solve-clues': 'worked out from clues', 'take-hold': 'done in the picture',
}
const makingIn = (offers: Offers) => (Object.keys(MAKING) as (keyof typeof MAKING)[]).filter(kind => offers.get(kind))
export const somethingToMake = (offers: Offers): boolean => makingIn(offers).length > 0
export const howAnswered = (offers: Offers): string => [...new Set(makingIn(offers).map(kind => DONE[kind]))].join(', ').replace(/, ([^,]+)$/, ' or $1')

/** Every lesson type that has a name no ordinary sentence would hold. "plot" and "text" are words too, so nothing we write in a
 *  sentence may name those lesson types. */
const NAMED = /\b(?:change-and-see|solve-clues|match-pairs|put-in-order|fill-gaps|build-from-tiles|choose-one|choose-many|choose-points|move-shape|logic-gates|drive-rover|read-code|run-code|write-code|take-hold|keypad|workspace)\b/g
const namesOther = (text: string, offers: Offers) => (text.match(NAMED) ?? []).some(kind => !offers.get(kind))

const TELLS = ['text', 'passage', 'read-code']

/** Words for an AI, without what they say about a lesson type it cannot make: {makes} becomes the lesson types on which an answer is
 *  made, {asks} every lesson type that asks, and a sentence, a half after ";" or a piece of a list in brackets that names another lesson type is left out. */
export function wordsFor(text: string, offers: Offers): string {
  const filled = text.replaceAll('{makes}', () => makingIn(offers).map(kind => `${kind} ${MAKING[kind]}`).join(', '))
    .replaceAll('{asks}', () => OFFERED.filter(kind => !TELLS.includes(kind) && !ALONE.includes(kind) && offers.get(kind)).join(', '))
  if (!namesOther(filled, offers)) return filled
  return filled.split('\n').map(line => {
    if (!namesOther(line, offers)) return line
    const bracketed = line.replace(/ \(([^()]*)\)/g, (whole, inside: string) => {
      if (!namesOther(inside, offers)) return whole
      const left = inside.split(', ').filter(piece => !namesOther(piece, offers))
      return left.length ? ` (${left.join(', ')})` : ''
    })
    const [, mark = '', said = ''] = /^(\s*(?:[-*>] |\d+\. )?)(.*)$/.exec(bracketed)!
    const kept = said.split(/(?<=[.!?]["*)]*) +(?=\S)/).map(sentence => {
      if (!namesOther(sentence, offers)) return sentence
      const halves = sentence.split(/; /).filter(half => !namesOther(half, offers))
      return halves.length ? halves.join('; ').replace(/[.!?]?$/, '.') : ''
    }).filter(Boolean)
    return kept.length ? mark + kept.join(' ') : null
  }).filter(line => line !== null).join('\n')
}
