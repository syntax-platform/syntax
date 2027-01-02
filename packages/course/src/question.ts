// A question is a few short sentences, one fact in each, and what is asked comes last: "The plug is in and the lever is
// up. Does it heat?" What an AI writes above its question is joined to it, and one with too many words is sent back.
import type { PageDoc } from './doc.js'
import { proseOf, wordCount } from './said.js'

/** AIs are told `aim`. Some words more are let through, so that no good question is sent back for one word. The last
 *  question of a lesson is a new case done alone, and says what the case is. Code and maths are not counted. */
export const QUESTION = { aim: 12, most: 18, alone: 40 } as const

const words = (value: unknown) => (typeof value === 'string' ? value : '')
/** As it is read: no marks of bold, code or maths, and no point that does not end a sentence. */
const shown = (said: string) => said
  .replace(/`([^`]+)`|\$([^$]+)\$/g, (_, code, sum) => (code ?? sum).replace(/[.!?…。！？]+(?=\s|$)/g, ''))
  // "She says **Deux euros.** and waits" is one sentence, and "She says **Deux euros.** What is it?" is two.
  .replace(/(?:\*\*(.+?)\*\*|["“«]([^"”»]+)["”»])(?=(\s*[\p{Ll}(,])?)/gu, (_, bold, quoted, goesOn) => { const said: string = bold ?? quoted; return said.replace(/[.!?…。！？]+(?=\s|$)/g, '') + (!goesOn && /[.!?]$/.test(said) ? '.' : '') })
  .replace(/\\[a-z]+/gi, ' ').replace(/\b(?:Mr|Mrs|Ms|Dr|St|No|vs|e\.g|i\.e|a\.m|p\.m)\.(?=\s)/gi, all => all.replaceAll('.', '')).replace(/(\d)[.,](?=\d)/g, '$1·')
const sentencesOf = (said: string) => shown(said).split(/(?<=[.!?…]["'”’»)]*)\s+|(?<=[。！？])|\n+/).map(one => one.trim()).filter(one => /[\p{L}\p{N}]/u.test(one))

/** What stands above the question, without the title of a picture: "The table `orders`:". */
const aboveOf = (page: Pick<PageDoc, 'before'>) => (Array.isArray(page.before) ? page.before : []).flatMap(part => ('text' in part && words(part.text).trim() ? [part.text.trim()] : []))
const isTitle = (said: string) => /[:：]$/.test(said)
/** What tells a fact, and not how to answer: "Each bulb is 2 Ω.", but not "Give a fraction." or "(in ohms)". */
const TELLS = /^(?:the|an?|it|its|this|that|these|those|each|every|there|he|she|they|you|your)\s/i

export interface Asked { /** What leads to the question. */ lead: string[]; /** Facts that come only after it. */ late: string[]; words: number }
/** The words of a question as they are read: what stands above it, and the question itself. */
export function askedOn(page: Pick<PageDoc, 'before' | 'input'>): Asked {
  const prompt = words((page.input as { prompt?: unknown } | undefined)?.prompt)
  const own = sentencesOf(prompt)
  const asks = own.map(one => /[?？؟]\W*$/.test(one)).lastIndexOf(true)
  const above = aboveOf(page).filter(said => !isTitle(said))
  const lead = [...above.flatMap(sentencesOf), ...own.slice(0, asks < 0 ? -1 : asks)]
  const after = asks < 0 ? [] : own.slice(asks + 1)
  // On a page done together, the step that is given stands in a paragraph above the question, and is not counted.
  const question = prompt.trim().split(/\n\s*\n/).at(-1) ?? ''
  return { lead, late: after.filter(said => TELLS.test(said)), words: wordCount(proseOf([...above, question].join(' '))) }
}

export const askedTooLong = ({ words: said }: Asked, alone = false) => said > (alone ? QUESTION.alone : QUESTION.most)

/** A page with the short sentences above its question joined to it, or the page as it was. */
export function questionJoined<Page extends { before?: unknown; input?: unknown }>(page: Page): Page {
  const { before, input } = page as { before?: PageDoc['before']; input?: { prompt?: unknown } }
  const above = aboveOf({ before })
  if (!above.length || above.some(isTitle) || !input || !words(input.prompt).trim() || askedTooLong(askedOn(page as unknown as PageDoc))) return page
  const { before: _, ...rest } = page
  const pictures = before!.filter(part => !('text' in part))
  const said = above.map(one => (/[.!?…。！？]["'”’»)*]*$/.test(one) ? one : `${one}.`)).join(' ')
  return { ...rest, ...(pictures.length ? { before: pictures } : {}), input: { ...input, prompt: `${said} ${words(input.prompt).trim()}` } } as unknown as Page
}
