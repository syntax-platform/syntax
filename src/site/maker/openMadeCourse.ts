import { logInfo } from '../core/log'
import { SYNTAX_MAKER } from '../courses/maker'
import { ensureCourseOpenable, type MadeCourse } from '../create/space/createClient'
import { notify } from '../notice/notify'

/** Opens a course from its maker's profile. One of Syntax's own is already here; any other is fetched first. */
export async function openMadeCourse(course: MadeCourse, onNavigate: (path: string) => void): Promise<boolean> {
  const ready = course.maker?.id === SYNTAX_MAKER.id ? { ok: true as const, value: course.id } : await ensureCourseOpenable(course)
  if (!ready.ok) {
    notify(ready.say, { tone: 'error', source: 'profile' })
    return false
  }
  logInfo('course', 'course.opened', `Opened "${course.name}" from its maker's profile.`, { courseId: ready.value, courseName: course.name, source: 'profile-made' })
  onNavigate(`/course/${encodeURIComponent(ready.value)}`)
  return true
}
