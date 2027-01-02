// What an AI is told of the lesson types and what it may save, all read from the one list (lesson-types/subjects.ts). A page of
// any other lesson type still opens, and can still be changed.
import { z } from 'zod'
import { LessonTypes, type LessonType } from './lesson-types.js'
import { LESSON_TYPES, type TypeSubject } from './lesson-types/subjects.js'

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
