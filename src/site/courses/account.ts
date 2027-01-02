// What the account holds. It is the truth for what is in a signed-in person's Library, and this device keeps a copy.
// Syntax's own courses are ids listed on the account (the second half of this file).
//
// Courses a signed-in person made live on Syntax's course server, so they are on every device they
// sign in on and an AI can later reach them. This device keeps a copy, so the Library works offline
// and for people with no account. Nothing here blocks the screen: a save that fails is retried at the
// next sign-in, and every failure is logged.
import { besideCourse } from '@syntax-platform/course'
import { sessionGeneration } from '../core/auth/sessionToken'
import { logInfo, logWarn } from '../core/log'
import { callAction, serverUrl, type ServerReply } from '../core/server'
import { installOfficialCourseById } from './installCourse'
import { syntaxCourse } from './realCourses'
import {
  acknowledgeSave,
  findSavedCourse,
  findSavedCourseByServerId,
  forgetCourseCopy,
  readLeftLibrary,
  readSavedCourses,
  rememberMaker,
  saveCourse,
  savedCourseIds,
} from './saved'
import type { SavedCourse } from './types'

/** No server in this build, or nobody signed in: there is nothing to do and nothing to say. */
const quiet = (reply: ServerReply<unknown>) => !reply.ok && (reply.why === 'not-set-up' || reply.why === 'signed-out')

function needsSave(record: SavedCourse) {
  return !record.isSample && record.source !== 'checkout' && record.doc && (!record.serverId || record.pendingSave)
}

/** Whether a course made here is not on the account yet. */
export const hasUnsavedCourses = (): boolean => readSavedCourses().some(needsSave)

function copyIdFor(base: string, existingIds: ReadonlySet<string>): string {
  const clean = base.replace(/-copy(-\d+)?$/, '')
  let n = 1
  for (;;) {
    const suffix = n === 1 ? '-copy' : `-copy-${n}`
    const candidate = `${clean.slice(0, 64 - suffix.length)}${suffix}`
    if (!existingIds.has(candidate)) return candidate
    n++
  }
}

async function resolveConflict(record: SavedCourse): Promise<string | null> {
  const { serverId, doc } = record
  if (!serverId || !doc) return null
  const [latest, { checkSiteCourse }] = await Promise.all([callAction('read_course', { courseId: serverId, knows: 'level' }), import('./checkSiteCourse')])
  if (!latest.ok) return null
  const checked = checkSiteCourse(latest.value.course, latest.value.level)
  if (!checked.ok) return null

  const existingIds = savedCourseIds()
  const copyId = copyIdFor(doc.id, existingIds)
  const copyName = `${doc.name} (Your Copy)`.slice(0, 80)
  const copyDoc = { ...doc, id: copyId, name: copyName }

  // Replace the original with the newer server version first so pendingSave clears.
  saveCourse({
    id: record.id, name: checked.course.name, doc: checked.course,
    source: 'device', serverId, serverVersion: latest.value.version, maker: latest.value.maker ?? null,
  })
  const installedCopy = saveCourse({ id: copyId, name: copyName, doc: copyDoc, source: 'device', addedAt: record.installedAt })
  if (installedCopy.ok) {
    const created = await callAction('create_course', { ...besideCourse(copyDoc), requestId: creationId(installedCopy.record) })
    if (created.ok) acknowledgeSave(installedCopy.record, created.value.id, created.value.version)
  }
  logWarn('courses', 'courses.server_conflict_copied', 'This course was changed somewhere else. Your version is kept as a copy.', { id: record.id, copyId })
  return serverId
}

/** The same course sent again, by a second tab or after an answer that never came, is made once. */
function creationId(record: SavedCourse): string {
  const text = JSON.stringify(record.doc)
  let hash = 2166136261
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619)
  return `site-${record.installedAt.toString(36)}-${(hash >>> 0).toString(36)}`.replace(/[^\w-]/g, '-').slice(0, 64)
}

async function save(record: SavedCourse): Promise<string | null> {
  const { serverId, doc } = record
  if (!needsSave(record) || !doc) return serverId ?? null
  const result = serverId
    ? await callAction('edit_course', {
        courseId: serverId,
        baseVersion: record.serverVersion,
        ops: [{ op: 'course.replace', args: { course: besideCourse(doc).course } }],
        summary: 'Made again in Syntax Create',
      })
    : await callAction('create_course', { ...besideCourse(doc), requestId: creationId(record) })
  if (quiet(result)) return null
  const id = serverId ?? (result.ok && 'id' in result.value ? result.value.id : undefined)
  if (result.ok && typeof id === 'string' && id && Number.isSafeInteger(result.value.version) &&
    acknowledgeSave(record, id, result.value.version)) {
    logInfo('courses', 'courses.server_saved', 'Saved the course to your account.', { id: record.id })
    return id
  }
  if (!result.ok && result.status === 409 && serverId) {
    return resolveConflict(record)
  }
  logWarn('courses', 'courses.server_save_failed', 'Your course is on this device. Sign in again to retry.', { id: record.id, status: result.ok ? 200 : result.status })
  return null
}

/** While the account is being deleted nothing may be saved to it: one course sent late would make the account again. */
let held = false

/** Stops saving courses and waits for what is on its way. Returns the way to start again. */
export async function holdCourseSaves(): Promise<() => void> {
  held = true
  await Promise.allSettled([active?.task, ...writing.values()])
  return () => { held = false }
}

