// Until a signed-in person's account has said what is in their Library on this page load, no course
// from this device's copy shows (accountLibrary.ts makes the copy match once it answers). Nothing
// waits when there is no account to ask: signed out, offline, or sign-in that could not load.
import { getSessionStatus, getSiteAccount, isClerkActiveHere } from '../account'
import { logInfo } from '../core/log'
import { SITE_COURSES_EVENT } from './deviceStore'

/* Whether the account has answered for this page load. */
let confirmedFor: string | null = null
/* An account signed in some other way than the sign-in service (Dev's account) that will answer too. */
let answeringFor: string | null = null
const CONFIRM_LIMIT_MS = 6000

/**
 * True while a signed-in person's account has not yet said what is in their Library. Nothing waits
 * when there is no account to ask: signed out, sign-in not in this build, offline, or sign-in that
 * could not load.
 */
export function libraryWaiting(): boolean {
  const account = getSiteAccount()
  if (!account || account.provider !== 'clerk' || confirmedFor === account.uid) return false
  if (!isClerkActiveHere() && answeringFor !== account.uid) return false
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false
  return getSessionStatus() !== 'unavailable'
}

/** The account has answered (or took too long); its Library shows. */
export function confirmLibrary(uid: string, why: 'answered' | 'slow' = 'answered'): void {
  if (confirmedFor === uid) return
  confirmedFor = uid
  if (why === 'slow') logInfo('courses', 'courses.library_slow', 'Your account took a while to answer, so this device\'s copy of your Library shows.', { uid })
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(SITE_COURSES_EVENT))
}

/** Waits for the account's courses, then shows the Library: never longer than a few seconds. */
export function confirmLibraryAfter(uid: string, answered: Promise<unknown>): void {
  answeringFor = uid
  const slow = window.setTimeout(() => confirmLibrary(uid, 'slow'), CONFIRM_LIMIT_MS)
  void answered.catch(() => undefined).finally(() => {
    window.clearTimeout(slow)
    confirmLibrary(uid)
  })
}

/** Signing out, or another account: the next account answers for itself. */
export function forgetLibraryConfirmation(): void {
  confirmedFor = null
  answeringFor = null
}
