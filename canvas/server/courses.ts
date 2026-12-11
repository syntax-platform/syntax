/* Syntax courses in Canvas (syntax-platform/syntax, plan/design/monorepo.md, "The data layer").

   A course is one checked document with a version, kept in the `courses` table
   (server/db/courseDocs.ts); every change is a batch of the course core's operations, saved in
   order in `course_changes`. The canvas only shows it: a lesson is a canvas page, a course page a
   frame drawn from the document (shared/coursePages.ts). Order, names and content are read from the
   document, never from frames, and frames are written from it after each change.

   Changes to one course run one at a time (`serialize`), and the save itself only lands on the
   version it was made from (`saveCourseChange`), so two requests never lose each other's work. */
import { nanoid } from 'nanoid'
import { applyOps, checkCourse, type CourseDoc, type OpCall } from '@syntax-platform/course'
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
import { transaction } from './journal.ts'
import { asCourseWrite } from './courseWriteGuard.ts'
import {
  CourseVersionConflict,
  insertCourseDoc,
  listCourseChanges,
  loadCourseDoc,
  saveCourseChange,
  type CourseChange,
} from './db/courseDocs.ts'

/** The kinds a course page may be: the core's built-in kinds and the question parts. */
export const kinds = courseKinds()

/** A course with no lessons yet still needs one canvas page to stand on. */
const EMPTY_LESSON_PAGE_NAME = 'No Lessons Yet'

export type CourseRead =
  { ok: true; course: CourseDoc; version: number } | { ok: false; status: 404 | 409; reason: string }

/** The course a canvas holds, read from its document. */
export async function readCourse(canvasId: string): Promise<CourseRead> {
  /* every frame's HTML in memory too: a change draws the frames right after reading */
  const canvas = await store.loadPages(canvasId, 'all')
  if (!canvas) return { ok: false, status: 404, reason: 'There is no course with that id.' }
  const stored = await loadCourseDoc(canvasId)
  if (stored) return { ok: true, course: stored.document, version: stored.version }
  if (!canvas.course) return { ok: false, status: 409, reason: 'This canvas is a design canvas, not a Syntax course.' }
  console.warn(`[courses] canvas ${canvasId} is marked as a course but has no course document`)
  return {
    ok: false,
    status: 409,
    reason: 'This course was made before course documents existed and has none. Make it again with POST /api/courses.',
  }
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

/** Where each page stood in `course`: lesson id and index in its lesson. */
function placesOf(course: CourseDoc | null): Map<string, string> {
  const places = new Map<string, string>()
  course?.lessons.forEach((lesson) => lesson.pages.forEach((page, i) => places.set(page.id, `${lesson.id}#${i}`)))
  return places
}

/** Draw `after` onto its canvas: frames are views of the document. Only what differs from the
 *  canvas is written; a frame is laid out again only when its page is new or moved in the
 *  document since `before`, so a frame someone moved by hand stays where they put it. */
function drawCourse(canvasId: string, before: CourseDoc | null, after: CourseDoc, actor: Actor): void {
  asCourseWrite(() => {
    const canvas = store.getCanvas(canvasId)
    if (!canvas) throw new Error(`course canvas ${canvasId} vanished mid-write`)
    if (canvas.name !== after.name) actions.renameCanvas(canvasId, after.name, actor)
    if (JSON.stringify(canvas.course ?? null) !== JSON.stringify(infoOf(after)))
      store.setCourse(canvasId, infoOf(after))

    /* the course frames that exist now, by the page they show */
    const frameByPage = new Map<string, Frame>()
    for (const frame of canvas.frames) {
      if (!isCoursePageHtml(frame.html)) continue
      const read = pageFromFrameHtml(frame.html)
      if (read.ok) frameByPage.set(read.page.id, frame)
    }

    /* lessons: keep each lesson's canvas page, add the new ones, in the document's order */
    const current = canvasPages(canvas)
    const pageByLesson = new Map(current.filter((page) => page.lessonId).map((page) => [page.lessonId!, page]))
    const nextPages: CanvasPageInfo[] = after.lessons.map((lesson) => {
      const kept = pageByLesson.get(lesson.id)
      return kept ? { ...kept, name: lesson.name } : { id: nanoid(10), name: lesson.name, lessonId: lesson.id }
    })

    /* frames of pages the document no longer holds go first, while their canvas page exists */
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

    const placedBefore = placesOf(before)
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
        if (placedBefore.get(page.id) !== `${lesson.id}#${index}`) Object.assign(patch, at)
        if (Object.keys(patch).length) actions.updateFrame(frame.id, patch, actor)
      })
    })
  })
}

/** Draw the frames after a saved change. The document is already saved, so a failure here
 *  undoes only the frames: they are views, and the next change draws them again. */
