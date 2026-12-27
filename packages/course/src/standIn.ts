// A page in a place that cannot play it: a chat card is packed with the kinds of its own day, and a course may hold a
// page made after it. Such a page is never left out, because what follows may ask about it. Its words stand there.
import type { z } from 'zod'
import { PageContent, type PageDoc } from './doc.js'
import { saysOf, withoutParts } from './figures/parts.js'
import type { LessonTypes } from './lesson-types.js'
import { withOneTray } from './lesson-types/fill-gaps.js'
import { withoutPairHints } from './lesson-types/match-pairs.js'

/** What a place knows: its lesson types, and what it can show above a page. */
export interface Shows { lessonTypes: Pick<LessonTypes, 'get'>; content?: Pick<z.ZodType, 'safeParse'> }

/** Whether a place that knows these lesson types draws the page whole. */
export function canShow(page: PageDoc, { lessonTypes, content = PageContent }: Shows): boolean {
  return !!lessonTypes.get(page.kind)?.input.safeParse(page.input).success && (page.before ?? []).every(item => content.safeParse(item).success)
}

export const CANNOT_PLAY = 'This page cannot be played here. Open the course in Syntax to play it.'
const TITLE = 80
/** Leaves room for the line above in the 1200 letters every version of a text page takes. */
const WORDS = 1000

const said = (value: unknown) => (typeof value === 'string' ? value.trim() : '')

/** Cut after a sentence where there is one, so the last words shown are whole. */
function short(text: string): string {
  if (text.length <= WORDS) return text
  const cut = text.slice(0, WORDS)
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('.\n'), cut.lastIndexOf('? '), cut.lastIndexOf('! '))
  return `${cut.slice(0, end > WORDS / 2 ? end + 1 : cut.lastIndexOf(' '))} ...`
}

/** The words of any page as a text page, which every version can show, and where to play it. A place with a button for
 *  that says it there. */
export function standInFor(page: PageDoc, hasButton = false): PageDoc {
  const input: Record<string, unknown> = page.input && typeof page.input === 'object' ? page.input as Record<string, unknown> : {}
  const before = Array.isArray(page.before) ? page.before.map(item => said((item as { text?: unknown } | null)?.text)) : []
  const title = said(input.title)
  const words = short([...before, said(input.prompt), said(saysOf(input)), said(input.text)].filter(Boolean).join('\n\n'))
  return { id: page.id, kind: 'text', input: { ...(title && title.length <= TITLE ? { title } : {}), body: hasButton && words ? words : [words, CANNOT_PLAY].filter(Boolean).join('\n\n') } }
}

/** The most of a page that a place can show: the page, the same page without the lights, the own words of a gap or the
 *  hints of a pair that it does not know, or only its words. */
export function asShownIn(page: PageDoc, shows: Shows): PageDoc {
  if (canShow(page, shows)) return page
  const plain = withoutPairHints(withOneTray(withoutParts(page)))
  return canShow(plain, shows) ? plain : standInFor(page)
}
