import { useSyncExternalStore } from 'react'
import {
  extractRemoteCloudPayload,
  fingerprintCloudPayload,
  type SyntaxCloudPayload,
} from './cloudSchema'
import {
  clearAllDeviceCoursesAndProgress,
  clearAllLocalActivityAndRecency,
  mergeRemoteCourseProgress,
  mergeRemoteLessonActivityRecords,
  readAllCourseProgress,
  readLocalLessonActivityRecords,
} from '../../courses'
import { logWarn } from '../log'
import { clearRecentSearches } from '../../search/searchData'
import {
  DEFAULT_COLOR_MODE,
  DEFAULT_SITE_PREFS,
  DEFAULT_SOUND_ON,
  loadSitePrefs,
  readSoundPreference,
  saveSitePrefs,
  writeSoundPreference,
  type SitePrefs,
} from '../../settings/settingsModel'
import { readColorModePreference, writeColorModePreference } from '../theme/colorMode'
import { getSiteAccount } from '../../account'
import {
  applySyncedAccountCourses,
  clearAccountCourses,
  connectCourse,
  loadAccountLibrary,
  readAccountCourse,
} from './courseRecord'

export {
  extractRemoteCloudPayload,
  fingerprintCloudPayload,
  type SyntaxCloudPayload,
}

export { connectCourse, loadAccountLibrary, readAccountCourse }

const CLOUD_PAYLOAD_SOFT_LIMIT = 6800
export const CLOUD_PAYLOAD_HARD_LIMIT = 7200

export const CLOUD_SYNC_APPLIED_EVENT = 'syntax:cloud-sync-applied'
export const CLOUD_SYNC_DIRTY_EVENT = 'syntax:cloud-dirty'

export type CloudSyncStatus = 'local-only' | 'idle' | 'syncing' | 'synced' | 'error'

export interface CloudSyncState {
  status: CloudSyncStatus
  lastSyncedAt: string | null
  lastError: string | null
}

let syncState: CloudSyncState = {
  status: 'local-only',
  lastSyncedAt: null,
  lastError: null,
}

const syncListeners = new Set<() => void>()

function emitSyncState(): void {
  for (const listener of syncListeners) {
    try {
      listener()
    } catch {
      // Never let a subscriber break cloud sync updates.
    }
  }
}

export function setCloudSyncState(patch: Partial<CloudSyncState>): void {
  syncState = { ...syncState, ...patch }
  emitSyncState()
}

export function getCloudSyncState(): CloudSyncState {
  return syncState
}

export function useCloudSync(): CloudSyncState {
  return useSyncExternalStore(
    listener => {
      syncListeners.add(listener)
      return () => {
        syncListeners.delete(listener)
      }
    },
    () => syncState,
    () => syncState,
  )
}

export function markCloudSyncDirty(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CLOUD_SYNC_DIRTY_EVENT))
  }
}

export function collectLocalCloudSnapshot(): SyntaxCloudPayload {
  const prefs = loadSitePrefs()
  const theme = readColorModePreference()
  const soundOn = readSoundPreference()
  const progress = readAllCourseProgress()
  const activity = readLocalLessonActivityRecords()

  const payload: SyntaxCloudPayload = {
    v: 1,
    updatedAt: new Date().toISOString(),
    theme,
    soundOn,
    prefs: {
      logoClickTarget: prefs.logoClickTarget,
      showSema: prefs.showSema,
      semaShape: prefs.semaShape,
      semaTail: prefs.semaTail,
      semaExpression: prefs.semaExpression,
    },
    ...(Object.keys(progress).length > 0 ? { progress } : {}),
    ...(activity.length > 0 ? { activity } : {}),
  }

  // Keep payload comfortably under Clerk's 8 KB unsafeMetadata ceiling.
  while (
    payload.activity &&
    payload.activity.length > 0 &&
    JSON.stringify(payload).length > CLOUD_PAYLOAD_SOFT_LIMIT
  ) {
    payload.activity = payload.activity.slice(1)
  }
  if (payload.activity && payload.activity.length === 0) {
    delete payload.activity
  }

  const accountId = getSiteAccount()?.uid
  const courses = accountId ? loadAccountLibrary(accountId) : []
  if (courses.length > 0) {
    const withCourses = { ...payload, courses }
    // A course that cannot fit stays off this write. It is not compressed.
    if (JSON.stringify(withCourses).length <= CLOUD_PAYLOAD_HARD_LIMIT) {
      payload.courses = courses
    }
  }

  return payload
}

