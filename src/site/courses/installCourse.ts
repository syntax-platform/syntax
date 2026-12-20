import type { CourseDoc } from '@syntax-platform/course'
import { starterCourses, syntaxCourse } from './realCourses'
import { installSiteExtension, officialCourses, readInstalledExtensions, siteCourseFromDoc, SYNTAX_MAKER, type SiteCourse } from '.'
import { logInfo } from '../core/log'
import { markHasHadCourse } from '../welcome/hadCourse'

/**
 * The trigonometry starter course ("The Unit Circle") for onboarding and a friend's shared link. It is a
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
export function installOfficialCourseById(courseId: string): boolean {
  const doc = syntaxCourse(courseId)
  if (!doc) return false
  const result = installSiteExtension({ id: doc.id, kind: 'course', name: doc.name, doc, source: 'sample', isSample: true })
  if (result.ok) markHasHadCourse()
  return result.ok
}

/**
 * Adds a course that is shown but not yet in this Library: one of Syntax's own, or a sample. The one
 * way a course page or a lesson's "isn't in your Library" state adds what it shows.
 */
export function addCourseToLibrary(course: SiteCourse): { ok: true } | { ok: false; error: string } {
  const result = installSiteExtension({
    id: course.id,
    kind: 'course',
    name: course.name,
    subject: course.subject,
    author: course.author,
    quietLine: course.quietLine,
    cover: course.cover,
    lessons: course.lessons,
    doc: course.doc,
    source: course.isSample ? 'sample' : 'device',
    isSample: course.isSample,
  })
  if (!result.ok) return { ok: false, error: String(result.error) }
  markHasHadCourse()
  return { ok: true }
}

/** Legacy starter courses used by Settings empty state. */
export const STARTER_COURSE_IDS = [
  'sample-counting-arrangements',
  'sample-orbits-and-gravity',
  'sample-boolean-circuits',
] as const

/** On My Own onboarding starters (AGREED.md R13): three lessons, Unit Circle first, no circuits. */
export const ONBOARDING_STARTER_IDS = [
  'sample-unit-circle',
  'sample-orbits-and-gravity',
  'sample-counting-arrangements',
] as const

export function getOnboardingStarterCourses(): SiteCourse[] {
  const official = officialCourses()
  const out: SiteCourse[] = []
  for (const id of ONBOARDING_STARTER_IDS) {
    if (id === UNIT_CIRCLE_STARTER_DOC.id) {
      out.push(getUnitCircleStarterCourse())
      continue
    }
    const found = official.find(c => c.id === id)
    if (found) out.push(found)
  }
  return out
}

/** Installs every starter course not already here. Returns how many were added. */
export function installStarterCourses(): number {
  const here = new Set(readInstalledExtensions().map(record => record.id))
  let added = 0
  for (const id of STARTER_COURSE_IDS) {
    if (!here.has(id) && installOfficialCourseById(id)) added += 1
  }
  logInfo('courses', 'courses.starters_installed', `Added ${added} starter courses.`, { added })
  return added
}

/** Installs chosen onboarding starter lessons by id. Returns how many were added. */
export function installOnboardingStarters(courseIds: readonly string[]): number {
  const here = new Set(readInstalledExtensions().map(record => record.id))
  let added = 0
  for (const id of courseIds) {
    if (!here.has(id) && installOfficialCourseById(id)) added += 1
  }
  logInfo('courses', 'courses.onboarding_starters_installed', `Added ${added} onboarding starter lessons.`, {
    added,
    courseIds,
  })
  return added
}
