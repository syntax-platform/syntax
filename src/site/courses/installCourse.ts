import type { CourseDoc } from '@syntax-platform/course'
import { starterCourses, syntaxCourse } from './realCourses'
import { savedCourseIds, siteCourseFromDoc, SYNTAX_MAKER, saveCourse, type SiteCourse } from '.'
import { logInfo } from '../core/log'
import { markHasHadCourse } from '../welcome/hadCourse'

/**
 * The trigonometry starter course ("The Unit Circle") for Search and a friend's shared link. It is a
 * course file like Syntax's others, kept apart from them so it is not offered in the Library by itself.
 * A test holds that the checker accepts it.
 */
export const UNIT_CIRCLE_STARTER_DOC: CourseDoc = starter('sample-unit-circle')

function starter(id: string): CourseDoc {
  const course = starterCourses().get(id)
  if (!course) throw Error(`The starter course "${id}" is missing or was refused by the checker. See the log.`)
  return course
}

export function getUnitCircleStarterCourse(): SiteCourse {
  return siteCourseFromDoc(UNIT_CIRCLE_STARTER_DOC, { maker: SYNTAX_MAKER })
}

/**
 * Adds one of Syntax's own courses to this device's Library by id. However it is added, it is the
 * same record: it reads the current file, and keeps a copy of the course in case the file goes.
 */
export function installOfficialCourseById(courseId: string, addedAt?: number): boolean {
  const doc = syntaxCourse(courseId)
  if (!doc) return false
  const result = saveCourse({ id: doc.id, name: doc.name, doc, source: 'sample', isSample: true, origin: 'builtin', addedAt })
  if (result.ok) markHasHadCourse()
  return result.ok
}

/**
 * Adds a course that is shown but not yet in this Library: one of Syntax's own, or a sample. The one
 * way a course page or a lesson's "isn't in your Library" state adds what it shows.
 */
export function addCourseToLibrary(course: SiteCourse): { ok: true } | { ok: false; error: string } {
  const result = saveCourse({
    id: course.id,
    name: course.name,
    author: course.author,
    quietLine: course.quietLine,
    doc: course.doc,
    source: course.isSample ? 'sample' : 'device',
    isSample: course.isSample,
    origin: course.origin,
    createdAt: course.createdAt,
  })
  if (!result.ok) return { ok: false, error: String(result.error) }
  markHasHadCourse()
  return { ok: true }
}

/** What Settings offers when there are no courses. */
export const STARTER_COURSE_IDS = [
  'sample-counting-arrangements',
  'sample-orbits-and-gravity',
  'sample-boolean-circuits',
] as const

/** Adds the named starter courses that are not already here. Returns how many were added. */
export function installStarterCourses(courseIds: readonly string[] = STARTER_COURSE_IDS): number {
  const here = savedCourseIds()
  const added = courseIds.filter(id => !here.has(id) && installOfficialCourseById(id)).length
  logInfo('courses', 'courses.starters_installed', `Added ${added} starter courses.`, { added, courseIds })
  return added
}
