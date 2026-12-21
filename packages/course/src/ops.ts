// The edits. Every change to a course, from Syntax, Canvas, the CLI or the MCP, is one of these named
// operations. Each checks its arguments, applies to a copy, and returns the new course with the call
// that undoes it. An edit that would leave the course with a problem it did not already have is
// refused with what to do instead, so a small model cannot write a broken course one step at a time.
import { z } from 'zod'
import { Course, Fact, Id, Idea, Page, type CourseDoc, type LessonDoc, type PageDoc } from './doc.js'
import { checkCourse, type Problem } from './check.js'
import type { KindRegistry } from './kinds.js'

export interface OpCall {
  op: string
  args: Record<string, unknown>
}

export type OpResult = { ok: true; course: CourseDoc; undo: OpCall } | { ok: false; fix: string }

interface OpDefinition<Args> {
  op: string
  purpose: string
  args: z.ZodType<Args>
  apply(course: CourseDoc, args: Args, kinds: KindRegistry): OpResult
}

const refuse = (fix: string): OpResult => ({ ok: false, fix })

function lessonIndex(course: CourseDoc, lessonId: string): number {
  return course.lessons.findIndex(lesson => lesson.id === lessonId)
}

function noLesson(course: CourseDoc, lessonId: string): OpResult {
  const ids = course.lessons.map(lesson => lesson.id)
  return refuse(`There is no lesson "${lessonId}". ${ids.length ? `Lessons are: ${ids.join(', ')}.` : 'The course has no lessons yet; add one with lesson.add.'}`)
}

function withLessons(course: CourseDoc, lessons: LessonDoc[]): CourseDoc {
  return { ...course, lessons }
}

function replaceLesson(course: CourseDoc, index: number, lesson: LessonDoc): CourseDoc {
  return withLessons(course, course.lessons.map((item, i) => (i === index ? lesson : item)))
}

function noPage(lesson: LessonDoc, pageId: string): OpResult {
  return refuse(`"${lesson.name}" has no page "${pageId}". Its pages are: ${lesson.pages.map(page => page.id).join(', ')}.`)
}

const Position = z.number().int().min(0).optional()

/** A new page may leave its id out: the course core makes one, so a model never has to invent ids. */
const NewPage = Page.extend({ id: Id.optional() })
type NewPageDoc = z.infer<typeof NewPage>

/** Plain words of a name as an id: "While Loops!" is "while-loops". */
function slug(text: string): string {
  return text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48).replace(/-+$/, '') || 'lesson'
}

