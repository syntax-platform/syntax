// The type of a course and its subtype. An author writes one word, its subject, and may write any: a type ("Math") or
// something narrower ("Algebra"). This says which type a word belongs to, so "Maths" and "Algebra" are found together, and
// which subtype it names. A subtype is only ever one of these; anything else has none, and the screen says Unknown.
type Subtypes = Readonly<Record<string, readonly string[]>>
interface Shelf { also?: readonly string[]; subtypes: Subtypes }

const SHELVES = {
  Math: {
    also: ['maths', 'mathematics'],
    subtypes: {
      Arithmetic: ['fractions', 'decimals', 'percentages', 'ratios', 'long division', 'times tables'],
      Algebra: ['equations', 'inequalities', 'polynomials', 'quadratics', 'factoring', 'factorising'],
      Geometry: ['triangles', 'circles', 'angles', 'area', 'volume', 'pythagoras'],
      Trigonometry: ['sine', 'cosine'],
      Calculus: ['derivatives', 'differentiation', 'integrals', 'integration', 'limits', 'differential equations'],
      Statistics: ['averages'],
      Probability: [],
      Data: ['charts'],
      'Linear Algebra': ['matrices', 'vectors'],
      'Number Theory': ['prime numbers', 'primes', 'modular arithmetic'],
    },
  },
  English: { subtypes: { Reading: [], Writing: [], Literature: [], Grammar: [], 'Language Arts': [] } },
  Science: { subtypes: { Physics: [], Chemistry: [], Biology: [], Astronomy: [], 'Earth Science': [], Environment: [] } },
  Computing: {
    also: ['computer science', 'computers', 'coding', 'programming', 'code'],
    subtypes: {
      Python: [],
      JavaScript: ['typescript'],
      Java: [],
      'C++': [],
      'C#': [],
      'Web Pages': ['html', 'css', 'html and css', 'web design'],
      Databases: ['sql'],
      Algorithms: ['sorting', 'recursion', 'binary search', 'graph search'],
      'Data Structures': ['linked lists', 'hash tables'],
      Logic: ['logic gates', 'boolean logic', 'logic circuits'],
      Networks: [],
      'Machine Learning': ['neural networks'],
    },
  },
  History: { also: ['social studies'], subtypes: { Civics: [], Politics: [] } },
  Geography: { subtypes: {} },
  Languages: { also: ['language'], subtypes: { French: [], Spanish: [], German: [], Italian: [], Mandarin: ['chinese'], Japanese: [], Latin: [], Arabic: [] } },
  Arts: { also: ['art'], subtypes: { Music: [], Drama: [], Design: [], Film: [] } },
  Business: { subtypes: { Economics: [], Accounting: [], Finance: ['money'] } },
} as const satisfies Record<string, Shelf>

/** Where a course stands when it names no subject, or one no type knows. */
export const OTHER_SUBJECT = 'Other'
/** What the screen says for a course whose subtype was left blank. */
export const NO_SUBTYPE = 'Unknown'
export type SubjectShelf = keyof typeof SHELVES | typeof OTHER_SUBJECT

/** Every type, in the order they are shown. */
export const SUBJECT_SHELVES: readonly SubjectShelf[] = [...(Object.keys(SHELVES) as (keyof typeof SHELVES)[]), OTHER_SUBJECT]

const words = new Map<string, { shelf: SubjectShelf; subtype: string | null }>()
for (const [name, { also = [], subtypes }] of Object.entries(SHELVES) as [SubjectShelf, Shelf][]) {
  for (const word of [name, ...also]) words.set(word.toLowerCase(), { shelf: name, subtype: null })
  for (const [subtype, same] of Object.entries(subtypes)) for (const word of [subtype, ...same]) words.set(word.toLowerCase(), { shelf: name, subtype })
}
const known = (subject: string | null | undefined) => words.get(subject?.trim().toLowerCase() ?? '')

export const shelfOf = (subject: string | null | undefined): SubjectShelf => known(subject)?.shelf ?? OTHER_SUBJECT
/** The subtype a subject names, or null when it names only a type, or nothing we know. */
export const subtypeOf = (subject: string | null | undefined): string | null => known(subject)?.subtype ?? null
/** The type as it is shown: a subject no type knows is shown as the author wrote it. */
export function typeOf(subject: string | null | undefined): string | null {
  const shelf = shelfOf(subject)
  return shelf === OTHER_SUBJECT ? subject?.trim() || null : shelf
}
/** Every word that stands under the same type as this one, in small letters. */
export function wordsBeside(subject: string): string[] {
  const shelf = known(subject)?.shelf
  return shelf ? [...words].flatMap(([word, one]) => (one.shelf === shelf ? [word] : [])) : [subject.trim().toLowerCase()]
}
export const subtypesOf = (shelf: SubjectShelf): string[] => (shelf === OTHER_SUBJECT ? [] : Object.keys((SHELVES[shelf] as Shelf).subtypes))

const exactly = (word: string) => new RegExp(`(?<![\\p{L}\\p{N}])${word.replaceAll('+', '\\+')}(?![\\p{L}\\p{N}+#])`, 'giu')
/** The one subtype a topic plainly names. A topic that names two, or none, gets none: a blank is better than a guess. */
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
