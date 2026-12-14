export const HAD_COURSE_STORAGE_KEY = 'syntax.site.had-course.v1'

/** Whether this device has ever had a course. Kept for the demo's copy of the device (DEMO_DEVICE_KEYS). */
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
