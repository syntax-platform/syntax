// The course document: plain JSON that a person, a model, Syntax and Syntax Canvas all read the same way.
//
// A course is lessons, a lesson is pages, a page is one component of a declared kind with its own input.
// Every part has a stable id, so an edit, a progress mark or a comment can point at it. Levels are not
// stored: they are the lessons in groups of `levelSize`, so moving a lesson can never leave a level empty.
import { z } from 'zod'
import { DESIGNED_GRAPHS, type DesignedGraph } from './upgrade.js'
import { Figure } from './parts/core/figure.js'
import { SUBJECT_SHELVES } from './subjects.js'
import { plotInput } from './kinds/plot.js'

export const PageContent = z.union([
  z.strictObject({ motion: z.enum(Object.keys(DESIGNED_GRAPHS) as [DesignedGraph, ...DesignedGraph[]]) }),
  z.strictObject({ text: z.string().min(1) }),
  z.strictObject({ figure: Figure }),
  z.strictObject({ plot: plotInput.refine(plot => !plot.goal, 'Put the goal on the main plot. A figure cannot ask a second question.') }),
  z.strictObject({ picture: z.string().url().regex(/^https:/), alt: z.string().trim().min(1) }),
])
export type PageContent = z.infer<typeof PageContent>

export const SCHEMA_VERSION = 1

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

export const Page = z
  .object({
    id: Id,
    before: z.array(PageContent).optional(),
    /** The component kind, as declared in the kind registry: "text", "choose-one", "keypad". */
    kind: z.string().min(1, 'A page needs a kind.'),
    /** One line telling the learner what to do. Left out, the kind's usual line is used. */
    task: z
      .string()
      .trim()
      .min(1, 'A task line cannot be empty. Leave it out to use the usual line for this kind.')
      .max(60, 'A task line is at most 60 characters.')
      .optional(),
    /** The kind's own input. Its shape is checked against the kind's declared schema. */
    input: z.unknown(),
  })
  .strict()

/** What a lesson will teach, in one sentence. A lesson with an idea and no pages is planned: it is written later. */
export const Idea = z.string().trim().min(1, 'An idea cannot be empty.').max(200, 'An idea is one sentence of at most 200 characters.')

export const Lesson = z
  .object({
    id: Id,
    name: Name,
    idea: Idea.optional(),
    pages: z.array(Page).default([]),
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
    subject: z.string().max(40).optional().describe(`What it is about. Courses are found by it: ${SUBJECT_SHELVES.slice(0, -1).join(', ')}.`),
    author: z.string().max(80).optional(),
    /** The course's colour, one of COURSE_COLOURS. Left out, Syntax picks one from the id. */
    colour: z.enum(COURSE_COLOURS, { message: `"colour" is one of: ${COURSE_COLOURS.join(', ')}.` }).optional(),
    /** The name of the course's picture. A name Syntax does not know falls back to one it does. */
    picture: Id.optional(),
    /** How many lessons make a level on the course path. The original's path uses four. */
    levelSize: z.number().int().min(1).max(12).default(4),
    lessons: z.array(Lesson),
  })
  .strict()

export type PageDoc = z.infer<typeof Page>
export type LessonDoc = z.infer<typeof Lesson>
export type CourseDoc = z.infer<typeof Course>

/** The levels of a course, worked out from its lessons. */
export function levelsOf(course: Pick<CourseDoc, 'lessons' | 'levelSize'>): { number: number; lessons: LessonDoc[] }[] {
  const size = course.levelSize || 4
  const levels: { number: number; lessons: LessonDoc[] }[] = []
  course.lessons.forEach((lesson, index) => {
    const number = Math.floor(index / size) + 1
    if (!levels[number - 1]) levels[number - 1] = { number, lessons: [] }
    levels[number - 1]!.lessons.push(lesson)
  })
  return levels
}

/** A lesson with no pages yet, only its idea. Learners never see one: publishing refuses it. */
export function isPlanned(lesson: Pick<LessonDoc, 'pages' | 'idea'>): boolean {
  return lesson.pages.length === 0 && !!lesson.idea
}

/** A new, empty course. */
export function newCourse(id: string, name: string): CourseDoc {
  return { schemaVersion: SCHEMA_VERSION, kind: 'course', id, name, levelSize: 4, lessons: [] }
}
