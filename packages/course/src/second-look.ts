// The second look at a lesson that is right, before it is saved: the AI that wrote its explanations reads each from big
// to small, and sends every page that fails said again whole. Syntax marks what it is sure of first, and checks each page
// it gets back. What is left goes back once; then the best version that is right is kept.
import type { PageDoc } from './doc.js'
import { explanationsIn } from './plan.js'
import { proseOf, saidIn, TELLING, wordCount } from './said.js'
import { answerIn } from './craft.js'

export { mendsLine, plainReplies, repliesOn, replyMarks, withReplies, type Resaid } from './replies.js'

/** One explanation said again: the whole page, and what was wrong with it. A good page is not sent. */
export interface Looked { at: number; page: string; wrong?: string }

/** How often an explanation goes back before the best version that is right is kept. */
export const LOOK_TRIES = 2
/** Words of prose a page may grow to in its fixes, or as many as it had before, if that was more. */
const MOST_WORDS = TELLING.oneIdea

/** A sentence Syntax is sure is not simple and clear, and why. */
export interface Marked { sentence: string; why: string }

const LIKE_A_PERSON = /\b(?:graph|curve|parabola|bracket|equation|formula|table|loop|condition|program|computer|light|atoms?|molecules?)\s+(?:wants?|decides?|knows?|tries|cares?|turns)\b/i
const NOBODY_SAYS = /\b(?:utili[sz]e[sd]?|substitut(?:e|ing)|increment(?:s|ed)?|iterat(?:e|es|ing)|execut(?:e|es|ed)|accumulates?|propagates?|undergo(?:es)?|precedence|initiates?|regulates?|thereby|via|respectively|yields?|denotes?|in order to|it is important|note that|notice that|simply|obviously|crucial|powerful|fundamental)\b/i
const JOINERS = /, which\b|\bbecause\b|, so\b|;|\bso that\b|\btherefore\b|\bthus\b|\bsince\b|\buntil\b|, and\b|, (?!(?:every|no|some|any)?thing\b|including\b|according\b|during\b|string\b|spring\b|morning\b|evening\b)[a-z]+ing\b/gi
/** What a page that says several things is told. It asks for pages, never for fewer words: fewer, longer sentences are
 *  the same page. */
