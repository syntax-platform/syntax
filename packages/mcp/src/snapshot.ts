import type { CourseDoc, OpCall } from '@syntax-platform/course'
import type {
  ActionName,
  CourseJobOutline,
  CourseJobSnapshot,
  CourseWindowPage,
  JobPlace,
  Maker,
} from '@syntax-platform/course/actions'
import type { ApiProblem, RemoteCourse } from './api-client.js'

/** Small courses ship every page in `_meta.syntax`; larger courses send touched pages + full outline. */
const FULL_PAGES_LIMIT = 12

export function outlineFromDoc(doc: CourseDoc): CourseJobOutline {
  return {
    lessons: doc.lessons.map(lesson => ({
      id: lesson.id,
      name: lesson.name,
      pages: lesson.pages.map(page => ({
        id: page.id,
        kind: page.kind,
        task: page.task ?? '',
      })),
    })),
  }
}

export function allWindowPages(doc: CourseDoc): CourseWindowPage[] {
  const out: CourseWindowPage[] = []
  for (const lesson of doc.lessons) {
    for (const page of lesson.pages) out.push({ lessonId: lesson.id, lessonName: lesson.name, page })
  }
  return out
}

export function touchedKeysFromOps(ops: unknown): Set<string> {
  const keys = new Set<string>()
  if (!Array.isArray(ops)) return keys
  const visit = (call: unknown) => {
    if (!call || typeof call !== 'object') return
    const c = call as Partial<OpCall> & { args?: Record<string, unknown> }
    const args = c.args
    if (!args || typeof args !== 'object') return
    if (c.op === 'batch' && Array.isArray(args.calls)) {
      for (const nested of args.calls) visit(nested)
    } else if (c.op === 'page.add' && typeof args.lessonId === 'string') {
      const page = args.page as { id?: unknown } | undefined
      if (typeof page?.id === 'string') keys.add(`${args.lessonId}/${page.id}`)
    } else if (c.op === 'page.set' && typeof args.lessonId === 'string' && typeof args.pageId === 'string') {
      keys.add(`${args.lessonId}/${args.pageId}`)
    } else if (c.op === 'page.move' && typeof args.pageId === 'string') {
      const lid = typeof args.toLessonId === 'string' ? args.toLessonId : typeof args.lessonId === 'string' ? args.lessonId : null
      if (lid) keys.add(`${lid}/${args.pageId}`)
    } else if (c.op === 'lesson.add' && typeof args.id === 'string') {
      const firstPage = args.firstPage as { id?: unknown } | undefined
      if (typeof firstPage?.id === 'string') keys.add(`${args.id}/${firstPage.id}`)
    }
  }
  for (const call of ops) visit(call)
  return keys
}

export function placeFromOps(ops: unknown): { lessonId?: string | null; pageId?: string | null } {
  if (!Array.isArray(ops)) return {}
  for (let i = ops.length - 1; i >= 0; i--) {
    const call = ops[i] as Partial<OpCall> & { args?: Record<string, unknown> }
    if (!call || typeof call.args !== 'object' || !call.args) continue
    const args = call.args
    if (call.op === 'batch' && Array.isArray(args.calls)) {
      const nested = placeFromOps(args.calls)
      if (nested.lessonId !== undefined || nested.pageId !== undefined) return nested
    } else if (call.op === 'page.add' && typeof args.lessonId === 'string') {
      const page = args.page as { id?: unknown } | undefined
      return { lessonId: args.lessonId, pageId: typeof page?.id === 'string' ? page.id : null }
    } else if (call.op === 'page.set' || call.op === 'page.remove') {
      if (typeof args.lessonId === 'string') {
        return { lessonId: args.lessonId, pageId: typeof args.pageId === 'string' ? args.pageId : null }
      }
    } else if (call.op === 'page.move') {
      const lessonId = typeof args.toLessonId === 'string' ? args.toLessonId : typeof args.lessonId === 'string' ? args.lessonId : null
      if (lessonId) return { lessonId, pageId: typeof args.pageId === 'string' ? args.pageId : null }
    } else if (call.op === 'lesson.add' && typeof args.id === 'string') {
      const firstPage = args.firstPage as { id?: unknown } | undefined
      return { lessonId: args.id, pageId: typeof firstPage?.id === 'string' ? firstPage.id : null }
    } else if ((call.op === 'lesson.rename' || call.op === 'lesson.remove' || call.op === 'lesson.move') && typeof args.lessonId === 'string') {
      return { lessonId: args.lessonId, pageId: null }
    }
  }
  return {}
}

