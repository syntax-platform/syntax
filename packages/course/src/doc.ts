// The course document: plain JSON that a person, a model, Syntax and Syntax Canvas all read the same way.
//
// A course is lessons, a lesson is pages, a page is one component of a declared lesson type with its own input.
// Every part has a stable id, so an edit, a progress mark or a comment can point at it. The levels of the course
// path are not stored: they are the lessons in groups of `levelSize`, so moving a lesson can never leave one empty.
import { z } from 'zod'
import { DESIGNED_GRAPHS, SCHEMA_VERSION, type DesignedGraph } from './upgrade.js'
import { Drawing } from './drawing/schema.js'
import { NumberLine } from './figures/number-line.js'
import { ProgramFigure } from './figures/program.js'
import { Figure } from './parts/core/figure.js'
import { GraphAnswer, GraphShown } from './figures/graph.js'
import { LEVELS } from './level.js'
import { LESSON_ORDERS } from './progression.js'

export const PageContent = z.union([
  z.strictObject({ motion: z.enum(Object.keys(DESIGNED_GRAPHS) as [DesignedGraph, ...DesignedGraph[]]) }),
  z.strictObject({ text: z.string().min(1) }),
  z.strictObject({ figure: z.discriminatedUnion('type', [Figure, NumberLine, Drawing, ProgramFigure]) }),
  z.strictObject({ plot: GraphShown, answer: GraphAnswer.optional() }),
  z.strictObject({ picture: z.string().url().regex(/^https:/), alt: z.string().trim().min(1) }),
], { error: 'Send one of { "text" }, { "picture": "https://…", "alt" }, { "figure" } or { "plot" }.' })
export type PageContent = z.infer<typeof PageContent>

/** Lowercase words joined by hyphens: `rise-over-run`. Ids appear in links, so they stay plain. */
export const Id = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'An id is lowercase letters and digits joined by hyphens, like "rise-over-run".')
  .max(64, 'An id is at most 64 characters.')

const Name = z.string().trim().min(1, 'A name cannot be empty.').max(80, 'A name is at most 80 characters.')

/** One plain sentence for the back of the course card: 20 to 140 characters. */
export const Fact = z
  .string()
  .trim()
  .min(20, 'A fact is one plain sentence of 20 to 140 characters.')
  .max(140, 'A fact is one plain sentence of 20 to 140 characters.')
  .refine(
    value => !/[\r\n]/.test(value) && /[.!?]$/.test(value) && /[\p{L}\p{N}]/u.test(value),
    'A fact is one plain sentence of 20 to 140 characters, ending with a full stop, a question mark or an exclamation mark.',
  )

/** The colours a course can take. Syntax draws its card, path and finish screen in this colour. */
export const COURSE_COLOURS = [
  'blue', 'violet', 'amber', 'rose', 'green', 'teal', 'indigo', 'emerald', 'sky', 'orange', 'coral', 'plum', 'neutral',
] as const

/** When an author's line can be said (moments.ts). */
export const AUTHORED_MOMENTS = ['hello', 'opened', 'right', 'wrong', 'help'] as const
export type AuthoredMoment = (typeof AUTHORED_MOMENTS)[number]

/** Something a voice says beside the page, which is never printed (extras.ts). A page is complete without it. */
export const Extra = z.strictObject({
  when: z.enum(AUTHORED_MOMENTS, { message: `"when" is one of: ${AUTHORED_MOMENTS.join(', ')}.` }).optional().describe('Left out, it is said as well as the words of the page. "opened": said when the page opens, in place of reading its words out. "right" or "wrong": after such an answer. "help": one question back that gets somebody going again, after a second wrong answer or when they ask for help. One a page. "hello": once, as the lesson begins, on its first page.'),
  after: z.string().trim().min(1).max(300).optional().describe('Words copied from the page. It is said after the sentence they are in. Left out, after the whole page.'),
  say: z.string().trim().min(1, 'Say something, in one to three sentences.').max(300, 'Say it in at most 300 characters.').describe('One to three spoken sentences.'),
  point: z.string().trim().min(1).max(200).optional().describe('What the robot points at: words or code copied from the page, "line 3" of the program, "(2, 5)" on the graph, "graph", "table" or "picture". Left out, it looks at the learner.'),
  board: z.string().trim().min(1).max(28, 'A board holds 28 characters.').optional().describe('A short sum or piece of code it holds up meanwhile.'),
})
export type ExtraDoc = z.infer<typeof Extra>