export const SAY_SEVERAL = 'This page says several things. Give each its own page, in order, with --- on a line of its own between them, and give each idea room to be explained. A page that says one thing stays one page.'
/** A bit of maths small enough to sit in a sentence: a letter, a number, a point, or a letter equal to a number. */
const small = (maths: string) => {
  const flat = maths.replace(/\s|\\[,;! ]/g, '').replace(/\\frac\{\d+\}\{\d+\}/g, 'F')
  return flat.length <= 6 && (flat.match(/[=+<>×÷*/^]|\\frac|\\times|(?<=.)-/g) ?? []).length <= 1
}
/** "Here, you will combine...", "Over four lessons, you will learn...": words about the lesson. */
const ANNOUNCES = /\b(?:here|in this (?:course|lesson|section)|(?:over|after|in) (?:the next |these )?\w+ lessons|by the end(?: of [^,.]+)?),? you(?:'ll|\u2019ll| will)\b|\byou(?:'ll|\u2019ll| will) (?:also )?(?:learn|see how|find out|discover|practi[sc]e|explore)\b/i
/** The lines of prose in an explanation, with programs left out: each sentence, bullet and line of maths on its own. */
function linesOf(text: string) {
  return text.replace(/```[\s\S]*?```/g, '\n').split('\n').map(line => line.trim()).filter(Boolean)
    .map(line => ({ line, bullet: /^[-*] /.test(line), maths: /^\$\$/.test(line) || /^\$[^$]+\$[\s,.;:]*(?:so|and|gives)?[\s,.;:$\w=+\-()]*$/.test(line) && !/[a-z]{4,}/i.test(line.replace(/\$[^$]*\$/g, '').replace(/\b(?:so|and|gives)\b/g, '')) }))
}
/** Another case begins on the same page. */
const NEXT_CASE = /^(?:now|next|but|and)?,?\s*(?:suppose|imagine|what if|say)\b/i
const sentencesIn = (line: string) => line.split(/(?<=[.!?])\s+(?=[A-Z`$*(\d"])/).map(one => one.trim()).filter(Boolean)

/** A line of three dashes in a fix starts a new page: an idea that is needed is moved, not lost. */
const PAGE_BREAK = /\n[ \t]*-{3,}[ \t]*(?=\n|$)/
const pagesIn = (text: string) => text.split(PAGE_BREAK).map(part => part.trim()).filter(Boolean)
const mostWords = (text: string) => Math.max(0, ...pagesIn(text).map(part => wordCount(proseOf(part))))

/** What Syntax is sure is wrong with an explanation, sentence by sentence. `earlier`: the explanations before it in the
 *  lesson. The AI judges the rest. */
export const unclear = (text: string, earlier: readonly string[] = []): Marked[] =>
  pagesIn(text).flatMap(page => [...unclearOnPage(page), ...orderOnPage(page, earlier)])

const content = (text: string) => new Set([...wordsOf(text)].filter(word => !COMMON.has(word)))
const COMMON = new Set(['the', 'and', 'that', 'this', 'with', 'for', 'from', 'are', 'was', 'you', 'your', 'its', "it's", 'has', 'have', 'one', 'two', 'each', 'into', 'then', 'when', 'not', 'but', 'all', 'can', 'what', 'which', 'there', 'them', 'they'])
const alike = (a: Set<string>, b: Set<string>) => {
  const same = [...a].filter(word => b.has(word)).length
  return same / Math.max(1, new Set([...a, ...b]).size)
}
const sentencesOf = (text: string) => linesOf(text).filter(({ maths }) => !maths).flatMap(({ line, bullet }) => (bullet ? [line.replace(/^[-*] /, '')] : sentencesIn(line)))
/** Names a lesson gives one turn of a loop. One name is used all the way through. */
const TURN = /\b(?:each|every|per|one|the (?:first|next|last|second|third))\s+(run|pass|time round|iteration|turn|cycle|go)\b/gi

/** What is sure about the order of a page: a word used before it is named, two names for one thing, something said
 *  twice, or said already on an earlier page. */
function orderOnPage(text: string, earlier: readonly string[]): Marked[] {
  const found: Marked[] = []
  const sentences = sentencesOf(text)
  const before = earlier.join('\n').toLowerCase()
    const first = sentences[0] ?? ''
  const shown = /^\s*(?:```|\$)/.test(text)
  // Only a name that opens the page, in its first three words: "A **while loop** runs...", not "The part after if is the **condition**".
  const opening = first.split(/\s+/).slice(0, 3).join(' ')
  for (const [, word] of shown ? [] : opening.matchAll(/\*\*([^*\n]+)\*\*/g)) {
    if (!before.includes(word!.toLowerCase())) found.push({ sentence: first, why: `It names "${word}" before the page shows what it is. Show the thing first, then name it.` })
  }
  for (const [, word] of text.matchAll(/\*\*([^*\n]+)\*\*/g)) {
    const named = sentences.findIndex(sentence => sentence.includes(`**${word}**`))
    const used = sentences.findIndex(sentence => new RegExp(`(?<![*\\w])${word!.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![*\\w])`, 'i').test(proseOf(sentence.replaceAll(`**${word}**`, ''))))
    if (used >= 0 && used < named && !before.includes(word!.toLowerCase())) found.push({ sentence: sentences[used]!, why: `"${word}" is used here, before it is named. Show the thing first, then name it.` })
  }
  const turns = [...new Set([...text.matchAll(TURN)].map(([, name]) => name!.toLowerCase()))]
  if (turns.length > 1) found.push({ sentence: sentences.find(sentence => new RegExp(`\\b${turns[1]}\\b`, 'i').test(sentence)) ?? sentences[0]!, why: `It calls one turn of the loop ${turns.map(name => `"${name}"`).join(' and ')}. Use one name all the way through.` })
  const told = earlier.flatMap(sentencesOf).map(sentence => ({ sentence, words: content(sentence) }))
  sentences.forEach((sentence, n) => {
    const words = content(sentence)
    if (words.size < 6) return
    const twin = sentences.slice(0, n).find(other => alike(content(other), words) >= 0.7)
    if (twin) found.push({ sentence, why: `It says again what "${twin}" says. Say it once.` })
    else if (told.some(one => one.words.size >= 5 && alike(one.words, words) >= 0.7)) found.push({ sentence, why: 'An earlier page says this already. Leave it out, or take it further.' })
  })
  return found
}

function unclearOnPage(text: string): Marked[] {
  const found: Marked[] = []
  const lines = linesOf(text)
  const told = wordCount(proseOf(text))
  if (told > TELLING.oneIdea) found.push({ sentence: sentencesOf(text)[0] ?? text.slice(0, 60), why: `It tells ${told} words. ${SAY_SEVERAL}` })
  // A harder case named after the sums, with none of it worked out.
  const sums = lines.flatMap(({ maths }, n) => (maths ? [n] : []))
  lines.forEach(({ line, maths, bullet }, n) => {
    if (maths || bullet || sums.length < 2 || n < sums[1]!) return
    const added = sentencesIn(line).find(sentence => NEXT_CASE.test(sentence) || (n > sums.at(-1)! && /^(?:if|when)\b/i.test(sentence)))
    if (added) found.push({ sentence: added, why: 'It names another case and never shows one worked out. Give that case its own page with its own numbers, after --- on a line of its own, or cut it.' })
  })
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
    // A line of code written outside a block is code, not a sentence.
    if (maths || /[{}]|\w\([^)]*\);?\s*$/.test(line)) continue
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
        /^(?:but |so |and )?(?:why|what happens|what if|how come)\b.*\?$/i.test(sentence) && 'A question nobody asked. Say the answer plainly.',
      ].filter((one): one is string => !!one)
      if (why.length) found.push({ sentence, why: why.join(' ') })
    }
  }
  return found
}

