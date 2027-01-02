// The edits. Every change to a course, from Syntax, Canvas, the CLI or the MCP, is one of these named
// operations. Each checks its arguments, applies to a copy, and returns the new course with the call
// that undoes it. An edit that would leave the course with a problem it did not already have is
// refused with what to do instead, so a small model cannot write a broken course one step at a time.
import { z } from 'zod'
import { Course, Fact, Id, Page, type CourseDoc, type LessonDoc, type PageDoc } from './doc.js'
import { checkCourse, type Problem } from './check.js'
import type { LessonTypes } from './lesson-types.js'
import { onePerPlace, pathText, plainly } from './problems.js'
import { asPassage } from './lesson-types/passage.js'
import { VOICE_FIELDS, voiceMended } from './say-checks.js'

export interface OpCall {
  op: string
  args: Record<string, unknown>
}

export type OpResult = { ok: true; course: CourseDoc; undo: OpCall } | { ok: false; fix: string; problems?: Problem[] }

interface OpDefinition<Args> {
  op: string
  purpose: string
  args: z.ZodType<Args>
  apply(course: CourseDoc, args: Args, lessonTypes: LessonTypes): OpResult
}

const refuse = (fix: string): OpResult => ({ ok: false, fix })

function lessonIndex(course: CourseDoc, lessonId: string): number {
  return course.lessons.findIndex(lesson => lesson.id === lessonId)
}

function noLesson(course: CourseDoc, lessonId: string, field = 'lessonId'): OpResult {
  const ids = course.lessons.map(lesson => lesson.id)
  return refuse(`There is no lesson "${lessonId}". ${ids.length ? `Send as ${field} one of: ${ids.join(', ')}.` : 'The course has no lessons yet; add one with lesson.add.'}`)
}

function withLessons(course: CourseDoc, lessons: LessonDoc[]): CourseDoc {
  return { ...course, lessons }
}

function replaceLesson(course: CourseDoc, index: number, lesson: LessonDoc): CourseDoc {
  return withLessons(course, course.lessons.map((item, i) => (i === index ? lesson : item)))
}

function noPage(lesson: LessonDoc, pageId: string): OpResult {
  return refuse(`"${lesson.name}" has no page "${pageId}". Send as pageId one of: ${lesson.pages.map(page => page.id).join(', ')}.`)
}

