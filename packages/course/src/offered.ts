// The one list of which lesson types are finished, one line each. What an AI is told, what it may save and what a person's
// course file may hold without the Lab all follow from it. A page of any other lesson type still opens, and can still be changed.
import { z } from 'zod'
import { LessonTypes, type LessonType } from './lesson-types.js'

/** A part of a finished lesson type that is not finished itself: the pages that fill in this field. */
export interface Half {
  field: string
  /** The pages it makes, as said to whoever may not make them: "fill-gaps with a \"language\"". */
  what: string
  reason: string
  instead: string
  /** What an author is shown in place of the lesson type's own, which may use the unfinished half. */
  purpose: string
  example: unknown
  /** The advice that is only about the unfinished half. */
  drop: RegExp
}
type Line = { offered: true; half?: Half } | { gated: string; instead: string }

export const LESSON_TYPES: Readonly<Record<string, Line>> = {
  text: { offered: true },
  passage: { offered: true },
  'read-code': { offered: true },
  'choose-one': { offered: true },
  'match-pairs': { offered: true },
  'put-in-order': { offered: true },
  keypad: { offered: true },
  'build-from-tiles': { offered: true },
  'fill-gaps': { offered: true, half: {
    field: 'language',
    what: 'fill-gaps with a "language"',
    reason: 'Filling the gaps in code does not look like the other code pages yet.',
    instead: 'run-code or write-code',
    purpose: 'The learner fills the gaps in a sentence by picking tiles.',
    example: {
      prompt: 'Finish the rule for a slope.', text: 'Slope is the ___ divided by the ___.', answers: ['rise', 'run'], extra: ['area'],
      mistakes: [{ put: 'area', say: 'Area is the space inside a shape. A slope compares two lengths.' }],
      why: 'The rise is how far the line goes up, and the run how far it goes across.',
    },
    drop: /tile of (?:a sentence|code)/,
  } },
  plot: { offered: true, half: {
    field: 'sliders',
    what: 'plot with "sliders"',
    reason: 'A slider moves something somewhere else. Dragging the point or line itself is finished.',
    instead: 'draggable "points"',
    purpose: 'The learner drags points and watches the graph change. With a goal, they drag until the goal is met; without one, they explore.',
    example: {
      prompt: 'Drag B until the line rises 2 for every 1 across.',
      x: { min: -5, max: 5, label: 'x' }, y: { min: -5, max: 5, label: 'y' },
      points: [{ name: 'A', x: 0, y: 0, drag: 'none' }, { name: 'B', x: 1, y: 0, drag: 'y', step: 1 }],
      shapes: [{ shape: 'line', of: ['A', 'B'] }],
      goal: { say: 'B is at (1, 2).', all: [{ value: 'B.y', equals: 2 }] },
      why: 'From A, one step across to B must go 2 up.',
      wrong: 'B is {B.y} up, and it should be 2.',
    },
    drop: /slider/i,
  } },
  'logic-gates': { offered: true },
  'drive-rover': { offered: true },
  'run-code': { offered: true },
  'write-code': { offered: true },
  workspace: { offered: true },
  'choose-many': { gated: 'Its flat grey boxes are from an older look.', instead: 'choose-one' },
  'choose-points': { gated: 'A small graph with small dots to hit.', instead: 'choose-one, or plot with points to drag' },
  'move-shape': { gated: 'A box is filled in where the shape should be moved.', instead: 'plot with points to drag' },
  'change-and-see': { gated: 'Its sliders change a picture somewhere else.', instead: 'plot with points to drag' },
  'solve-clues': { gated: 'It is for puzzles, and puzzles are not a subject yet.', instead: 'match-pairs or put-in-order' },
  'take-hold': { gated: 'Not every picture in it has been dragged on a phone yet.', instead: 'plot with points to drag, or choose-one' },
  problem: { gated: 'It is too dense on a phone.', instead: 'keypad' },
}

const lines = Object.entries(LESSON_TYPES)
export const OFFERED: readonly string[] = lines.flatMap(([kind, line]) => ('offered' in line ? [kind] : []))
/** A page of these is a whole lesson, so it never stands in for one page among others. */
export const ALONE: readonly string[] = ['workspace']

export interface Unfinished { what: string; reason: string; instead: string }

/** Why a page like this is not made yet, or nothing when it is finished. */
export function gateOf({ kind, input }: { kind: string; input?: unknown }): Unfinished | undefined {
  const line = LESSON_TYPES[kind]
  if (!line) return undefined
  if ('gated' in line) return { what: kind, reason: line.gated, instead: line.instead }
  const used = line.half && (input as Record<string, unknown> | undefined)?.[line.half.field]
  return (Array.isArray(used) ? used.length : used !== undefined) ? line.half : undefined
}

/** What may be made: a registry holding only that, or the list above. */
export interface Offers { get(kind: string): unknown }
const listed = new Set(OFFERED)
export const ALL_OFFERED: Offers = { get: kind => listed.has(kind) || undefined }

/** A lesson type as an author is told of it: without the half that is not finished. Its pages are still checked whole. */
function described(lessonType: LessonType): LessonType {
  const line = LESSON_TYPES[lessonType.kind]
  if (!line || !('half' in line) || !line.half) return lessonType
  const { field, purpose, example, drop } = line.half
  const whole = lessonType.authoring?.input ?? lessonType.input
  const { [field]: _, ...shape } = (whole as z.ZodObject).shape
  return { ...lessonType, purpose, advice: lessonType.advice.filter(one => !drop.test(one)), authoring: { input: z.strictObject(shape), example } }
}

/** The lesson types an AI is told of and may make, each as it is told. This is the one way to read them. */
export const offeredOf = (lessonTypes: LessonTypes, names: readonly string[] = OFFERED): LessonTypes =>
  lessonTypes.list().filter(({ kind }) => names.includes(kind)).reduce((some, lessonType) => some.register(described(lessonType)), new LessonTypes())

/** The lesson types on which the learner makes the answer, and what each is for. */
const MAKING = {
  keypad: 'for a number to work out', 'fill-gaps': 'for words', 'build-from-tiles': 'for a line of maths',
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
const NAMED = new RegExp(`\\b(?:${Object.keys(LESSON_TYPES).filter(kind => !['text', 'passage', 'plot', 'problem'].includes(kind)).join('|')})\\b`, 'g')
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
