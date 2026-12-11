/* Syntax courses in Canvas (syntax-platform/syntax, plan/design/foundation.md, N60).

   A course is a canvas with `course` set: its pages are the lessons, in order, and its frames the
   course pages, each holding the page's JSON (shared/coursePages.ts). The course core
   (@syntax-platform/course) is the only thing that decides what a course may become: a change is
   one of its operations, applied to the course read from the canvas, and only what changed is
   written back, through the ordinary frame and page actions, so the room shows it live and every
   frame keeps its history.

   Each REST request is one journal transaction (server/journal.ts): a write that throws halfway
   undoes the whole change and nobody is told of any part of it. */
import { nanoid } from 'nanoid'
import {
  applyOps,
  checkCourse,
  type CourseDoc,
  type LessonDoc,
  type OpCall,
  type PageDoc,
} from '@syntax-platform/course'
import { courseKinds } from '@syntax-platform/course/parts'
import { canvasPages, framePageId } from '../shared/pages.ts'
import {
  COURSE_PAGE_SIZE,
  coursePageHtml,
  coursePagePosition,
  isCoursePageHtml,
  pageFromFrameHtml,
  type CourseInfo,
} from '../shared/coursePages.ts'
import type { Actor, CanvasPageInfo, Frame } from '../shared/types.ts'
import * as actions from './actions.ts'
import { store } from './store.ts'
import { asCourseWrite } from './courseWriteGuard.ts'

/** The kinds a course page may be: the core's built-in kinds and the question parts. */
export const kinds = courseKinds()

/** A page with no lessons yet still needs one canvas page to stand on. */
const EMPTY_LESSON_PAGE_NAME = 'No Lessons Yet'

export type CourseRead =
  { ok: true; course: CourseDoc; info: CourseInfo } | { ok: false; status: 404 | 409; reason: string }

/** The course pages of a lesson, in their order in its row. */
function lessonFrames(frames: readonly Frame[]): Frame[] {
  return frames.filter((frame) => isCoursePageHtml(frame.html)).sort((a, b) => a.x - b.x || a.y - b.y)
}

/** The course a canvas holds, read from its pages and frames. */
export async function readCourse(canvasId: string): Promise<CourseRead> {
  const canvas = await store.loadPages(canvasId, 'all')
  if (!canvas) return { ok: false, status: 404, reason: 'There is no course with that id.' }
  const info = canvas.course
  if (!info) return { ok: false, status: 409, reason: 'This canvas is a design canvas, not a Syntax course.' }
  const lessons: LessonDoc[] = []
  for (const page of canvasPages(canvas)) {
    if (!page.lessonId) continue
    const pages: PageDoc[] = []
    for (const frame of lessonFrames(canvas.frames.filter((frame) => framePageId(canvas, frame) === page.id))) {
      const read = pageFromFrameHtml(frame.html)
      if (!read.ok)
        return { ok: false, status: 409, reason: `The frame "${frame.name}" in lesson "${page.name}": ${read.reason}.` }
      pages.push(read.page)
    }
    lessons.push({ id: page.lessonId, name: page.name, pages })
  }
  const course: CourseDoc = {
    schemaVersion: 1,
    kind: 'course',
    id: info.id,
    name: canvas.name,
    ...(info.description ? { description: info.description } : {}),
    ...(info.subject ? { subject: info.subject } : {}),
    ...(info.author ? { author: info.author } : {}),
    levelSize: info.levelSize,
    lessons,
  }
  return { ok: true, course, info }
}

function infoOf(course: CourseDoc): CourseInfo {
  return {
    schemaVersion: 1,
    id: course.id,
    ...(course.description ? { description: course.description } : {}),
    ...(course.subject ? { subject: course.subject } : {}),
    ...(course.author ? { author: course.author } : {}),
    levelSize: course.levelSize,
  }
}