/** The first of base, base-2, base-3 ... that is not taken. */
function freeId(base: string, taken: ReadonlySet<string>): string {
  if (!taken.has(base)) return base
  for (let n = 2; ; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`
}

/** Gives every page without an id one made from its kind, unique in the lesson: "choose-one", "choose-one-2". */
function withIds(pages: readonly NewPageDoc[], kept: readonly PageDoc[] = []): PageDoc[] {
  const taken = new Set(kept.map(page => page.id))
  for (const page of pages) if (page.id) taken.add(page.id)
  return pages.map(page => {
    if (page.id) return page as PageDoc
    const id = freeId(slug(page.kind) || 'page', taken)
    taken.add(id)
    return { ...page, id } as PageDoc
  })
}

/** Page ids used twice in one list, as one sentence, or null. */
function twice(pages: readonly PageDoc[]): string | null {
  const seen = new Set<string>()
  const again = pages.filter(page => (seen.has(page.id) ? true : (seen.add(page.id), false))).map(page => page.id)
  return again.length ? `Page ids are used twice: ${[...new Set(again)].join(', ')}. Leave ids out and they are made for you.` : null
}

function define<Args>(definition: OpDefinition<Args>): OpDefinition<Args> {
  return definition
}

const OPS = [
  define({
    op: 'course.rename',
    purpose: 'Change the course name.',
    args: z.object({ name: z.string().trim().min(1).max(80) }).strict(),
    apply(course, { name }) {
      return { ok: true, course: { ...course, name }, undo: { op: 'course.rename', args: { name: course.name } } }
    },
  }),
  define({
    op: 'course.describe',
    purpose: 'Set the description on the course card, the facts on the back of the card, or both.',
    args: z
      .object({
        description: z.string().max(280).optional(),
        facts: z.array(Fact).max(3, 'A course has at most 3 facts.').optional(),
      })
      .strict()
      .refine(value => value.description !== undefined || value.facts !== undefined, 'Give a description, a list of facts, or both.'),
    apply(course, { description, facts }) {
      const next: CourseDoc = { ...course }
      const undoArgs: { description?: string; facts?: string[] } = {}
      if (description !== undefined) {
        // An empty description removes the field, so undoing on a course that had none restores it exactly.
        if (description) next.description = description
        else delete next.description
        undoArgs.description = course.description ?? ''
      }
      if (facts !== undefined) {
        if (facts.length) next.facts = facts
        else delete next.facts
        undoArgs.facts = course.facts ? [...course.facts] : []
      }
      return { ok: true, course: next, undo: { op: 'course.describe', args: undoArgs } }
    },
  }),
  define({
    op: 'course.set',
    purpose: 'Set course details or lessons per level. Use null to clear the colour, picture, subject or author.',
    args: z.strictObject({
      colour: Course.shape.colour.nullable(),
      picture: Course.shape.picture.nullable(),
      subject: Course.shape.subject.nullable(),
      author: Course.shape.author.nullable(),
      levelSize: Course.shape.levelSize.removeDefault().optional(),
    }),
    apply(course, args) {
      const next = { ...course }
      const undo: Record<string, unknown> = {}
      for (const key of Object.keys(args) as (keyof typeof args)[]) {
        const value = args[key]
        if (value === undefined) continue
        undo[key] = course[key] ?? null
        if (value === null) delete next[key]
        else Object.assign(next, { [key]: value })
      }
      if (!Object.keys(undo).length) return refuse('Choose a colour, picture, subject, author or level size to change.')
      return { ok: true, course: next, undo: { op: 'course.set', args: undo } }
    },
  }),
  define({
    op: 'course.replace',
    purpose:
      'Replace the whole course with a new version of it. The id stays. Used when a course is made again elsewhere, such as from a new answer pasted from an AI.',
    args: z.object({ course: z.record(z.string(), z.unknown()) }).strict(),
    apply(course, { course: next }) {
      return { ok: true, course: { ...(next as unknown as CourseDoc), id: course.id }, undo: { op: 'course.replace', args: { course } } }
    },
  }),
  define({
    op: 'lesson.add',
    purpose: 'Add a lesson: written, with its pages, or planned, with only its idea. Without "at" it goes last. Leave "id" out to have one made from the name.',
    args: z
      .object({
        id: Id.optional(),
        name: z.string().trim().min(1).max(80),
        idea: Idea.optional(),
        at: Position,
        pages: z.array(NewPage).optional(),
        /** Older changes saved before planned lessons wrote their one page here. */
        firstPage: Page.optional(),
      })
      .strict()
      .refine(value => value.idea || value.pages?.length || value.firstPage, 'Give the lesson its pages, or its idea to write it later.'),
    apply(course, { id, name, idea, at, pages, firstPage }) {
      const lessonId = id ?? freeId(slug(name), new Set(course.lessons.map(lesson => lesson.id)))
      if (lessonIndex(course, lessonId) >= 0) return refuse(`A lesson "${lessonId}" already exists. Choose another id, or leave it out.`)
      const written = withIds(pages ?? (firstPage ? [firstPage] : []))
      const repeated = twice(written)
      if (repeated) return refuse(repeated)
      const lessons = [...course.lessons]
      const index = Math.min(at ?? lessons.length, lessons.length)
      lessons.splice(index, 0, { id: lessonId, name, ...(idea ? { idea } : {}), pages: written })
      return { ok: true, course: withLessons(course, lessons), undo: { op: 'lesson.remove', args: { lessonId } } }
    },
  }),
  define({
    op: 'lesson.write',
    purpose: "Write a lesson's pages whole: fills a planned lesson, or replaces every page of a written one.",
    args: z.object({ lessonId: z.string(), pages: z.array(NewPage).min(1, 'Give the lesson at least one page.') }).strict(),
    apply(course, { lessonId, pages }) {
      const index = lessonIndex(course, lessonId)
      if (index < 0) return noLesson(course, lessonId)
      const lesson = course.lessons[index]!
      const written = withIds(pages)
      const repeated = twice(written)
      if (repeated) return refuse(repeated)
      return {
        ok: true,
        course: replaceLesson(course, index, { ...lesson, pages: written }),
        undo: lesson.pages.length
          ? { op: 'lesson.write', args: { lessonId, pages: lesson.pages } }
          : { op: 'lesson.unwrite', args: { lessonId } },
      }
    },
  }),
  define({
    op: 'lesson.unwrite',
    purpose: 'Take every page out of a lesson, leaving it planned. Used by undo.',
    args: z.object({ lessonId: z.string() }).strict(),
    apply(course, { lessonId }) {
      const index = lessonIndex(course, lessonId)
      if (index < 0) return noLesson(course, lessonId)
      const lesson = course.lessons[index]!
      if (!lesson.idea) return refuse(`"${lesson.name}" has no idea, so it cannot be left without pages.`)
      return {
        ok: true,
        course: replaceLesson(course, index, { ...lesson, pages: [] }),
        undo: { op: 'lesson.write', args: { lessonId, pages: lesson.pages } },
      }
    },
  }),
  define({
    op: 'lesson.remove',
    purpose: 'Remove a lesson and its pages.',
    args: z.object({ lessonId: z.string() }).strict(),
    apply(course, { lessonId }) {
      const index = lessonIndex(course, lessonId)
      if (index < 0) return noLesson(course, lessonId)
      const lesson = course.lessons[index]!
      const [firstPage, ...rest] = lesson.pages
      return {
        ok: true,
        course: withLessons(course, course.lessons.filter((_, i) => i !== index)),
        undo: {
          op: 'lesson.restore',
          args: { lesson: { ...lesson, pages: firstPage ? [firstPage, ...rest] : [] }, at: index },
        },
      }
    },
  }),
  define({
    op: 'lesson.restore',
    purpose: 'Put back a removed lesson exactly as it was. Used by undo.',
    args: z.object({ lesson: z.object({ id: Id, name: z.string(), idea: z.string().optional(), pages: z.array(z.any()) }).strict(), at: z.number().int().min(0) }).strict(),
    apply(course, { lesson, at }) {
      if (lessonIndex(course, lesson.id) >= 0) return refuse(`A lesson "${lesson.id}" already exists.`)
      const lessons = [...course.lessons]
      lessons.splice(Math.min(at, lessons.length), 0, lesson as LessonDoc)
      return { ok: true, course: withLessons(course, lessons), undo: { op: 'lesson.remove', args: { lessonId: lesson.id } } }
    },
  }),
  define({
    op: 'lesson.move',
    purpose: 'Move a lesson to a new position (0 is first).',
    args: z.object({ lessonId: z.string(), to: z.number().int().min(0) }).strict(),
    apply(course, { lessonId, to }) {
      const from = lessonIndex(course, lessonId)
      if (from < 0) return noLesson(course, lessonId)
      if (to >= course.lessons.length) return refuse(`"to" is ${to}, but the last position is ${course.lessons.length - 1}.`)
      const lessons = [...course.lessons]
      const [lesson] = lessons.splice(from, 1)
      lessons.splice(to, 0, lesson!)
      return { ok: true, course: withLessons(course, lessons), undo: { op: 'lesson.move', args: { lessonId, to: from } } }
    },
  }),
  define({
    op: 'lesson.rename',
    purpose: 'Change a lesson name.',
    args: z.object({ lessonId: z.string(), name: z.string().trim().min(1).max(80) }).strict(),
    apply(course, { lessonId, name }) {
      const index = lessonIndex(course, lessonId)
      if (index < 0) return noLesson(course, lessonId)
      const lesson = course.lessons[index]!
      return {
        ok: true,
        course: replaceLesson(course, index, { ...lesson, name }),
        undo: { op: 'lesson.rename', args: { lessonId, name: lesson.name } },
      }
    },
  }),
  define({
    op: 'page.add',
    purpose: 'Add a page to a lesson. Without "at" it goes last. Leave "id" out to have one made.',
    args: z.object({ lessonId: z.string(), page: NewPage, at: Position }).strict(),
    apply(course, { lessonId, page: given, at }) {
      const index = lessonIndex(course, lessonId)
      if (index < 0) return noLesson(course, lessonId)
      const lesson = course.lessons[index]!
      if (lesson.pages.some(item => item.id === given.id)) return refuse(`"${lesson.name}" already has a page "${given.id}". Choose another id, or leave it out.`)
      const page = withIds([given], lesson.pages)[0]!
      const pages = [...lesson.pages]
      pages.splice(Math.min(at ?? pages.length, pages.length), 0, page as PageDoc)
      return {
        ok: true,
        course: replaceLesson(course, index, { ...lesson, pages }),
        undo: { op: 'page.remove', args: { lessonId, pageId: page.id } },
      }
    },
  }),
  define({
    op: 'page.remove',
    purpose: 'Remove a page from a lesson. A written lesson keeps at least one page.',
    args: z.object({ lessonId: z.string(), pageId: z.string() }).strict(),
    apply(course, { lessonId, pageId }) {
      const index = lessonIndex(course, lessonId)
      if (index < 0) return noLesson(course, lessonId)
      const lesson = course.lessons[index]!
      const at = lesson.pages.findIndex(page => page.id === pageId)
      if (at < 0) return noPage(lesson, pageId)
      return {
        ok: true,
        course: replaceLesson(course, index, { ...lesson, pages: lesson.pages.filter((_, i) => i !== at) }),
        undo: { op: 'page.add', args: { lessonId, page: lesson.pages[at], at } },
      }
    },
  }),
  define({
    op: 'page.set',
    purpose: "Replace a page's input (and, if given, its kind or its task line).",
    args: z
      .object({
        lessonId: z.string(),
        pageId: z.string(),
        before: Page.shape.before.nullable(),
        kind: z.string().min(1).optional(),
        task: z.string().trim().max(60, 'A task line is at most 60 characters.').optional(),
        input: z.unknown(),
      })
      .strict(),
    apply(course, { lessonId, pageId, kind, task, input, before: content }) {
      const index = lessonIndex(course, lessonId)
      if (index < 0) return noLesson(course, lessonId)
      const lesson = course.lessons[index]!
      const at = lesson.pages.findIndex(page => page.id === pageId)
      if (at < 0) return noPage(lesson, pageId)
      const before = lesson.pages[at]!
      const next: PageDoc = { ...before, kind: kind ?? before.kind, input }
      if (content === null) delete next.before
      else if (content) next.before = content
      if (task !== undefined) {
        if (task) next.task = task
        else delete next.task
      }
      const pages = lesson.pages.map((page, i) => (i === at ? next : page))
      const undoArgs: Record<string, unknown> = { lessonId, pageId, kind: before.kind, input: before.input }
      if (content !== undefined) undoArgs.before = before.before ?? null
      if (task !== undefined) undoArgs.task = before.task ?? ''
      return {
        ok: true,
        course: replaceLesson(course, index, { ...lesson, pages }),
        undo: { op: 'page.set', args: undoArgs },
      }
    },
  }),
  define({
    op: 'page.move',
    purpose: 'Move a page within its lesson, or into another lesson, at an index (0 is first).',
    args: z
      .object({
        lessonId: z.string(),
        pageId: z.string(),
        toLessonId: z.string().optional(),
        to: z.number().int().min(0),
      })
      .strict(),
    apply(course, { lessonId, pageId, toLessonId, to }) {
      const from = lessonIndex(course, lessonId)
      if (from < 0) return noLesson(course, lessonId)
      const source = course.lessons[from]!
      const pageAt = source.pages.findIndex(page => page.id === pageId)
      if (pageAt < 0) return noPage(source, pageId)
      const destId = toLessonId ?? lessonId
      const dest = lessonIndex(course, destId)
      if (dest < 0) return noLesson(course, destId)
      const target = course.lessons[dest]!
      if (dest !== from && target.pages.some(page => page.id === pageId)) {
        return refuse(`"${target.name}" already has a page "${pageId}". Choose another id, or move a different page.`)
      }
      const same = dest === from
      const last = same ? source.pages.length - 1 : target.pages.length
      if (to > last) {
        return refuse(
          same
            ? `"to" is ${to}, but the last position is ${last}.`
            : `"to" is ${to}, but "${target.name}" has ${target.pages.length} pages, so the last place a page can go is ${last}.`,
        )
      }
      const page = source.pages[pageAt]!
      if (same) {
        const pages = [...source.pages]
        pages.splice(pageAt, 1)
        pages.splice(to, 0, page)
        return {
          ok: true,
          course: replaceLesson(course, from, { ...source, pages }),
          undo: { op: 'page.move', args: { lessonId, pageId, to: pageAt } },
        }
      }
      const destPages = [...target.pages]
      destPages.splice(to, 0, page)
      const lessons = course.lessons.map((lesson, index) => {
        if (index === from) return { ...lesson, pages: source.pages.filter((_, i) => i !== pageAt) }
        if (index === dest) return { ...lesson, pages: destPages }
        return lesson
      })
      return {
        ok: true,
        course: withLessons(course, lessons),
        undo: { op: 'page.move', args: { lessonId: destId, pageId, toLessonId: lessonId, to: pageAt } },
      }
    },
  }),
] as const

const BY_NAME = new Map<string, OpDefinition<unknown>>(OPS.map(op => [op.op, op as OpDefinition<unknown>]))

/** Every operation, with its purpose and its arguments as JSON Schema. This list is the MCP's tool list. */
export function listOps(): { op: string; purpose: string; args: unknown }[] {
  return OPS.map(op => ({ op: op.op, purpose: op.purpose, args: z.toJSONSchema(op.args as z.ZodType, { unrepresentable: 'any' }) }))
}

/**
 * A problem's key names the lesson and page by id, not by position, so an edit that only shifts
 * positions (a lesson added in front of a broken one) is not mistaken for one that adds a problem.
 */
function problemKey(problem: Problem, course: CourseDoc): string {
  const at = problem.at.replace(/^lessons\[(\d+)\](?:\.pages\[(\d+)\])?/, (whole, lessonAt: string, pageAt?: string) => {
    const lesson = course.lessons[Number(lessonAt)]
    if (!lesson || typeof lesson.id !== 'string') return whole
    if (pageAt === undefined) return `lesson:${lesson.id}`
    const page = Array.isArray(lesson.pages) ? lesson.pages[Number(pageAt)] : undefined
    return page && typeof page.id === 'string' ? `lesson:${lesson.id}.page:${page.id}` : `lesson:${lesson.id}.pages[${pageAt}]`
  })
  return `${at}\u0000${problem.message}`
}

const COURSE_KEYS = ['schemaVersion', 'kind', 'id', 'name', 'description', 'facts', 'subject', 'author', 'colour', 'picture', 'levelSize', 'lessons']
const LESSON_KEYS = ['id', 'name', 'idea', 'pages']
const PAGE_KEYS = ['id', 'before', 'kind', 'task', 'input']

function inOrder<T extends object>(value: T, keys: readonly string[]): T {
  const source = value as Record<string, unknown>
  const out: Record<string, unknown> = {}
  for (const key of keys) if (key in source) out[key] = source[key]
  for (const key of Object.keys(source)) if (!(key in out)) out[key] = source[key]
  return out as T
}

/**
 * The course with its fields in the course format's own order, the order the checker writes. Every edit
 * returns this, so a field taken away and put back by undo lands where it was, and the saved text is the same.
 */
function ordered(course: CourseDoc): CourseDoc {
  const next = inOrder(course, COURSE_KEYS)
  if (!Array.isArray(next.lessons)) return next
  return {
    ...next,
    lessons: next.lessons.map(lesson =>
      lesson && typeof lesson === 'object'
        ? { ...inOrder(lesson, LESSON_KEYS), pages: Array.isArray(lesson.pages) ? lesson.pages.map(page => (page && typeof page === 'object' ? inOrder(page, PAGE_KEYS) : page)) : lesson.pages }
        : lesson,
    ),
  }
}

/**
 * Apply one operation. Refuses an unknown op, bad arguments, or an edit that adds a problem the course
 * did not have before. Problems the course already had do not block unrelated edits, so a half-built
 * course can still be finished one step at a time.
 */
export function applyOp(course: CourseDoc, call: OpCall, kinds: KindRegistry): OpResult {
  if (call.op === 'batch') {
    const calls = (call.args as { calls?: unknown }).calls
    if (!Array.isArray(calls)) return refuse('A batch needs "calls", a list of operations.')
    return applyOps(course, calls as OpCall[], kinds)
  }
  const definition = BY_NAME.get(call.op)
  if (!definition) return refuse(`There is no operation "${call.op}". Operations are: ${[...BY_NAME.keys()].join(', ')}.`)
  const args = definition.args.safeParse(call.args ?? {})
  if (!args.success) {
    const issue = args.error.issues[0]
    const where = issue?.path.length ? ` (at ${issue.path.join('.')})` : ''
    return refuse(`The arguments for ${call.op} do not fit${where}: ${issue?.message ?? 'unknown problem'}.`)
  }
  const applied = definition.apply(course, args.data, kinds)
  if (!applied.ok) return applied
  const result = { ...applied, course: ordered(applied.course) }

  const before = checkCourse(course, kinds)
  const after = checkCourse(result.course, kinds)
  if (!after.ok) {
    const known = new Set(before.ok ? [] : before.problems.map(problem => problemKey(problem, course)))
    const added = after.problems.filter(problem => !known.has(problemKey(problem, result.course)))
    if (added.length) return refuse(`${call.op} would leave a problem at ${added[0]!.at}: ${added[0]!.message}`)
  }
  return result
}

/** Apply several operations in order. Stops at the first refusal and says which step it was. */
export function applyOps(course: CourseDoc, calls: readonly OpCall[], kinds: KindRegistry): OpResult & { applied?: number } {
  let current = course
  const undos: OpCall[] = []
  for (const [index, call] of calls.entries()) {
    const result = applyOp(current, call, kinds)
    if (!result.ok) return { ok: false, fix: `Step ${index + 1} (${call.op}): ${result.fix}`, applied: index }
    current = result.course
    undos.unshift(result.undo)
  }
  return { ok: true, course: current, undo: { op: 'batch', args: { calls: undos } }, applied: calls.length }
}
