import { installSiteExtension, officialCourses } from '../courses'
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
