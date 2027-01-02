// What the screens know about saving to the account: whether it is saving, and the two events around it.
import { useSyncExternalStore } from 'react'
import { tellCoursesChanged } from '../../courses/courseStateStore'

export const CLOUD_SYNC_APPLIED_EVENT = 'syntax:cloud-sync-applied'
export const CLOUD_SYNC_DIRTY_EVENT = 'syntax:cloud-dirty'
const PREFS_UPDATED_AT_KEY = 'syntax.prefs.updated-at.v1'

export type CloudSyncStatus = 'local-only' | 'idle' | 'syncing' | 'synced' | 'error'

export interface CloudSyncState {
  status: CloudSyncStatus
  lastSyncedAt: string | null
  lastError: string | null
}

const NOT_SAVING: CloudSyncState = { status: 'local-only', lastSyncedAt: null, lastError: null }
let syncState = NOT_SAVING
const syncListeners = new Set<() => void>()

export function setCloudSyncState(patch: Partial<CloudSyncState>): void {
  syncState = { ...syncState, ...patch }
  for (const listener of syncListeners) listener()
}

export function resetCloudSyncState(): void {
  setCloudSyncState(NOT_SAVING)
}

function subscribe(listener: () => void) {
  syncListeners.add(listener)
  return () => { syncListeners.delete(listener) }
}

export function useCloudSync(): CloudSyncState {
  return useSyncExternalStore(subscribe, () => syncState, () => syncState)
}

/** What a screen asks about anything that may have to come from elsewhere. */
export type Arrival = 'here' | 'coming' | 'failed'

/** What the account last confirmed: its Library, and a mark of the work it holds. It goes with the learning it describes. */
export const CONFIRMED_KEY = 'syntax.account.confirmed.v1'

let answer: { uid: string; state: Arrival; ask: () => void } | null = null

/** Says whether the account has answered since this page was opened, and how to ask it again. Null when nobody asks it. */
export function setAccountAnswer(next: typeof answer): void {
  if (answer?.uid === next?.uid && answer?.state === next?.state) return
  answer = next
  tellCoursesChanged()
}

export function askAccountAgain(): void {
  if (!answer) return
  if (answer.state === 'failed') setAccountAnswer({ ...answer, state: 'coming' })
  answer.ask()
}

/** What the account of `uid` has said since this page was opened. */
export const accountSaid = (uid: string | undefined): Arrival => (uid && answer?.uid === uid ? answer.state : 'coming')

/**
 * Whether what is saved on this device may be shown to `uid`. It is `theirs` only when it carries their name: not another
 * account's, and not work without a name either, which joins them the moment they sign in (claimDevice). It is here once
 * their account has answered or had confirmed it before, and then nothing waits for the network.
 */
export function deviceCopyOf(uid: string | undefined): { state: Arrival; theirs: boolean } {
  const said = accountSaid(uid)
  const theirs = Boolean(uid) && readDeviceOwner() === uid
  if (!theirs) return { state: said === 'failed' ? 'failed' : 'coming', theirs }
  return { state: hasConfirmed() ? 'here' : said, theirs }
}

export const isAccountAsked = (uid: string | undefined): boolean => answer !== null && answer.uid === uid

function hasConfirmed(): boolean {
  try {
    return localStorage.getItem(CONFIRMED_KEY) !== null
  } catch {
    return false
  }
}

/** The account whose work is on this device; set at each sign-in, kept after signing out (core/auth/deviceOwner.ts). */
export const DEVICE_OWNER_KEY = 'syntax.device.owner.v1'

export function readDeviceOwner(): string | null {
  try {
    return localStorage.getItem(DEVICE_OWNER_KEY)
  } catch {
    return null
  }
}

/** When the settings here last changed: the newer side wins when they meet the account's. 0 for never. */
export function readPreferencesUpdatedAt(): number {
  try {
    const at = Number(localStorage.getItem(PREFS_UPDATED_AT_KEY))
    return Number.isFinite(at) && at > 0 ? at : 0
  } catch {
    return 0
  }
}

export function setPreferencesUpdatedAt(at: number): void {
  try {
    localStorage.setItem(PREFS_UPDATED_AT_KEY, String(Math.floor(at)))
  } catch {
    // Without storage the setting itself was not kept either, and its own writer says so.
  }
}

/** The person changed a setting that the account keeps. */
export function markCloudSyncDirty(): void {
  // Always later than the change before it, even when that one came from a device whose clock runs ahead.
  setPreferencesUpdatedAt(Math.max(Date.now(), readPreferencesUpdatedAt() + 1))
  window.dispatchEvent(new CustomEvent(CLOUD_SYNC_DIRTY_EVENT))
}
