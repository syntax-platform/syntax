// Keeps what a signed-in person did, their Library and their settings the same on this device and on their account
// (Postgres, `sync_progress` in server/src/door.ts). Work is saved here first and sent after, so nothing waits on the
// network, and whatever could not be sent is sent later.
import {
  SITE_COURSES_EVENT,
  mergeAccountState,
  readInstalledCourseRecords,
  readUnifiedCourseState,
} from '../../courses'
import { hasUnsavedCourses, holdCourseSaves, syncCoursesWithServer } from '../../courses/serverCourses'
import { matchAccountLibrary, mergeLibrary, officialLibraryIds } from '../../courses/accountLibrary'
import {
  loadSitePrefs,
  readSoundPreference,
  saveSitePrefs,
  writeSoundPreference,
} from '../../settings/settingsModel'
import { logInfo, logWarn } from '../log'
import { callAction, serverUrl, type Unreached } from '../server'
import { readColorModePreference, writeColorModePreference } from '../theme/colorMode'
import { readClerkCopy, removeClerkCopy, type ClerkUser } from './clerkCopy'
import {
  CLOUD_SYNC_APPLIED_EVENT,
  CLOUD_SYNC_DIRTY_EVENT,
  CONFIRMED_KEY,
  readDeviceOwner,
  readPreferencesUpdatedAt,
  resetCloudSyncState,
  setAccountAnswer,
  setCloudSyncState,
  setPreferencesUpdatedAt,
} from './syncState'

const SOON_MS = 1_000
/** Away longer than this, the account may hold something new from another device. */
const AWAY_MS = 30_000
/** So often a course the server refuses is sent again by itself. */
const MOST_TRIES = 6
const FIRST_RETRY_MS = 5_000
const LONGEST_RETRY_MS = 5 * 60_000
/** The longest id the server takes. One longer would have it refuse everything else as well. */
const LONGEST_ID = 64

const fits = (id: string) => id.length <= LONGEST_ID

function localWork() {
  const { progress, activity, firstLessonDay, clearedCourses } = readUnifiedCourseState()
  const outProgress: Record<string, {
    completedLessonIds: string[]
    lastOpenedLessonId: string | null
    lastOpenedAt?: number | null
    lastPlayedAt?: number | null
    finishedAt?: number | null
    clearedAt?: number | null
  }> = Object.fromEntries(
    Object.entries(progress).filter(([id]) => fits(id)).map(([id, entry]) => [id, {
      ...entry,
      completedLessonIds: entry.completedLessonIds.filter(fits),
      lastOpenedLessonId: entry.lastOpenedLessonId && fits(entry.lastOpenedLessonId) ? entry.lastOpenedLessonId : null,
      ...(clearedCourses?.[id] ? { clearedAt: clearedCourses[id] } : {}),
    }]),
  )
  for (const [id, clearedAt] of Object.entries(clearedCourses ?? {})) {
    if (!fits(id) || id in outProgress) continue
    outProgress[id] = {
      completedLessonIds: [],
      lastOpenedLessonId: null,
      lastOpenedAt: null,
      lastPlayedAt: null,
      finishedAt: null,
      clearedAt,
    }
  }
  return {
    progress: outProgress,
    activity: activity.filter(record => fits(record.courseId) && fits(record.lessonId)),
    firstLessonDay,
  }
}

function localPreferences() {
  const { logoClickTarget, showSema, semaShape, semaTail, semaExpression } = loadSitePrefs()
  return {
    theme: readColorModePreference(),
    soundOn: readSoundPreference(),
    prefs: { logoClickTarget, showSema, semaShape, semaTail, semaExpression },
    updatedAt: readPreferencesUpdatedAt(),
  }
}

function markOf(work: unknown): string {
  const text = JSON.stringify(work)
  let hash = 2166136261
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619)
  return `${text.length}:${hash >>> 0}`
}

/** A mark of everything here that the account keeps. */
const markOfAll = () => markOf([localWork(), localPreferences(), officialLibraryIds()])

function readConfirmed(): { library: string[]; work: string } | null {
  try {
    const saved = JSON.parse(localStorage.getItem(CONFIRMED_KEY) ?? 'null') as { library?: unknown; work?: unknown } | null
    return saved && Array.isArray(saved.library) && typeof saved.work === 'string' ? (saved as { library: string[]; work: string }) : null
  } catch {
    return null
  }
}

/** Whether this device holds work its account has not confirmed: progress, or a course made here. */
export function holdsUnsentWork(): boolean {
  if (readInstalledCourseRecords().some(record => record.doc && !record.isSample && (!record.serverId || record.pendingSave))) return true
  const work = localWork()
  return Object.keys(work.progress).length > 0 && readConfirmed()?.work !== markOf(work)
}