export function resolvePlace(doc: CourseDoc, courseId: string, lessonId: string | null, pageId: string | null): JobPlace {
  const lesson = lessonId ? doc.lessons.find(l => l.id === lessonId) : undefined
  const pageIdx = lesson && pageId ? lesson.pages.findIndex(p => p.id === pageId) : -1
  return {
    courseId,
    courseName: doc.name,
    lessonId: lesson?.id ?? lessonId,
    lessonName: lesson?.name ?? null,
    pageId: pageIdx >= 0 ? lesson!.pages[pageIdx]!.id : pageId,
    pageNumber: pageIdx >= 0 ? pageIdx + 1 : null,
  }
}

export function mapProblemsForDoc(
  problems: readonly ApiProblem[] | undefined,
  doc: CourseDoc | null,
): { pageId?: string; message: string; fix?: string }[] | undefined {
  if (!problems?.length) return undefined
  return problems.map(p => {
    const match = /^lessons\[(\d+)\]\.pages\[(\d+)\]/.exec(p.at)
    const pageId = match && doc ? doc.lessons[Number(match[1])]?.pages[Number(match[2])]?.id : undefined
    return { ...(pageId ? { pageId } : {}), message: p.message, ...(p.fix ? { fix: p.fix } : {}) }
  })
}

export function buildSnapshot(params: {
  runId: string
  aiName: string
  startedAt: number
  siteUrl: string
  name: ActionName
  args: Record<string, unknown>
  answer: Record<string, unknown> | null
  remoteCourse: RemoteCourse | null
  problems?: readonly { pageId?: string; message: string; fix?: string }[]
}): CourseJobSnapshot {
  const { runId, aiName, startedAt, siteUrl, name, args, answer, remoteCourse, problems } = params
  const now = Date.now()
  const courseId =
    remoteCourse?.id ??
    (typeof args.courseId === 'string' ? args.courseId : null) ??
    (name === 'create_course' && typeof answer?.id === 'string' ? answer.id : null)

  let outline: CourseJobOutline | null = null
  let pages: CourseWindowPage[] | undefined
  let active: JobPlace | null = null
  let maker: Maker | null = remoteCourse?.maker ?? null

  if (remoteCourse) {
    const doc = remoteCourse.course
    outline = outlineFromDoc(doc)
    const totalPages = doc.lessons.reduce((sum, l) => sum + l.pages.length, 0)
    const opPlace = name === 'edit_course' || name === 'person_edit' ? placeFromOps(args.ops) : {}
    const lessonId =
      opPlace.lessonId ??
      (typeof args.lessonId === 'string' ? args.lessonId : null) ??
      (name === 'create_course' ? doc.lessons[0]?.id ?? null : null)
    const pageId =
      opPlace.pageId ??
      (name === 'create_course' ? doc.lessons[0]?.pages[0]?.id ?? null : null)

    active = resolvePlace(doc, remoteCourse.id, lessonId, pageId)

    if (name === 'read_lesson' && typeof args.lessonId === 'string') {
      const lesson = doc.lessons.find(l => l.id === args.lessonId)
      if (lesson) pages = lesson.pages.map(page => ({ lessonId: lesson.id, lessonName: lesson.name, page }))
    } else if (totalPages <= FULL_PAGES_LIMIT || name === 'create_course' || name === 'read_course') {
      pages = allWindowPages(doc)
    } else if (name === 'edit_course' || name === 'person_edit') {
      const touched = touchedKeysFromOps(args.ops)
      pages = allWindowPages(doc).filter(p => touched.has(`${p.lessonId}/${p.page.id}`))
    } else {
      pages = active.lessonId && active.pageId
        ? allWindowPages(doc).filter(p => p.lessonId === active!.lessonId && p.page.id === active!.pageId)
        : []
    }
  }

  const encodedId = courseId ? encodeURIComponent(courseId) : null
  return {
    runId,
    aiName,
    connected: true,
    state: 'finished',
    line: typeof args.summary === 'string' ? args.summary : null,
    startedAt,
    updatedAt: now,
    endedAt: null,
    courseId,
    courseName: remoteCourse?.course.name ?? null,
    courseStatus: remoteCourse?.listed ? 'published' : 'draft',
    version: remoteCourse?.version ?? (typeof answer?.version === 'number' ? answer.version : null),
    publishedVersion: remoteCourse?.publishedVersion ?? null,
    maker,
    active,
    outline,
    ...(pages ? { pages } : {}),
    ...(problems?.length ? { problems } : {}),
    ...(encodedId
      ? {
          urls: {
            publish: `${siteUrl}/create?publish=${encodedId}`,
            create: `${siteUrl}/create?course=${encodedId}`,
            ...(remoteCourse?.listed ? { open: `${siteUrl}/course/${encodedId}` } : {}),
          },
        }
      : {}),
  }
}
