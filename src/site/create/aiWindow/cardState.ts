// What the chat card knows, and how it learns it: the course as the AI writes it (the call's own arguments, before the
// call is finished), then the course as Syntax saved it (`_meta.syntax` beside the answer).
import { saysOf, mixChoices, type OpCall, type PageDoc } from '@syntax-platform/course'
import type { CourseJobSnapshot } from '@syntax-platform/course/actions'
import { laidOut } from '@syntax-platform/course/plan'
import { siteLessonTypes } from '../../course/lessonTypes'

export interface CardLesson {
  id: string
  name: string
  count: number
  /** Null for a lesson of a long course that has not been asked for yet. */
  pages: readonly PageDoc[] | null
}

export interface CardCourse {
  name: string
  look: { id: string; colour?: string; picture?: string }
  lessons: readonly CardLesson[]
}

/** A page whose words are still arriving. */
export interface Writing {
  kind?: string
  words: string[]
  choices: string[]
  /** Which page of its lesson it will be. */
  at: number
}

export interface Draft {
  course: CardCourse
  lessonId: string | null
  /** The page being shown: the newest whole one. */
  pageAt: number
  writing: Writing | null
}

type Loose = Record<string, any>
const isRecord = (value: unknown): value is Loose => !!value && typeof value === 'object' && !Array.isArray(value)
const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value : null)

/** The page with what its kind fills in, or null while it is not whole. */
export function wholePage(raw: unknown): PageDoc | null {
  if (!isRecord(raw) || !text(raw.id) || !text(raw.kind)) return null
  const input = siteLessonTypes.get(raw.kind)?.input.safeParse(raw.input)
  return input?.success ? { ...raw, input: input.data } as unknown as PageDoc : null
}

/** As the server will save an AI's page, so its choices do not change places when it does. */
function draftPage(raw: unknown): PageDoc | null {
  // A kind made after this card. The lesson shows its words.
  if (isRecord(raw) && text(raw.id) && text(raw.kind) && !siteLessonTypes.get(raw.kind)) return raw as unknown as PageDoc
  const page = wholePage(raw)
  return page && mixChoices(page)
}

function wordsOf(raw: unknown, at: number): Writing | null {
  if (!isRecord(raw)) return null
  const input = isRecord(raw.input) ? raw.input : {}
  const before = Array.isArray(raw.before) ? raw.before.map(item => (isRecord(item) ? text(item.text) : null)) : []
  const words = [...before, text(input.title), text(input.prompt) ?? text(saysOf(input))].filter(word => word !== null)
  const choices = Array.isArray(input.choices) ? input.choices.map(choice => (isRecord(choice) ? text(choice.label) : null)).filter(label => label !== null) : []
  return words.length ? { ...(text(raw.kind) ? { kind: raw.kind } : {}), words, choices, at } : null
}

/** A lesson from a call's arguments. While the call is still arriving, its last page may be cut short. */
function lessonFrom(raw: Loose, whole: boolean): { lesson: CardLesson; writing: Writing | null } {
  const list: unknown[] = Array.isArray(raw.pages) ? raw.pages : raw.firstPage ? [raw.firstPage] : []
  const last = whole ? undefined : list.at(-1)
  const pages = (whole ? list : list.slice(0, -1)).map(draftPage).filter(page => page !== null)
  return { lesson: { id: String(raw.id ?? 'lesson'), name: text(raw.name) ?? 'New Lesson', count: list.length, pages }, writing: wordsOf(last, pages.length) }
}

/** The course a create_course call describes so far. */
export function draftOfCreate(args: Loose, whole: boolean): Draft | null {
  const course = args.course
  if (!isRecord(course) || !text(course.name)) return null
  const raw = (Array.isArray(course.lessons) ? course.lessons : []).filter(isRecord)
  const lessons = raw.map((lesson, i) => lessonFrom(lesson, whole || i < raw.length - 1))
  const last = lessons.at(-1)
  return {
    course: {
      name: course.name,
      look: { id: String(course.id ?? ''), ...(text(course.colour) ? { colour: course.colour } : {}), ...(text(course.picture) ? { picture: course.picture } : {}) },
      lessons: lessons.map(({ lesson }) => lesson),
    },
    lessonId: last?.lesson.id ?? null,
    pageAt: Math.max(0, (last?.lesson.pages?.length ?? 0) - 1),
    writing: last?.writing ?? null,
  }
}

