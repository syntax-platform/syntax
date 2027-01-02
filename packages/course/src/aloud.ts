// What a voice says of a lesson. The server records it and the page plays it, and both take it from here, so a sentence is
// the same one for both. A sentence is a list of words as they are seen and as they are said: "$3x + 2$," is one word, and
// it is said "3 x plus 2,".
import type { PageDoc } from './doc.js'
import { fencedCode, pieces } from './parts/core/text.js'
import { introductionText, type IntroductionInput } from './lesson-types/core/introduction.js'
import { onlyTells } from './said.js'
import { codeAloud, mathsAloud, wordAloud } from './aloud-signs.js'
import { stepOf } from './parts/core/steps.js'

export interface AloudWord { seen: string; said: string; /** It is bold on the page, and is said so. */ weight?: true }
export interface AloudSentence {
  words: AloudWord[]
  /** How long it is quiet before the next one, in ms. A recording itself ends with its last sound. */
  rest: number
  /** It is only said, and printed nowhere, and what it points at (`pointsTo`). */
  extra?: true
  point?: string
}
export { onlyTells }
export { pointsTo, sameWriting, type Pointed } from './point.js'
export { graphWords, namedOnGraph } from './graph-words.js'

/** The breath after a sentence, a line of maths, the last sentence of an idea, before something is asked, and at the end of a
 *  page, where what its last word pointed at has to be seen. */
const REST = { sentence: 450, step: 550, idea: 750, question: 900, end: 1000 } as const

/** A longer sum is for the eye. */
const LONGEST_SUM = 90
/** More than this in one breath is nothing anybody reads out. */
const LONGEST = 600

/** More words than this in bold are a whole sentence, and then no word of it stands out. */
const MOST_BOLD = 4
const LIGHT = /^(?:an?|the|of|to|in|on|is|are|and|or|it|for|at|by)$/i
/** Bits of text that touch are one word: a sum and the comma after it. */
function wordsIn(line: string): AloudWord[] {
  const words: AloudWord[] = []
  let touches = false
  const add = (seen: string, said: string, weight = false) => {
    const last = words.at(-1)
    if (touches && last) { last.seen += seen; last.said += said; if (weight) last.weight = true }
    else words.push({ seen, said, ...(weight ? { weight: true as const } : {}) })
    touches = true
  }
  /** What stands in brackets is said between two breaths, and a point is its two numbers. */
  let inPair = false
  const breathe = () => { const last = words.at(-1); if (last && /\w$/.test(last.said)) last.said += ',' }
  const take = (text: string, bold: boolean) => {
    for (const { kind, body } of pieces(text)) {
      if (kind === 'maths') add(`$${body}$`, mathsAloud(body), bold)
      else if (kind === 'code') add(`\`${body}\``, codeAloud(body), bold)
      else if (kind === 'words') {
        if (/^\s/.test(body)) touches = false
        const parts = body.split(/\s+/).filter(Boolean)
        parts.forEach((part, n) => {
          const before = touches ? '' : words.slice(-2).map(({ said }) => said).join(' ')
          if (part.startsWith('(')) inPair = /^\(\S{1,4},$/.test(part)
          if (/^\(/.test(part) && !inPair && !touches) breathe()
          add(part, wordAloud(part, before, parts[n + 1]), bold && !LIGHT.test(part))
          if (/^\(.*\)$|^[^(]*\)$/.test(part) && !inPair && parts[n + 1]) breathe()
          touches = false
        })
        touches = /\S$/.test(body)
      } else take(body, body.split(/\s+/).length <= MOST_BOLD)
    }
  }
  take(line, false)
  return words
}

const ENDS = /[.!?]["')\u201d\u2019]*$/
const NOT_AN_END = /^(?:e\.g|i\.e|vs|etc|Mr|Mrs|Dr|St|no)\.$/i
function sentencesOf(words: readonly AloudWord[], last: number): AloudSentence[] {
  const all: AloudSentence[] = []
  let now: AloudWord[] = []
  words.forEach((word, n) => {
    now.push(word)
    const next = words[n + 1]
    if (next && !(ENDS.test(word.seen) && !NOT_AN_END.test(word.seen) && !/^[a-z]/.test(next.seen))) return
    all.push({ words: now, rest: next ? REST.sentence : last })
    now = []
  })
  return all
}
const isSaid = (one: AloudSentence) => /[a-z0-9]/i.test(saidOf(one)) && saidOf(one).length <= LONGEST

/** A text in the order it is read, sentence by sentence. Programs, tables and long sums are seen and not read. */
function rowsOf(text: string): AloudSentence[] {
  if (fencedCode(text) !== undefined) return []
  let inCode = false
  return text.split('\n').flatMap((raw): AloudSentence[] => {
    if (/^\s*```/.test(raw)) { inCode = !inCode; return [] }
    const row = raw.trim().replace(/^(?:[-*]|\d+[.)]|#{1,4}|>)\s+/, '')
    if (!row || inCode || /^\|/.test(row)) return []
    const words = wordsIn(row)
    const step = stepOf(row)
    if (step && saidOf({ words }).length > LONGEST_SUM) return []
    return sentencesOf(words, step ? REST.step : REST.idea).filter(isSaid)
  })
}
const asks = ({ words }: AloudSentence) => /\?["')\u201d\u2019*]*$/.test(words.at(-1)!.seen)
/** A question is waited for, and nothing is waited for after the last. */
const paced = (all: readonly AloudSentence[]): AloudSentence[] => all.map((one, n) => {
  const next = all[n + 1]
  const rest = !next ? 0 : asks(next) && !asks(one) ? REST.question : one.rest
  return rest === one.rest ? one : { ...one, rest }
})

/** The sentences of a text with Syntax's marks in it. */
export const aloud = (text: string): AloudSentence[] => paced(rowsOf(text))
/** A sentence as it is asked for and recorded: a word to a line, and one with weight in stars. */
export const saidOf = ({ words }: Pick<AloudSentence, 'words'>) => words.map(({ said, weight }) => (weight && said ? `*${said}*` : said)).join('\n')

type Written = { teach?: unknown; body?: unknown; prompt?: unknown; parts?: unknown }
export const sayings = (of: unknown) => (Array.isArray(of) ? of.flatMap(one => (typeof one?.say === 'string' ? [one.say as string] : [])) : [])
/** All a page tells, in the order it stands there: what is above, its explanation or its question. */
export function pageInWords(page: PageDoc): AloudSentence[] {
  const { teach, body, prompt, parts } = (page.input ?? {}) as Written
  if (page.kind === 'introduction') return rowsOf(introductionText(page.input as IntroductionInput))
  const above = (page.before ?? []).map(part => ('text' in part ? part.text : undefined))
  return [teach, ...above, body, ...sayings(parts), prompt].filter((text): text is string => typeof text === 'string').flatMap(rowsOf)
}

/** Something that is printed nowhere, sentence by sentence, with what it points at. */
export const ownLine = (say: string, point?: string): AloudSentence[] => aloud(say).map(one => ({ ...one, extra: true, ...(point ? { point } : {}) }))

/** What is said when a page opens. A page that asks nothing, an introduction or an explanation, is read out as it stands, so
 *  its words have to be good enough to say. A question is the learner's own to read, and nothing is said over it. */
export const pageAloud = (page: PageDoc): AloudSentence[] => (onlyTells(page) ? paced(pageInWords(page)).map((one, n, all) => (n === all.length - 1 ? { ...one, rest: REST.end } : one)) : [])
