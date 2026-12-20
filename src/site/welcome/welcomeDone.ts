import { logWarn } from '../core/log'

/**
 * Whether the person on this browser has been through the welcome after signing up. It is `onboardingDone` in the
 * key School and classes once shared. Their other fields stay there as they were, never read, so saved data is never
 * rewritten into something else (DECISIONS N1xxB).
 */
const KEY = 'syntax.v3.student.v1'

function read(): Record<string, unknown> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? (saved as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

export function isWelcomeDone(): boolean {
  return Boolean(read().onboardingDone)
}

export function markWelcomeDone(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...read(), onboardingDone: true }))
  } catch (error) {
    logWarn('welcome', 'welcome.done_not_saved', 'Could not note that the welcome was seen. It may show again.', {
      reason: error instanceof Error ? error.message : String(error),
    })
  }
}
