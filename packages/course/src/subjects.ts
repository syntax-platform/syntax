// The subject of a course and its topic. An author writes one word, its subject, and may write any: a subject ("Maths") or
// something narrower ("Algebra"). This says which subject a word belongs to, so "Math" and "Algebra" are found together, and
// which topic it names. A topic is only ever one from the list; anything else has none, and the screen says Unknown.
import { SUBJECTS, type Subject, type SubjectKey } from './lesson-types/subjects.js'

/** Where a course stands when it names no subject, or one no list knows. */
export const OTHER_SUBJECT = 'Other'
/** What the screen says for a course whose topic was left blank. */
export const NO_SUBTYPE = 'Unknown'
export type SubjectShelf = (typeof SUBJECTS)[SubjectKey]['name'] | typeof OTHER_SUBJECT

const all = Object.entries(SUBJECTS) as [SubjectKey, Subject & { name: SubjectShelf }][]
/** Every subject, in the order they are shown. */
export const SUBJECT_SHELVES: readonly SubjectShelf[] = [...all.map(([, { name }]) => name), OTHER_SUBJECT]

const words = new Map<string, { key: SubjectKey; shelf: SubjectShelf; subtype: string | null }>()
for (const [key, { name, also = [], topics, courses = {} }] of all) {
  const add = (word: string, subtype: string | null) => void words.set(word.toLowerCase(), { key, shelf: name, subtype })
  for (const word of [name, ...also, ...Object.entries(courses).flat(2)]) add(word, null)
  for (const [topic, same] of Object.entries(topics)) for (const word of [topic, ...same]) add(word, topic)
}
const known = (subject: string | null | undefined) => words.get(subject?.trim().toLowerCase() ?? '')

export const shelfOf = (subject: string | null | undefined): SubjectShelf => known(subject)?.shelf ?? OTHER_SUBJECT
/** The key of a subject when a word names the whole of it, as "Math" and "Computing" do, and null when it names a topic or nothing. */
export const subjectNamed = (word: string | null | undefined): SubjectKey | null => {
  const one = known(word)
  return one && !one.subtype ? one.key : null
}
/** The topic a subject names, or null when it names only a subject, or nothing we know. */
export const subtypeOf = (subject: string | null | undefined): string | null => known(subject)?.subtype ?? null
/** The subject as it is shown: one no list knows is shown as the author wrote it. */
export function typeOf(subject: string | null | undefined): string | null {
  const shelf = shelfOf(subject)
  return shelf === OTHER_SUBJECT ? subject?.trim() || null : shelf
}
/** Every word that stands under the same subject as this one, in small letters. */
export function wordsBeside(subject: string): string[] {
  const shelf = known(subject)?.shelf
  return shelf ? [...words].flatMap(([word, one]) => (one.shelf === shelf ? [word] : [])) : [subject.trim().toLowerCase()]
}

const exactly = (word: string) => new RegExp(`(?<![\\p{L}\\p{N}])${word.replaceAll('+', '\\+')}(?![\\p{L}\\p{N}+#])`, 'giu')
/** The one topic that what a course is about plainly names. What names two, or none, gets none: a blank is better than a guess. */
export function subtypeIn(shelf: SubjectShelf, topic: string): string | null {
  const found = new Set<string>()
  let rest = topic
  for (const [word, one] of [...words].filter(([, one]) => one.shelf === shelf && one.subtype).sort(([a], [b]) => b.length - a.length)) {
    const without = rest.replace(exactly(word), ' ')
    if (without !== rest) found.add(one.subtype!)
    rest = without
  }
  return found.size === 1 ? [...found][0]! : null
}
