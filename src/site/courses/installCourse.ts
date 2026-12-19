import type { CourseDoc } from '@syntax-platform/course'
import unitCircleText from '../../../courses/starters/unit-circle.syntax?raw'
import { readCourseText } from './realCourses'
import { installSiteExtension, officialCourses, readInstalledExtensions, siteCourseFromDoc, type SiteCourse } from '.'
import { logInfo } from '../core/log'
import { markHasHadCourse } from '../welcome/hadCourse'

/**
 * The trigonometry starter course ("The Unit Circle") for onboarding and a friend's shared link. It is a
 * course file like Syntax's others, kept apart from them so it is not offered in the Library by itself.
 * A test holds that the checker accepts it.
 */
export const UNIT_CIRCLE_STARTER_DOC: CourseDoc = readStarter(unitCircleText)

function readStarter(text: string): CourseDoc {
  const read = readCourseText(text)
  if (!read.ok) throw Error(`The starter course file was refused: ${read.problems[0]}`)
  return read.course
}

export function getUnitCircleStarterCourse(): SiteCourse {
  return siteCourseFromDoc(UNIT_CIRCLE_STARTER_DOC, { author: 'Syntax', isSample: false })
}

/** Installs one of Syntax's official courses onto this device by id. */
export function installOfficialCourseById(courseId: string): boolean {
  const course =
    courseId === UNIT_CIRCLE_STARTER_DOC.id
      ? getUnitCircleStarterCourse()
      : officialCourses().find(c => c.id === courseId)
  if (!course) return false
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
    source: 'device',
    isSample: false,
  })
  if (result.ok) {
    markHasHadCourse()
  }
  return result.ok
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