function drawSaved(canvasId: string, before: CourseDoc | null, after: CourseDoc, actor: Actor): void {
  try {
    transaction(() => drawCourse(canvasId, before, after, actor))
  } catch (err) {
    console.error(`[courses] saved course ${canvasId} but could not draw its frames: ${String(err)}`)
  }
}

/** One change at a time per course, in the order they arrived. */
const queues = new Map<string, Promise<unknown>>()
function serialize<T>(canvasId: string, work: () => Promise<T>): Promise<T> {
  const previous = queues.get(canvasId) ?? Promise.resolve()
  const next = previous.then(work, work)
  const settled = next.catch(() => undefined)
  queues.set(canvasId, settled)
  void settled.then(() => {
    if (queues.get(canvasId) === settled) queues.delete(canvasId)
  })
  return next
}

const actorOf = (actor: Actor): CourseChange['actor'] => ({ name: actor.name, kind: actor.kind })

export type CourseWrite =
  { ok: true; course: CourseDoc; version: number; undo?: OpCall } | { ok: false; status: 404 | 409 | 422; fix: string }

/** Make a canvas into the course `input` (checked by the core first). Version 1 of its log holds
 *  one `course.create` entry carrying the whole course as made; it is a record, not a core op. */
export async function createCourse(
  input: unknown,
  owner: { userId: string; workspaceId?: string },
  actor: Actor,
): Promise<CourseWrite & { canvasId?: string }> {
  const checked = checkCourse(input, kinds)
  if (!checked.ok) {
    const first = checked.problems[0]!
    console.warn(`[courses] refused a new course: ${first.at}: ${first.message}`)
    return { ok: false, status: 422, fix: `The course has a problem at ${first.at}: ${first.message}` }
  }
  const course = checked.course
  const canvas = await store.createStoredCanvas(course.name, owner.userId, owner.workspaceId)
  await insertCourseDoc(canvas.id, course, actorOf(actor), [{ op: 'course.create', args: { course } }])
  drawSaved(canvas.id, null, course, actor)
  console.info(`[courses] made course "${course.id}" as canvas ${canvas.id} (${course.lessons.length} lessons)`)
  return { ok: true, course, version: 1, canvasId: canvas.id }
}

/** Apply the core's operations to the latest document; save it as the next version, log the
 *  ops, then draw the frames. A refused op writes nothing. With `baseVersion`, the change is
 *  refused unless the course is still at that version. */
export async function applyCourseOps(
  canvasId: string,
  ops: unknown,
  actor: Actor,
  baseVersion?: number,
): Promise<CourseWrite> {
  if (!Array.isArray(ops) || ops.length === 0) {
    return {
      ok: false,
      status: 422,
      fix: 'Send "ops": a list of operations, like [{ "op": "course.rename", "args": { "name": "Slopes" } }].',
    }
  }
  return serialize(canvasId, async (): Promise<CourseWrite> => {
    const read = await readCourse(canvasId)
    if (!read.ok) return { ok: false, status: read.status, fix: read.reason }
    if (baseVersion !== undefined && baseVersion !== read.version) {
      console.warn(
        `[courses] refused ops on ${canvasId}: sent for version ${baseVersion}, course is at ${read.version}`,
      )
      return {
        ok: false,
        status: 409,
        fix: `The course is at version ${read.version}, not ${baseVersion}. Read GET /api/courses/${canvasId}/changes?after=${baseVersion} and send the ops again.`,
      }
    }
    const result = applyOps(read.course, ops as OpCall[], kinds)
    if (!result.ok) {
      console.warn(`[courses] refused ops on ${canvasId}: ${result.fix}`)
      return { ok: false, status: 422, fix: result.fix }
    }
    let version: number
    try {
      version = await saveCourseChange(canvasId, read.version, result.course, actorOf(actor), ops)
    } catch (err) {
      if (!(err instanceof CourseVersionConflict)) throw err
      console.warn(`[courses] ops on ${canvasId} lost a race with another server: ${err.message}`)
      return {
        ok: false,
        status: 409,
        fix: 'The course changed while this change was saved. Read it again and resend.',
      }
    }
    drawSaved(canvasId, read.course, result.course, actor)
    console.info(
      `[courses] applied ${ops.length} op(s) on ${canvasId} by ${actor.name} (${actor.kind}), now v${version}`,
    )
    return { ok: true, course: result.course, version, undo: result.undo }
  })
}

/** The changes saved after `after`, oldest first. */
export async function courseChangesAfter(
  canvasId: string,
  after: number,
): Promise<{ ok: true; version: number; changes: CourseChange[] } | { ok: false; status: 404 | 409; reason: string }> {
  const read = await readCourse(canvasId)
  if (!read.ok) return read
  return { ok: true, version: read.version, changes: await listCourseChanges(canvasId, after) }
}
