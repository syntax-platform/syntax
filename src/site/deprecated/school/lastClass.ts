import { logWarn } from '../../core/log'

/** The class you were last in at each school, so the school's tab opens straight into it. */
const LAST_CLASS_KEY = 'syntax.school.last-class.v1'

function readAll(): Record<string, string> {
  try {
    const saved = JSON.parse(localStorage.getItem(LAST_CLASS_KEY) ?? '{}') as unknown
    return saved && typeof saved === 'object' ? (saved as Record<string, string>) : {}
  } catch {
    return {}
  }
}

export function lastClassId(schoolId: string): string | null {
  const id = readAll()[schoolId]
  return typeof id === 'string' ? id : null
}

export function rememberClass(schoolId: string, classId: string): void {
  try {
    localStorage.setItem(LAST_CLASS_KEY, JSON.stringify({ ...readAll(), [schoolId]: classId }))
  } catch (error) {
    // Only costs a press next time: the tab opens the first class instead.
    logWarn('school', 'last_class.not_saved', 'The open class could not be remembered.', { error: String(error) })
  }
}
