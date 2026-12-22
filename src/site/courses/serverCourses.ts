// Courses a signed-in person made live on Syntax's course server, so they are on every device they
// sign in on and an AI can later reach them. This device keeps a copy, so the Library works offline
// and for people with no account. Nothing here blocks the screen: a save that fails is retried at the
// next sign-in, and every failure is logged.
import { sessionGeneration } from '../core/auth/sessionToken'
import { logInfo, logWarn } from '../core/log'
import { callAction, serverUrl, type ServerReply } from '../core/server'
import {
  findInstalledCourseById,
  findInstalledCourseByServerId,
  readInstalledCourseIds,
  readInstalledCourseRecords,
  upsertInstalledCourse,
} from './courseSelectors'
import { acknowledgeSave, forgetCourseCopy, readLeftLibrary, rememberMaker } from './deviceStore'
import type { SiteExtensionRecord } from './types'

/** No server in this build, or nobody signed in: there is nothing to do and nothing to say. */
const quiet = (reply: ServerReply<unknown>) => !reply.ok && (reply.why === 'not-set-up' || reply.why === 'signed-out')

function needsSave(record: SiteExtensionRecord) {
  return record.kind === 'course' && !record.isSample && record.doc && (!record.serverId || record.pendingSave)
}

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

async function resolveConflict(record: SiteExtensionRecord): Promise<string | null> {
  const { serverId, doc } = record
  if (!serverId || !doc) return null
  const [latest, { checkSiteCourse }] = await Promise.all([callAction('read_course', { courseId: serverId }), import('./checkSiteCourse')])
  if (!latest.ok) return null
  const checked = checkSiteCourse(latest.value.course)
  if (!checked.ok) return null

  const existingIds = readInstalledCourseIds()
  const copyId = copyIdFor(doc.id, existingIds)
  const copyName = `${doc.name} (Your Copy)`.slice(0, 80)
  const copyDoc = { ...doc, id: copyId, name: copyName }

  // Replace the original with the newer server version first so pendingSave clears.
  upsertInstalledCourse({
    id: record.id, name: checked.course.name, doc: checked.course,
    source: 'device', serverId, serverVersion: latest.value.version, maker: latest.value.maker ?? null,
  })
  const installedCopy = upsertInstalledCourse({ id: copyId, name: copyName, doc: copyDoc, source: 'device' })
  if (installedCopy.ok) {
    const created = await callAction('create_course', { course: copyDoc, requestId: creationId(installedCopy.record) })
    if (created.ok) acknowledgeSave(installedCopy.record, created.value.id, created.value.version)
  }
  logWarn('courses', 'courses.server_conflict_copied', 'This course was changed somewhere else. Your version is kept as a copy.', { id: record.id, copyId })
  return serverId
}

/** The same course sent again, by a second tab or after an answer that never came, is made once. */
function creationId(record: SiteExtensionRecord): string {
  const text = JSON.stringify(record.doc)
  let hash = 2166136261
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619)
  return `site-${record.installedAt.toString(36)}-${(hash >>> 0).toString(36)}`.replace(/[^\w-]/g, '-').slice(0, 64)
}

async function save(record: SiteExtensionRecord): Promise<string | null> {
  const { serverId, doc } = record
  if (!needsSave(record) || !doc) return serverId ?? null
  const result = serverId
    ? await callAction('edit_course', {
        courseId: serverId,
        baseVersion: record.serverVersion,
        ops: [{ op: 'course.replace', args: { course: doc } }],
        summary: 'Made again in Syntax Create',
      })
    : await callAction('create_course', { course: doc, requestId: creationId(record) })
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

// Re-read after the preceding save so a second press sees the id assigned by the first.
const writing = new Map<string, Promise<string | null>>()
export function saveCourseOnServer(record: SiteExtensionRecord): Promise<string | null> {
  const generation = sessionGeneration()
  const key = generation + ':' + record.id
  const next = (writing.get(key) ?? Promise.resolve()).then(() => {
    if (generation !== sessionGeneration()) return null
    const current = findInstalledCourseById(record.id)
    return current ? save(current) : null
  }).finally(() => {
    if (writing.get(key) === next) writing.delete(key)
  })
  writing.set(key, next)
  return next
}

async function sync(generation: number) {
  for (const record of readInstalledCourseRecords()) {
    if (generation !== sessionGeneration()) return
    if (needsSave(record)) await saveCourseOnServer(record)
  }
  if (generation !== sessionGeneration()) return
  const listed = await callAction('list_courses', {})
  if (quiet(listed)) return
  if (!listed.ok || !Array.isArray(listed.value.courses)) {
    logWarn('courses', 'courses.server_list_failed', 'Your courses could not be loaded. Try signing in again.', { status: listed.ok ? 200 : listed.status })
    return
  }
  // The account's list is the whole truth: a copy of a server course it no longer has leaves this
  // device's Library, unless it holds an unsaved change of the person's own.
  const onAccount = new Set(listed.value.courses.map(item => item?.id))
  for (const record of readInstalledCourseRecords()) {
    if (!record.serverId || onAccount.has(record.serverId) || record.pendingSave) continue
    if (generation !== sessionGeneration()) return
    if (forgetCourseCopy(record.id)) {
      logInfo('courses', 'courses.server_course_gone', 'A course is no longer on your account, so it left your Library.', { id: record.id, serverId: record.serverId })
    }
  }
  for (const item of listed.value.courses) {
    if (generation !== sessionGeneration()) return
    if (typeof item?.id !== 'string' || !item.id) continue
    rememberMaker(item.id, item.maker ?? null)
    const known = findInstalledCourseByServerId(item.id)
    if (known && (known.pendingSave || !Number.isSafeInteger(item.version) || item.version <= (known.serverVersion ?? 0))) continue
    const [read, { checkSiteCourse }] = await Promise.all([callAction('read_course', { courseId: item.id }), import('./checkSiteCourse')])
    if (!read.ok || generation !== sessionGeneration()) continue
    const checked = checkSiteCourse(read.value.course)
    if (!checked.ok) {
      logWarn('courses', 'courses.server_course_refused', 'This course could not be opened. Try updating Syntax.', { serverId: item.id })
      continue
    }
    const doc = checked.course
    const existing = findInstalledCourseById(doc.id)
    if (readLeftLibrary().has(doc.id) || existing?.pendingSave || (existing && existing.serverId !== item.id)) continue
    const version = read.value.version
    if (existing && (!Number.isSafeInteger(version) || version <= (existing.serverVersion ?? 0))) continue
    upsertInstalledCourse({ id: doc.id, name: doc.name, doc, source: 'device', serverId: item.id, serverVersion: version, maker: item.maker ?? null })
  }
}

let active: { generation: number; task: Promise<void> } | undefined
export function syncCoursesWithServer(): Promise<void> {
  const generation = sessionGeneration()
  if (!serverUrl()) return Promise.resolve()
  if (active?.generation === generation) return active.task
  const task = sync(generation).finally(() => {
    if (active?.task === task) active = undefined
  })
  active = { generation, task }
  return task
}
