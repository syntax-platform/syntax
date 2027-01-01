// The second look at a lesson that is right, before it is saved: the AI that wrote its explanations asks of each sentence
// whether it is simple and clear, and sends each fix as a sentence changed in place. Syntax marks the sentences it is
// sure about first, makes the changes, so every other word stays as it was, and checks them. What is left goes back
// once; then the best version that is right is kept.
import type { PageDoc } from './doc.js'
import { explanationsIn } from './plan.js'
import { proseOf, wordCount } from './said.js'

/** A fix: one sentence of the explanation, copied, and what takes its place. "" cuts it. */
export interface Change { sentence: string; becomes: string }
/** The fixes of one explanation. None is a good answer. */
export interface Looked { at: number; changes: Change[] }

/** How often an explanation goes back before the best version that is right is kept. */
export const LOOK_TRIES = 2
/** Words of prose a page may grow to in its fixes, or as many as it had before, if that was more. Only a warning: a page
 *  is never pushed shorter. */
const MOST_WORDS = 40

/** A sentence Syntax is sure is not simple and clear, and why. */
export interface Marked { sentence: string; why: string }

const LIKE_A_PERSON = /\b(?:graph|curve|parabola|bracket|equation|formula|table|loop|condition|program|computer|light|atoms?|molecules?)\s+(?:wants?|decides?|knows?|tries|likes?|cares?|turns)\b/i
const NOBODY_SAYS = /\b(?:utili[sz]e[sd]?|substitut(?:e|ing)|increment(?:s|ed)?|iterat(?:e|es|ing)|execut(?:e|es|ed)|accumulates?|propagates?|undergo(?:es)?|precedence|initiates?|regulates?|thereby|via|respectively|yields?|denotes?|in order to|it is important|note that|notice that|simply|obviously|crucial|powerful|fundamental)\b/i
const JOINERS = /, which\b|\bbecause\b|, so\b|;|\bso that\b|\btherefore\b|\bthus\b|\bsince\b|, and\b|, (?:making|giving|causing|meaning|leading|creating)\b/gi
/** A bit of maths small enough to sit in a sentence: a letter, a number, a point, or a letter equal to a number. */
const small = (maths: string) => {
  const flat = maths.replace(/\s|\\[,;! ]/g, '').replace(/\\frac\{\d+\}\{\d+\}/g, 'F')
  return flat.length <= 6 && (flat.match(/[=+<>×÷*/^]|\\frac|\\times|(?<=.)-/g) ?? []).length <= 1
}
/** The lines of prose in an explanation, with programs left out: each sentence, bullet and line of maths on its own. */
function linesOf(text: string) {
  return text.replace(/```[\s\S]*?```/g, '\n').split('\n').map(line => line.trim()).filter(Boolean)
    .map(line => ({ line, bullet: /^[-*] /.test(line), maths: /^\$\$/.test(line) || /^\$[^$]+\$[\s,.;:]*(?:so|and|gives)?[\s,.;:$\w=+\-()]*$/.test(line) && !/[a-z]{4,}/i.test(line.replace(/\$[^$]*\$/g, '').replace(/\b(?:so|and|gives)\b/g, '')) }))
}
const sentencesIn = (line: string) => line.split(/(?<=[.!?])\s+(?=[A-Z`$*(\d"])/).map(one => one.trim()).filter(Boolean)

/** A line of three dashes in a fix starts a new page: an idea that is needed is moved, not lost. */
const PAGE_BREAK = /\n[ \t]*-{3,}[ \t]*(?=\n|$)/
const pagesIn = (text: string) => text.split(PAGE_BREAK).map(part => part.trim()).filter(Boolean)
const mostWords = (text: string) => Math.max(0, ...pagesIn(text).map(part => wordCount(proseOf(part))))

/** The sentences of an explanation that Syntax is sure are not simple and clear. The AI judges the rest. */
export const unclear = (text: string): Marked[] => pagesIn(text).flatMap(unclearOnPage)

function unclearOnPage(text: string): Marked[] {
  const found: Marked[] = []
  const lines = linesOf(text)
  if (lines[0]?.maths) found.push({ sentence: lines[0].line, why: "It starts with maths before saying what we're looking at. Say that first." })
  // A run of bullets that are one sentence in pieces, or numbers that never say what they show.
  for (let n = 0; n < lines.length; n++) {
    if (!lines[n]!.bullet) continue
    let end = n
    while (lines[end + 1]?.bullet) end++
    const items = lines.slice(n, end + 1).map(({ line }) => line.replace(/^[-*] /, ''))
    const pieces = items.some(item => /^(?:then|and|so|or)\b|^[a-z]/.test(item)) || items.every(item => /\bgives\b|→/.test(item) && wordCount(proseOf(item)) <= 3)
    if (items.length > 1 && pieces) found.push({ sentence: lines.slice(n, end + 1).map(({ line }) => line).join('\n'), why: 'Bullets that are one sentence in pieces, or numbers that never say what they show. Write it as a sentence that says what they show.' })
    n = end
  }
  for (const { line, bullet, maths } of lines) {
    if (maths) continue
    for (const sentence of bullet ? [line.replace(/^[-*] /, '')] : sentencesIn(line)) {
      const words = wordCount(sentence)
      const big = [...sentence.matchAll(/\$([^$\n]+)\$/g)].filter(([, one]) => !small(one!))
      const joins = sentence.match(JOINERS)?.length ?? 0
      const why = [
        words > 25 && `It is ${words} words long.`,
        !bullet && big.length > 0 && 'Maths is run into it. Put the maths on its own line, and keep the sentence to words.',
        joins > 1 && 'It says two things. Say the one this page is for, simply. If the other is needed, give it its own page.',
        LIKE_A_PERSON.test(sentence) && 'A thing in it acts like a person. Say what happens to it.',
        NOBODY_SAYS.test(sentence) && `"${sentence.match(NOBODY_SAYS)![0]}" is a word nobody says out loud. Use the everyday one, or cut it.`,
        /\?$/.test(sentence) && 'A question nobody asked. Say the answer plainly.',
      ].filter((one): one is string => !!one)
      if (why.length) found.push({ sentence, why: why.join(' ') })
    }
  }
  return found
}

/** Where a sentence stands in a text, matched across spaces and line breaks. */
function locate(text: string, sentence: string): [number, number] | null {
  const squeezed: number[] = []
  let flat = ''
  for (let i = 0; i < text.length; i++) {
    if (/\s/.test(text[i]!) && (!flat || flat.endsWith(' '))) continue
    squeezed.push(i)
    flat += /\s/.test(text[i]!) ? ' ' : text[i]
  }
  const wanted = sentence.replace(/\s+/g, ' ').trim()
  const at = wanted ? flat.indexOf(wanted) : -1
  return at < 0 ? null : [squeezed[at]!, squeezed[at + wanted.length - 1]! + 1]
}

/** The explanation with its fixes made. A fix whose sentence is not in it is left out, and said. */
export function withChanges(text: string, changes: readonly Change[]): { text: string; missing: string[] } {
  const missing: string[] = []
  let now = text
  for (const { sentence, becomes } of changes) {
    const place = typeof sentence === 'string' ? locate(now, sentence) : null
    if (!place) { missing.push(String(sentence ?? '')); continue }
    const [from, to] = place
    const put = typeof becomes === 'string' ? becomes.trim() : ''
    // Spaces are tidied outside programs only, so code keeps its indents.
    now = (now.slice(0, from) + put + now.slice(to)).split(/(```[\s\S]*?```)/)
      .map((part, n) => (n % 2 ? part : part.replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').replace(/^ +| +$/gm, ''))).join('').trim()
  }
  return { text: now, missing }
}

/** What an explanation shows that has to stay: each program, worked line and bold word. */
const kept = (text: string) => [...text.matchAll(/```[\s\S]*?```|^\s*\$[^$\n]+\$.*$|\*\*[^*\n]+\*\*/gm)].map(([one]) => one.trim())
const flat = (text: string) => text.replace(/[*_`$\\\s]/g, '').toLowerCase()
/** The maths and code of a question that carry a number, as they could stand in an explanation. */
const sumsOf = (text: string) => new Set([...text.matchAll(/\$([^$\n]+)\$|`([^`\n]+)`/g)].map(([, maths, code]) => flat(maths ?? code ?? '')).filter(one => /\d/.test(one) && one.length > 4))

/** The question an explanation leads to. */
const questionAfter = (pages: readonly PageDoc[], at: number) => pages.slice(at + 1).find(page => page.kind !== 'text')
const asked = (page: PageDoc | undefined) => {
  const { prompt, code } = (page?.input ?? {}) as { prompt?: unknown; code?: unknown }
  return [prompt, code].filter(one => typeof one === 'string').join(' ')
}

/** What Syntax finds surely in an explanation: it works out the question that comes after it. */
export function answersNext(pages: readonly PageDoc[], at: number, text: string): string | null {
  const sums = sumsOf(asked(questionAfter(pages, at)))
  const done = [...sumsOf(text)].find(one => sums.has(one))
  return done ? `It works out ${done}, which the question after it asks, so that question is answered before it is asked. Take other numbers here.` : null
}

/** The words of a sentence that carry its meaning: not its code, maths or short words. */
const wordsOf = (text: string) => new Set(proseOf(text).toLowerCase().match(/[a-z']{3,}/g) ?? [])
const stops = (text: string) => (text.match(/[.!?](?=\s|$)/g) ?? []).length
/** A fix that is the same words with more full stops: it says nothing more plainly. */
export function onlySplit({ sentence, becomes }: Change): boolean {
  if (typeof becomes !== 'string' || stops(becomes) <= stops(sentence)) return false
  const old = wordsOf(sentence)
  const now = [...wordsOf(becomes)]
  const same = now.filter(word => old.has(word)).length
  return now.length > 0 && same / now.length >= 0.8 && same / Math.max(1, old.size) >= 0.7
}

const isChange = (one: unknown): one is Change => !!one && typeof one === 'object' && typeof (one as Change).sentence === 'string'

/** The explanations with their fixes made, and what is still wrong, by page. A page with no notes passed. */
export function lookedNotes(pages: readonly PageDoc[], sent: unknown): { texts: Map<number, string>; notes: Map<number, string[]> } {
  const given = new Map((Array.isArray(sent) ? sent : []).filter(one => one && typeof one === 'object').map(one => [Number((one as Looked).at), one as Partial<Looked>]))
  const texts = new Map<number, string>()
  const notes = new Map<number, string[]>()
  for (const { at, said } of explanationsIn(pages)) {
    const one = given.get(at)
    if (!one || !Array.isArray(one.changes)) {
      notes.set(at, ['Send it with its "changes", and "changes": [] if nothing needs fixing.'])
      continue
    }
    const found: string[] = []
    const changes = one.changes.filter(isChange)
    if (changes.length < one.changes.length) found.push('Each change needs "sentence", copied from the explanation, and "becomes".')
    const { text, missing } = withChanges(said, changes)
    texts.set(at, text)
    for (const change of changes.filter(onlySplit)) found.push(`"${change.becomes.trim()}": you split it. Say what it means instead, in plain words, as if the old sentence wasn't there.`)
    for (const sentence of missing) found.push(`"${sentence}" is not in the explanation. Copy the sentence exactly as it stands.`)
    const words = mostWords(text)
    if (words > Math.max(MOST_WORDS, wordCount(proseOf(said)))) found.push(`A page of it has ${words} words now, not counting maths and code, and about ${MOST_WORDS} is plenty. If it says two things, give the other its own page.`)
    for (const { sentence, why } of unclear(text)) found.push(`"${sentence}": ${why}`)
    const lost = kept(said).filter(part => !flat(text).includes(flat(part)))
    if (lost.length) found.push(`It lost ${lost.map(part => `"${part.length > 40 ? `${part.slice(0, 37)}...` : part}"`).join(', ')}. Keep every program, worked line and bold word, and change only the sentence where the gap is.`)
    const next = answersNext(pages, at, text)
    if (next) found.push(next)
    if (found.length) notes.set(at, [...new Set(found)])
  }
  return { texts, notes }
}

