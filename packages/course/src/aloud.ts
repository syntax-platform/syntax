// What a voice says of a lesson. The server records it and the page plays it, and both take it from here, so a sentence is
// the same one for both. A sentence is a list of words as they are seen and as they are said: "$3x + 2$," is one word, and
// it is said "3 x plus 2,".
import type { PageDoc } from './doc.js'
import { repliesOf } from './lesson.js'
import type { LessonTypes } from './lesson-types.js'
import { fencedCode, pieces } from './parts/core/text.js'
import { mathsInWords } from './parts/core/say-maths.js'
import { stepOf } from './parts/core/steps.js'

export interface AloudWord { seen: string; said: string }
export interface AloudSentence { /** The line of the text it stands in. */ line: number; words: AloudWord[] }

/** What the lesson itself says to an answer, on every page alike. */
export const ALWAYS_SAID = ['Correct.', 'Not yet.', 'Not quite.', "Here's the answer.", "You'll see this one again at the end.", "That's not it. Read the question once more."] as const
/** A longer sum is for the eye. */
const LONGEST_SUM = 90
/** More than this in one breath is nothing anybody reads out. */
const LONGEST = 600

const SIGNS: readonly [RegExp, string][] = [
  [/!=/g, ' is not equal to '], [/==/g, ' is equal to '], [/>=/g, ' greater than or equal to '], [/<=/g, ' less than or equal to '],
  [/\+=/g, ' plus equals '], [/-=/g, ' minus equals '], [/=/g, ' equals '], [/>/g, ' greater than '], [/</g, ' less than '],
  [/\belif\b/g, 'else if'], [/\bstr\b/g, 'string'], [/\brandint\b/g, 'rand int'], [/\bdef\b/g, 'deff'], [/\.py\b/g, ' dot pie'],
  [/\+/g, ' plus '], [/\*/g, ' times '], [/\s-\s/g, ' minus '], [/%/g, ' percent '], [/_/g, ' '], [/[()[\]{}"'`:;,#\\]/g, ' '], [/\.(?=\w)/g, ' dot '],
]
const codeInWords = (code: string) => SIGNS.reduce((said, [sign, words]) => said.replace(sign, words), code)
  .replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\s+/g, ' ').trim()

const COMPARED: readonly [RegExp, string][] = [
  [/\\leq?(?![a-zA-Z])|≤/g, ' less than or equal to '], [/\\geq?(?![a-zA-Z])|≥/g, ' greater than or equal to '],
  [/\\neq?(?![a-zA-Z])|≠/g, ' is not equal to '], [/\\approx|≈/g, ' is about '], [/\\pm|±/g, ' plus or minus '],
  [/\\%/g, ' percent '], [/\\\$/g, '$'], [/</g, ' less than '], [/>/g, ' greater than '], [/−/g, '-'],
]
/** Maths for the ear: a bracket is a breath, a number before one is "times", and a point is its two numbers. */
function mathsAloud(latex: string): string {
  const bare = latex.replace(/\\(?:left|right|displaystyle)(?![a-zA-Z])/g, '').replace(/\\(?:text|mathrm|boldsymbol)\s*\{([^{}]*)\}/g, ' $1 ')
  const joined = bare.replace(/\b([fgh])\s*\(\s*([a-z\d])\s*\)/g, '$1 of $2 ').replace(/([\da-z)])\s*\((?![^()]*,)/g, '$1 times (').replace(/\(\s*(-?[\da-z.]+)\s*\)/g, ' $1 ')
  return mathsInWords(COMPARED.reduce((said, [sign, words]) => said.replace(sign, words), joined))
    .replace(/(?:open|close) bracket/g, ',')
    .replace(/(\d)([a-zA-Z])/g, '$1 $2')
    .replace(/\ba\b(?! [a-z]{2,} (?!equals|plus|minus|times|over|squared|cubed))/g, 'A')
    .replace(/\s+,/g, ',').replace(/,(?:\s*,)+/g, ',').replace(/^[\s,]+|[\s,]+$/g, '').replace(/,(?=\S)/g, ', ')
}
const wordsAloud = (words: string) => words.replace(/[\u2060\u201c\u201d"]/g, '').replace(/[\u2018\u2019]/g, "'").replace(/−(?=\d)/g, 'minus ')
  .replace(/×/g, ' times ').replace(/÷/g, ' divided by ').replace(/→/g, ' to ').trim()

/** Bits of text that touch are one word: a sum and the comma after it. */
function wordsIn(line: string): AloudWord[] {
  const words: AloudWord[] = []
  let touches = false
  const add = (seen: string, said: string) => {
    const last = words.at(-1)
    if (touches && last) { last.seen += seen; last.said += said }
    else words.push({ seen, said })
    touches = true
  }
  const take = (text: string) => {
    for (const { kind, body } of pieces(text)) {
      if (kind === 'maths') add(`$${body}$`, mathsAloud(body))
      else if (kind === 'code') add(`\`${body}\``, codeInWords(body))
      else if (kind === 'words') {
        if (/^\s/.test(body)) touches = false
        for (const part of body.split(/\s+/)) if (part) { add(part, wordsAloud(part)); touches = false }
        touches = /\S$/.test(body)
      } else take(body)
    }
  }
  take(line)
  return words
}

const ENDS = /[.!?]["')\u201d\u2019]*$/
const NOT_AN_END = /^(?:e\.g|i\.e|vs|etc|Mr|Mrs|Dr|St|no)\.$/i
function sentencesOf(words: readonly AloudWord[], line: number): AloudSentence[] {
  const all: AloudSentence[] = []
  let now: AloudWord[] = []
  words.forEach((word, n) => {
    now.push(word)
    const next = words[n + 1]
    if (next && !(ENDS.test(word.seen) && !NOT_AN_END.test(word.seen) && !/^[a-z]/.test(next.seen))) return
    all.push({ line, words: now })
    now = []
  })
  return all.filter(one => /[a-z0-9]/i.test(saidOf(one)) && saidOf(one).length <= LONGEST)
}

/** The sentences of a text with Syntax's marks in it. Programs and tables are seen and not read. */
export function aloud(text: string): AloudSentence[] {
  if (fencedCode(text) !== undefined) return []
  return text.replace(/```[\s\S]*?(?:```|$)/g, '\n\n').split('\n').flatMap((raw, line) => {
    const row = raw.trim().replace(/^(?:[-*]|\d+[.)]|#{1,4}|>)\s+/, '')
    if (!row || /^\|/.test(row)) return []
    const words = wordsIn(row)
    return stepOf(row) && saidOf({ words }).length > LONGEST_SUM ? [] : sentencesOf(words, line)
  })
}
/** A sentence as it is asked for and recorded: a word to a line. */
export const saidOf = ({ words }: Pick<AloudSentence, 'words'>) => words.map(({ said }) => said).join('\n')

type Written = { body?: unknown; prompt?: unknown; parts?: unknown; notes?: unknown }
const sayings = (of: unknown) => (Array.isArray(of) ? of.flatMap(one => (typeof one?.say === 'string' ? [one.say as string] : [])) : [])
/** What is read when a page comes: its explanation, or its question. */
export function pageAloud(page: PageDoc): AloudSentence[] {
  const { body, prompt, parts } = (page.input ?? {}) as Written
  return [body, ...sayings(parts), prompt].filter((text): text is string => typeof text === 'string').flatMap(aloud)
}

/** Everything a voice can have to say on a page, each once: the page, its notes on code, its hints, and what it says to an answer. */
export function allAloud(page: PageDoc, types: LessonTypes): string[] {
  const texts: string[] = [...ALWAYS_SAID, ...sayings((page.input as Written)?.notes)]
  const question = types.get(page.kind)?.question
  if (question) {
    try {
      const why = question.why(page.input)
      texts.push(why, question.after?.(why) ?? '', ...repliesOf(question, page))
    } catch { /* A page that cannot be judged still has its own words. */ }
  }
  return [...new Set([...pageAloud(page), ...texts.filter(Boolean).flatMap(aloud)].map(saidOf))]
}
