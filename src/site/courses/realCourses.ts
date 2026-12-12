// Syntax's own courses: the course files in /courses, read through the course core like any file a
// person adds. A file the core refuses is left out and logged, so one bad file never breaks the site.
import { checkCourse, upgradeCourse, type CourseDoc } from '@syntax-platform/course'
import { siteCourseKinds } from '../course/kinds'
import { logWarn } from '../core/log'

const FILES = import.meta.glob('../../../courses/*.syntax', { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>

/** Reads one course file. Returns the checked course, or the problems in plain words. */
export function readCourseText(text: string): { ok: true; course: CourseDoc } | { ok: false; problems: string[] } {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, problems: ['The file is not a course file: it could not be read.'] }
  }
  const result = checkCourse(upgradeCourse(raw).input, siteCourseKinds)
  if (!result.ok) return { ok: false, problems: result.problems.map(problem => `${problem.at}: ${problem.message}`) }
  return { ok: true, course: result.course }
}

let cache: Map<string, CourseDoc> | null = null

/** Every course file that passes the checker, by course id. */
export function realCourses(): Map<string, CourseDoc> {
  if (cache) return cache
  cache = new Map()
  for (const [path, text] of Object.entries(FILES)) {
    const read = readCourseText(text)
    if (!read.ok) {
      logWarn('courses', 'courses.file_refused', 'A course file was left out because the checker refused it.', {
        file: path.split('/').pop() ?? path,
        problems: read.problems.slice(0, 3),
      })
      continue
    }
    cache.set(read.course.id, read.course)
  }
  return cache
}
