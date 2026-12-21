// Syncs unified learner progress, finish activity, official Library ids, and preferences
// (including Home board layout, theme, and sound) directly with Syntax's Postgres course server
// through `sync_progress` in `server/src/door.ts`, replacing Clerk's 8 KB metadata ceiling.
import {
  mergeRemoteCourseProgress,
  mergeRemoteFirstLessonDayInState,
  mergeRemoteLessonActivityRecords,
  readAllCourseProgress,
  readHomeRecency,
  readLocalLessonActivityRecords,
} from '../../courses'
import { matchAccountLibrary, officialLibraryIds } from '../../courses/accountLibrary'
import { parseLayout, readLayout, writeLayout } from '../../home/homeLayout'
import {
  loadSitePrefs,
  readSoundPreference,
  saveSitePrefs,
  writeSoundPreference,
  type SitePrefs,
} from '../../settings/settingsModel'
import { logInfo, logWarn } from '../log'
import { callAction, serverUrl } from '../server'
import { readColorModePreference, writeColorModePreference } from '../theme/colorMode'
import { CLOUD_SYNC_APPLIED_EVENT } from './clerkSync'
import { readPreferencesUpdatedAt, setPreferencesUpdatedAt } from './cloudSchema'

export interface ServerProgressSyncResult {
  synced: boolean
  updatedAt?: number | null
  skippedReason?: 'not-set-up' | 'signed-out' | 'error'
  error?: string
}

function collectLocalPreferences() {
  const prefs = loadSitePrefs()
  return {
    theme: readColorModePreference(),
    soundOn: readSoundPreference(),
    homeLayout: readLayout() as unknown as Record<string, unknown>,
    prefs: {
      logoClickTarget: prefs.logoClickTarget,
      showSema: prefs.showSema,
      semaShape: prefs.semaShape,
      semaTail: prefs.semaTail,
      semaExpression: prefs.semaExpression,
    },
    updatedAt: readPreferencesUpdatedAt(),
  }
}

/** Stable fingerprint of everything synced to Postgres, ignoring timestamps, to skip no-op pushes. */
export function collectServerSyncFingerprint(): string {
  const { updatedAt: _ts, ...preferences } = collectLocalPreferences()
  return JSON.stringify({
    progress: readAllCourseProgress(),
    activity: readLocalLessonActivityRecords(),
    library: officialLibraryIds(),
    firstLessonDay: readHomeRecency().firstLessonDay,
    preferences,
  })
}

function applyRemotePreferences(
  remote:
    | {
        theme?: 'system' | 'light' | 'dark'
        soundOn?: boolean
        homeLayout?: Record<string, unknown> | null
        prefs?: {
          logoClickTarget?: 'home' | 'library'
          showSema?: boolean
          semaShape?: string
          semaTail?: string
          semaExpression?: string
        }
        updatedAt?: number | null
      }
    | undefined,
): void {
  if (!remote || Object.keys(remote).length === 0) return
  if (remote.prefs) {
    const current = loadSitePrefs()
    const next: SitePrefs = {
      ...current,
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
    saveSitePrefs(next)
  }
  if (remote.theme === 'system' || remote.theme === 'light' || remote.theme === 'dark') {
    writeColorModePreference(remote.theme)
  }
  if (remote.soundOn !== undefined) {
    writeSoundPreference(remote.soundOn)
  }
  if (remote.homeLayout) {
    const valid = parseLayout(remote.homeLayout)
    if (valid) writeLayout(valid)
  }
  if (typeof remote.updatedAt === 'number' && remote.updatedAt > 0) {
    setPreferencesUpdatedAt(remote.updatedAt)
  }
}

/**
 * Merges this device's unified progress, finish activity, official Library, and preferences with
 * the course server and applies the authoritative merged result locally.
 */
export async function syncProgressWithServer(): Promise<ServerProgressSyncResult> {
  if (!serverUrl()) return { synced: false, skippedReason: 'not-set-up' }

  const localProgress = readAllCourseProgress()
  const localActivity = readLocalLessonActivityRecords()
  const localLibrary = officialLibraryIds()
  const firstLessonDay = readHomeRecency().firstLessonDay
  const localPreferences = collectLocalPreferences()

  const reply = await callAction('sync_progress', {
    progress: localProgress,
    activity: localActivity,
    library: localLibrary,
    preferences: localPreferences,
    firstLessonDay,
  })

  if (!reply.ok) {
    if (reply.why === 'not-set-up' || reply.why === 'signed-out') {
      return { synced: false, skippedReason: reply.why }
    }
    logWarn('sync', 'sync.server_progress_failed', 'Your progress could not be synced with the server.', {
      why: reply.why,
      status: reply.status,
    })
    return { synced: false, skippedReason: 'error', error: reply.say }
  }

  const merged = reply.value
  if (Object.keys(merged.progress).length > 0) {
    mergeRemoteCourseProgress(merged.progress)
  }
  if (merged.activity.length > 0) {
    mergeRemoteLessonActivityRecords(merged.activity)
  }
  if (merged.library.length > 0) {
    matchAccountLibrary(merged.library)
  }
  if (merged.firstLessonDay) {
    mergeRemoteFirstLessonDayInState(merged.firstLessonDay)
  }
  applyRemotePreferences(merged.preferences)

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CLOUD_SYNC_APPLIED_EVENT, { detail: merged }))
  }
  logInfo('sync', 'sync.server_progress_synced', 'Synced learner progress with the course server.', {
    courses: Object.keys(merged.progress).length,
    activity: merged.activity.length,
  })
  return { synced: true, updatedAt: merged.updatedAt }
}

/** Deletes all server-stored learner progress and preferences for the signed-in account. */
export async function clearProgressOnServer(): Promise<boolean> {
  if (!serverUrl()) return false
  const reply = await callAction('clear_progress', {})
  if (!reply.ok) {
    logWarn('sync', 'sync.server_progress_clear_failed', 'Could not clear server-stored progress.', {
      why: reply.why,
      status: reply.status,
    })
    return false
  }
  return true
}
