// Faults in what a page says that are certain without knowing the subject: a sum that is not so, a reply that names a
// mistake which gives another answer, the writer thinking aloud, a question asked twice, an error Python does not give.
// Each was run over 2,580 pages that AIs wrote, and stays only while it is nearly never wrong.
import type { PageDoc } from './doc.js'
import { saidIn } from './said.js'
import { falseSum, wrongReply } from './sums.js'

export type CertainCode = 'false-sum' | 'wrong-reply' | 'thinking-aloud' | 'python-error' | 'not-code'
export interface Certain { code: CertainCode; field: string; message: string }

const text = (value: unknown): string => (typeof value === 'string' ? value : '')
const list = (value: unknown): Record<string, unknown>[] => (Array.isArray(value) ? value.filter(one => one && typeof one === 'object') : [])

/** What the page itself tells the learner, by field. Its scene and its question may quote somebody who is wrong. */
function toldIn(page: PageDoc): [field: string, said: string][] {
  const input = page.input as Record<string, unknown>
  return ([
    ...['body', 'why', 'whyRight', 'hint'].map(field => [field, text(input[field])]),
    ...list(input.parts).map((part, n) => [`parts[${n}].say`, text(part.say)]),
    ...list(input.choices).map((choice, n) => [`choices[${n}].hint`, text(choice.hint)]),
    ...list(input.mistakes).map((mistake, n) => [`mistakes[${n}].say`, text(mistake.say)]),
  ] as [string, string][]).filter(([, said]) => said)
}

/** "Wait, A is 1st." "Actually for a chain of four". "1 to 5... actually both". In the middle of a sentence both are ordinary words. */
const THINKING = /(?:(?:^|[.!?:]\s+|\n)(?=Wait\s*[,.…—–-]|Hmm\b|Scratch|Let me|On second)|[.!?:]\s+(?=Actually\b)|(?:\.{3}|…)\s*(?=actually\b|wait\b))((?:[Ww]ait|[Aa]ctually|Hmm|Scratch that|Let me (?:re|check|see|try|count|think|fix)|On second thought)[^.!?\n]{0,40})/u
/** `print(Hello!)` and `print(two words)` cannot be read at all, so Python never comes to look for a name. */
const UNREADABLE = /\bprint\(((?:[A-Za-z]\w*)(?: [A-Za-z]\w*)*[!?]|[A-Za-z]\w*(?: [A-Za-z]\w*)+)\)/
/** `5 x 2`: Python stops at the x before anything runs. */
const X_FOR_TIMES = /(?<![\w.])\d+ x \d+(?![\w.])/
/** "35% ÷ 100 = 0.35": the sign already says "out of 100", so this divides twice. */
const PERCENT_TWICE = /(\d+(?:\.\d+)?)\s*\\?%\s*(?:÷|\/|\\div)\s*100\s*=\s*\$?\s*(\d*\.\d+)/
/** Bold letters in a program: a learner who types them gets an error. */
const BOLD_IN_CODE = /^\s*\*\*[A-Za-z][^*]*\*\*:?\s*$/m
const PYTHON_WORDS = /\b(?:not|and|or|in|is|if|else|for|lambda|await|yield)\b/

const shownOn = (page: PageDoc) => [
  ...(page.before ?? []).map(part => ('text' in part ? part.text : 'figure' in part ? (part.figure.type === 'code' || part.figure.type === 'program' ? part.figure.code : part.figure.type === 'bars' ? part.figure.bars.map(bar => bar.value).join(' ; ') : '') : '')),
  text((page.input as { prompt?: unknown }).prompt),
].join('\n')