export const Page = z
  .object({
    id: Id,
    before: z.array(PageContent).optional(),
    /** Words of the passage before this page that it asks about, copied exactly. They are shown marked. */
    mark: z.union([z.string().trim().min(1).max(600), z.array(z.string().trim().min(1).max(600)).min(1).max(4)]).optional(),
    /** The component kind, as declared in the lesson type registry: "text", "choose-one", "keypad". */
    kind: z.string().min(1, 'A page needs a "kind": the name of its lesson type.'),
    /** One line telling the learner what to do. Left out, the lesson type's usual line is used. */
    task: z
      .string()
      .trim()
      .min(1, 'A task line cannot be empty. Leave it out to use the usual line for this lesson type.')
      .max(60, 'A task line is at most 60 characters.')
      .optional(),
    /** The lesson type's own input. Its shape is checked against the lesson type's declared schema. */
    input: z.unknown(),
    /** What the robot says beside the page. */
    aloud: z.array(Extra).max(8, 'A page has at most 8 in "aloud".').optional(),
  })
  .strict()

export const Lesson = z
  .object({
    id: Id,
    name: Name,
    pages: z.array(Page).default([]),
  })
  .strict()

/** One bigger idea of a course, holding lessons by id in order. A course from before chapters has none, and every lesson
 *  stands alone, as it always did. Progress is kept per lesson, so moving lessons between chapters loses nothing. */
export const Chapter = z
  .object({
    id: Id,
    name: Name,
    /** What the learner can do after it, and what it is about: shown above its lessons, and open again at any time. */
    about: z.string().trim().max(600, 'A chapter introduction is at most 600 characters.').optional(),
    lessons: z.array(Id).default([]),
  })
  .strict()

export const Course = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION, { message: `schemaVersion must be ${SCHEMA_VERSION}.` }),
    kind: z.literal('course', { message: 'kind must be "course".' }),
    id: Id,
    name: Name,
    description: z.string().max(280, 'A description is at most 280 characters.').optional(),
    /** Up to three plain sentences on the back of the course card. */
    facts: z.array(Fact).max(3, 'A course has at most 3 facts.').optional(),
    subject: z.string().max(40).optional().describe('What it is about: a type like "Math", or its subtype when one truly fits, like "Algebra".'),
    /** Who it is for (level.ts). It is not `levelSize`, which only groups lessons on the path. */
    level: z.enum(LEVELS, { message: `"level" is one of: ${LEVELS.join(', ')}.` }).optional(),
    author: z.string().max(80).optional(),
    /** The course's colour, one of COURSE_COLOURS. Left out, Syntax picks one from the id. */
    colour: z.enum(COURSE_COLOURS, { message: `"colour" is one of: ${COURSE_COLOURS.join(', ')}.` }).optional(),
    /** The name of the course's picture, like `guillotine-in-red` (pictures.ts). One Syntax does not know falls back to one it does. */
    picture: Id.optional(),
    /** How many lessons make a level on the course path. The original's path uses four. */
    levelSize: z.number().int().min(1).max(12).default(4),
    /** How the lessons open: in order (the default), all open as one path, or all open and each standing alone
     *  (progression.ts). The person who makes the course chooses it, because it changes what the learner can do. */
    order: z.enum(LESSON_ORDERS, { message: `"order" is one of: ${LESSON_ORDERS.join(', ')}.` }).optional(),
    /** Older courses: true opens every lesson, read as `order: "open"`. Kept so their files still read. */
    freeOrder: z.boolean().optional(),
    /** The chapters, in order. Like the level, it travels beside the course (level.ts). */
    chapters: z.array(Chapter).max(40, 'A course has at most 40 chapters.').optional(),
    lessons: z.array(Lesson),
  })
  .strict()

export type PageDoc = z.infer<typeof Page>
export type LessonDoc = z.infer<typeof Lesson>
export type CourseDoc = z.infer<typeof Course>
export type ChapterDoc = z.infer<typeof Chapter>

/** The chapters as the learner meets them: each with the lessons that still exist, in course order. A lesson no chapter
 *  holds joins the chapter before it, or the first one, so nothing is ever hidden. */
export function chaptersOf(course: Pick<CourseDoc, 'lessons' | 'chapters'>): { id: string; name: string; about?: string; lessons: string[] }[] {
  if (!course.chapters?.length) return []
  const home = new Map<string, number>()
  course.chapters.forEach((chapter, at) => chapter.lessons.forEach(id => { if (!home.has(id)) home.set(id, at) }))
  const groups = course.chapters.map(({ id, name, about }) => ({ id, name, ...(about ? { about } : {}), lessons: [] as string[] }))
  let last = 0
  for (const lesson of course.lessons) {
    last = home.get(lesson.id) ?? last
    groups[last]!.lessons.push(lesson.id)
  }
  return groups
}

/** A new, empty course. */
export function newCourse(id: string, name: string): CourseDoc {
  return { schemaVersion: SCHEMA_VERSION, kind: 'course', id, name, levelSize: 4, lessons: [] }
}
