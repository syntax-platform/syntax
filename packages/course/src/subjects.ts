// The subjects courses are filed under. An author may write any subject, and it is shown as written;
// this says which of the few shelves it stands on, so "Maths" and "Algebra" are found together.
const SHELVES = {
  Math: ['mathematics', 'maths', 'algebra', 'geometry', 'calculus', 'trigonometry', 'statistics', 'data', 'probability', 'arithmetic'],
  English: ['reading', 'writing', 'literature', 'grammar', 'language arts'],
  Science: ['physics', 'chemistry', 'biology', 'astronomy', 'earth science', 'environment'],
  Computing: ['computer science', 'computers', 'coding', 'programming', 'logic'],
  History: ['social studies', 'civics', 'politics'],
  Geography: [],
  Languages: ['french', 'spanish', 'german', 'italian', 'mandarin', 'chinese', 'japanese', 'latin', 'arabic'],
  Arts: ['art', 'music', 'drama', 'design', 'film'],
  Business: ['economics', 'accounting', 'money', 'finance'],
} as const satisfies Record<string, readonly string[]>

/** Where a course stands when it names no subject, or one no shelf knows. */
export const OTHER_SUBJECT = 'Other'
export type SubjectShelf = keyof typeof SHELVES | typeof OTHER_SUBJECT

/** Every shelf, in the order they are shown. */
export const SUBJECT_SHELVES: readonly SubjectShelf[] = [...(Object.keys(SHELVES) as (keyof typeof SHELVES)[]), OTHER_SUBJECT]

const shelfByWord = new Map<string, SubjectShelf>(
  Object.entries(SHELVES).flatMap(([shelf, words]) => [shelf.toLowerCase(), ...words].map(word => [word, shelf as SubjectShelf] as const)),
)

export function shelfOf(subject: string | null | undefined): SubjectShelf {
  return shelfByWord.get(subject?.trim().toLowerCase() ?? '') ?? OTHER_SUBJECT
}