export function draftOfWrite(args: Loose, whole: boolean): Draft {
  const name = text(args.name) ?? 'New Lesson'
  const pages = Array.isArray(args.pages) ? args.pages.map((sent, index) => {
    const page = laidOut(sent)
    return isRecord(page) ? { ...page, id: text(page.id) ?? `arriving-${index}` } : page
  }) : []
  const { lesson, writing } = lessonFrom({ id: 'arriving', name, pages }, whole)
  return {
    course: { name: 'Lesson Being Written', look: { id: String(args.courseId) }, lessons: [lesson] },
    lessonId: lesson.id,
    pageAt: Math.max(0, (lesson.pages?.length ?? 0) - 1),
    writing,
  }
}

/** The course with the edits that have arrived so far. The server checks them; this only shows them. */
export function draftOfEdit(args: Loose, whole: boolean, base: CardCourse): Draft {
  const calls = flat(Array.isArray(args.ops) ? args.ops : [])
  let { name } = base
  let lessons = [...base.lessons]
  let lessonId: string | null = null
  let pageAt = 0
  let writing: Writing | null = null
  const put = (id: string, pageId: unknown, page: PageDoc | null, at?: number) => {
    lessons = lessons.map(lesson => {
      if (lesson.id !== id) return lesson
      const pages = [...lesson.pages ?? []]
      const old = pages.findIndex(item => item.id === pageId)
      if (page && old >= 0) pages[old] = page
      else if (page) pages.splice(typeof at === 'number' ? at : pages.length, 0, page)
      lessonId = id
      pageAt = Math.max(0, pages.findIndex(item => item.id === pageId))
      return { ...lesson, pages, count: pages.length }
    })
  }
  calls.forEach((call, i) => {
    const done = whole || i < calls.length - 1
    const a: Loose = isRecord(call.args) ? call.args : {}
    if (call.op === 'course.rename' && done && text(a.name)) name = a.name
    if (call.op === 'lesson.add' && text(a.id)) {
      const added = lessonFrom(a, done)
      lessons = [...lessons.filter(lesson => lesson.id !== a.id), added.lesson]
      lessonId = a.id
      pageAt = Math.max(0, (added.lesson.pages?.length ?? 0) - 1)
      writing = done ? null : added.writing
    } else if (call.op === 'page.add' && text(a.lessonId)) {
      if (done) put(a.lessonId, a.page?.id, draftPage(a.page), a.at)
      else { lessonId = a.lessonId; writing = wordsOf(a.page, lessons.find(lesson => lesson.id === a.lessonId)?.count ?? 0) }
    } else if (call.op === 'page.set' && text(a.lessonId)) {
      const old = lessons.find(lesson => lesson.id === a.lessonId)?.pages?.find(page => page.id === a.pageId)
      const next = old && { ...old, ...(a.input ? { input: a.input } : {}), ...(a.before !== undefined ? { before: a.before } : {}), ...(a.kind ? { kind: a.kind } : {}) }
      if (done) put(a.lessonId, a.pageId, draftPage(next))
      else { put(a.lessonId, a.pageId, null); writing = wordsOf(a.input ? { ...next, input: a.input } : null, pageAt) }
    }
    if (done) writing = null
  })
  return { course: { ...base, name, lessons }, lessonId, pageAt, writing }
}

function flat(calls: readonly unknown[]): OpCall[] {
  return calls.filter(isRecord).flatMap(call => (call.op === 'batch' && Array.isArray(call.args?.calls) ? flat(call.args.calls) : [call as unknown as OpCall]))
}

/** The saved course. A lesson whose pages were not sent is asked for when it is opened. */
export function courseOf(snapshot: CourseJobSnapshot, had: CardCourse | null): CardCourse | null {
  if (!snapshot.outline || !snapshot.courseName) return had
  const sent = new Map<string, PageDoc[]>()
  for (const { lessonId, page } of snapshot.pages ?? []) sent.set(lessonId, [...sent.get(lessonId) ?? [], wholePage(page) ?? page])
  return {
    name: snapshot.courseName,
    look: snapshot.look ?? had?.look ?? { id: snapshot.courseId ?? '' },
    lessons: snapshot.outline.lessons.map(({ id, name, pages }) => ({
      id, name, count: pages.length,
      pages: sent.get(id)?.length === pages.length ? sent.get(id)! : null,
    })),
  }
}
