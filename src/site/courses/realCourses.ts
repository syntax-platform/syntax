// Syntax's own courses: the course files in /courses, read through the course core like any file a
// person adds. A file the core refuses is left out and logged, so one bad file never breaks the site.
import { checkCourse, upgradeCourse, type CourseDoc } from '@syntax-platform/course'
import { siteCourseKinds } from '../course/kinds'
import { logWarn } from '../core/log'

const FILES = import.meta.glob('../../../courses/*.syntax', { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>
// Starter courses are offered in onboarding and on a friend's link, not in the Library by themselves.
const STARTER_FILES = import.meta.glob('../../../courses/starters/*.syntax', { query: '?raw', import: 'default', eager: true }) as Record<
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

/** Every course file that passes the checker, by course id. A refused file is left out and logged. */
function readFiles(files: Record<string, string>): Map<string, CourseDoc> {
  const found = new Map<string, CourseDoc>()
  for (const [path, text] of Object.entries(files)) {
    const read = readCourseText(text)
    if (!read.ok) {
      logWarn('courses', 'courses.file_refused', 'A course file was left out because the checker refused it.', {
        file: path.split('/').pop() ?? path,
        problems: read.problems.slice(0, 3),
      })
      continue
    }
    found.set(read.course.id, read.course)
  }
  return found
}

let cache: Map<string, CourseDoc> | null = null
let starters: Map<string, CourseDoc> | null = null

/** Syntax's own courses, by course id. */
export function realCourses(): Map<string, CourseDoc> {
  return (cache ??= readFiles(FILES))
}

/** Syntax's starter courses (`courses/starters/`), by course id. */
export function starterCourses(): Map<string, CourseDoc> {
  return (starters ??= readFiles(STARTER_FILES))
}

/** One of Syntax's own course files, the Library's and the starters', by course id. */
export function syntaxCourse(id: string): CourseDoc | undefined {
  return realCourses().get(id) ?? starterCourses().get(id)
}
