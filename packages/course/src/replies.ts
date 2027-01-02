// What a question says back once it is answered: the reply to each mistake, a hint, and the reason after a right answer.
// They are most of the words in a lesson, so the second look reads them as it reads the explanations.
import { certainFaults, onlyAsks, onlyPoints, toldIn } from './certain.js'
import { givenAway } from './craft.js'
import type { PageDoc } from './doc.js'
import { dollarsSaid, dollarWords, hasCode } from './money.js'
import { wordCount } from './said.js'

/** A reply said again: the page, which reply ("mistakes[0]", "whyRight"), and its new words. */
export interface Resaid { at: number; reply: string; say: string }

const nameOf = (field: string) => field.replace(/\.(?:say|hint)$/, '')
const isReason = (reply: string) => /^why/.test(reply)

/** The answer a reply is for, as the learner gave it. */
function answerTo(page: PageDoc, reply: string): string | undefined {
  const [, list, n] = /^(\w+)\[(\d+)\]$/.exec(reply) ?? []
  const one = list && (page.input as Record<string, Record<string, unknown>[]>)[list]?.[Number(n)]
  const given = one && [one.entry, one.put, one.line, one.label, one.left].find(value => typeof value === 'string')
  return given ? String(given) : undefined
}

/** Every reply and reason of a page, with the answer it is for. */
export const repliesOn = (page: PageDoc) => page.kind === 'text' ? [] : toldIn(page).filter(([field]) => field !== 'body' && !field.startsWith('parts')).map(([field, text]) => {
  const reply = nameOf(field)
  const to = answerTo(page, reply)
  return { reply, ...(to === undefined ? {} : { to }), text }
})

const sentencesOf = (said: string) => said.split(/(?<=[.!?])\s+(?=[\p{Lu}$`\d−-])/u).map(one => one.trim()).filter(Boolean)
/** "Multiply 60 dollars by 1.20.", "Now take 20% off 120 dollars.": the next step, with its numbers in. */
const NEXT_STEP = /^(?:(?:so|now|then|next|instead|first),? )?(?:multiply|divide|add|subtract|take|apply|find what (?:percent|fraction)|work out)\b(?=.*\d)/i
/** A reply with the next step taken off the end, when it says something without it: they still have to find that step. */
export function withoutNextStep(said: string): string {
  if (said.includes('`')) return said
  const sentences = sentencesOf(said)
  const kept = sentences.filter(one => !NEXT_STEP.test(one))
  const left = kept.join(' ')
  return kept.length === sentences.length || wordCount(left) < 4 || onlyAsks(left) || onlyPoints(left) ? said : left
}

/** "That treats both changes as...", "Adding them assumes...": it speaks of the answer, and nobody says that to a person. */
const OF_THE_ANSWER = /^(?:that|this (?:answer|choice|option)) (?:treats?|assumes?|ignores?|subtracts|adds|applies|stops|counts|multiplies|divides|takes|skips|forgets|mixes|swaps|uses)\b|^\w+ing\b.{0,60}?\b(?:assumes|ignores|treats)\b/i
/** "144 raises $120 by another 20%.": the number they typed does it, and not them. "100 is the start" is fair. */
function opensOnAnswer(said: string, to?: string): boolean {
  const first = said.replace(/^[$＄`]+/, '')
  if (!to || !first.startsWith(to)) return false
  return /^[`$]?\s+(?:only |just |also |both )?(?:treats|raises|cuts|skips|adds|subtracts|multiplies|divides|takes|applies|mixes|leaves|uses|ignores|counts|forgets|stops|assumes|undoes|reverses|swaps|rounds|doubles|halves|works out)\b/.test(first.slice(to.length))
}
/** A line of a worked solution is theirs to mend, so a reply to it may say what to do with that line: the answer is still
 *  lines away. Everywhere else the next step is the thing they are asked to find. */
export const mendsLine = (page: { kind?: unknown }, reply: string) => page.kind === 'solution' && reply.startsWith('mistakes')
const NOT_THEM = 'It never says what they did. Start from that: "You took 1 from the right side only."'
/** "Only the right side changed by 1.", "You lost the minus sign.": whoever wrote the line still does not know what to do. */
function leavesLine(said: string): string[] {
  if (!/\b(?:the|to|of|and|both|from|by|with|gives|this|that|not)\b/i.test(said)) return []
  return [
    ...(/\byou(?:r|['’]ve|['’]d)?\b/i.test(said) ? [] : [NOT_THEM]),
    ...(sentencesOf(said).length > 1 ? [] : ['It stops there, and they still do not know what to do with their line. Say that next, and what it is good for: "Take 1 from the left side too, and the two sides stay equal."']),
  ]
}
/** What Syntax is sure nobody would say to the person beside them. */
export function replyMarks(said: string, reply = '', to?: string, line = false): string[] {
  return [
    ...(line ? leavesLine(said) : []),
    ...(!isReason(reply) && (OF_THE_ANSWER.test(said) || opensOnAnswer(said, to)) ? ['It speaks about the answer, and never says what they did.'] : []),
    ...(sentencesOf(said).some(one => wordCount(one) > 25) ? ['A sentence in it is too long to follow.'] : []),
  ]
}

/** The pages without a reply that still never says what they did with their line, once the second look is over. Syntax then
 *  says itself which line is right and which is not, and that is clearer than "Dividing 10 by 5 gives a smaller number." */
export function plainReplies(pages: readonly PageDoc[]): PageDoc[] {
  return pages.map(page => {
    const { mistakes, ...rest } = page.input as { mistakes?: { say: string }[] }
    if (page.kind !== 'solution' || !mistakes?.length) return page
    const kept = mistakes.filter(({ say }) => !leavesLine(say).includes(NOT_THEM))
    return kept.length === mistakes.length ? page : { ...page, input: { ...rest, ...(kept.length ? { mistakes: kept } : {}) } } as PageDoc
  })
}

/** The most words a reply said again may have. */
export const MOST_REPLY = 35

/** The pages with each reply in its new words, where they are no worse: a reply that gives the answer away, only asks, or
 *  brings a new fault leaves the old one. */
export function withReplies(pages: readonly PageDoc[], sent: unknown): PageDoc[] {
  const given = (Array.isArray(sent) ? sent : []).filter((one): one is Resaid => !!one && typeof one === 'object' && typeof one.reply === 'string' && typeof one.say === 'string' && !!one.say.trim())
  const done = [...pages]
  for (const { at, reply: named, say } of given) {
    const page = done[Number(at)]
    const reply = nameOf(named)
    const old = page && repliesOn(page).find(one => one.reply === reply)
    if (!page || !old) continue
    const priced = hasCode(JSON.stringify(page)) ? dollarsSaid(say.trim()) : dollarWords(dollarsSaid(say.trim()))
    const line = mendsLine(page, reply)
    const text = isReason(reply) || line ? priced : withoutNextStep(priced)
    const [, list, n] = /^(\w+)\[(\d+)\]$/.exec(reply) ?? []
    const input = structuredClone(page.input) as Record<string, any>
    if (list) input[list][Number(n)][list === 'mistakes' ? 'say' : 'hint'] = text
    else input[reply] = text
    const next = { ...page, input } as PageDoc
    const worse = wordCount(text) > Math.max(MOST_REPLY, wordCount(old.text)) || replyMarks(text, reply, old.to, line).length > replyMarks(old.text, reply, old.to, line).length
      || (!isReason(reply) && (onlyAsks(text) || onlyPoints(text)))
      || (!!givenAway(next) && !givenAway(page)) || certainFaults(next).length > certainFaults(page).length
    if (!worse) done[Number(at)] = next
  }
  return done
}
