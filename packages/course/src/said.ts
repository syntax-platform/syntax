// The words of a page as a learner reads them, for the checks that count or look for words.
import type { PageDoc } from './doc.js'
import { saysOf } from './figures/parts.js'

const LISTS: Record<string, readonly string[]> = { choices: ['label'], pairs: ['left', 'right'], items: ['label'], controls: ['label'], results: ['label'] }

/** What stands on a page before it is answered. Replies are left out: the learner meets them only after trying. */
export function saidIn(page: PageDoc): string {
  const input = (page.input ?? {}) as Record<string, any>
  const said: unknown[] = [...(page.before ?? []).map(part => ('text' in part ? part.text : '')), input.title, saysOf(input), input.prompt]
  for (const [list, fields] of Object.entries(LISTS)) {
    for (const entry of Array.isArray(input[list]) ? input[list] : []) said.push(...fields.map(field => entry?.[field]))
  }
  if (page.kind === 'read-code') for (const note of input.notes ?? []) said.push(note?.say)
  if (page.kind === 'fill-gaps') said.push(...(input.language ? [`\`\`\`\n${input.text}\n\`\`\``] : [input.text, ...(input.answers ?? []), ...(input.extra ?? [])]))
  if (page.kind === 'solve-clues') said.push(...(input.clues ?? []))
  return said.filter(one => typeof one === 'string').join('\n')
}

/** Without code and maths, whose names are not words a reader has to know. */
export const proseOf = (text: string) => text.replace(/```[\s\S]*?```/g, ' ').replace(/`[^`]*`/g, ' ').replace(/\$[^$]*\$/g, ' ')
export const wordCount = (text: string) => text.replace(/```[\s\S]*?```/g, ' ').match(/\S*[\p{L}\p{N}]\S*/gu)?.length ?? 0
