// The one list of lesson types: which are offered, which subjects each serves, and what it is for in each. What an AI is told
// and what it may save follow from it. A page of any other lesson type still opens, and can still be changed.
//
// A type is here to be offered only when the learner has to work the answer out first, on paper or in their head, and then
// write it. One that can be passed by dragging, tapping or trying until it is right has ended (N240).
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
/** The subjects a course can be made in, in the words a person uses. */
export const TYPE_SUBJECTS = ['maths', 'science', 'coding'] as const
export type TypeSubject = (typeof TYPE_SUBJECTS)[number]
interface Serves {
  /** The subjects it serves, and what it is for in each. "any" is for every subject, also one that is not named above. */
  for: Partial<Record<TypeSubject | 'any', string>>
  /** Where the learner makes the answer and does not pick it: what for, and how, as in "the answer is typed". */
  makes?: { what: string; how: string }
}
type Line = (Serves & ({ offered: true; half?: Half } | { gated: string; instead: string }))
  /** Not worked on and never offered again: how it could be passed without working anything out. */
  | { ended: string; instead: string }

/** In this order an AI is told of them, so the types on which the learner does the most come first. */
export const LESSON_TYPES: Readonly<Record<string, Line>> = {
  // Code
  workspace: { offered: true, for: {
    coding: 'write a whole program of their own; the page is the whole lesson',
  } },
  'run-code': { offered: true, makes: { what: 'for what a program prints', how: 'typed' }, for: {
    coding: 'type what a program prints, or fill its hole, and watch it run',
  } },
  'write-code': { offered: true, makes: { what: 'for a program', how: 'typed' }, for: {
    coding: 'write a few lines and test them',
  } },
  'drive-rover': { offered: true, for: {
    coding: 'drive a rover with a first program, an if or a loop',
  } },
  'logic-gates': { offered: true, for: {
    coding: 'finish a circuit of AND, OR and NOT, for logic and binary only',
  } },

  // Write
  keypad: { offered: true, makes: { what: 'for a number to work out', how: 'typed' }, for: {
    any: 'type a number they worked out on paper',
    maths: 'work out a length, an angle or a root on paper, and type it',
    science: 'work out a measured amount on paper, like a speed, and type it',
  } },
  solution: { offered: true, makes: { what: 'for a question worked out line by line', how: 'worked out line by line' }, for: {
    maths: 'solve an equation or a word problem line by line, as on paper',
  } },
  problem: { gated: 'It is too dense on a phone.', instead: 'keypad', for: {
    maths: 'work a whole word problem from a plan to its answer',
    science: 'work a whole word problem from a plan to its answer',
  } },
  plot: { offered: true, makes: { what: 'for a line or a point whose place they work out', how: 'put in its place' }, for: {
    maths: 'work out where a line, a vertex or a zero goes, and put it there',
    science: 'work out where a measurement or a line goes, and put it there',
  }, half: {
    field: 'sliders',
    what: 'plot with "sliders"',
    reason: 'A slider is moved until the picture looks right.',
    instead: 'draggable "points"',
    purpose: 'The learner works out where a point or a line goes, and puts it there. The question gives what to work it out from, never "drag until it fits".',
    example: {
      prompt: 'A line goes through A(0, 0) and its slope is 2. Work out where it is at x = 3, and put B there.',
      x: { min: -5, max: 5, label: 'x' }, y: { min: -7, max: 7, label: 'y' },
      points: [{ name: 'A', x: 0, y: 0, drag: 'none' }, { name: 'B', x: 3, y: 0, drag: 'y', step: 1 }],
      shapes: [{ shape: 'line', of: ['A', 'B'] }],
      goal: { say: 'B is at (3, 6).', all: [{ value: 'B.y', equals: 6 }] },
      why: 'A slope of 2 goes up 2 for each 1 across, so 3 across goes up 6.',
      wrong: 'B is {B.y} up. Each step across goes up 2, so 3 steps go up 3 times 2.',
    },
    drop: /slider/i,
  } },

  // Think it through
  'maths-simulation': { offered: true, for: {
    maths: 'work a value out, then make a graph, a balance or data show it',
  } },
  'science-simulation': { offered: true, for: {
    science: 'work out what will happen, then set it up and see whether it does',
  } },
  'put-in-order': { offered: true, makes: { what: 'for lines or causes where each needs the one before', how: 'put in order' }, for: {
    any: 'order causes where each needs the one before',
    maths: 'order the lines of a proof, where each needs the one before',
    science: 'order the stages of a process, where each needs the one before',
    coding: 'put the lines of a program in order',
  } },
  'choose-one': { offered: true, for: {
    any: 'say what will happen before they see it, or find the mistake',
    maths: 'find the slip in worked steps, or choose the method',
    science: 'predict what will happen before they see it',
    coding: 'say what a program will show',
  } },

  // Read
  introduction: { offered: true, for: {
    any: 'open the course: what it is about, and what they will be able to do',
  } },
  text: { offered: true, for: {
    any: 'say why it is so',
    maths: 'say why the method works',
    science: 'name the cause of what they just saw',
    coding: 'explain what the program they just ran did',
  } },
  passage: { offered: true, for: {
    any: 'read a source, and use it to answer',
    science: 'read a report or a table of results, and judge what it proves',
  } },

  // Ended
  'read-code': { ended: 'A program is read, and nothing is worked out.', instead: 'run-code, which asks what it prints, or text with the program beside the words' },
  'take-hold': { ended: 'A picture is pulled until it fits.', instead: 'keypad, with a figure in the question' },
  'move-shape': { ended: 'A shape is moved until it fits.', instead: 'keypad, with a figure in the question' },
  'change-and-see': { ended: 'Sliders are moved until the goal is met.', instead: 'keypad for the number that meets the goal' },
  'choose-points': { ended: 'Points are pressed until the right ones are found.', instead: 'keypad for the number at that point' },
  'choose-many': { ended: 'Boxes are ticked until the right ones are found.', instead: 'keypad or choose-one' },
  'build-from-tiles': { ended: 'The pieces of the answer are on the screen.', instead: 'keypad, where the whole line is written' },
  'match-pairs': { ended: 'The last pairs answer themselves.', instead: 'keypad or choose-one' },
  'fill-gaps': { ended: 'The words of the answer are on the screen.', instead: 'keypad or choose-one, or write-code for code' },
  'solve-clues': { ended: 'Things are moved until the clues are met.', instead: 'keypad or put-in-order' },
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
  if (!('offered' in line)) return { what: kind, reason: 'ended' in line ? line.ended : line.gated, instead: line.instead }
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

/** The lesson types offered in one subject, each with what it is for there. A subject the list does not name gets those that serve any. */
export const typesFor = (subject: string): Readonly<Record<string, string>> =>
  Object.fromEntries(lines.flatMap(([kind, line]) => {
    const use = 'offered' in line && (line.for[subject as TypeSubject] ?? line.for.any)
    return use ? [[kind, use]] : []
  }))

const makingIn = (offers: Offers) => lines.flatMap(([kind, line]) => ('makes' in line && line.makes && offers.get(kind) ? [{ kind, ...line.makes }] : []))
export const somethingToMake = (offers: Offers): boolean => makingIn(offers).length > 0
export const howAnswered = (offers: Offers): string => [...new Set(makingIn(offers).map(({ how }) => how))].join(', ').replace(/, ([^,]+)$/, ' or $1')

/** Every lesson type that has a name no ordinary sentence would hold. "plot" and "text" are words too, so nothing we write in a
 *  sentence may name those lesson types. */
const NAMED = new RegExp(`\\b(?:${Object.keys(LESSON_TYPES).filter(kind => !['text', 'passage', 'plot', 'problem', 'solution'].includes(kind)).join('|')})\\b`, 'g')
const namesOther = (text: string, offers: Offers) => (text.match(NAMED) ?? []).some(kind => !offers.get(kind))

const TELLS = ['text', 'passage', 'read-code']

/** Words for an AI, without what they say about a lesson type it cannot make: {makes} becomes the lesson types on which an answer is
 *  made, {asks} every lesson type that asks, and a sentence, a half after ";" or a piece of a list in brackets that names another lesson type is left out. */
export function wordsFor(text: string, offers: Offers): string {
  const filled = text.replaceAll('{makes}', () => makingIn(offers).map(({ kind, what }) => `${kind} ${what}`).join(', '))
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
