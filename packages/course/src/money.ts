// Real dollars. A dollar sign opens maths in every text of a course, so "10% of $40 is $4" shows "40 is " as a formula,
// and "it costs $5" never closes. An AI writes both all the time, and what it means is clear, so a price is kept with
// the one sign that opens no maths, before the page is checked. It is drawn and read as $ (parts/core/text.ts).
import { DOLLAR } from './parts/core/text.js'
import { mathsSaid } from './parts/core/steps.js'

const AMOUNT = /^\$(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)(k\b|m\b| (?:thousand|million|billion|trillion)\b)?/i
const WORDS_IN_IT = /\d[,.;:]?\s+[a-z]{2,}|[a-z]{2,}\s+[a-z]{2,}|(?:^|\s)(?:is|of|to|or|and|for|the|from|at|in)(?:\s|$)|\n\s*\n/i
const HALF_A_SUM = /[-+*/=×÷·<>≤≥–]\s+$/
const NUMBER = /^(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?$/
const PAID = /\b(?:costs?|charges?|charged|pays?|paid|spends?|spent|earns?|earned|saves?|saved|fee of|price of|priced at)\b/i
const PAID_RIGHT_BEFORE = new RegExp(`${PAID.source}\\s+(?:only |just |about )?$`, 'i')
const EACH = /^\s+(?:per|a|an|each|every)\b/i

/** "It costs $2$ per GB plus $1$ a month": a number an AI put in maths where the sentence pays it, so a price. */
const isPrice = (body: string, before: string, after: string) => {
  if (!NUMBER.test(body)) return false
  const sentence = before.slice(before.search(/[^.!?\n]*$/))
  return PAID_RIGHT_BEFORE.test(sentence) || (PAID.test(sentence) && EACH.test(after))
}

/** Whether what stands between two dollar signs is maths, and not the words between two prices. */
const isMaths = (body: string, after: string) => {
  const bare = body.replace(/\\(?:text|textbf|mathrm|operatorname)\{[^}]*\}/g, ' ').replace(/\\[a-z]+/gi, ' ')
  return !!body.trim() && !/\d/.test(after) && !WORDS_IN_IT.test(bare) && !HALF_A_SUM.test(body)
}

/** "It costs $5" kept as a price, not maths. Maths and code stay as they are. */
export function dollarsSaid(text: string): string {
  let out = ''
  for (let at = 0; at < text.length;) {
    const char = text[at]!
    // "\\$6" is a dollar sign written so that it opens no maths.
    if (char === '\\' && text[at + 1] === '$') {
      out += DOLLAR
      at += 2
      continue
    }
    const mark = text.startsWith('```', at) ? '```' : char
    const close = char === '`' || char === '$' ? text.indexOf(mark, at + mark.length) : -1
    if (close > 0 && char === '$' && isPrice(text.slice(at + 1, close), text.slice(0, at), text.slice(close + 1))) {
      out += `${DOLLAR}${text.slice(at + 1, close)}`
      at = close + 1
      continue
    }
    if (close > 0 && (char === '`' || isMaths(text.slice(at + 1, close), text[close + 1] ?? ''))) {
      out += text.slice(at, close + mark.length)
      at = close + mark.length
      continue
    }
    const [whole, amount, size = ''] = (char === '$' && AMOUNT.exec(text.slice(at))) || []
    if (!whole) {
      out += char
      at += 1
      continue
    }
    at += whole.length
    out += `${DOLLAR}${amount}${size}`
  }
  return out
}

/** "A 100-dollar jacket", "19.20 dollars": the same price in words, kept the one way a course writes it. Not beside code,
 *  where it may be what a program prints, and not inside maths. */
export const dollarWords = (text: string) => text.split(/(`[^`]*`|\$[^$]*\$)/).map((part, n) => (n % 2 ? part : part.replace(/(?<![\p{L}\d.,$＄])(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)(?:-| )dollars?\b/gu, `${DOLLAR}$1`))).join('')

const SAID = new Set(['body', 'prompt', 'why', 'whyRight', 'hint', 'say', 'title', 'after', 'point'])
/** The three paragraphs of an introduction. */
const OPENS = new Set(['case', 'what', 'course'])
/** What a learner picks. Beside code it may be what a program prints, and that is never reworded. */
const PICKED = new Set(['label', 'left', 'right', 'answer'])

/** A page with code on it, as it is written down. */
export const hasCode = (written: string) => written.includes('`') || /"(?:code|language)":/.test(written)

/** A page as an AI sent it, with its maths between single $ signs and the prices of its texts kept as prices. */
export function moneySaid<Page>(page: Page): Page {
  const beside = JSON.stringify(page) ?? ''
  if (!/\$|\\[[(]|\d[- ]dollar/.test(beside)) return page
  const code = hasCode(beside)
  const opens = (page as { kind?: unknown } | null)?.kind === 'introduction'
  const walk = (value: unknown, name = '', above = ''): unknown => {
    if (typeof value === 'string') return SAID.has(name) || (opens && (above === 'input' || !above) && OPENS.has(name)) || name === 'before' || (name === 'text' && above === 'before') || (PICKED.has(name) && !code) ? (code ? dollarsSaid(mathsSaid(value)) : dollarWords(dollarsSaid(mathsSaid(value)))) : value
    if (Array.isArray(value)) return value.map(one => walk(one, name, above))
    if (!value || typeof value !== 'object') return value
    return Object.fromEntries(Object.entries(value).map(([key, one]) => [key, walk(one, key, name)]))
  }
  return walk(page) as Page
}