const flat = (text: string) => text.replace(/[*_`$\\\s]/g, '').toLowerCase()
/** What a page said again must keep: each program, and each word in bold that a later page uses. A worked line or an
 *  example may change, so a hard proof is not kept for its own sake. */
function needed(pages: readonly PageDoc[], at: number, said: string): string[] {
  const later = pages.slice(at + 1).map(saidIn).join('\n').toLowerCase()
  return [...[...said.matchAll(/```[\s\S]*?```/g)].map(([one]) => one.trim()), ...[...said.matchAll(/\*\*([^*\n]+)\*\*/g)].map(([, word]) => word!).filter(word => later.includes(word.toLowerCase()))]
}
const lostFrom = (pages: readonly PageDoc[], at: number, said: string, text: string) => needed(pages, at, said).filter(part => !flat(text).includes(flat(part)))
/** A new page that starts by pointing back, or is one thin line, does not stand alone. */
const POINTS_BACK = /^(?:these|this|that|those|it|they|them|its|their|then|so|and|but)\b/i
const leaning = (text: string) => pagesIn(text).slice(1).filter(part => POINTS_BACK.test(part) || (wordCount(proseOf(part)) < 6 && !/```|\$/.test(part)))
/** The maths and code of a question that carry a number, as they could stand in an explanation. */
const sumsOf = (text: string) => new Set([...text.matchAll(/\$([^$\n]+)\$|`([^`\n]+)`/g)].map(([, maths, code]) => flat(maths ?? code ?? '')).filter(one => /\d/.test(one) && one.length > 4))

/** What a page that says what the course will do is told. It stays, as the page of what the subject is. */
export const opensCourse = (text: string): string | null => ANNOUNCES.test(text)
  ? 'This page tells them what the course will do. It stays, and Syntax puts the page of what they will learn after it, so say that nowhere here. Write it new, as what the subject is, and keep none of its old sentences: show it first, something that happens with real numbers or a small real piece, then give its name. 45 words at most.'
  : null

const STORY = /^(?:suppose|imagine|say|picture|think of|you want)\b/i
const NUMBER_SAID = /\d|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|twelve|twenty|hundred)\b(?! (?:\w+ )?(?:plans?|lines?|equations?|friends?|shops?|cars?|things?)\b)/i
/** "Suppose two phone plans charge different fees." and then y = 3x + 2: a story that never gives its numbers, and sums
 *  that are not about it. */
export const storyDropped = (text: string): string | null => {
  if (!STORY.test(text) || !/\$[^$\n]*\d[^$\n]*\$/.test(text) || NUMBER_SAID.test(proseOf(text))) return null
  return /\$[a-zA-Z]\$/.test(text) ? null : 'It begins with a story and then drops it: the story has no numbers, and the maths is not about it. Give the story its numbers, say what each letter means in it, and use those in the equations: "One plan costs 10 dollars, and 2 dollars for each gigabyte: $y = 2x + 10$." Or leave the story out.'
}

/** A first page that gives a name with nothing to see: no number and no code. */
const NAMES = /\b(?:(?:is|are) )?called (?:an? |the )?\*{0,2}\w|^\W*(?:an?|the) [\w’' -]{2,40}\b(?:is|are) (?:an?|the) \w+ (?:in which|that|where|which|of)\b/i
export const namesFirst = (text: string): string | null => NAMES.test(text) && !/\d|`/.test(text)
  ? 'It gives a name with nothing to see. Show the thing first, with numbers they can check or a small real piece of it, then give its name.'
  : null

/** The question an explanation leads to. */
const questionAfter = (pages: readonly PageDoc[], at: number) => pages.slice(at + 1).find(page => page.kind !== 'text')
const asked = (page: PageDoc | undefined) => {
  const { prompt, code } = (page?.input ?? {}) as { prompt?: unknown; code?: unknown }
  return [prompt, code].filter(one => typeof one === 'string').join(' ')
}

/** What Syntax finds surely in an explanation: it works out the question that comes after it. */
export function answersNext(pages: readonly PageDoc[], at: number, text: string): string | null {
  const question = questionAfter(pages, at)
  const sums = sumsOf(asked(question))
  const done = [...sumsOf(text)].find(one => sums.has(one))
  if (done) return `It works out ${done}, which the question after it asks, so that question is answered before it is asked. Take other numbers here.`
  const answer = answerIn(text, question)
  return answer === undefined ? null : `It already says ${answer}, the answer to the question after it, so that question is answered before it is asked. Stop before the answer.`
}

/** A sentence that joins three claims or more: "It runs until x stops, and the loop ends, saving time." */
export const packedIn = (text: string) => sentencesOf(text).find(sentence => (proseOf(sentence).match(JOINERS)?.length ?? 0) > 1)
/** A long page said again as fewer, longer sentences, one of them packed: the same page, not a split. */
export function packed(old: string, now: string): boolean {
  return wordCount(proseOf(old)) > TELLING.oneIdea && pagesIn(now).length < 2 && sentencesOf(now).length < sentencesOf(old).length && !!packedIn(now)
}

/** The words of a sentence that carry its meaning: not its code, maths or short words. */
const wordsOf = (text: string) => new Set(proseOf(text).toLowerCase().match(/[a-z']{3,}/g) ?? [])
const stops = (text: string) => (text.match(/[.!?](?=\s|$)/g) ?? []).length
/** A page said again in the same words with more full stops: it says nothing more plainly. */
export function onlySplit(old: string, now: string): boolean {
  if (stops(now) <= stops(old)) return false
  const before = wordsOf(old)
  const after = [...wordsOf(now)]
  const same = after.filter(word => before.has(word)).length
  return after.length > 0 && same / after.length >= 0.8 && same / Math.max(1, before.size) >= 0.7
}

/** The explanations as they were sent back, and what is still wrong, by page. A page with no notes passed. An explanation
 *  that was not sent stays as it is, unless Syntax marked something in it. */
export function lookedNotes(pages: readonly PageDoc[], sent: unknown): { texts: Map<number, string>; notes: Map<number, string[]> } {
  // An entry with only what is said aloud is no explanation said again.
  const given = new Map((Array.isArray(sent) ? sent : []).filter(one => one && typeof one === 'object' && !(Array.isArray((one as { aloud?: unknown }).aloud) && !('page' in one))).map(one => [Number((one as Looked).at), one as Partial<Looked>]))
  const texts = new Map<number, string>()
  const notes = new Map<number, string[]>()
  const told = explanationsIn(pages)
  for (const { at, said } of told) {
    const earlier = told.filter(one => one.at < at).map(one => texts.get(one.at) ?? one.said)
    const page = given.get(at)?.page
    if (typeof page !== 'string' || !page.trim()) {
      const marked = unclear(said, earlier)
      if (marked.length) notes.set(at, ['Syntax marked this page, so send it said again as "page".', ...marked.map(({ sentence, why }) => `"${sentence}": ${why}`)])
      continue
    }
    const text = page.trim()
    texts.set(at, text)
    const found: string[] = []
    if (onlySplit(said, text)) found.push('You split it. Say what it means instead, in plain words, as if the old page was not there.')
    const words = mostWords(text)
    if (words > Math.max(MOST_WORDS, wordCount(proseOf(said)))) found.push(`A page of it has ${words} words now, not counting maths and code. ${SAY_SEVERAL}`)
    if (packed(said, text)) found.push(`It says the same things in fewer, longer sentences. ${SAY_SEVERAL}`)
    for (const { sentence, why } of unclear(text, earlier)) found.push(`"${sentence}": ${why}`)
    for (const part of leaning(text)) found.push(`The page after --- begins "${part.slice(0, 40)}". A new page has to make sense on its own: say what it is about.`)
    const lost = lostFrom(pages, at, said, text)
    if (lost.length) found.push(`It lost ${lost.map(part => `"${part.length > 40 ? `${part.slice(0, 37)}...` : part}"`).join(', ')}, which the lesson needs. Keep the program, and every word a later page uses.`)
    const next = answersNext(pages, at, text)
    if (next) found.push(next)
    if (found.length) notes.set(at, [...new Set(found)])
  }
  return { texts, notes }
}

/** After the last try: each explanation as it was sent back, if nothing is surely wrong with it, else as it was. */
export function bestLooked(pages: readonly PageDoc[], texts: ReadonlyMap<number, string>): Map<number, string> {
  const old = new Map(explanationsIn(pages).map(({ at, said }) => [at, said]))
  return new Map([...texts].filter(([at, text]) => {
    const said = old.get(at)
    if (said === undefined) return false
    const next = answersNext(pages, at, text) && !answersNext(pages, at, said)
    return !lostFrom(pages, at, said, text).length && !next && !leaning(text).length && unclear(text).length <= unclear(said).length && mostWords(text) <= Math.max(MOST_WORDS, wordCount(proseOf(said))) + 15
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

/** The pages with what is only said beside each, as the second look sent it. It is checked with the lesson. */
export function withAloud(pages: readonly PageDoc[], sent: unknown): PageDoc[] {
  const lines = new Map((Array.isArray(sent) ? sent : []).filter(one => one && typeof one === 'object' && Array.isArray((one as { aloud?: unknown }).aloud))
    .map(one => [Number((one as { at: unknown }).at), (one as { aloud: unknown[] }).aloud]))
  return pages.map((page, at) => (lines.has(at) ? { ...page, aloud: lines.get(at) } as PageDoc : page))
}

type Line = { when?: unknown; after?: unknown }
/** Which of a split page's parts a spoken line goes with: the one with its words, the first for a greeting or an opening, the last otherwise. */
const lineIn = (line: Line, parts: readonly string[]) => {
  if (typeof line.after === 'string' && line.after.trim()) {
    const at = parts.findIndex(part => part.toLowerCase().includes((line.after as string).trim().toLowerCase()))
    if (at >= 0) return at
  }
  return line.when === 'hello' || line.when === 'opened' ? 0 : parts.length - 1
}

/** Which part of a split page its title is about: the one with most of its words, the first when none has more. */
const titled = (title: string, parts: readonly string[]) => {
  const words = [...content(title)]
  const shared = parts.map(part => words.filter(word => part.toLowerCase().includes(word.replace(/s$/, ''))).length)
  return shared.indexOf(Math.max(...shared))
}

/** The pages with a new page wherever a fix started one: after a text page, or before the question that teaches. */
export function splitPages(pages: readonly PageDoc[]): PageDoc[] {
  const fields = new Map(explanationsIn(pages).map(({ at, field }) => [at, field]))
  return pages.flatMap((page, at) => {
    const field = fields.get(at)
    const said = field && (page.input as Record<string, unknown>)[field]
    const parts = typeof said === 'string' ? pagesIn(said) : []
    if (parts.length < 2) return [page]
    const { aloud, ...rest } = page as PageDoc & { aloud?: unknown }
    const told = parts.map(body => ({ kind: 'text', input: { body } }) as PageDoc)
    const { title } = page.input as { title?: unknown }
    const home = typeof title === 'string' && field === 'body' ? titled(title, parts) : 0
    const kept = (text: string) => ({ ...rest, input: { ...(page.input as object), [field!]: text } }) as PageDoc
    const split = home
      ? [{ ...rest, input: { ...Object.fromEntries(Object.entries(page.input as object).filter(([key]) => key !== 'title')), body: parts[0] } } as PageDoc, ...told.slice(1).map((one, n) => (n + 1 === home ? { ...one, input: { title, ...one.input as object } } as PageDoc : one))]
      : field === 'body' ? [kept(parts[0]!), ...told.slice(1)] : [...told.slice(0, -1), kept(parts.at(-1)!)]
    if (!Array.isArray(aloud)) return split
    return split.map((one, n) => {
      const mine = aloud.filter(line => lineIn(line as Line, parts) === n)
      return mine.length ? { ...one, aloud: mine } as PageDoc : one
    })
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

const KEYWORDS = new Set(['if', 'elif', 'for', 'while', 'return', 'def', 'class', 'switch', 'catch', 'function', 'not', 'and', 'or', 'in', 'print', 'println'])
/** The code a question wants from the learner: its solution, the answer to each hole or gap. */
const answerCode = (input: Record<string, unknown>): string => {
  const { solution, holes, answers, files } = input as { solution?: unknown; holes?: unknown; answers?: unknown; files?: unknown }
  return [solution, ...(Array.isArray(holes) ? holes.map(hole => (hole as { answer?: unknown })?.answer) : []), ...(Array.isArray(answers) ? answers : []), ...(Array.isArray(files) ? files.map(file => (file as { solution?: unknown })?.solution) : [])]
    .filter((one): one is string => typeof one === 'string').join('\n')
}
/** What a page holds for the learner to read before they answer: everything but what they must give. */
const heldOn = (input: Record<string, unknown>) => {
  const { solution: _s, holes: _h, answers: _a, tests: _t, files, ...shown } = input as Record<string, unknown>
  return JSON.stringify(shown) + (Array.isArray(files) ? files.map(file => String((file as { code?: unknown })?.code ?? '')).join('\n') : '')
}
/** The calls a question wants the learner to write, that no page before it and nothing on it shows: get(), items().
 *  Names the answer makes itself, and words every program uses, are left out. */
export function unshownCalls(pages: readonly PageDoc[], at: number): string[] {
  const input = (pages[at]?.input ?? {}) as Record<string, unknown>
  const code = answerCode(input)
  if (!code) return []
  const made = new Set([...code.matchAll(/\b(?:def|function|void|int|String|boolean|double|static|class)\s+([A-Za-z_]\w*)/g)].map(([, name]) => name!))
  const held = [...pages.slice(0, at).map(page => JSON.stringify(page.input ?? {})), heldOn(input)].join('\n')
  const calls = [...new Set([...code.matchAll(/(\.?)([A-Za-z_]\w*)\s*\(/g)].map(([, dot, name]) => `${dot}${name}`))]
  return calls.filter(call => {
    const name = call.replace(/^\./, '')
    if (KEYWORDS.has(name) || made.has(name)) return false
    return !new RegExp(`(?:\\.|\\b)${name}\\s*\\(|\\.${name}\\b`).test(held)
  }).map(call => `${call}()`)
}

/** `guess = guess + 1`, `total += price`: to somebody new it reads as a sum that cannot be true. */
const CHANGES_ITSELF = /(?<![\w.])([A-Za-z_]\w*) *(?:= *\1 *[-+*\/] *[\w"'.]+|[-+*]= *[\w"'.]+|\+\+)/
/** The first line of a question that changes a value by itself, where no page before has one. */
export function unshownChange(pages: readonly PageDoc[], at: number): string | null {
  const codeOf = (page: PageDoc | undefined) => [page?.input, page?.before].map(part => JSON.stringify(part ?? {}).replaceAll('\\n', '\n').replaceAll('\\"', '"')).join('\n')
  if (pages[at]?.kind !== 'text') return null
  const end = pages.findIndex((page, n) => n > at && page.kind === 'text')
  const first = pages.findIndex(page => !!(page.input as { language?: unknown }).language && CHANGES_ITSELF.test(codeOf(page)) || page.kind === 'text' && CHANGES_ITSELF.test(codeOf(page)))
  // A page to read explains it itself.
  if (first <= at || (end >= 0 && first > end) || ['text', 'read-code'].includes(pages[first]!.kind)) return null
  return `A question after it has \`${CHANGES_ITSELF.exec(codeOf(pages[first]))![0]}\`, and no page of this lesson explains a line like that. To somebody new it looks like a sum that cannot be true. Show one here with its real values: "\`score\` is 2. Python works out \`score + 1\` first, and that is 3. Then it keeps 3 under the name \`score\`."`
}

/** What Syntax finds surely in an explanation: the question it leads to asks for code that no page has shown working. */
export function unshownNext(pages: readonly PageDoc[], at: number): string | null {
  const next = pages[at]?.kind === 'text' ? pages.findIndex((page, n) => n > at && page.kind !== 'text') : at
  const calls = next < 0 ? [] : unshownCalls(pages, next)
  return calls.length ? `The question after it asks for ${calls.map(call => `\`${call}\``).join(' and ')}, and no page shows ${calls.length === 1 ? 'it' : 'them'} working. Show a small piece of code doing it here, and what it gives.` : null
}
