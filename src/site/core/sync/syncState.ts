// What the screens know about saving to the account: whether it is saving, and the two events around it.
import { useSyncExternalStore } from 'react'

export const CLOUD_SYNC_APPLIED_EVENT = 'syntax:cloud-sync-applied'
export const CLOUD_SYNC_DIRTY_EVENT = 'syntax:cloud-dirty'
export const PREFS_UPDATED_AT_KEY = 'syntax.prefs.updated-at.v1'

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
