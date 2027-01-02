// The words of a page as a learner reads them, for the checks that count or look for words.
import type { PageDoc } from './doc.js'
import { saysOf } from './figures/parts.js'
import { introductionText, type IntroductionInput } from './lesson-types/core/introduction.js'

const LISTS: Record<string, readonly string[]> = { choices: ['label'], pairs: ['left', 'right'], items: ['label'], controls: ['label'], results: ['label'] }

/** What stands on a page before it is answered. Replies are left out: the learner meets them only after trying. */
export function saidIn(page: PageDoc): string {
  const input = (page.input ?? {}) as Record<string, any>
  const said: unknown[] = [...(page.before ?? []).map(part => ('text' in part ? part.text : '')), input.title, page.kind === 'write-code' ? input.teach : undefined, saysOf(input), input.prompt]
  for (const [list, fields] of Object.entries(LISTS)) {
    for (const entry of Array.isArray(input[list]) ? input[list] : []) said.push(...fields.map(field => entry?.[field]))
  }
  if (page.kind === 'introduction') said.push(introductionText(input as IntroductionInput))
  if (page.kind === 'read-code') for (const note of input.notes ?? []) said.push(note?.say)
  if (page.kind === 'fill-gaps') said.push(...(input.language ? [`\`\`\`\n${input.text}\n\`\`\``] : [input.text, ...(input.answers ?? []), ...(input.extra ?? []), ...(input.instead ?? []).flat()]))
  if (page.kind === 'solve-clues') said.push(...(input.clues ?? []))
  return said.filter(one => typeof one === 'string').join('\n')
}

const TELLS = new Set(['introduction', 'text', 'read-code', 'passage'])
/** Nothing is asked on it. */
export const onlyTells = ({ kind }: Pick<PageDoc, 'kind'>) => TELLS.has(kind)

/** Without code and maths, whose names are not words a reader has to know. */
export const proseOf = (text: string) => text.replace(/```[\s\S]*?```/g, ' ').replace(/`[^`]*`/g, ' ').replace(/\$[^$]*\$/g, ' ')
/** Words that say a sentence is English and that no other big language has, so that Syntax never puts an English
 *  sentence into a Spanish course. */
const ENGLISH = /\b(?:the|and|until|with|your?|what|how|which|this|that|when|makes?|find|set|turn|get)\b/i
export const inEnglish = (text: string) => ENGLISH.test(text)
/** The one rule for how much a page tells, in words outside its code and maths. A text page holds one idea, in `oneIdea`;
 *  an explanation beside code is about one thing, in `most`. A page of a person's own course may have up to `everMost`. */
export const TELLING = { oneIdea: 80, most: 120, everMost: 140 } as const
export const wordCount = (text: string) => text.replace(/```[\s\S]*?```/g, ' ').match(/\S*[\p{L}\p{N}]\S*/gu)?.length ?? 0