/** Takes the account's settings when they are newer than the ones here. */
function applyPreferences(from: { theme?: unknown; soundOn?: unknown; prefs?: unknown; updatedAt?: number | null }) {
  if ((from.updatedAt ?? 0) <= readPreferencesUpdatedAt()) return
  const { theme, soundOn } = from
  if (from.prefs && typeof from.prefs === 'object') saveSitePrefs({ ...loadSitePrefs(), ...from.prefs })
  if (theme === 'system' || theme === 'light' || theme === 'dark') writeColorModePreference(theme)
  if (typeof soundOn === 'boolean') writeSoundPreference(soundOn)
  setPreferencesUpdatedAt(from.updatedAt!)
  window.dispatchEvent(new CustomEvent(CLOUD_SYNC_APPLIED_EVENT))
}

/** Lessons the account left out because an earlier one is not finished. Older servers never name any. */
type LockedOut = { locked?: { courseId: string; lessonId: string; prerequisite: { name: string; number: number } }[] }

type Synced = { ok: true; updatedAt: number | null; settled: string } | { ok: false; why: Unreached; say: string }

/**
 * Sends this device's work and takes the account's. Progress is joined, never replaced. The Library is worked out from
 * three lists, the account's, this device's and the one both last agreed on, so a course added or removed on either
 * side is, and a new device never empties the account.
 */
export async function syncWithAccount(uid: string, user?: ClerkUser): Promise<Synced> {
  // Another tab may have signed in as someone else since: then what is saved here is theirs.
  const stillOurs = () => readDeviceOwner() === uid
  const gone: Synced = { ok: false, why: 'signed-out', say: 'Someone else signed in on this device.' }
  if (!stillOurs()) return gone

  const old = user ? readClerkCopy(user) : null
  if (old) {
    mergeAccountState(old)
    applyPreferences({ ...old.preferences, updatedAt: old.updatedAt })
  }

  const sent = markOfAll()
  const sentWork = markOf(localWork())
  const reply = await callAction('sync_progress', { ...localWork(), preferences: localPreferences() })
  if (!reply.ok) return reply
  if (!stillOurs()) return gone
  const account: typeof reply.value & LockedOut = reply.value
  const locked = account.locked ?? []
  // Whatever changed while waiting was not in what was sent.
  const unchanged = markOfAll() === sent
  mergeAccountState(account)
  if (account.preferences) applyPreferences(account.preferences)

  // An empty list on the account never empties this device: the build before this one sent one from every new device.
  const agreed = account.library.length > 0 ? (readConfirmed()?.library ?? null) : null
  const accountLibrary = account.library.length > 0 ? account.library : (old?.library ?? [])
  const library = mergeLibrary(agreed, accountLibrary, officialLibraryIds())
  matchAccountLibrary(library)
  // Lessons left out are only on this device, so signing out must still keep them.
  const work = unchanged && locked.length === 0 ? markOf(localWork()) : ''
  // A lesson left out may be let in now that this device has the one before it, finished on another: it is sent once more.
  const again = locked.length > 0 && markOf(localWork()) !== sentWork
  const settled = unchanged && !again ? markOfAll() : ''
  let updatedAt = account.updatedAt
  if ([...library].sort().join() !== [...account.library].sort().join()) {
    // `since` keeps what another device added or removed between that answer and this list.
    const list = { library, since: account.updatedAt }
    const kept = await callAction('sync_progress', list)
    if (!kept.ok) return kept
    if (!stillOurs()) return gone
    updatedAt = kept.value.updatedAt
  }

  // A course there was no room for is left out of the agreed list, or its absence would read as the person removing it.
  const here = new Set(officialLibraryIds())
  const confirmed = { library: library.filter(id => here.has(id)), work }
  try {
    localStorage.setItem(CONFIRMED_KEY, JSON.stringify(confirmed))
  } catch {
    logWarn('sync', 'sync.failed', 'This device is full, so it could not note what your account holds. It sends it again next time.', { reason: 'storage-full' })
  }
  if (locked[0]) {
    const { name, number } = locked[0].prerequisite
    logWarn('sync', 'sync.locked', `Some lessons are saved on this device only, because an earlier one is not finished. Finish Lesson ${number} (${name}) first.`, {
      lessons: locked.map(item => `${item.courseId}/${item.lessonId}`),
    })
  }
  if (old && user) {
    await removeClerkCopy(user).catch((error: unknown) => {
      logWarn('sync', 'sync.old_copy_kept', 'An old copy of your progress could not be tidied away. Syntax tries again next time.', { reason: String(error) })
    })
  }
  return { ok: true, updatedAt, settled }
}

