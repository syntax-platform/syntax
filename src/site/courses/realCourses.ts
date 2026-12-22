// Syntax's own courses: the course files in /courses.
import type { CourseDoc } from '@syntax-platform/course'

const FILES = import.meta.glob('../../../courses/*.syntax', { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>
// Starter courses are offered in onboarding and on a friend's link, not in the Library by themselves.
const STARTER_FILES = import.meta.glob('../../../courses/starters/*.syntax', { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>

/** The files by course id. They are trusted: real-courses.test.ts proves each is exactly what the checker would return. */
function readFiles(files: Record<string, string>): Map<string, CourseDoc> {
  return new Map(Object.values(files).map(text => JSON.parse(text) as CourseDoc).map(course => [course.id, course]))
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