const Position = z.number().int().min(0).optional()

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
    purpose: 'Set course details: "level" is who it is for, "chapters" its bigger ideas with their lessons by id. Use null to clear the level, colour, picture, subject, author or chapters.',
    args: z.strictObject({
      colour: Course.shape.colour.nullable(),
      picture: Course.shape.picture.nullable(),
      subject: Course.shape.subject.nullable(),
      level: Course.shape.level.nullable(),
      author: Course.shape.author.nullable(),
      levelSize: Course.shape.levelSize.removeDefault().optional(),
      order: Course.shape.order.nullable(),
      chapters: Course.shape.chapters.nullable(),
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
      if (!Object.keys(undo).length) return refuse('"args" changes nothing. Send one of level, order, colour, picture, subject, author, levelSize or chapters.')
      return { ok: true, course: next, undo: { op: 'course.set', args: undo } }
    },
  }),
  define({
    op: 'course.replace',
    purpose:
      'Replace the whole course with a new version of it. The id stays. Used when a course is made again elsewhere, such as from a new answer pasted from an AI.',
    args: z.object({ course: z.record(z.string(), z.unknown()) }).strict(),
    apply(course, { course: next }) {
      // A Syntax from before levels, chapters and lesson orders never saw them, so it cannot mean to take them away.
      return { ok: true, course: { ...(course.level ? { level: course.level } : {}), ...(course.chapters ? { chapters: course.chapters } : {}), ...(course.order ? { order: course.order } : {}), ...(next as unknown as CourseDoc), id: course.id }, undo: { op: 'course.replace', args: { course } } }
    },
  }),
  define({
    op: 'lesson.add',
    purpose: 'Add a lesson with its first page. Without "at" it goes last.',
    args: z
      .object({
        id: Id,
        name: z.string().trim().min(1).max(80),
        at: Position,
        firstPage: Page,
      })
      .strict(),
    apply(course, { id, name, at, firstPage }) {
      if (lessonIndex(course, id) >= 0) return refuse(`A lesson "${id}" already exists. Choose another id.`)
      const lessons = [...course.lessons]
      const index = Math.min(at ?? lessons.length, lessons.length)
      lessons.splice(index, 0, { id, name, pages: [firstPage as PageDoc] })
      return { ok: true, course: withLessons(course, lessons), undo: { op: 'lesson.remove', args: { lessonId: id } } }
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
    args: z.object({ lesson: z.object({ id: Id, name: z.string(), pages: z.array(z.any()) }).strict(), at: z.number().int().min(0) }).strict(),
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
    purpose: 'Add a page to a lesson. Without "at" it goes last.',
    args: z.object({ lessonId: z.string(), page: Page, at: Position }).strict(),
    apply(course, { lessonId, page, at }) {
      const index = lessonIndex(course, lessonId)
      if (index < 0) return noLesson(course, lessonId)
      const lesson = course.lessons[index]!
      if (lesson.pages.some(item => item.id === page.id)) return refuse(`"${lesson.name}" already has a page "${page.id}". Choose another id.`)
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
    purpose: 'Remove a page from a lesson. A lesson keeps at least one page.',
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
    purpose: "Replace a page's input (and, if given, its lesson type or its task line).",
    args: z
      .object({
        lessonId: z.string(),
        pageId: z.string(),
        before: Page.shape.before.nullable(),
        mark: Page.shape.mark.nullable(),
        say: Page.shape.say.nullable(),
        point: Page.shape.point.nullable(),
        help: Page.shape.help.nullable(),
        kind: z.string().min(1).optional(),
        task: z.string().trim().max(60, 'A task line is at most 60 characters.').optional(),
        input: z.unknown().optional(),
      })
      .strict(),
    apply(course, { lessonId, pageId, kind, task, input, before: content, mark, say, point, help }) {
      const index = lessonIndex(course, lessonId)
      if (index < 0) return noLesson(course, lessonId)
      const lesson = course.lessons[index]!
      const at = lesson.pages.findIndex(page => page.id === pageId)
      if (at < 0) return noPage(lesson, pageId)
      const before = lesson.pages[at]!
      const next: PageDoc = { ...before, kind: kind ?? before.kind, input: input === undefined && !kind ? before.input : input }
      const beside = Object.entries({ before: content, mark, say, point, help }).filter(([, sent]) => sent !== undefined) as [keyof PageDoc, unknown][]
      for (const [field, sent] of beside) {
        if (sent === null) delete next[field]
        else Object.assign(next, { [field]: sent })
      }
      if (task !== undefined) {
        if (task) next.task = task
        else delete next.task
      }
      const pages = lesson.pages.map((page, i) => (i === at ? next : page))
      const undoArgs: Record<string, unknown> = { lessonId, pageId, kind: before.kind, input: before.input }
      for (const [field] of beside) undoArgs[field] = before[field] ?? null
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
      if (dest < 0) return noLesson(course, destId, 'toLessonId')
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

const isFields = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
const SEND_OPS = 'Send a list like [{ "op": "course.rename", "args": { "name": "Slopes" } }].'

/** "{ lessonId, page, at? }" */
function takes(definition: OpDefinition<unknown>): string {
  const { properties = {}, required = [] } = z.toJSONSchema(definition.args, { io: 'input', unrepresentable: 'any' }) as { properties?: object; required?: string[] }
  return `{ ${Object.keys(properties).map(name => (required.includes(name) ? name : `${name}?`)).join(', ')} }`
}

function argsProblems(definition: OpDefinition<unknown>, args: unknown, at: string): Problem[] {
  const shape = (message: string, where = at): Problem => ({ at: where, code: 'op-shape', message, fix: message })
  const usage = `${definition.op} takes ${takes(definition)}.`
  if (!isFields(args)) return [shape(`${args === undefined ? 'Missing' : 'Not an object'}. ${usage}`)]
  // A lesson may come whole, with "pages" in place of "firstPage" (spellOut).
  const whole = definition.op === 'lesson.add' && Array.isArray(args.pages) && args.pages.length ? args.pages : null
  const { pages: _, ...rest } = args
  const parsed = definition.args.safeParse(whole ? { ...rest, firstPage: whole[0] } : args, { error: plainly })
  const later = whole?.slice(1).flatMap((page, i) => {
    const one = Page.safeParse(page, { error: plainly })
    return one.success ? [] : one.error.issues.map(issue => shape(issue.message, `${at}.${pathText(['pages', i + 1, ...issue.path])}`))
  }) ?? []
  if (parsed.success) return later
  return [...onePerPlace(parsed.error.issues).map(issue => {
    const path = whole && issue.path[0] === 'firstPage' ? ['pages', 0, ...issue.path.slice(1)] : issue.path
    const where = path.length ? `${at}.${pathText(path)}` : at
    // A missing or unknown field is easier mended with the whole list in sight.
    return shape(path.length < 2 ? `${issue.message} ${usage}` : issue.message, where)
  }), ...later]
}

/**
 * What is wrong with the shape of the edits as sent, at the place to change. Whoever takes edits from
 * outside asks this first, so nothing after it meets a value of the wrong kind.
 */
export function opProblems(calls: unknown, at = 'ops'): Problem[] {
  const shape = (message: string, where: string): Problem => ({ at: where, code: 'op-shape', message, fix: message })
  if (!Array.isArray(calls) || !calls.length) return [shape(`${calls === undefined ? 'Missing' : Array.isArray(calls) ? 'Empty' : 'Not a list of edits'}. ${SEND_OPS}`, at)]
  return calls.flatMap((call, i) => {
    const here = `${at}[${i}]`
    if (!isFields(call)) return [shape('Not an edit. Send { "op", "args" }.', here)]
    if (call.op === 'batch') return opProblems((call.args as { calls?: unknown } | undefined)?.calls, `${here}.args.calls`)
    const definition = typeof call.op === 'string' ? BY_NAME.get(call.op) : undefined
    if (!definition) return [shape(`${typeof call.op === 'string' && call.op ? `There is no operation "${call.op}"` : 'Missing'}. Send one of: ${[...BY_NAME.keys()].join(', ')}.`, `${here}.op`)]
    return argsProblems(definition, call.args, `${here}.args`)
  })
}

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

const COURSE_KEYS = ['schemaVersion', 'kind', 'id', 'name', 'description', 'facts', 'subject', 'level', 'author', 'colour', 'picture', 'win', 'levelSize', 'order', 'freeOrder', 'chapters', 'lessons']
const LESSON_KEYS = ['id', 'name', 'pages']
const PAGE_KEYS = ['id', 'before', 'mark', 'kind', 'task', 'say', 'point', 'input', 'help']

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
export function applyOp(course: CourseDoc, call: OpCall, lessonTypes: LessonTypes): OpResult {
  if (call.op === 'batch') {
    const calls = (call.args as { calls?: unknown }).calls
    if (!Array.isArray(calls)) return refuse('A batch needs "calls", a list of operations.')
    return applyOps(course, calls as OpCall[], lessonTypes)
  }
  const definition = BY_NAME.get(call.op)
  if (!definition) return refuse(`There is no operation "${call.op}". Operations are: ${[...BY_NAME.keys()].join(', ')}.`)
  const args = definition.args.safeParse(call.args ?? {}, { error: plainly })
  if (!args.success) {
    const issue = args.error.issues[0]!
    return refuse(`The arguments for ${call.op} do not fit. ${['args', ...issue.path].join('.')}: ${issue.message}`)
  }
  const applied = definition.apply(course, args.data, lessonTypes)
  if (!applied.ok) return applied
  const result = { ...applied, course: ordered(applied.course) }

  const before = checkCourse(course, lessonTypes)
  const after = checkCourse(result.course, lessonTypes)
  if (!after.ok) {
    const known = new Set(before.ok ? [] : before.problems.map(problem => problemKey(problem, course)))
    const added = after.problems.filter(problem => !known.has(problemKey(problem, result.course)))
    if (added.length) return { ok: false, fix: `${call.op} would leave a problem at ${added[0]!.at}: ${added[0]!.message}`, problems: added }
  }
  return result
}

/**
 * A lesson sent whole, `lesson.add` with "pages", as the edits every reader knows: the lesson with its first
 * page, then the others. Histories never hold the longer form.
 */
export function spellOut(calls: readonly OpCall[]): OpCall[] {
  return calls.flatMap(call => {
    const { pages, ...args } = (call?.args ?? {}) as { pages?: unknown; id?: unknown }
    if (call?.op !== 'lesson.add' || !Array.isArray(pages) || !pages.length) return [call]
    const [firstPage, ...rest] = pages
    return [{ op: 'lesson.add', args: { ...args, firstPage } }, ...rest.map(page => ({ op: 'page.add', args: { lessonId: args.id, page } }))]
  })
}

/** The edits as sent, with each long text page they write turned into a passage. */
export function passagesInOps(course: CourseDoc, calls: readonly OpCall[]): { calls: OpCall[]; notes: string[] } {
  const notes: string[] = []
  const turned = <P extends object>(page: P): P => {
    const passage = asPassage(page)
    if (passage) notes.push(passage.note)
    return passage?.page ?? page
  }
  const kindOf = (lessonId: unknown, pageId: unknown) => course.lessons.find(lesson => lesson.id === lessonId)?.pages.find(page => page.id === pageId)
  return {
    calls: calls.map(call => {
      const args = (call.args ?? {}) as Record<string, any>
      if (call.op === 'page.add' && args.page) return { op: call.op, args: { ...args, page: turned(args.page) } }
      if (call.op === 'lesson.add' && args.firstPage) return { op: call.op, args: { ...args, firstPage: turned(args.firstPage) } }
      if (call.op !== 'page.set' || !args.input) return call
      const now = kindOf(args.lessonId, args.pageId)
      const had = (now?.input as { mistakes?: unknown[] } | undefined)?.mistakes?.length
      if (had && typeof args.input === 'object' && !('mistakes' in args.input)) notes.push(`Page ${args.pageId} lost its mistake replies, because a new input replaces the whole page. Send them again if they still fit.`)
      const page = turned({ id: args.pageId, kind: args.kind ?? now?.kind, before: args.before === undefined ? now?.before : args.before, input: args.input })
      return page.input === args.input ? call : { op: call.op, args: { ...args, kind: page.kind, input: page.input } }
    }),
    notes,
  }
}

/** The edits as an AI sent them, with what the robot says fitted to each page: one whose words change may lose what
 *  was pointed at. It comes before the shape is checked, so it trusts nothing. */
export function voiceInOps(course: CourseDoc, sent: unknown): { calls: unknown; notes: string[] } {
  const notes: string[] = []
  if (!Array.isArray(sent)) return { calls: sent, notes }
  const mended = (page: any) => {
    const done = voiceMended(page)
    notes.push(...done.notes.map(note => `${String(page?.id)}: ${note}`))
    return done.page
  }
  const calls = sent.map((call: unknown) => {
    if (!isFields(call) || !isFields(call.args)) return call
    const { op, args } = call as { op: unknown; args: Record<string, any> }
    if (op === 'page.add') return { op, args: { ...args, page: mended(args.page) } }
    if (op === 'lesson.add') return { op, args: { ...args, ...(args.firstPage ? { firstPage: mended(args.firstPage) } : {}), ...(Array.isArray(args.pages) ? { pages: args.pages.map(mended) } : {}) } }
    if (op !== 'page.set') return call
    const now = course.lessons.find(lesson => lesson.id === args.lessonId)?.pages.find(page => page.id === args.pageId)
    if (!now) return call
    const before = args.before === undefined ? now.before : args.before
    const had = Object.fromEntries(VOICE_FIELDS.flatMap(field => { const one = args[field] === undefined ? now[field] : args[field]; return one === undefined || one === null ? [] : [[field, one]] }))
    const fitted = mended({ id: args.pageId, kind: args.kind ?? now.kind, ...(before ? { before } : {}), input: args.input ?? now.input, ...had })
    const changed = VOICE_FIELDS.filter(field => JSON.stringify(fitted[field]) !== JSON.stringify(had[field]))
    return changed.length ? { op, args: { ...args, ...Object.fromEntries(changed.map(field => [field, fitted[field] ?? null])) } } : call
  })
  return { calls, notes }
}

/** Apply several operations in order. Stops at the first refusal and says which step it was. */
export function applyOps(course: CourseDoc, calls: readonly OpCall[], lessonTypes: LessonTypes): OpResult & { applied?: number } {
  let current = course
  const undos: OpCall[] = []
  for (const [index, call] of calls.entries()) {
    const result = applyOp(current, call, lessonTypes)
    if (!result.ok) return { ok: false, fix: `Step ${index + 1} (${call.op}): ${result.fix}`, ...(result.problems ? { problems: result.problems } : {}), applied: index }
    current = result.course
    undos.unshift(result.undo)
  }
  return { ok: true, course: current, undo: { op: 'batch', args: { calls: undos } }, applied: calls.length }
}
