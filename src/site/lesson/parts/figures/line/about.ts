import { plain } from '@syntax-platform/course/parts/core/text'

const NUMBER = '([-−]?\\d+(?:[.,]\\d+)*|zero)'
const BESIDE = new RegExp(`(\\d\\s+|how (?:much|many)\\s+(?:\\p{L}+\\s+)?)?(?:\\p{L}+ than(?: or equal to)?|\\bat least|\\bat most|\\babove|\\bbelow|\\b(?:left|right) of|[<>≤≥])\\s*${NUMBER}(?![\\d/])`, 'giu')
const BETWEEN = new RegExp(`\\bbetween ${NUMBER} and ${NUMBER}(?![\\d/])`, 'iu')
const valueOf = (text: string) => (/zero/i.test(text) ? 0 : Number(text.replace('−', '-').replace(/,/g, '')))

/** The values a question compares with: −2 in "Which of these are more than −2?". "3 more than −2" asks for a sum. */
export function comparedWith(question: string): number[] {
  const text = plain(question.replace(/\\(?:leq?|geq?|lt|gt)\b ?/g, sign => (sign.includes('l') ? '< ' : '> ')))
  const pair = BETWEEN.exec(text)
  if (pair) return [valueOf(pair[1]!), valueOf(pair[2]!)].sort((a, b) => a - b)
  const all = [...text.matchAll(BESIDE)].filter(found => !found[1]).map(found => valueOf(found[2]!))
  return new Set(all).size === 1 ? [all[0]!] : []
}

/** The part of the line that is right, from the value the question compares with. An open end is null. */
export function partOf(asked: readonly number[], right: readonly number[], wrong: readonly number[]): { from: number | null; to: number | null } | null {
  const [one, other] = asked
  if (one === undefined || !right.length) return null
  if (other !== undefined) return right.every(at => at >= one && at <= other) && wrong.every(at => at <= one || at >= other) ? { from: one, to: other } : null
  if (right.every(at => at >= one) && wrong.every(at => at <= one)) return { from: one, to: null }
  if (right.every(at => at <= one) && wrong.every(at => at >= one)) return { from: null, to: one }
  return null
}
