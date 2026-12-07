export const HAD_COURSE_STORAGE_KEY = 'syntax.site.had-course.v1'

export type RootScreen = 'welcome' | 'home'

export interface RootScreenInput {
  courseCount: number
  hasEverHadCourse: boolean
}

/**
 * Decides whether `/` renders Welcome or Home.
 * Per SITE.md section 2: Welcome stands in Home's place at `/` until the person
 * has a course on this device. Once a course exists (started or not), Home shows
 * and stays even if every course is later removed.
 */
export function decideRootScreen({
  courseCount,
  hasEverHadCourse,
}: RootScreenInput): RootScreen {
  if (courseCount > 0 || hasEverHadCourse) {
    return 'home'
  }
  return 'welcome'
}

export function readHasEverHadCourse(): boolean {
  try {
    return localStorage.getItem(HAD_COURSE_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

export function markHasHadCourse(): void {
  try {
    localStorage.setItem(HAD_COURSE_STORAGE_KEY, '1')
  } catch {
    // ignore storage errors
  }
}

export function resetHasEverHadCourseForTest(): void {
  try {
    localStorage.removeItem(HAD_COURSE_STORAGE_KEY)
  } catch {
    // ignore storage errors
  }
}
