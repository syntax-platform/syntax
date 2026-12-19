/*
 * The short names the tabs use: a school as its letters (The Study Academy is SA) and a class as the word a
 * student already says (Grade 10 Mathematics is Math). Worked out from the full name, so nobody types them.
 * A short name is always beside its full name somewhere: the tab's label, its tooltip and the page's title.
 */

const MAX_CLASS = 12

/** Skipped inside a school's name. "The" still counts when it comes first. */
const JOINERS = new Set(['of', 'and', 'for', 'at', 'in', 'on', 'the', 'de', 'la', 'le', 'du', 'des', 'a', 'an'])

/** The subject words students use. The longer phrase comes before the shorter one it contains. */
const SUBJECTS: ReadonlyArray<readonly [string, string]> = [
  ['english language arts', 'English'],
  ['language arts', 'English'],
  ['computer science', 'CS'],
  ['physical education', 'PE'],
  ['social studies', 'Social'],
  ['mathematics', 'Math'],
  ['maths', 'Math'],
  ['math', 'Math'],
  ['algebra', 'Algebra'],
  ['geometry', 'Geometry'],
  ['calculus', 'Calc'],
  ['statistics', 'Stats'],
  ['english', 'English'],
  ['literature', 'Lit'],
  ['biology', 'Bio'],
  ['chemistry', 'Chem'],
  ['physics', 'Physics'],
  ['science', 'Science'],
  ['history', 'History'],
  ['geography', 'Geo'],
  ['economics', 'Econ'],
  ['computing', 'Computing'],
  ['art', 'Art'],
  ['music', 'Music'],
]

/** Words that say which group a class is, not what it teaches. */
const FILLER = new Set(['grade', 'year', 'period', 'section', 'class', 'course', 'intro', 'introduction', 'to', 'the', 'a', 'an', 'of', 'and', 'for', 'in', 'my', 'our'])

function words(name: string): string[] {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['\u2019]s\b/gi, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
}

/** A school as two to four letters. A one-word school keeps its word when it is short. */
export function schoolShort(name: string): string {
  const all = words(name)
  const kept = all.filter((word, i) => i === 0 || !JOINERS.has(word.toLowerCase()))
  const only = kept[0]
  if (!only) return '?'
  if (kept.length === 1) return only.length <= 6 ? only : only.slice(0, 3).toUpperCase()
  return kept
    .slice(0, 4)
    .map(word => (/^\d/.test(word) ? word : [...word][0]!.toUpperCase()))
    .join('')
}

/** A class as one or two words of at most twelve letters. */
export function classShort(name: string): string {
  const all = words(name)
  const line = ` ${all.join(' ').toLowerCase()} `
  for (const [phrase, short] of SUBJECTS) {
    if (line.includes(` ${phrase} `)) return short
  }
  const kept = all.filter(word => !FILLER.has(word.toLowerCase()) && !/^\d+$/.test(word))
  let out = ''
  for (const word of kept) {
    const next = out ? `${out} ${word}` : word
    if (next.length > MAX_CLASS) break
    out = next
  }
  return out || kept[0]?.slice(0, MAX_CLASS) || name.slice(0, MAX_CLASS)
}

/** Two names that shorten to the same thing are told apart by a number, in the order they were joined. */
function apart(shorts: readonly string[]): string[] {
  const seen = new Map<string, number>()
  return shorts.map(short => {
    const count = (seen.get(short) ?? 0) + 1
    seen.set(short, count)
    return count === 1 ? short : `${short} ${count}`
  })
}

export function schoolShorts(names: readonly string[]): string[] {
  return apart(names.map(schoolShort))
}

export function classShorts(names: readonly string[]): string[] {
  return apart(names.map(classShort))
}
