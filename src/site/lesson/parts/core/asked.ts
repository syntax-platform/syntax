// Parts what is asked from what is told, by punctuation alone, so it holds in any language.
import { stepOf } from '@syntax-platform/course/parts/core/steps'
import { plain } from '@syntax-platform/course/parts/core/text'

export interface Asked { setting: string; ask: string; after: string }

/** A few words are asked as they stand. More, with no question in them, are told until their last sentence. */
const SHORT = 90
const TWO_QUESTIONS = 110

const SPANS = /\$[^$]+\$|`[^`]+`|\[\[[^\]]+\]\]|\*\*[^*]+\*\*|\([^()]*\)|"[^"]*"|“[^“”]*”|„[^“”]*[“”]|«[^«»]*»|「[^「」]*」/gu
const ENDS = /[.!?…؟]+[*"”“»)\]]*(?=\s)|[。！？]+[」”)]*/gu
const ASKS = /[?？؟][*"”“»)\]]*$/u

/** Maths, code, quotes and brackets of the same length, with nothing in them that ends or asks. */
function hushed(text: string): string {
  return text.replace(SPANS, span => {
    const told = /^[$`[]/.test(span) ? null : /[.!?…。！？]([*"”“»)」]+)$/u.exec(span)
    return told ? `${'0'.repeat(span.length - told[0].length)}.${told[1]}` : '0'.repeat(span.length)
  })
}

/** "e.g." and "Dr." do not end a sentence. "It is 5 cm." and "Drag it to A." do. */
function shortened(before: string): boolean {
  const [, prior = '', word = ''] = /(?:(\S+)\s+)?(\S*)$/u.exec(before) ?? []
  if (/\d$/.test(prior)) return false
  if (/^\d+$/.test(word)) return !prior
  if (/\p{L}\.\p{L}/u.test(word)) return true
  if (/^\p{L}$/u.test(word)) return /^\p{Ll}$/u.test(word) || /^\p{Lu}/u.test(prior)
  return /^\p{Lu}[b-df-hj-np-tv-z]{1,2}$/u.test(word)
}

export function sentences(paragraph: string): { words: string; asks: boolean }[] {
  const quiet = hushed(paragraph)
  const out: { words: string; asks: boolean }[] = []
  let from = 0
  const take = (to: number) => {
    const words = paragraph.slice(from, to).trim()
    if (words) out.push({ words, asks: ASKS.test(quiet.slice(from, to).trim()) })
    from = to
  }
  for (const end of quiet.matchAll(ENDS)) {
    const to = end.index + end[0].length
    if (/^\s*\p{Ll}/u.test(quiet.slice(to))) continue
    if (end[0].startsWith('.') && end[0][1] !== '.' && shortened(quiet.slice(from, end.index))) continue
    take(to)
  }
  take(paragraph.length)
  return out
}

/** What is asked is the last question. With none, it is the last paragraph, or the last sentence of a long one. */
export function askedOf(text: string): Asked {
  const paragraphs = text.split(/\n+/).map(line => line.trim()).filter(Boolean)
  const all = paragraphs.flatMap((paragraph, at) => sentences(paragraph).map(sentence => ({ ...sentence, at })))
  let last = all.length - 1
  let from = last
  while (from >= 0 && !all[from]!.asks) from -= 1
  let to = from
  if (from >= 0) {
    const before = all[from - 1]
    if (before?.asks && before.at === all[from]!.at && plain(before.words + all[from]!.words).length <= TWO_QUESTIONS) from -= 1
  } else {
    // A note in brackets after what is asked is not the question.
    const noted = last > 0 && /^\(.*\)[.。]?$/su.test(all[last]!.words)
    if (noted) last -= 1
    to = last
    from = !noted && plain(paragraphs.at(-1) ?? '').length <= SHORT ? all.findIndex(sentence => sentence.at === all[last]?.at) : last
  }
  const join = (part: typeof all) => part.reduce((said, { words, at }, i) => said + (i ? (at === part[i - 1]!.at ? ' ' : '\n') : '') + words, '')
  return { setting: join(all.slice(0, Math.max(0, from))), ask: join(all.slice(Math.max(0, from), to + 1)), after: join(all.slice(to + 1)) }
}

/** A question in the parts it was written in: its words, and a program or lines of maths that have lines of their own. Those
 *  stand apart on the page too: run together, two equations are one wrong one, and a program loses its indents. */
export function standingIn(text: string): { text: string; stands: boolean }[] {
  const parts: { lines: string[]; stands: boolean }[] = []
  let fence = ''
  for (const line of text.split('\n')) {
    const opens = fence ? '' : /^\s*(```+|~~~+)/.exec(line)?.[1] ?? ''
    const stands = Boolean(fence || opens || stepOf(line))
    const last = parts.at(-1)
    if (last && (last.stands === stands || !line.trim())) last.lines.push(line)
    else parts.push({ lines: [line], stands })
    if (fence && line.trim() === fence) fence = ''
    else if (opens) fence = opens
  }
  return parts.map(({ lines, stands }) => ({ text: lines.join('\n').replace(/^\s*\n|\s+$/g, ''), stands })).filter(part => part.text)
}
