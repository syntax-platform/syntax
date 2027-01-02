// Faults in what a page says that are certain without knowing the subject: a sum that is not so, a reply that names a
// mistake which gives another answer, the writer thinking aloud, a question asked twice, an error Python does not give.
// Each was run over 2,580 pages that AIs wrote, and stays only while it is nearly never wrong.
import type { PageDoc } from './doc.js'
import { saidIn } from './said.js'
import { askedOn } from './question.js'
import { falseSum, wrongReply } from './sums.js'

export type CertainCode = 'false-sum' | 'wrong-reply' | 'thinking-aloud' | 'python-error' | 'not-code'
export interface Certain { code: CertainCode; field: string; message: string }

const text = (value: unknown): string => (typeof value === 'string' ? value : '')
const list = (value: unknown): Record<string, unknown>[] => (Array.isArray(value) ? value.filter(one => one && typeof one === 'object') : [])

/** What the page itself tells the learner, by field. Its scene and its question may quote somebody who is wrong. */
export function toldIn(page: PageDoc): [field: string, said: string][] {
  const input = page.input as Record<string, unknown>
  return ([
    ...['body', 'why', 'whyRight', 'hint'].map(field => [field, text(input[field])]),
    ...list(input.parts).map((part, n) => [`parts[${n}].say`, text(part.say)]),
    ...list(input.choices).map((choice, n) => [`choices[${n}].hint`, text(choice.hint)]),
    ...list(input.pairs).map((pair, n) => [`pairs[${n}].hint`, text(pair.hint)]),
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
/** A line that needs lines pushed in under it, as in `for i in range(3):`. */
const OPENS_BLOCK = /^( *)(?:for|while|if|elif|else|def|class|with|try|except|finally)\b[^#]*:\s*(?:#.*)?$/
/** The first such line with nothing pushed in under it, and the line that should be. */
function emptyBlock(code: string): { opens: string; next: string } | null {
  const lines = code.split('\n').filter(line => line.trim() && !line.trim().startsWith('#'))
  for (const [n, line] of lines.entries()) {
    const opens = OPENS_BLOCK.exec(line), next = lines[n + 1]
    if (opens && next !== undefined && /^\s*/.exec(next)![0].length <= opens[1]!.length) return { opens: line.trim(), next: next.trim() }
  }
  return null
}
/** Every program on a page as it stands when it is right: an order put together, and gaps filled in. */
function pythonOn({ before, kind, input }: PageDoc): { field: string; code: string }[] {
  const { items, text: gapped, answers, language, code, solution } = input as Record<string, unknown>
  const labels = kind === 'put-in-order' ? list(items).map(item => text(item.label).trimEnd()) : []
  const python = language === 'python'
  return [
    ...(before ?? []).flatMap(part => ('figure' in part && part.figure.type === 'code' && part.figure.language === 'python' ? [{ field: 'before', code: part.figure.code }] : [])),
    ...(labels.length && labels.every(label => /^\s*`[^`]+`$/.test(label)) ? [{ field: 'items', code: labels.map(label => label.replaceAll('`', '')).join('\n') }] : []),
    ...(kind === 'fill-gaps' && python && Array.isArray(answers) ? [{ field: 'text', code: answers.reduce<string>((whole, answer) => whole.replace('___', () => text(answer)), text(gapped)) }] : []),
    ...(kind === 'read-code' && python ? [{ field: 'code', code: text(code) }] : []),
    ...(kind === 'write-code' && python ? [{ field: 'solution', code: text(solution) }] : []),
  ]
}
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
  // A page may ask which error comes.
  if (!/error/i.test(`${answerOf(page)} ${text(input.why)} ${text(input.prompt)}`)) for (const { field, code } of pythonOn(page)) {
    const block = emptyBlock(code)
    if (block) found.push({ code: 'python-error', field, message: `Python runs none of this, because nothing is pushed in under "${block.opens}". Put four spaces before "${block.next}".` })
  }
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

const asksOnly = (sentence: string) => /[?？]["'”’»)*_`]*$/.test(sentence)
/** "This asks, but where does the typed word go?" says something before it asks, in one sentence. */
const SAYS_FIRST = /^(?!(?:who|whose|what|which|where|when|why|how|if|in|on|at|is|are|was|were|do|does|did|can|could|would|should|will|has|have)\b)[^¿?？,;:–—]{5,}(?:[,;:]| [–—]) ?\S|^[^¿]{12,}¿/i
const sentencesIn = (said: string) => said.replace(/(\d)\.(\d)/g, '$1·$2').match(/[^.!?？。！…]+[.!?？。！…]*["'”’»)*_`]*/gu)?.map(one => one.trim()).filter(one => /\p{L}/u.test(one)) ?? []
/** Whether a reply is only a question back, so that whoever got it wrong is still not told what went wrong. */
export function onlyAsks(said: string): boolean {
  const sentences = sentencesIn(said)
  return sentences.length > 0 && sentences.every(asksOnly) && !SAYS_FIRST.test(sentences[0]!)
}
/** "Compare the two.", "Read the first clue again.": where to look, with nothing on why. In English only. */
const POINTS = /^(?:(?:now|then|just|first),? )?(?:look|read|compare|think|check|trace|follow|go back|try|picture|remember|count|see|watch|start)\b/i
const SAYS_MORE = /[:;]|, (?:and|but|not|so)\b| [–—] |\bnot\b|n['’]t\b|\b(?:only|too|already|instead)\b/i
/** Whether a reply does no more than ask or say where to look. */
export function onlyPoints(said: string): boolean {
  const sentences = sentencesIn(said)
  return sentences.length > 0 && !(sentences.every(asksOnly) && !onlyAsks(said)) && sentences.every(one => asksOnly(one) || (POINTS.test(one) && !SAYS_MORE.test(one)))
}
/** The replies to a wrong answer, by field. */
export const repliesIn = (page: PageDoc) => toldIn(page).filter(([field]) => /^(?:choices|pairs|mistakes)\[/.test(field))

/** The sentences of a page's reason that a lesson may say once, by their words. A sum may be needed again, and four words
 *  are hardly a sentence. */
function reasonsIn(page: PageDoc): Map<string, string> {
  const { why, whyRight } = (page.input ?? {}) as { why?: unknown; whyRight?: unknown }
  const sentences = (text(why) || text(whyRight)).split(/(?<=[.!?…]["'”’»)*]*)\s+/).filter(one => !/[\d=]/.test(one))
  return new Map(sentences.map(one => [one.toLowerCase().match(/\p{L}+/gu) ?? [], one] as const).filter(([words]) => words.length > 4).map(([words, one]) => [words.join(' '), one]))
}
/** A sentence that explained an earlier page and explains this one again, and the number of that page. */
export function saidAgain(pages: readonly PageDoc[], n: number): { sentence: string; page: number } | null {
  for (const [words, sentence] of reasonsIn(pages[n]!)) {
    const page = pages.slice(0, n).findIndex(one => reasonsIn(one).has(words))
    if (page >= 0) return { sentence, page }
  }
  return null
}

/** "The new price from the last page", in a question or above it. A book has a last page too. */
const LAST_PAGE = /\b(?:from|on|in|at) the (?:last|previous|earlier) page\b(?! of\b)/i
const PRINTED = /\b(?:book|novel|diary|letter|newspaper|magazine|notebook|website|printer|paper)\b/i
export function pointsBack(page: PageDoc): string | null {
  const said = [...(page.before ?? []).map(part => ('text' in part ? part.text : '')), text((page.input as { prompt?: unknown }).prompt)].join('\n')
  return PRINTED.test(said) ? null : LAST_PAGE.exec(said)?.[0] ?? null
}

const plainly = (said: string) => ` ${said.toLowerCase().replace(/[^\p{L}\p{N}\s.,/+−-]/gu, '').replace(/[.,]+(?=\s|$)/g, '').replace(/\s+/g, ' ').trim()} `
const PRESS = /^ (?:now |please )?(?:tap|press|click|choose|pick|select|type|enter)(?: on)? /
/** What may stand around the name of a button without anything being asked. */
const AROUND = /\b(?:the|a|an|on|answer|button|dot|box|card|tile|word|number|choice|option|one|place|part|labell?ed|called|named|marked|that|says|which|reads)\b/g
/** "Tap the dot labelled pharmacy": the whole question is which thing to press, and it says so. */
export function onlyPress(prompt: string, answer: string): boolean {
  const said = plainly(prompt), right = plainly(answer)
  if (!right.trim() || !PRESS.test(said) || !said.includes(right)) return false
  return !said.replace(PRESS, ' ').replace(right, ' ').replace(AROUND, '').trim()
}

const bare = (said: string) => said.replace(/[*`$\\£€]/g, '').replace(/(\d),(?=\d{3}(?!\d))/g, '$1').replace(/\s+/g, ' ').trim().replace(/\.$/, '').toLowerCase()
/** An answer that already stands before its question: a choice of three words or more, word for word, or a sum worked out to it. */
export function toldAbove(page: PageDoc): boolean {
  const above = (page.before ?? []).map(part => ('text' in part ? part.text : '')).join('\n')
  const prompt = text((page.input as { prompt?: unknown }).prompt)
  const answer = bare(answerOf(page))
  if (!answer) return false
  if (page.kind === 'choose-one' && answer.split(' ').length >= 3) {
    const told = bare([above, ...askedOn({ input: page.input }).lead].join('\n'))
    const others = list((page.input as { choices?: unknown }).choices).map(choice => bare(text(choice.label))).filter(label => label && label !== answer)
    return told.includes(answer) && !others.some(label => told.includes(label))
  }
  if (!/^\d+(?:\.\d+)?%?$/.test(answer)) return false
  const sum = new RegExp(`\\d[\\d.]*\\)?%? ?(?:[-+×÷*/−]|times|div|x|of) ?\\(?\\d[\\d.%]*\\)? ?= ?${answer.replace('.', '\\.')}(?![\\d%]|\\.\\d)`, 'g')
  // "Alex's answer is £105. What is the right one?" is a question about his work.
  return sum.test(bare(`${above}\n${prompt}`)) && !plainly(bare(prompt).replace(sum, ' ')).includes(plainly(answer))
}

const NOT_ASKED = new Set(['text', 'read-code', 'plot', 'write-code'])
const ONE_ANSWER = new Set(['choose-one', 'keypad'])
const askedIn = (page: PageDoc) => `${shownOn(page)}\n${saidIn({ ...page, before: [], input: { ...page.input as object, choices: [], title: undefined } } as unknown as PageDoc)}`.toLowerCase()
const codeOf = (page: PageDoc) => JSON.stringify([(page.before ?? []).filter(part => 'figure' in part && (part.figure.type === 'code' || part.figure.type === 'program')), (page.input as { language?: unknown }).language ? [(page.input as { text?: unknown }).text, (page.input as { code?: unknown }).code] : null])
const wordsOf = (said: string) => new Set(said.replace(/\d+(?:\.\d+)?/g, ' ').match(/\p{L}+/gu) ?? [])
const numbersOf = (said: string) => (said.match(/\d+(?:\.\d+)?/g) ?? []).sort().join()
export function answerOf({ input }: PageDoc): string {
  const { choices, answer, sameAs, answers, items } = input as Record<string, unknown>
  return choices && answer ? text(list(choices).find(choice => choice.id === answer)?.label) : text(sameAs) || JSON.stringify(answers ?? items ?? '')
}
const ALIKE = 0.7

/** Whether a page asks what the one before it asked: the same thing in other words, with the same answer. */
export function askedTwice(before: PageDoc | undefined, page: PageDoc): boolean {
  if (!before || NOT_ASKED.has(before.kind) || NOT_ASKED.has(page.kind)) return false
  // Picked from a list and then typed is still the same question. Other pairs of lesson types ask for other things.
  if (before.kind !== page.kind && !(ONE_ANSWER.has(before.kind) && ONE_ANSWER.has(page.kind))) return false
  // The same scene around another program is another question, however small the change.
  if (codeOf(before) !== codeOf(page)) return false
  const [one, two] = [askedIn(before), askedIn(page)]
  const [a, b] = [wordsOf(one), wordsOf(two)]
  const both = [...a].filter(word => b.has(word)).length
  return both / (a.size + b.size - both || 1) >= ALIKE && numbersOf(one) === numbersOf(two) && answerOf(before) === answerOf(page)
}

/** What the learner reads before answering: the question and what stands above it. */
const sceneOf = ({ before = [], input }: PageDoc) => [...before.map(part => ('text' in part ? part.text : '')), text((input as { prompt?: unknown }).prompt)].join(' ')
const withoutNumbers = (page: PageDoc) => askedIn(page).replace(/\d+(?:\.\d+)?/g, '#')
/** The same question with one thing changed is how an idea is found out: 1 pump, then 2, then 4. After that it is a drill. */
export const TIMES_ASKED = 3
/** Shorter than this, only a sum or "What does line 3 print?", and four of those may well be four questions. */
const A_SCENE = 8
export function askedAgain(earlier: readonly PageDoc[], page: PageDoc): boolean {
  if (NOT_ASKED.has(page.kind) || (sceneOf(page).match(/[\p{L}\d.]+/gu)?.length ?? 0) < A_SCENE) return false
  const asking = earlier.filter(one => !NOT_ASKED.has(one.kind)).slice(-TIMES_ASKED)
  return asking.length === TIMES_ASKED && asking.every(one => one.kind === page.kind && codeOf(one) === codeOf(page) && withoutNumbers(one) === withoutNumbers(page) && numbersOf(askedIn(one)) !== numbersOf(askedIn(page)))
}
