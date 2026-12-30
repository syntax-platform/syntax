// What the course card is sent beside a tool's answer (`_meta.syntax`): the course as it is now, with
// only the lessons the call touched once it is long, so a 200-page course stays light.
import type { CourseDoc, OpCall } from '@syntax-platform/course'
import type { ActionName, CourseJobSnapshot, CourseWindowPage, JobPlace, Maker } from '@syntax-platform/course/actions'
import { taskOf } from '@syntax-platform/course'
import { courseLessonTypes } from '@syntax-platform/course/parts'
import type { Connection } from './connection.ts'

const lessonTypes = courseLessonTypes()

/** Up to this many pages, every answer carries the whole course. */
const WHOLE_COURSE_PAGES = 12

type Place = { lessonId: string; pageId: string }
export type Read = { version: number; course: CourseDoc; status: 'draft' | 'published'; publishedVersion: number | null; maker: Maker | null }

/** The pages a list of edits wrote, in order. */
export function touchedPages(ops: unknown): Place[] {
  if (!Array.isArray(ops)) return []
  return ops.flatMap((call: Partial<OpCall> | null) => {
    const args = call?.args as Record<string, any> | undefined
    if (!args || typeof args !== 'object') return []
    const at = (lessonId: unknown, pageId: unknown) =>
      typeof lessonId === 'string' && typeof pageId === 'string' ? [{ lessonId, pageId }] : []
    switch (call!.op) {
      case 'batch': return touchedPages(args.calls)
      case 'page.add': return at(args.lessonId, args.page?.id)
      case 'page.set': return at(args.lessonId, args.pageId)
      case 'page.move': return at(args.toLessonId ?? args.lessonId, args.pageId)
      case 'lesson.add': return (args.pages ?? [args.firstPage]).flatMap?.((page: any) => at(args.id, page?.id)) ?? []
      default: return []
    }
  })
}

/** Names the page a problem is on, from where the checker says it is (`lessons[2].pages[4]...`). */
function pageOfProblem(at: string, course: CourseDoc | undefined): string | undefined {
  const match = /^lessons\[(\d+)\]\.pages\[(\d+)\]/.exec(at)
  return match ? course?.lessons[Number(match[1])]?.pages[Number(match[2])]?.id : undefined
}

/** Where the person opens a course they are making. */
export const courseLink = (site: string, courseId: string) => `${site}/create?course=${encodeURIComponent(courseId)}`

export async function cardFor(connection: Connection, call: {
  name: ActionName
  args: Record<string, any>
  answer: Record<string, any> | null
  refused?: { error: string; problems?: readonly { at: string; message: string; fix?: string }[] }
  /** The course before an edit, so the card can show what changed. */
  before?: CourseDoc
  runId: string
  site: string
  startedAt: number
}): Promise<CourseJobSnapshot> {
  const { name, args, answer, refused, before, runId, site, startedAt } = call
  const whole = name === 'create_course' || name === 'read_course'
  const courseId: string | null = typeof args.courseId === 'string' ? args.courseId : name === 'create_course' && answer ? answer.id : null
  let read: Read | null = null
  if (courseId) {
    const done = await connection.act('read_course', { courseId }, 'ai', runId)
    if (done.ok) read = done.answer as unknown as Read
  }
  const course = read?.course

  const all: CourseWindowPage[] = course?.lessons.flatMap(lesson => lesson.pages.map(page => ({ lessonId: lesson.id, lessonName: lesson.name, page }))) ?? []
  const placeOf = (p: CourseWindowPage): Place => ({ lessonId: p.lessonId, pageId: p.page.id })
  const touched: Place[] = name === 'create_course' ? all.slice(0, 1).map(placeOf)
    // A new lesson opens at its first page, which is the last of these.
    : name === 'write_lesson' ? all.filter(p => p.lessonId === (answer?.lessonId ?? args.lessonId)).slice(0, 1).map(placeOf)
    : touchedPages(args.ops)
  const last = touched.at(-1)
  const pages = whole || all.length <= WHOLE_COURSE_PAGES
    ? all
    : all.filter(p => touched.some(t => t.lessonId === p.lessonId))
  const was = Object.fromEntries(touched.flatMap(({ lessonId, pageId }) => {
    const page = answer && before?.lessons.find(l => l.id === lessonId)?.pages.find(p => p.id === pageId)
    return page ? [[`${lessonId}/${pageId}`, page]] : []
  }))

  let active: JobPlace | null = null
  if (course && courseId) {
    const lesson = last && course.lessons.find(l => l.id === last.lessonId)
    const index = lesson ? lesson.pages.findIndex(p => p.id === last!.pageId) : -1
    active = {
      courseId, courseName: course.name, lessonId: lesson?.id ?? null, lessonName: lesson?.name ?? null,
      pageId: index >= 0 ? last!.pageId : null, pageNumber: index >= 0 ? index + 1 : null,
    }
  }

  const problems = refused?.problems?.map(({ at, message, fix }) => {
    const pageId = pageOfProblem(at, course)
    return { ...(pageId ? { pageId } : {}), message, ...(fix ? { fix } : {}) }
  })
  const id = courseId && encodeURIComponent(courseId)
  const now = Date.now()
  return {
    runId, aiName: connection.aiName, connected: true, state: 'finished',
    line: typeof args.summary === 'string' ? args.summary : null,
    startedAt, updatedAt: now, endedAt: now,
    courseId, courseName: course?.name ?? null, courseStatus: read?.status ?? 'draft',
    version: read?.version ?? null, publishedVersion: read?.publishedVersion ?? null, maker: read?.maker ?? null,
    active,
    outline: course
      ? { lessons: course.lessons.map(l => ({ id: l.id, name: l.name, pages: l.pages.map(p => ({ id: p.id, kind: p.kind, task: taskOf(p, lessonTypes) })) })) }
      : null,
    ...(course ? { pages, look: { id: course.id, ...(course.colour ? { colour: course.colour } : {}), ...(course.picture ? { picture: course.picture } : {}) } } : {}),
    ...(Object.keys(was).length ? { was } : {}),
    ...(refused ? { problems: problems?.length ? problems : [{ message: refused.error }] } : {}),
    ...(id ? { urls: {
      publish: `${site}/create?publish=${id}`,
      create: courseLink(site, courseId!),
      ...(read?.status === 'published' ? { open: `${site}/course/${id}` } : {}),
    } } : {}),
  }
}
