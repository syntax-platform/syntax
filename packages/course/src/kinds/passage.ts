// A text too long for one screen: a story, a poem, a source, a case, a long explanation. The learner reads it in short
// pages, and the questions after it in the same lesson can open it again.
import { z } from 'zod'
import type { LessonDoc, PageDoc } from '../doc.js'
import type { KindDeclaration } from '../kinds.js'
import { findWords, lengthSaid, pagesOn, readPassage } from './passage-text.js'

export * from './passage-text.js'

export const passageInput = z.strictObject({
  title: z.string().trim().min(1).max(120).optional(),
  author: z.string().trim().min(1).max(120).optional(),
  source: z.string().trim().min(1).max(200).optional().describe('Where the text is from: the book and its year, or the archive.'),
  form: z.enum(['prose', 'poem']).optional().describe('Left out, Syntax tells by the line breaks. A poem keeps its lines and gets line numbers.'),
  text: z.string().trim().min(1, 'A passage needs its text.').max(20_000, 'A passage holds 20,000 characters, about 3,500 words. Give the next part a page of its own.')
    .describe('The whole text. An empty line between paragraphs; "## " before a heading.'),
})
export type PassageInput = z.infer<typeof passageInput>

/** Where the learner has read to: the first sentence, or line, of the page they are on. It holds on any screen. */
export interface PassageAnswer { at: number }

export const passageKind: KindDeclaration<PassageInput, PassageAnswer> = {
  kind: 'passage',
  purpose: 'The learner reads a longer text in short pages with Back and Next, and can open it again from every question after it.',
  task: 'Read the passage',
  input: passageInput,
  question: {
    answer: z.strictObject({ at: z.int().min(0) }),
    begin: () => ({ at: 0 }),
    graded: () => false,
    canCheck: () => false,
    judge: () => null,
    rightWords: () => '',
    why: () => '',
  },
  example: {
    title: 'The Fox and the Grapes',
    author: 'Aesop',
    source: 'Fables, retold',
    text: 'One hot summer day a fox was walking through an orchard when he came to a bunch of grapes, just turning ripe, on a vine that hung over a high branch.\n\n"Just the thing for my thirst," he said. He went back a few steps, ran, and jumped, and only just missed them.\n\nHe turned and tried again. One, two, three, and up he went, and still they hung too high. Again and again he jumped at the bunch, and at last he had to give it up.\n\nHe walked away with his nose in the air and said, "I am sure they are sour."',
  },
  advice: [
    'Send the whole text on one page. Syntax cuts it to the screen it is read on, between sentences.',
    'Follow it with questions about it. Each can point at a part with "mark", beside "kind": the exact words, copied from the text.',
    'Never repeat the text in "before". The learner opens the passage from the question.',
    'Use a text of your own, one the person gave you, or one old enough to be free: its author died over 70 years ago. Name the author and the source.',
    'Ask what the words do and which words show it, not what happens on which page.',
  ],
}

/** The passage a page of this lesson is about: the last one before it. */
export function passageBefore(pages: readonly PageDoc[], pageId: string | undefined): PageDoc | null {
  const at = pages.findIndex(page => page.id === pageId)
  return pages.slice(0, Math.max(0, at)).filter(page => page.kind === 'passage').at(-1) ?? null
}

/** What a page points at in its passage, as a list. */
export const marksOf = (page: Pick<PageDoc, 'mark'> | undefined): string[] => (page?.mark === undefined ? [] : [page.mark].flat())

/** Somebody's own writing, which the questions after it are about. An explanation is only there to look back at. */
export const isStudied = ({ author, source, form, text }: PassageInput): boolean =>
  !!author || !!source || (form ?? readPassage(text).form) === 'poem'

/** Pages that point at words their passage does not have. */
export function lostMarks(lesson: Pick<LessonDoc, 'pages'>): { page: number; message: string }[] {
  return lesson.pages.flatMap((page, n) => {
    const marks = marksOf(page)
    if (!marks.length) return []
    const passage = passageBefore(lesson.pages, page.id)
    if (!passage) return [{ page: n, message: 'This page points at words with "mark", and no passage stands before it in the lesson.' }]
    const { text, form } = passage.input as PassageInput
    const read = readPassage(String(text ?? ''), form)
    return marks.filter(mark => !findWords(read, mark)).map(mark => ({ page: n, message: `The passage does not say "${mark.length > 60 ? `${mark.slice(0, 57)}...` : mark}".` }))
  })
}

interface Sent { id?: unknown; kind?: unknown; before?: unknown; input?: unknown }

/**
 * A text page too long for one screen, as the passage it should be, and the line that says so. Null when it fits. Only
 * what is being sent is turned: a course already saved stays as it was.
 */
export function asPassage<P extends Sent>(page: P): { page: P; note: string } | null {
  const { title, body, ...others } = (page?.input ?? {}) as { title?: unknown; body?: unknown }
  if (page?.kind !== 'text' || typeof body !== 'string' || (Array.isArray(page.before) && page.before.length) || body.includes('```') || Object.keys(others).length) return null
  const passage = readPassage(body)
  const titled = typeof title === 'string' && !!title.trim()
  const pages = pagesOn('phone', passage, titled)
  if (pages < 2) return null
  return {
    page: { ...page, kind: 'passage', input: { ...(titled ? { title } : {}), text: body } },
    // The MCP clips a line about an edit at 120 letters, so it all has to be said in that.
    note: `${lengthSaid(body)} is over one screen, so this is now a passage, about ${pages} pages on a phone. Shorten or split it for text pages.`,
  }
}

/** A whole course as it is sent, with its long text pages turned into passages. */
export function withPassages<C>(course: C): { course: C; notes: string[] } {
  const notes: string[] = []
  const lessons = (course as { lessons?: unknown } | null)?.lessons
  if (!Array.isArray(lessons)) return { course, notes }
  const turned = lessons.map((lesson, li) => (Array.isArray(lesson?.pages) ? { ...lesson, pages: lesson.pages.map((page: Sent, pi: number) => {
    const passage = asPassage(page)
    if (passage) notes.push(`lessons[${li}].pages[${pi}]: ${passage.note}`)
    return passage?.page ?? page
  }) } : lesson))
  return notes.length ? { course: { ...course, lessons: turned }, notes } : { course, notes }
}
