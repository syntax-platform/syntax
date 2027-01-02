// Which subjects a new course can be made in (plan/DECISIONS.md N220): those the MCP can teach, one Markdown file for each in
// packages/mcp/guidance/subjects. The rules here are given them. Courses that exist open and change as before.
import { SUBJECTS, type Subject, type SubjectKey } from './lesson-types/subjects.js'
import { OTHER_SUBJECT, shelfOf } from './subjects.js'

export interface OpenSubject {
  /** What an AI sends, and the name of its file: "maths". */
  key: string
  name: string
  /** The only topics of it, each with the other words for it. Without any it is open whole. */
  only?: readonly { said: string; words: readonly string[] }[]
}

/** A subject as a course can be made in it, from the one list. */
export function openSubject(key: SubjectKey): OpenSubject {
  const { name, topics, courses = {}, only }: Subject = SUBJECTS[key]
  return { key, name, ...(only ? { only: only.map(one => ({ said: courses[one] ? one : one.toLowerCase(), words: [one, ...courses[one] ?? topics[one] ?? []] })) } : {}) }
}

/** Whether a text has one of these words in it, whole, as one or as several. */
export const mentions = (text: string, words: readonly string[]) =>
  words.some(word => new RegExp(`(?<![\\p{L}\\p{N}])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:s|es)?(?![\\p{L}\\p{N}])`, 'iu').test(text))

const plain = (text: string) => text.trim().toLowerCase().replace(/[^a-z]+/g, '-')
/** The open subject somebody means: by its own name, or by one that stands on the same shelf, as "algebra" does for maths. */
const openAs = (subject: string, open: readonly OpenSubject[]) => {
  const named = open.filter(({ key }) => key === plain(subject))
  const shelf = shelfOf(subject)
  return named.length || shelf === OTHER_SUBJECT ? named : open.filter(({ name }) => shelfOf(name) === shelf)
}
/** The subject as Syntax names it: "Math" and "algebra" are "maths" when that is open. One that is not open stays as it was sent. */
export const subjectKey = (subject: string, open: readonly OpenSubject[]): string => openAs(subject, open)[0]?.key ?? plain(subject)

/** Words that say a course is about something else, whatever type it was sent as. An AI that is told no may try again
 *  under another type. */
const ELSEWHERE = new RegExp(`\\b(?:${[
  'physics', 'forces?', '(?:laws of )?motion', "newton'?s? laws?", 'gravity', 'momentum', 'thermodynamics?', 'electric\\w*', '(?<!(?:logic|boolean|digital) )circuits?', 'optics',
  'chemi\\w+', 'atoms?', 'molecules?', 'periodic table', 'biolog\\w+', 'photosynthesis', 'genetics?', 'evolution', 'anatomy', 'ecosystems?', 'medicine', 'nutrition', 'astronomy', 'planets?', 'climate', 'weather',
  '(?<!git |version |commit )history', 'world war', 'ancient', 'empires?', '(?<!of )revolution', 'politics', 'government', 'law(?! of (?:sines?|cosines?|tangents?|large|total|excluded))', 'geography', 'religions?', 'philosophy', 'psychology', 'sociology', 'economics?', 'marketing',
  'grammar', 'literature', 'poetry', 'poems?', 'essays?', 'creative writing', 'shakespeare', 'vocabulary', 'pronunciation',
  'french', 'spanish', 'german', 'italian', 'portuguese', 'mandarin', 'chinese', 'japanese', 'korean', 'russian', 'latin(?! squares?)', 'arabic(?! num)', '(?<!\\b(?:plain|from|in|into|turning|translating) )english(?! (?:into|to|words?|sentences?|phrases?))',
  'music', 'guitar', 'piano', 'painting', '(?<!\\b(?:without|by|when|than) )drawing(?! (?:them|it|an?|the|one|two|both|each|out|on|to|graphs?|lines?|shapes?|curves?|functions?|charts?|diagrams?|angles?|with))', 'cooking', 'baking', 'chess', 'football', 'fitness',
].join('|')})\\b`, 'i')
/** "Statistics for biology" and "a game with gravity in Python" are maths and code. "Physics equations" is not. */
const USED_FOR = /\b(?:maths?|mathematics|algebra|geometry|trigonometry|calculus|statistics|probability|vectors|percentages|coding|programming|python|java|javascript|typescript|sql|html|css|algorithms|databases?)\b.*\b(?:for|in|with|of)\b/i
const MADE_IN = /\b(?:in|with|using) (?:python|java|javascript|typescript|sql|html|css|code)\b/i

export interface ClosedType { error: string; next: string }

/** Why a new course cannot be made, or null when its subject is open. `about` is its topic or its name. */
export function closedType(subject: string | null | undefined, about: string, open: readonly OpenSubject[]): ClosedType | null {
  const names = new Intl.ListFormat('en-GB', { type: 'disjunction' }).format(open.map(({ name }) => `"${name}"`))
  if (!subject?.trim()) return { error: 'A course needs its subject first.', next: `Nothing was saved. Send "subject": ${names}. No other new course can be made for now.` }
  const found = openAs(subject, open)
  const guarded = ['Math', 'Coding'].includes(shelfOf(subject)) && ELSEWHERE.test(about) && !USED_FOR.test(about) && !MADE_IN.test(about)
  if (!guarded && found.some(({ only }) => !only || only.some(({ words }) => mentions(about, words)))) return null
  const said = new Intl.ListFormat('en-GB').format(open.map(({ name, only }) => (only ? `${name} (only ${new Intl.ListFormat('en-GB', { type: 'disjunction' }).format(only.map(one => one.said))})` : name)))
  return {
    error: `Syntax does not make courses about this yet, under any subject. These are open: ${said}.`,
    next: 'Nothing was saved. Do not call plan_course for this again. Tell the person in one friendly sentence, name the open subjects, and wait for them to choose.',
  }
}
