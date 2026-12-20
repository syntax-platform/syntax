// Whose saved learning is on this device. One rule: what one account saved here is never shown to,
// played by, or uploaded for another account. It is claimed before anything reads or sends it.
import { logInfo } from '../log'
import { clearAllLocalAccountData } from '../sync/clerkSync'

/** The account whose saved progress is on this device; set at each sign-in, kept after signing out. */
export const DEVICE_OWNER_KEY = 'syntax.device.owner.v1'

export function readDeviceOwner(): string | null {
  try {
    return localStorage.getItem(DEVICE_OWNER_KEY)
  } catch {
    return null
  }
}

/**
 * Makes this device the signed-in account's. Saved learning that belongs to a different account
 * (someone signed out here, and someone else signed in) is cleared first: it is already in that
 * account. Learning with no owner, made before any account, stays and joins this one. Safe to call
 * again: it does nothing once the device is this account's. Returns whether it cleared anything.
 */
export function claimDevice(uid: string): boolean {
  const owner = readDeviceOwner()
  if (owner === uid) return false
  const cleared = owner !== null
  if (cleared) {
    clearAllLocalAccountData()
    logInfo('sync', 'sync.other_account_cleared', "Cleared another account's progress from this device before signing in.", {})
  }
  try {
    localStorage.setItem(DEVICE_OWNER_KEY, uid)
  } catch {
    // Without storage nothing outlives the visit anyway.
  }
  return cleared
}