export function certainFaults(page: PageDoc): Certain[] {
  const input = page.input as Record<string, unknown>
  const found: Certain[] = []
  const told = toldIn(page)
  for (const [field, said] of told) {
    const sum = falseSum(said)
    if (sum) found.push({ code: 'false-sum', field, message: `This says ${sum.sum}, and it is ${sum.is}.` })
    const twice = sum ? null : PERCENT_TWICE.exec(said)
    if (twice && Math.abs(Number(twice[1]) / 100 - Number(twice[2])) < 1e-9) found.push({ code: 'false-sum', field, message: `${twice[1]}% already means ${twice[1]} out of 100, so ${twice[1]}% ÷ 100 is not ${twice[2]}. It is the number ${twice[1]} that is divided by 100.` })
    const aloud = field === 'body' || field.startsWith('parts') ? null : THINKING.exec(said)
    if (aloud) found.push({ code: 'thinking-aloud', field, message: `"${aloud[1]!.trim()}" is you working it out, and the learner reads it.` })
  }
  const bold = page.before?.map(part => ('figure' in part && part.figure.type === 'code' ? BOLD_IN_CODE.exec(part.figure.code) : null)).find(Boolean)
  if (bold) found.push({ code: 'not-code', field: 'before', message: `"${bold[0].trim()}" stands in the code, and it is no code.` })
  // On a tile or in a question it is just as much a slip, and nobody there may say it: "20... no wait".
  const slip = found.some(({ code }) => code === 'thinking-aloud') ? null : /[^"]{0,20}(?:\.{3}|…|[,.])\s*no,? wait\b/i.exec(JSON.stringify(input))
  if (slip) found.push({ code: 'thinking-aloud', field: 'prompt', message: `"${slip[0].trim()}" is you working it out, and the learner reads it.` })
  if (page.kind === 'keypad') list(input.mistakes).forEach((mistake, n) => {
    const wrong = wrongReply(text(mistake.entry), text(mistake.say), shownOn(page))
    if (wrong) found.push({ code: 'wrong-reply', field: `mistakes[${n}].say`, message: `This names a mistake that does not give ${text(mistake.entry)}. ${wrong}` })
  })
  const whole = [shownOn(page), ...told.map(([, said]) => said), ...list(input.choices).map(choice => text(choice.label))].join('\n')
  const unreadable = /\bNameError\b/.test(whole) && !/\bSyntaxError\b/.test(whole) ? UNREADABLE.exec(whole) : null
  if (unreadable && !PYTHON_WORDS.test(unreadable[1]!)) found.push({ code: 'python-error', field: told.find(([, said]) => said.includes('NameError'))?.[0] ?? 'prompt', message: `Python answers ${unreadable[0]} with a SyntaxError, not a NameError.` })
  const times = !unreadable && /\bNameError\b/.test(whole) && !/\bSyntaxError\b/.test(whole) ? X_FOR_TIMES.exec(whole) : null
  if (times) found.push({ code: 'python-error', field: told.find(([, said]) => said.includes('NameError'))?.[0] ?? 'prompt', message: `Python answers ${times[0]} with a SyntaxError, not a NameError.` })
  return found
}

const NOT_ASKED = new Set(['text', 'read-code', 'plot', 'write-code'])
const ONE_ANSWER = new Set(['choose-one', 'keypad'])
const askedIn = (page: PageDoc) => `${shownOn(page)}\n${saidIn({ ...page, before: [], input: { ...page.input as object, choices: [], title: undefined } } as unknown as PageDoc)}`.toLowerCase()
const codeOf = (page: PageDoc) => JSON.stringify([(page.before ?? []).filter(part => 'figure' in part && part.figure.type === 'code'), (page.input as { language?: unknown }).language ? (page.input as { text?: unknown }).text : null])
const wordsOf = (said: string) => new Set(said.replace(/\d+(?:\.\d+)?/g, ' ').match(/\p{L}+/gu) ?? [])
const numbersOf = (said: string) => (said.match(/\d+(?:\.\d+)?/g) ?? []).sort().join()
function answerOf({ input }: PageDoc): string {
  const { choices, answer, sameAs, answers, items } = input as Record<string, unknown>
  return choices && answer ? text(list(choices).find(choice => choice.id === answer)?.label) : text(sameAs) || JSON.stringify(answers ?? items ?? '')
}
const ALIKE = 0.7
/** Fewer words and numbers than this is only a sum: "What is 7 - 4?" and then "What is 4 - 7?" may well be two questions. */
const A_SCENE = 8

/** Whether a page asks what the one before it asked: the same thing in other words, or word for word with other numbers. */
export function askedTwice(before: PageDoc | undefined, page: PageDoc): boolean {
  if (!before || NOT_ASKED.has(before.kind) || NOT_ASKED.has(page.kind)) return false
  // Picked from a list and then typed is still the same question. Other pairs of kinds ask for other things.
  if (before.kind !== page.kind && !(ONE_ANSWER.has(before.kind) && ONE_ANSWER.has(page.kind))) return false
  // The same scene around another program is another question, however small the change.
  if (codeOf(before) !== codeOf(page)) return false
  const [one, two] = [askedIn(before), askedIn(page)]
  const [a, b] = [wordsOf(one), wordsOf(two)]
  if (page.kind === 'keypad' && before.kind === 'keypad' && (two.match(/[\p{L}\d.]+/gu)?.length ?? 0) >= A_SCENE && numbersOf(one) !== numbersOf(two) && one.replace(/\d+(?:\.\d+)?/g, '#') === two.replace(/\d+(?:\.\d+)?/g, '#')) return true
  const both = [...a].filter(word => b.has(word)).length
  return both / (a.size + b.size - both || 1) >= ALIKE && numbersOf(one) === numbersOf(two) && answerOf(before) === answerOf(page)
}
