import { installSiteExtension, officialCourses, readInstalledExtensions } from '../courses'
import { logInfo } from '../core/log'
import { markHasHadCourse } from '../welcome/hadCourse'

/** Installs one of Syntax's official courses onto this device by id. */
export function installOfficialCourseById(courseId: string): boolean {
  const course = officialCourses().find(c => c.id === courseId)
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

/** The starter courses: one each in Math, Science and Computing, short and welcoming. */
export const STARTER_COURSE_IDS = ['sample-counting-arrangements', 'sample-orbits-and-gravity', 'sample-boolean-circuits'] as const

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
