/**
 * Lightweight flags shared between the Dev State Switcher and the course/UI layers,
 * kept dependency-free to avoid circular imports.
 */

export const DEV_EMPTY_COURSES_KEY = 'syntax.dev.empty-courses.v1'
export const DEV_ACCOLADES_OPEN_KEY = 'syntax.dev.accolades-open.v1'
export const WELCOME_TAB_EVENT = 'syntax:welcome-tab-changed'
export const WELCOME_TAB_STORAGE_KEY = 'syntax.welcome.tab.v1'

export function isDevEmptyCoursesActive(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(DEV_EMPTY_COURSES_KEY) === '1'
  } catch {
    return false
  }
}

export function setDevEmptyCoursesFlag(active: boolean): void {
  try {
    if (active) localStorage.setItem(DEV_EMPTY_COURSES_KEY, '1')
    else localStorage.removeItem(DEV_EMPTY_COURSES_KEY)
  } catch {
    // Ignore storage errors.
  }
}

export function isDevAccoladesOpenFlag(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(DEV_ACCOLADES_OPEN_KEY) === '1'
  } catch {
    return false
  }
}

export function setDevAccoladesOpenFlag(open: boolean): void {
  try {
    if (open) localStorage.setItem(DEV_ACCOLADES_OPEN_KEY, '1')
    else localStorage.removeItem(DEV_ACCOLADES_OPEN_KEY)
  } catch {
    // Ignore storage errors.
  }
}