/** After the last try: each explanation with its fixes, if nothing is surely wrong with it, else as it was. */
export function bestLooked(pages: readonly PageDoc[], texts: ReadonlyMap<number, string>): Map<number, string> {
  const old = new Map(explanationsIn(pages).map(({ at, said }) => [at, said]))
  return new Map([...texts].filter(([at, text]) => {
    const said = old.get(at)
    if (said === undefined) return false
    const lost = kept(said).some(part => !flat(text).includes(flat(part)))
    const next = answersNext(pages, at, text) && !answersNext(pages, at, said)
    return !lost && !next && unclear(text).length <= unclear(said).length && mostWords(text) <= Math.max(MOST_WORDS, wordCount(proseOf(said))) + 15
  }))
}

/** The pages with each explanation in its new words. */
export function withExplained(pages: readonly PageDoc[], texts: ReadonlyMap<number, string>): PageDoc[] {
  const fields = new Map(explanationsIn(pages).map(({ at, field }) => [at, field]))
  return pages.map((page, at) => {
    const text = texts.get(at)
    const field = fields.get(at)
    return text === undefined || !field ? page : { ...page, input: { ...(page.input as object), [field]: text } } as PageDoc
  })
}

/** The pages with a new page wherever a fix started one: after a text page, or before the question that teaches. */
export function splitPages(pages: readonly PageDoc[]): PageDoc[] {
  const fields = new Map(explanationsIn(pages).map(({ at, field }) => [at, field]))
  return pages.flatMap((page, at) => {
    const field = fields.get(at)
    const said = field && (page.input as Record<string, unknown>)[field]
    const parts = typeof said === 'string' ? pagesIn(said) : []
    if (parts.length < 2) return [page]
    const told = parts.map(body => ({ kind: 'text', input: { body } }) as PageDoc)
    const kept = (text: string) => ({ ...page, input: { ...(page.input as object), [field!]: text } }) as PageDoc
    return field === 'body' ? [kept(parts[0]!), ...told.slice(1)] : [...told.slice(0, -1), kept(parts.at(-1)!)]
  })
}

/** The pages with each new page joined back into the one it came from, for when the lesson has no room for it. */
export function joinedPages(pages: readonly PageDoc[]): PageDoc[] {
  const fields = new Map(explanationsIn(pages).map(({ at, field }) => [at, field]))
  return pages.map((page, at) => {
    const field = fields.get(at)
    const said = field && (page.input as Record<string, unknown>)[field]
    return typeof said === 'string' && PAGE_BREAK.test(said) ? { ...page, input: { ...(page.input as object), [field!]: pagesIn(said).join('\n\n') } } as PageDoc : page
  })
}