export interface AccountSync {
  /** Sends and takes now. Settles once the account has answered or could not be reached. */
  now(): Promise<void>
  /** Deletes all the account holds: progress, made and published courses, AI connections. Throws when it did not say so.
   * `forgetHere` then clears this device, while nothing can be sent. */
  clear(forgetHere: () => void): Promise<void>
  stop(): void
}

/**
 * Keeps this device and the account the same for as long as someone is signed in: at once, soon after each change, when
 * the network or the person comes back, and again after a failure, waiting longer each time. This is the only place that
 * decides when the server is asked; no screen waits for it (`deviceCopyOf`).
 */
export function startAccountSync(uid: string, user: () => ClerkUser): AccountSync {
  let timer = 0
  let tries = 0
  let asked = 0
  let settled = ''
  let disposed = false
  let clearing = false
  let running: Promise<void> | null = null
  /** Somebody made or changed a course elsewhere, perhaps: the whole list is asked for, and not only what is unsaved here sent. */
  let everything = true

  const later = (wait: number) => {
    window.clearTimeout(timer)
    if (!disposed && !clearing) timer = window.setTimeout(() => { if (hasUnsavedCourses() || markOfAll() !== settled) void ask() }, wait)
  }

  async function run() {
    asked = Date.now()
    setCloudSyncState({ status: 'syncing', lastError: null })
    logInfo('sync', 'sync.start', 'Saving to your account.')
    const withCourses = everything || hasUnsavedCourses()
    everything = false
    const [result, reached] = await Promise.all([syncWithAccount(uid, user()), withCourses ? syncCoursesWithServer() : true])
    if (disposed || clearing) return
    setAccountAnswer({ uid, state: result.ok && reached ? 'here' : 'failed', ask: back })
    settled = result.ok ? result.settled : ''
    const again = () => later(Math.min(LONGEST_RETRY_MS, FIRST_RETRY_MS * 2 ** tries++))
    if (result.ok && reached) {
      setCloudSyncState({ status: 'synced', lastSyncedAt: new Date(result.updatedAt ?? Date.now()).toISOString(), lastError: null })
      logInfo('sync', 'sync.done', 'Saved to your account.')
      if (hasUnsavedCourses() && tries < MOST_TRIES) return again()
      tries = 0
      if (!settled) later(SOON_MS)
      return
    }
    everything ||= !reached
    const { why, say } = result.ok ? { why: 'failed' as const, say: 'Your courses could not be asked for.' } : result
    setCloudSyncState({ status: 'error', lastError: say })
    logWarn('sync', 'sync.failed', 'Your progress is saved on this device and not yet on your account. Syntax keeps trying.', { why, reason: say })
    // Coming back online tries at once; until then there is nobody to ask.
    if (why !== 'offline') again()
  }

  function ask(): Promise<void> {
    window.clearTimeout(timer)
    if (disposed || clearing || !serverUrl()) return Promise.resolve()
    if (!running) running = run().finally(() => { running = null })
    else later(SOON_MS)
    return running
  }

  const changed = () => later(SOON_MS)
  function back() {
    tries = 0
    everything = true
    void ask()
  }
  const seen = () => {
    if (document.visibilityState === 'visible' && (tries > 0 || Date.now() - asked > AWAY_MS)) back()
  }
  const changes = [CLOUD_SYNC_DIRTY_EVENT, SITE_COURSES_EVENT]
  if (serverUrl()) {
    for (const name of changes) window.addEventListener(name, changed)
    window.addEventListener('online', back)
    document.addEventListener('visibilitychange', seen)
  }
  setAccountAnswer({ uid, state: serverUrl() ? 'coming' : 'here', ask: back })

  function stop() {
    disposed = true
    window.clearTimeout(timer)
    for (const name of changes) window.removeEventListener(name, changed)
    window.removeEventListener('online', back)
    document.removeEventListener('visibilitychange', seen)
    resetCloudSyncState()
    setAccountAnswer(null)
  }

  return {
    now: ask,
    async clear(forgetHere) {
      // Nothing may be sent again behind the deletion.
      clearing = true
      window.clearTimeout(timer)
      const release = await holdCourseSaves()
      try {
        await running
        const reply = serverUrl() ? await callAction('delete_account', {}) : null
        if (reply && !reply.ok) throw new Error(reply.say)
        await removeClerkCopy(user())
        try {
          localStorage.removeItem(CONFIRMED_KEY)
        } catch {
          // Site data is blocked.
        }
        forgetHere()
        settled = ''
        setCloudSyncState({ status: 'idle', lastSyncedAt: null, lastError: null })
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error)
        logWarn('sync', 'sync.failed', 'What your account holds could not be deleted, so nothing here was either. Try again when online.', { reason })
        setCloudSyncState({ status: 'error', lastError: reason })
        throw error
      } finally {
        clearing = false
        release()
      }
    },
    stop,
  }
}
