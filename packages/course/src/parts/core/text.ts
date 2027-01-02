// Rich text in a component's inputs: plain words, maths between dollar signs, code between backticks.
// "The slope of $y = 2x + 1$ is `2`" has three pieces.
import { mathsInWords } from './say-maths.js'

export interface Piece {
  kind: 'words' | 'maths' | 'code' | 'bold' | 'stress' | 'term'
  definition?: string
  body: string
}

/** A real dollar sign, as a price is kept: $ opens maths everywhere, and this opens none. It is drawn and read as $. A
 *  dollar written \\$ is the same, and so is one right before a number that would close what another opened: "$10 plus $2". */
export const DOLLAR = '\uFF04'
const kept = (text: string) => text.replace(/\\\$/g, DOLLAR)
const shownDollars = (words: string) => words.replaceAll(DOLLAR, '$')

export const fencedCode = (text: string): string | undefined =>
  /^\s*```[\w+-]*[ \t]*\r?\n([\s\S]*?)\r?\n```[ \t]*$/.exec(text)?.[1]

export function pieces(sent: string): Piece[] {
  const fenced = fencedCode(sent)
  if (fenced !== undefined) return [{ kind: 'code', body: fenced }]
  const text = kept(sent)
  const out: Piece[] = []
  const pattern = /\$([^$]+)\$(?!\d)|`([^`]+)`|``((?:[^`]|`(?!`))+)``|\*\*([^*]+)\*\*|\[\[([^|\]]+)\|([^\]]+)\]\]|(^|[\s("'\u201c\u2018])\*([^\s*`$](?:[^*`$\n]*[^\s*`$])?)\*(?![\p{L}\d*])/gu
  let at = 0
  for (const m of text.matchAll(pattern)) {
    // The mark before a stressed word belongs to the words. "2 * 3 * 4" has a space inside its stars, so it stays a sum.
    const start = m.index + (m[7]?.length ?? 0)
    if (start > at) out.push({ kind: 'words', body: shownDollars(text.slice(at, start)) })
    if (m[8]) out.push({ kind: 'stress', body: shownDollars(m[8]) })
    else if (m[5]) out.push({ kind: 'term', body: shownDollars(m[5]), definition: shownDollars(m[6]!) })
    else if (m[4]) out.push({ kind: 'bold', body: shownDollars(m[4]) })
    else out.push(m[1] !== undefined ? { kind: 'maths', body: m[1].replaceAll(DOLLAR, '\\$') } : { kind: 'code', body: (m[2] ?? m[3] ?? '').replaceAll(DOLLAR, '\\$') })
    at = m.index + m[0].length
  }
  if (at < text.length) out.push({ kind: 'words', body: shownDollars(text.slice(at)) })
  return out
}

/** The text with its marks taken off, for comparing two options and for counting length. */
export function plain(text: string): string {
  return pieces(text).map(p => p.body).join('').replace(/\s+/g, ' ').trim()
}

/** The text as it is read out: marks taken off and maths put into words ("x squared plus 9"). */
export function spoken(text: string): string {
  return pieces(text).map(p => (p.kind === 'maths' ? ` ${mathsInWords(p.body)} ` : p.body)).join('').replace(/\s+/g, ' ').replace(/ ([.,:;!?])/g, '$1').trim()
}

/** What is wrong with the marks in a piece of rich text, or null. */
export function markTrouble(text: string): string | null {
  if (fencedCode(text) !== undefined) return null
  // `${name}` in a line of code opens no maths, and \$ is a dollar sign shown as one, inside maths or out.
  const outside = text.replace(/``(?:[^`]|`(?!`))+``/g, '')
  const dollars = (outside.replace(/`[^`]*`/g, '').replace(/\\\$/g, '').match(/\$/g) ?? []).length
  if (dollars % 2 === 1) return 'has an odd number of $ signs, so its maths never closes. Put maths between two $ signs. A price like $5 is kept as a price'
  const ticks = (outside.match(/`/g) ?? []).length
  if (ticks % 2 === 1) return 'has an odd number of backticks, so its code never closes. Put code between two backticks'
  return null
}