// Re-read after the preceding save so a second press sees the id assigned by the first.
const writing = new Map<string, Promise<string | null>>()
export function saveCourseOnServer(record: SavedCourse): Promise<string | null> {
  const generation = sessionGeneration()
  const key = generation + ':' + record.id
  const next = (writing.get(key) ?? Promise.resolve()).then(() => {
    if (held || generation !== sessionGeneration()) return null
    const current = findSavedCourse(record.id)
    return current ? save(current) : null
  }).finally(() => {
    if (writing.get(key) === next) writing.delete(key)
  })
  writing.set(key, next)
  return next
}

/** Whether the server could be asked, and there was nobody to stop for. */
async function sync(generation: number): Promise<boolean> {
  const stopped = () => held || generation !== sessionGeneration()
  for (const record of readSavedCourses()) {
    if (stopped()) return true
    if (needsSave(record)) await saveCourseOnServer(record)
  }
  if (stopped()) return true
  // Only a course saved before the list was asked for can be missing from it: one saved meanwhile is not on it yet.
  const savedBefore = new Set(readSavedCourses().map(record => record.serverId))
  const listed = await callAction('list_courses', {})
  if (stopped() || quiet(listed)) return true
  if (!listed.ok || !Array.isArray(listed.value.courses)) {
    logWarn('courses', 'courses.server_list_failed', 'Your courses could not be loaded. Syntax tries again.', { status: listed.ok ? 200 : listed.status })
    return false
  }
  // The account's list is the whole truth: a copy of a server course it no longer has leaves this
  // device's Library, unless it holds an unsaved change of the person's own.
  const onAccount = new Set(listed.value.courses.map(item => item?.id))
  for (const record of readSavedCourses()) {
    if (!record.serverId || !savedBefore.has(record.serverId) || onAccount.has(record.serverId) || record.pendingSave) continue
    if (stopped()) return true
    if (forgetCourseCopy(record.id)) {
      logInfo('courses', 'courses.server_course_gone', 'A course is no longer on your account, so it left your Library.', { id: record.id, serverId: record.serverId })
    }
  }
  const changed = listed.value.courses.filter(item => {
    if (stopped() || typeof item?.id !== 'string' || !item.id) return false
    rememberMaker(item.id, item.maker ?? null)
    const known = findSavedCourseByServerId(item.id)
    return !known || !(known.pendingSave || !Number.isSafeInteger(item.version) || item.version <= (known.serverVersion ?? 0))
  })
  if (changed.length === 0) return true
  const { checkSiteCourse } = await import('./checkSiteCourse')
  await Promise.all(changed.map(async item => {
    const read = await callAction('read_course', { courseId: item.id, knows: 'level,chapters,order' })
    if (!read.ok || stopped()) return
    const checked = checkSiteCourse(read.value.course, read.value.level, read.value.chapters, read.value.order)
    if (!checked.ok) {
      logWarn('courses', 'courses.server_course_refused', 'This course could not be opened. Try updating Syntax.', { serverId: item.id })
      return
    }
    const doc = checked.course
    const existing = findSavedCourse(doc.id)
    if (readLeftLibrary().has(doc.id) || existing?.pendingSave || (existing && existing.serverId !== item.id)) return
    const version = read.value.version
    if (existing && (!Number.isSafeInteger(version) || version <= (existing.serverVersion ?? 0))) return
    saveCourse({ id: doc.id, name: doc.name, doc, source: 'device', serverId: item.id, serverVersion: version, maker: item.maker ?? null, addedAt: item.updatedAt })
  }))
  return true
}

let active: { generation: number; task: Promise<boolean> } | undefined
/** Saves the courses made here and takes the account's. False when the server did not answer. accountSync.ts says when. */
export function syncCoursesWithServer(): Promise<boolean> {
  const generation = sessionGeneration()
  if (held || !serverUrl()) return Promise.resolve(true)
  if (active?.generation === generation) return active.task
  const task = sync(generation).finally(() => {
    if (active?.task === task) active = undefined
  })
  active = { generation, task }
  return task
}

/** The ids of Syntax's own courses in this device's Library. */
export function officialLibraryIds(): string[] {
  return officialHere().map(record => record.id)
}

/**
 * The Library both sides should have, from the list they last agreed on, the account's and this device's: what either
 * side added or removed since is added or removed. A device that has never agreed on one takes the account's, or gives
 * its own when the account has none. A course from a newer Syntax than this one always stays on the account.
 */
export function mergeLibrary(agreed: readonly string[] | null, account: readonly string[], here: readonly string[]): string[] {
  if (!agreed) return [...new Set(account.length > 0 ? account : here)]
  const added = here.filter(id => !agreed.includes(id))
  const removed = agreed.filter(id => !here.includes(id) && syntaxCourse(id))
  return [...new Set([...account.filter(id => !removed.includes(id)), ...added])]
}

function officialHere() {
  const left = readLeftLibrary()
  return readSavedCourses().filter(record => record.isSample && !record.serverId && !left.has(record.id))
}

/**
 * Makes this device's Syntax courses match the account's list. Progress is never touched: a course
 * that leaves the Library keeps its progress for when it comes back. The account does not say when one
 * was added, so one that arrives is never called new.
 */
export function matchAccountLibrary(ids: readonly string[]): void {
  const wanted = new Set(ids)
  const here = officialHere()
  const added = ids.filter(id => !here.some(record => record.id === id) && syntaxCourse(id) && installOfficialCourseById(id, 0))
  const gone = here.filter(record => !wanted.has(record.id) && forgetCourseCopy(record.id)).map(record => record.id)
  if (added.length > 0 || gone.length > 0) {
    logInfo('courses', 'courses.library_matched', 'Your Library now matches your account.', { added, gone })
  }
}
