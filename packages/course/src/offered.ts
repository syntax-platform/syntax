// The one list of lesson types: whether each is finished, which subjects it serves, and what it is for in each. What an AI is
// told and what it may save follow from it. A page of any other lesson type still opens, and can still be changed.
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
  /** The subjects it serves, and what it is for in each. A subject that is not here does not use it. */
  for: Partial<Record<TypeSubject, string>>
  /** Where the learner makes the answer and does not pick it: what for, and how, as in "the answer is typed". */
  makes?: { what: string; how: string }
}
type Line = Serves & ({ offered: true; half?: Half } | { gated: string; instead: string })

/** In this order an AI is told of them, so the types on which the learner does the most come first. */
export const LESSON_TYPES: Readonly<Record<string, Line>> = {
  // Code
  workspace: { offered: true, for: {
    coding: 'write a whole program of their own',
  } },
  'read-code': { offered: true, for: {
    coding: 'step through a program and see what each line does',
  } },
  'run-code': { offered: true, makes: { what: 'for a program they finish and watch', how: 'run' }, for: {
    coding: 'fill the hole in a program, then watch it run',
  } },
  'write-code': { offered: true, makes: { what: 'for a program', how: 'typed' }, for: {
    coding: 'write a few lines and test them',
  } },
  'drive-rover': { offered: true, for: {
    coding: 'drive a rover with a first program, an if or a loop',
  } },
  'logic-gates': { offered: true, for: {
    coding: 'finish a circuit of AND, OR and NOT',
  } },

  // Take hold of the thing
  plot: { offered: true, makes: { what: 'for a line or a point to move', how: 'moved into place' }, for: {
    maths: 'drag a point, a line or a parabola on a graph with real numbers',
    science: 'drag a point or a line through measurements on a graph',
  }, half: {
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
  'take-hold': { gated: 'Not every picture in it has been dragged on a phone yet.', instead: 'plot with points to drag, or choose-one',
    makes: { what: 'for an idea they can pull, tap or take apart', how: 'done in the picture' }, for: {
      maths: 'pull a corner, a side or an angle of a figure until it fits',
      science: 'turn a ray of light, or tap the parts of a model',
    } },
  'choose-points': { gated: 'A small graph with small dots to hit.', instead: 'choose-one, or plot with points to drag', for: {
    maths: 'press the vertex, the zeros or the crossing on a graph',
    science: 'press the measurements that fit a claim',
  } },
  'choose-many': { gated: 'Its flat grey boxes are from an older look.', instead: 'choose-one', for: {
    maths: 'find every case that fits a rule',
    science: 'find every sign that a new substance was made',
    coding: 'find every value that passes a test',
  } },
  'move-shape': { gated: 'A box is filled in where the shape should be moved.', instead: 'plot with points to drag', for: {
    maths: 'slide, turn, flip or stretch a shape on a grid',
  } },
  'change-and-see': { gated: 'Its sliders change a picture somewhere else.', instead: 'plot with points to drag',
    makes: { what: 'for something they set up', how: 'set up' }, for: {
      science: 'change one thing in a model and watch what follows',
    } },
  'solve-clues': { gated: 'It is for puzzles, and puzzles are not a subject yet.', instead: 'match-pairs or put-in-order',
    makes: { what: 'for an order or a match', how: 'worked out from clues' }, for: {} },
  problem: { gated: 'It is too dense on a phone.', instead: 'keypad', for: {
    maths: 'work a whole word problem from a plan to its answer',
    science: 'work a whole word problem from a plan to its answer',
  } },

  // Type
  keypad: { offered: true, makes: { what: 'for a number to work out', how: 'typed' }, for: {
    maths: 'work out a length, an angle, a root or an expression',
    science: 'work out a measured amount, like a speed or a magnification',
    coding: 'type what the program prints',
  } },

  // Put together
  'put-in-order': { offered: true, makes: { what: 'for lines or causes where each needs the one before', how: 'put in order' }, for: {
    maths: 'order the lines of a proof, where each needs the one before',
    science: 'order the stages of a process, like the phases of mitosis',
    coding: 'put the lines of a program in order',
  } },
  'build-from-tiles': { offered: true, makes: { what: 'for a line of maths', how: 'built' }, for: {
    maths: 'build an equation or an expression from its pieces',
  } },
  'fill-gaps': { offered: true, makes: { what: 'for words', how: 'built' }, for: {
    maths: 'finish the sentence that says a rule in words',
    science: 'finish a word equation, or the sentence that says a cause',
    coding: 'finish the sentence that says what a command does',
  }, half: {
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

  // Pick
  'choose-one': { offered: true, for: {
    maths: 'choose the method, or find the slip in worked steps',
    science: 'predict what will happen before they see it',
    coding: 'say what a program will show',
  } },
  'match-pairs': { offered: true, for: {
    maths: 'match an equation to what it says: its vertex, its slope, its zeros',
    science: 'match a formula to its name, or an organ to its job',
    coding: 'match a command to what it does',
  } },

  // Read
  text: { offered: true, for: {
    maths: 'say why the method works, once they have tried it',
    science: 'name the cause of what they just saw',
    coding: 'explain what the program they just ran did',
  } },
  passage: { offered: true, for: {
    science: 'read a report or a table of results, and judge what it proves',
  } },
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

/** The finished lesson types of one subject, each with what it is for there. */
export const typesFor = (subject: TypeSubject): Readonly<Record<string, string>> =>
  Object.fromEntries(lines.flatMap(([kind, line]) => ('offered' in line && line.for[subject] ? [[kind, line.for[subject]]] : [])))

const makingIn = (offers: Offers) => lines.flatMap(([kind, { makes }]) => (makes && offers.get(kind) ? [{ kind, ...makes }] : []))
export const somethingToMake = (offers: Offers): boolean => makingIn(offers).length > 0
export const howAnswered = (offers: Offers): string => [...new Set(makingIn(offers).map(({ how }) => how))].join(', ').replace(/, ([^,]+)$/, ' or $1')

/** Every lesson type that has a name no ordinary sentence would hold. "plot" and "text" are words too, so nothing we write in a
 *  sentence may name those lesson types. */
const NAMED = new RegExp(`\\b(?:${Object.keys(LESSON_TYPES).filter(kind => !['text', 'passage', 'plot', 'problem'].includes(kind)).join('|')})\\b`, 'g')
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