/** Write `after` onto a course canvas that now holds `before`: only what differs is written. */
function writeCourse(canvasId: string, before: CourseDoc, after: CourseDoc, actor: Actor): void {
  asCourseWrite(() => {
    const canvas = store.getCanvas(canvasId)
    if (!canvas) throw new Error(`course canvas ${canvasId} vanished mid-write`)
    if (after.name !== before.name) actions.renameCanvas(canvasId, after.name, actor)
    if (JSON.stringify(infoOf(after)) !== JSON.stringify(infoOf(before)) || !canvas.course) {
      store.setCourse(canvasId, infoOf(after))
    }

    /* the course pages that exist now, by their page id */
    const frameByPage = new Map<string, Frame>()
    for (const frame of canvas.frames) {
      if (!isCoursePageHtml(frame.html)) continue
      const read = pageFromFrameHtml(frame.html)
      if (read.ok) frameByPage.set(read.page.id, frame)
    }

    /* lessons: keep each lesson's canvas page, add the new ones, in the new order */
    const current = canvasPages(canvas)
    const pageByLesson = new Map(current.filter((page) => page.lessonId).map((page) => [page.lessonId!, page]))
    const nextPages: CanvasPageInfo[] = after.lessons.map((lesson) => {
      const kept = pageByLesson.get(lesson.id)
      return kept ? { ...kept, name: lesson.name } : { id: nanoid(10), name: lesson.name, lessonId: lesson.id }
    })

    /* course pages no lesson holds any more go first, while their lesson's canvas page exists */
    const keptPageIds = new Set(after.lessons.flatMap((lesson) => lesson.pages.map((page) => page.id)))
    for (const [pageId, frame] of frameByPage) {
      if (keptPageIds.has(pageId)) continue
      actions.deleteFrame(frame.id, actor)
      frameByPage.delete(pageId)
    }

    const pagesChanged =
      nextPages.length !== current.length ||
      nextPages.some(
        (page, i) =>
          page.id !== current[i]?.id || page.name !== current[i]?.name || page.lessonId !== current[i]?.lessonId,
      )
    if (pagesChanged) {
      const list = nextPages.length ? nextPages : [{ id: nanoid(10), name: EMPTY_LESSON_PAGE_NAME }]
      actions.setCanvasPages(canvasId, list, actor)
    }

    /* every course page in its lesson's row, in order */
    after.lessons.forEach((lesson, lessonIndex) => {
      const pageId = nextPages[lessonIndex]!.id
      lesson.pages.forEach((page, index) => {
        const html = coursePageHtml(page)
        const at = coursePagePosition(index)
        const frame = frameByPage.get(page.id)
        if (!frame) {
          actions.createFrame(
            canvasId,
            { name: page.id, pageId, ...at, width: COURSE_PAGE_SIZE.width, height: COURSE_PAGE_SIZE.height, html },
            actor,
          )
          return
        }
        const patch: Parameters<typeof actions.updateFrame>[1] = {}
        if (frame.html !== html) patch.html = html
        if (frame.name !== page.id) patch.name = page.id
        if (framePageId(canvas, frame) !== pageId) patch.pageId = pageId
        if (frame.x !== at.x || frame.y !== at.y) Object.assign(patch, at)
        if (Object.keys(patch).length) actions.updateFrame(frame.id, patch, actor)
      })
    })
  })
}

const EMPTY = (course: CourseDoc): CourseDoc => ({ ...course, lessons: [] })

export type CourseWrite =
  { ok: true; course: CourseDoc; undo?: OpCall } | { ok: false; status: 404 | 409 | 422; fix: string }

/** Make a canvas into the course `input` (checked by the core first). */
export async function createCourse(
  input: unknown,
  owner: { userId: string; workspaceId?: string },
  actor: Actor,
): Promise<CourseWrite & { canvasId?: string }> {
  const checked = checkCourse(input, kinds)
  if (!checked.ok) {
    const first = checked.problems[0]!
    return { ok: false, status: 422, fix: `The course has a problem at ${first.at}: ${first.message}` }
  }
  const course = checked.course
  const canvas = await store.createStoredCanvas(course.name, owner.userId, owner.workspaceId)
  store.setCourse(canvas.id, infoOf(course))
  writeCourse(canvas.id, EMPTY(course), course, actor)
  console.info(`[courses] made course "${course.id}" as canvas ${canvas.id} (${course.lessons.length} lessons)`)
  return { ok: true, course, canvasId: canvas.id }
}

/** Apply the core's operations to a course; only what changed is written. */
export async function applyCourseOps(canvasId: string, ops: unknown, actor: Actor): Promise<CourseWrite> {
  if (!Array.isArray(ops) || ops.length === 0) {
    return {
      ok: false,
      status: 422,
      fix: 'Send "ops": a list of operations, like [{ "op": "course.rename", "args": { "name": "Slopes" } }].',
    }
  }
  const read = await readCourse(canvasId)
  if (!read.ok) return { ok: false, status: read.status, fix: read.reason }
  const result = applyOps(read.course, ops as OpCall[], kinds)
  if (!result.ok) {
    console.warn(`[courses] refused ops on ${canvasId}: ${result.fix}`)
    return { ok: false, status: 422, fix: result.fix }
  }
  writeCourse(canvasId, read.course, result.course, actor)
  console.info(`[courses] applied ${ops.length} op(s) on ${canvasId} by ${actor.name} (${actor.kind})`)
  return { ok: true, course: result.course, undo: result.undo }
}