export function mergeCloudIntoLocal(remote: SyntaxCloudPayload): SyntaxCloudPayload {
  if (remote.prefs) {
    const currentPrefs = loadSitePrefs()
    const nextPrefs: SitePrefs = {
      ...currentPrefs,
      ...(remote.prefs.logoClickTarget !== undefined
        ? { logoClickTarget: remote.prefs.logoClickTarget }
        : {}),
      ...(remote.prefs.showSema !== undefined ? { showSema: remote.prefs.showSema } : {}),
      ...(remote.prefs.semaShape
        ? { semaShape: remote.prefs.semaShape as SitePrefs['semaShape'] }
        : {}),
      ...(remote.prefs.semaTail
        ? { semaTail: remote.prefs.semaTail as SitePrefs['semaTail'] }
        : {}),
      ...(remote.prefs.semaExpression
        ? { semaExpression: remote.prefs.semaExpression as SitePrefs['semaExpression'] }
        : {}),
    }
    saveSitePrefs(nextPrefs)
  }

  if (remote.theme === 'system' || remote.theme === 'light' || remote.theme === 'dark') {
    writeColorModePreference(remote.theme)
  }
  if (remote.soundOn !== undefined) {
    writeSoundPreference(remote.soundOn)
  }
  if (remote.progress && Object.keys(remote.progress).length > 0) {
    mergeRemoteCourseProgress(remote.progress)
  }
  if (remote.activity && remote.activity.length > 0) {
    mergeRemoteLessonActivityRecords(remote.activity)
  }
  const accountId = getSiteAccount()?.uid
  if (accountId && remote.courses && remote.courses.length > 0) {
    applySyncedAccountCourses(accountId, remote.courses)
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CLOUD_SYNC_APPLIED_EVENT, { detail: remote }))
  }

  return collectLocalCloudSnapshot()
}

export interface ClerkMetadataUser {
  unsafeMetadata?: Record<string, unknown>
  update: (params: { unsafeMetadata: Record<string, unknown> }) => Promise<unknown>
}

export async function pushCloudSnapshotToClerk(
  user: ClerkMetadataUser,
  payload: SyntaxCloudPayload,
): Promise<{ skipped: boolean; bytes: number }> {
  const bytes = JSON.stringify(payload).length
  if (bytes > CLOUD_PAYLOAD_HARD_LIMIT) {
    logWarn(
      'sync',
      'sync.failed',
      `Skipped cloud sync push because payload (${bytes} bytes) exceeds 7200 byte limit.`,
      { reason: 'payload_too_large', bytes },
    )
    return { skipped: true, bytes }
  }
  const existing = (user.unsafeMetadata ?? {}) as Record<string, unknown>
  try {
    await user.update({
      unsafeMetadata: {
        ...existing,
        syntaxCloudV1: payload,
      },
    })
  } catch (err) {
    logWarn('sync', 'sync.failed', 'Your progress could not be saved to your account.', {
      reason: err instanceof Error ? err.message : String(err),
    })
    throw new Error('Your progress could not be saved to your account. Try again in a moment.')
  }
  return { skipped: false, bytes }
}

export async function clearCloudAccountData(user: ClerkMetadataUser): Promise<void> {
  const existing = (user.unsafeMetadata ?? {}) as Record<string, unknown>
  await user.update({
    unsafeMetadata: {
      ...existing,
      syntaxCloudV1: null,
    },
  })
}

export function clearAllLocalAccountData(): void {
  clearAllDeviceCoursesAndProgress()
  clearAllLocalActivityAndRecency()
  clearAccountCourses()
  clearRecentSearches()
  saveSitePrefs({ ...DEFAULT_SITE_PREFS })
  writeSoundPreference(DEFAULT_SOUND_ON)
  writeColorModePreference(DEFAULT_COLOR_MODE)
  try {
    const keysToRemove: string[] = []
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i)
      if (!key) continue
      if (
        key.startsWith('syntax.welcome') ||
        key.startsWith('syntax.library') ||
        key.startsWith('syntax.extensions')
      ) {
        keysToRemove.push(key)
      }
    }
    for (const key of keysToRemove) {
      localStorage.removeItem(key)
    }
  } catch {
    // Ignore storage errors.
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CLOUD_SYNC_APPLIED_EVENT, { detail: null }))
  }
}

export function resetCloudSyncStoreForTest(): void {
  syncState = {
    status: 'local-only',
    lastSyncedAt: null,
    lastError: null,
  }
  emitSyncState()
}
