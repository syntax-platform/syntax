// The types of course that can be made. The type comes before anything else about a course. A type is opened by adding
// it here once its lessons are good enough (plan/DECISIONS.md N220). Courses that exist open and change as before.
import { OTHER_SUBJECT, shelfOf, subtypesOf, type SubjectShelf } from './subjects.js'

export const OPEN_TYPES = { Math: 'maths', Computing: 'computer science', Science: 'SNC2D science' } as const satisfies Partial<Record<SubjectShelf, string>>

const isOpen = (shelf: string): shelf is keyof typeof OPEN_TYPES => Object.hasOwn(OPEN_TYPES, shelf)
/** Used in the tool descriptions and the course guide. */
export const OPEN_NAMES = new Intl.ListFormat('en-GB').format(Object.values(OPEN_TYPES))
/** "Math (Algebra, Geometry) or Computing (Python)" */
export const openSubjects = () => (Object.keys(OPEN_TYPES) as SubjectShelf[]).map(type => `${type} (${subtypesOf(type).join(', ')})`).join(' or ')

/** Words that say a course is about something else, whatever type it was sent as. An AI that is told no may try again
 *  under another type. */
const ELSEWHERE = new RegExp(`\\b(?:${[
  'physics', 'forces?', '(?:laws of )?motion', "newton'?s? laws?", 'gravity', 'momentum', 'thermodynamics?', 'electric\\w*', '(?<!(?:logic|boolean|digital) )circuits?', 'optics',
  'chemi\\w+', 'atoms?', 'molecules?', 'periodic table', 'biolog\\w+', 'photosynthesis', 'genetics?', 'evolution', 'anatomy', 'ecosystems?', 'medicine', 'nutrition', 'astronomy', 'planets?', 'climate', 'weather',
  '(?<!git |version |commit )history', 'world war', 'ancient', 'empires?', '(?<!of )revolution', 'politics', 'government', 'law(?! of (?:sines?|cosines?|tangents?|large|total|excluded))', 'geography', 'religions?', 'philosophy', 'psychology', 'sociology', 'economics?', 'marketing',
  'grammar', 'literature', 'poetry', 'poems?', 'essays?', 'creative writing', 'shakespeare', 'vocabulary', 'pronunciation',
  'french', 'spanish', 'german', 'italian', 'portuguese', 'mandarin', 'chinese', 'japanese', 'korean', 'russian', 'latin(?! squares?)', 'arabic(?! num)', 'english',
  'music', 'guitar', 'piano', 'painting', 'drawing(?! (?:graphs?|lines?|shapes?|curves?|functions?|charts?|diagrams?|angles?|with))', 'cooking', 'baking', 'chess', 'football', 'fitness',
].join('|')})\\b`, 'i')
/** "Statistics for biology" and "a game with gravity in Python" are maths and code. "Physics equations" is not. */
const USED_FOR = /\b(?:maths?|mathematics|algebra|geometry|trigonometry|calculus|statistics|probability|vectors|percentages|coding|programming|python|java|javascript|typescript|sql|html|css|algorithms|databases?)\b.*\b(?:for|in|with|of)\b/i
const MADE_IN = /\b(?:in|with|using) (?:python|java|javascript|typescript|sql|html|css|code)\b/i

const SCIENCE_UNITS = {
  biology: /\b(?:biology|cells?|mitosis|cancer|osmosis|diffusion|tissues?|organs?|microscopes?|digestive|digestion|respiratory|circulatory|public health|medical imaging)\b/i,
  optics: /\b(?:optics|light|reflection|refraction|mirrors?|lenses|lens|magnification|human eye|ray diagrams?)\b/i,
  chemistry: /\b(?:chemistry|atoms?|ions?|ionic|covalent|polyatomic|molecular|molecules?|bonding|compounds?|chemical|acids?|oxyacids?|conservation of mass|periodic table|Bohr|Lewis diagrams?|balancing equations|reactions?)\b/i,
}

/** Ontario's usual order, used only when a request names a unit by its number and nothing else. A class's own order wins:
 *  "SNC2D unit 2: optics" is optics, whatever unit 2 is elsewhere. */
const BY_NUMBER: Record<string, keyof typeof SCIENCE_UNITS> = { 1: 'chemistry', 2: 'biology', 3: 'optics' }

export function scienceUnit(topic: string) {
  const named = Object.entries(SCIENCE_UNITS).find(([, matches]) => matches.test(topic))?.[0]
  return named ?? BY_NUMBER[/\bSNC2D\b.*?\bunit\s*(\d)\b/i.exec(topic)?.[1] ?? '']
}

export interface ClosedType { error: string; next: string }

/** Why a new course cannot be made, or null when its type is open. `about` is its topic or its name. */
export function closedType(subject: string | null | undefined, about: string): ClosedType | null {
  if (!subject?.trim()) return {
    error: 'A course needs its type first.',
    next: `Nothing was saved. Send "subject": "Math", "Computing" or "Science". Only ${OPEN_NAMES} courses can be made for now.`,
  }
  const type = shelfOf(subject)
  const open = isOpen(type)
  if (type === 'Science' && (scienceUnit(about) || /^\s*(?:grade 10 )?SNC2D(?: science)?\s*$/i.test(about))) return null
  if (open && type !== 'Science' && (!ELSEWHERE.test(about) || USED_FOR.test(about) || MADE_IN.test(about))) return null
  return {
    error: `Syntax only makes ${OPEN_NAMES} courses for now. The other types come back when their lessons are good enough.`,
    next: `Nothing was saved. Tell the person so in one friendly sentence, and offer a ${Object.values(OPEN_TYPES).join(' or ')} course they may like instead. Never send this one as another type.${open ? ' If it is an open subject, say so in the topic: "statistics for biology".' : type === OTHER_SUBJECT ? ' If it is an open subject, send "subject": "Math" or "Computing".' : ''}`,
  }
}
