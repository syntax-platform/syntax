// Syncs unified learner progress, finish activity, and official Library ids with Syntax's course
// server through `sync_progress` in `server/src/door.ts`, removing Clerk's 8 KB metadata ceiling
// whenever the course server is configured.
import {
  mergeRemoteCourseProgress,
  mergeRemoteLessonActivityRecords,
  readAllCourseProgress,
  readHomeRecency,
  readLocalLessonActivityRecords,
} from '../../courses'
import { matchAccountLibrary, officialLibraryIds } from '../../courses/accountLibrary'
import { logInfo, logWarn } from '../log'
import { callAction, serverUrl } from '../server'
import { CLOUD_SYNC_APPLIED_EVENT } from './clerkSync'

export interface ServerProgressSyncResult {
  synced: boolean
  skippedReason?: 'not-set-up' | 'signed-out' | 'error'
}

/**
 * Merges this device's unified progress, finish activity, and official Library with the course
 * server and applies the authoritative merged result locally.
 */
export async function syncProgressWithServer(): Promise<ServerProgressSyncResult> {
  if (!serverUrl()) return { synced: false, skippedReason: 'not-set-up' }

  const localProgress = readAllCourseProgress()
  const localActivity = readLocalLessonActivityRecords()
  const localLibrary = officialLibraryIds()
  const firstLessonDay = readHomeRecency().firstLessonDay

  const reply = await callAction('sync_progress', {
    progress: localProgress,
    activity: localActivity,
    library: localLibrary,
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
    return { synced: false, skippedReason: 'error' }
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
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CLOUD_SYNC_APPLIED_EVENT, { detail: merged }))
  }
  logInfo('sync', 'sync.server_progress_synced', 'Synced learner progress with the course server.', {
    courses: Object.keys(merged.progress).length,
    activity: merged.activity.length,
  })
  return { synced: true }
}
