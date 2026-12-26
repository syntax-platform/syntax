// Whose saved learning is on this device. One rule: what one account saved here is never shown to,
// played by, or uploaded for another account. It is claimed before anything reads or sends it.
import {
  COURSE_STATE_STORAGE_KEY,
  SAVED_COURSES_KEY,
  clearAllDeviceCoursesAndProgress,
  readUnifiedCourseState,
} from '../../courses'
import {
  DEFAULT_COLOR_MODE,
  DEFAULT_SITE_PREFS,
  DEFAULT_SOUND_ON,
  saveSitePrefs,
  writeSoundPreference,
} from '../../settings/settingsModel'
import { logInfo, logWarn } from '../log'
import { forgetPapers } from '../storage/papers'
import { UNSENT_WORK, storedKeysOf } from '../storage/saved'
import { holdsUnsentWork } from '../sync/accountSync'
import { CLOUD_SYNC_APPLIED_EVENT, DEVICE_OWNER_KEY, readDeviceOwner, setPreferencesUpdatedAt } from '../sync/syncState'
import { writeColorModePreference } from '../theme/colorMode'

export { DEVICE_OWNER_KEY, readDeviceOwner }

/** Everything a person did, made and set on this device, gone. What belongs to the device itself stays. */
export function clearAllLocalAccountData(): void {
  saveSitePrefs({ ...DEFAULT_SITE_PREFS })
  writeSoundPreference(DEFAULT_SOUND_ON)
  writeColorModePreference(DEFAULT_COLOR_MODE)
  setPreferencesUpdatedAt(0)
  try {
    for (const key of [...storedKeysOf('learning'), ...storedKeysOf('screen')]) localStorage.removeItem(key)
  } catch {
    // Site data is blocked: there is nothing saved to remove.
  }
  void forgetPapers()
  // Last, because these tell the open screens to read again.
  clearAllDeviceCoursesAndProgress()
  window.dispatchEvent(new CustomEvent(CLOUD_SYNC_APPLIED_EVENT))
}

/** What the last account has here and could not send, as it is saved. Null when its account has it all. */
function unsentWork(): string | null {
  if (!holdsUnsentWork()) return null
  return JSON.stringify({
    [COURSE_STATE_STORAGE_KEY]: JSON.stringify(readUnifiedCourseState()),
    [SAVED_COURSES_KEY]: localStorage.getItem(SAVED_COURSES_KEY),
  })
}

function keepUnsentWork(owner: string, work: string): void {
  try {
    localStorage.setItem(UNSENT_WORK + owner, work)
  } catch {
    logWarn('sync', 'sync.unsent_lost', 'There was no room to keep work the last account had not finished sending.')
  }
}

/** Gives an account back the work it left here unsent. The account sync that follows sends it. */
function returnUnsentWork(uid: string): void {
  const raw = localStorage.getItem(UNSENT_WORK + uid)
  if (raw === null) return
  const work = JSON.parse(raw) as Record<string, string | null>
  for (const key of [COURSE_STATE_STORAGE_KEY, SAVED_COURSES_KEY]) {
    if (typeof work[key] === 'string') localStorage.setItem(key, work[key])
  }
  localStorage.removeItem(UNSENT_WORK + uid)
  logInfo('sync', 'sync.unsent_returned', 'Work this account left on this device is back, and goes to the account now.')
}

/**
 * Makes this device the signed-in account's. Saved learning that belongs to a different account
 * (someone signed out here, and someone else signed in) is taken away first: it is already in that
 * account, and any that is not is put aside for when they sign in here again. Learning with no owner,
 * made before any account, stays and joins this one. Safe to call again: it does nothing once the
 * device is this account's. Returns whether it cleared anything.
 */
export function claimDevice(uid: string): boolean {
  const owner = readDeviceOwner()
  if (owner === uid) return false
  try {
    if (owner !== null) {
      const unsent = unsentWork()
      clearAllLocalAccountData()
      logInfo('sync', 'sync.other_account_cleared', "Cleared another account's progress from this device before signing in.", { unsentKept: unsent !== null })
      if (unsent) keepUnsentWork(owner, unsent)
    }
    localStorage.setItem(DEVICE_OWNER_KEY, uid)
    returnUnsentWork(uid)
  } catch (error) {
    logWarn('sync', 'sync.device_not_claimed', 'This browser would not save whose progress this is. Check the space on this device.', { reason: String(error) })
  }
  return owner !== null
}
