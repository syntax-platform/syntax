export const HAD_COURSE_STORAGE_KEY = 'syntax.site.had-course.v1'

export type RootScreen = 'welcome' | 'home'

export interface RootScreenInput {
  courseCount: number
  hasEverHadCourse: boolean
  onboardingDone?: boolean
}

/**
 * Decides whether `/` renders Welcome (onboarding) or Home.
 * Welcome stands in Home's place at `/` until the person has a course on this
 * device or has finished or skipped onboarding. Once a course exists (started
 * or not) or onboarding is done, Home shows and stays.
 */
export function decideRootScreen({
  courseCount,
  hasEverHadCourse,
  onboardingDone = false,
}: RootScreenInput): RootScreen {
  if (courseCount > 0 || hasEverHadCourse || onboardingDone) {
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
