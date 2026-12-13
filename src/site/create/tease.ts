/** Create shows what it is by moving once a visit, wherever its button is first seen. */
const TEASED_KEY = 'syntax.create.teased.v1'

export function teasedThisVisit(): boolean {
  try {
    return sessionStorage.getItem(TEASED_KEY) !== null
  } catch {
    // No storage, no way to know: stay still.
    return true
  }
}

export function markTeased(): void {
  try {
    sessionStorage.setItem(TEASED_KEY, '1')
  } catch {
    // Nothing to remember it with; teasedThisVisit already says to stay still.
  }
}
