/** Every key a Dev page saves is kept under this, in the browser's storage (devHomeScript.ts). */
export const DEV_HOME_PREFIX = 'syntax-dev/'
/** In the tab's own session storage, outside Dev's home: this tab uses a real account. It ends with the tab. */
export const REAL_ACCOUNT_KEY = 'syntax.dev.real-account.v1'
export const SIGNED_OUT_KEY = 'syntax.dev.signed-out.v1'
/** What this browser has taken on of what was chosen for the checkout, and the courses it was given (setUpPage.ts). */
export const TAKEN_CHOICES_KEY = 'syntax.dev.taken-choices.v1'
export const TAKEN_COURSES_KEY = 'syntax.dev.taken-courses.v1'
export const OFFLINE_KEY = 'syntax.dev.offline.v1'

/** Dev's own account, as the account store keeps it (account.ts). */
export const DEV_ACCOUNT = {
  uid: 'dev-account',
  handle: 'dev',
  displayName: 'Dev Account',
  firstName: 'Dev',
  email: 'dev@localhost',
  provider: 'clerk',
} as const
