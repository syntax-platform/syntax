// Rich text in a component's inputs: plain words, maths between dollar signs, code between backticks.
// "The slope of $y = 2x + 1$ is `2`" has three pieces.
import { mathsInWords } from './say-maths.js'

export interface Piece {
  kind: 'words' | 'maths' | 'code' | 'bold' | 'stress' | 'term'
  definition?: string
  body: string
}

export function pieces(text: string): Piece[] {
  const out: Piece[] = []
  const pattern = /\$([^$]+)\$|`([^`]+)`|\*\*([^*]+)\*\*|\[\[([^|\]]+)\|([^\]]+)\]\]|(^|[\s("'\u201c\u2018])\*([^\s*`$](?:[^*`$\n]*[^\s*`$])?)\*(?![\p{L}\d*])/gu
  let at = 0
  for (const m of text.matchAll(pattern)) {
    // The mark before a stressed word belongs to the words. "2 * 3 * 4" has a space inside its stars, so it stays a sum.
    const start = m.index + (m[6]?.length ?? 0)
    if (start > at) out.push({ kind: 'words', body: text.slice(at, start) })
    if (m[7]) out.push({ kind: 'stress', body: m[7] })
    else if (m[4]) out.push({ kind: 'term', body: m[4], definition: m[5] })
    else if (m[3]) out.push({ kind: 'bold', body: m[3] })
    else out.push(m[1] !== undefined ? { kind: 'maths', body: m[1] } : { kind: 'code', body: m[2] ?? '' })
    at = m.index + m[0].length
  }
  if (at < text.length) out.push({ kind: 'words', body: text.slice(at) })
  return out
}

/** The text with its marks taken off, for comparing two options and for counting length. */
export function plain(text: string): string {
  return pieces(text).map(p => p.body).join('').replace(/\s+/g, ' ').trim()
}

/** What leads to a question and the question itself are one block, all as large, up to this many letters without their marks. */
export const QUESTION_HOLDS = 110

/** The text as it is read out: marks taken off and maths put into words ("x squared plus 9"). */
export function spoken(text: string): string {
  return pieces(text).map(p => (p.kind === 'maths' ? ` ${mathsInWords(p.body)} ` : p.body)).join('').replace(/\s+/g, ' ').replace(/ ([.,:;!?])/g, '$1').trim()
}

/** What is wrong with the marks in a piece of rich text, or null. */
export function markTrouble(text: string): string | null {
  // `${name}` in a line of code opens no maths.
  const dollars = (text.replace(/`[^`]*`/g, '').match(/\$/g) ?? []).length
  if (dollars % 2 === 1) return 'has an odd number of $ signs, so its maths never closes. Put maths between two $ signs, and write a real dollar as "dollars"'
  const ticks = (text.match(/`/g) ?? []).length
  if (ticks % 2 === 1) return 'has an odd number of backticks, so its code never closes. Put code between two backticks'
  return null
}
