// Real dollars. A dollar sign opens maths in every text of a course, so "10% of $40 is $4" shows "40 is " as a formula,
// and "it costs $5" never closes. An AI writes both all the time, and what it means is clear, so the amount is put in
// words before the page is checked.
import { mathsSaid } from './parts/core/steps.js'

const AMOUNT = /^\$(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)(k\b|m\b| (?:thousand|million|billion|trillion)\b)?/i
const WORDS_IN_IT = /\d[,.;:]?\s+[a-z]{2,}|[a-z]{2,}\s+[a-z]{2,}|(?:^|\s)(?:is|of|to|or|and|for|the|from|at|in)(?:\s|$)|\n\s*\n/i
const HALF_A_SUM = /[-+*/=×÷·<>≤≥–]\s+$/

/** Whether what stands between two dollar signs is maths, and not the words between two prices. */
const isMaths = (body: string, after: string) => {
  const bare = body.replace(/\\(?:text|textbf|mathrm|operatorname)\{[^}]*\}/g, ' ').replace(/\\[a-z]+/gi, ' ')
  return !!body.trim() && !/\d/.test(after) && !WORDS_IN_IT.test(bare) && !HALF_A_SUM.test(body)
}

/** "It costs $5" as "It costs 5 dollars". Maths and code stay as they are. */
export function dollarsSaid(text: string): string {
  let out = ''
  for (let at = 0; at < text.length;) {
    const char = text[at]!
    // "\\$6" is a dollar sign written so that it opens no maths, and shows as one.
    if (char === '\\' && text[at + 1] === '$') {
      out += '\\$'
      at += 2
      continue
    }
    const mark = text.startsWith('```', at) ? '```' : char
    const close = char === '`' || char === '$' ? text.indexOf(mark, at + mark.length) : -1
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
    const one = Number(amount) === 1 && !size
    // "a $5 coupon" is a 5 dollar coupon.
    const before = /\ban? $/i.test(out) && /^ [a-z]/i.test(text.slice(at))
    out += `${amount}${size} ${one || before ? 'dollar' : 'dollars'}`
  }
  return out
}

const SAID = new Set(['body', 'prompt', 'why', 'whyRight', 'hint', 'say', 'title', 'after', 'point'])
/** What a learner picks. Beside code it may be what a program prints, and that is never reworded. */
const PICKED = new Set(['label', 'left', 'right', 'answer'])

/** A page as an AI sent it, with its maths between single $ signs and the real dollars of its texts in words. */
export function moneySaid<Page>(page: Page): Page {
  const beside = JSON.stringify(page) ?? ''
  if (!/\$|\\[[(]/.test(beside)) return page
  const code = beside.includes('`') || /"(?:code|language)":/.test(beside)
  const walk = (value: unknown, name = '', above = ''): unknown => {
    if (typeof value === 'string') return SAID.has(name) || name === 'before' || (name === 'text' && above === 'before') || (PICKED.has(name) && !code) ? dollarsSaid(mathsSaid(value)) : value
    if (Array.isArray(value)) return value.map(one => walk(one, name, above))
    if (!value || typeof value !== 'object') return value
    return Object.fromEntries(Object.entries(value).map(([key, one]) => [key, walk(one, key, name)]))
  }
  return walk(page) as Page
}
