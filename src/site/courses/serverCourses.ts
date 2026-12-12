// Courses a signed-in person made live on Syntax's course server, so they are on every device they
// sign in on and an AI can later reach them. This device keeps a copy, so the Library works offline
// and for people with no account. Nothing here blocks the screen: a save that fails is retried at the
// next sign-in, and every failure is logged.
import { checkCourse } from '@syntax-platform/course'
import { getSessionToken, sessionGeneration } from '../core/auth/sessionToken'
import { logInfo, logWarn } from '../core/log'
import { siteCourseKinds } from '../course/kinds'
import { acknowledgeSave, installSiteExtension, readInstalledExtensions, readLeftLibrary } from './deviceStore'
import type { SiteExtensionRecord } from './types'

const TIMEOUT_MS = 10_000

/** The course server's address for this build, or null when this build has none. */
export function courseServerUrl(): string | null {
  const raw = (import.meta.env.VITE_SYNTAX_SERVER_URL as string | undefined)?.trim()
  return raw ? raw.replace(/\/+$/, '') : null
}

type Reply = { ok: true; status: number; body: any } | { ok: false; status: number; error: string }

async function call(method: string, path: string, body?: unknown): Promise<Reply | null> {
  const base = courseServerUrl()
  if (!base) return null
  const generation = sessionGeneration()
  const token = await getSessionToken()
  if (!token || generation !== sessionGeneration()) return null
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      signal: controller.signal,
    })
    const parsed = await res.json().catch(() => ({}))
    if (generation !== sessionGeneration()) return null
    if (!res.ok) return { ok: false, status: res.status, error: typeof parsed?.error === 'string' ? parsed.error : `status ${res.status}` }
    return { ok: true, status: res.status, body: parsed }
  } catch (error) {
    return { ok: false, status: 0, error: controller.signal.aborted ? 'the server did not answer in time' : String(error) }
  } finally {
    clearTimeout(timer)
  }
}

function needsSave(record: SiteExtensionRecord) {
  return record.kind === 'course' && !record.isSample && record.doc && (!record.serverId || record.pendingSave)
}

async function save(record: SiteExtensionRecord): Promise<string | null> {
  const { serverId, doc } = record
  if (!needsSave(record)) return serverId ?? null
  const result = serverId
    ? await call('POST', `/api/courses/${encodeURIComponent(serverId)}/ops`, {
        baseVersion: record.serverVersion,
        ops: [{ op: 'course.replace', args: { course: doc } }],
        summary: 'Made again in Syntax Create',
      })
    : await call('POST', '/api/courses', { course: doc })
  if (!result) return null
  const id = serverId ?? (result.ok && result.body?.id)
  if (result.ok && typeof id === 'string' && id && Number.isSafeInteger(result.body?.version) &&
    acknowledgeSave(record, id, result.body.version)) {
    logInfo('courses', 'courses.server_saved', 'Saved the course to your account.', { id: record.id })
    return id
  }
  logWarn('courses', 'courses.server_save_failed', result.status === 409
    ? 'This course changed elsewhere. Keep your copy and check the other version before editing again.'
    : 'Your course is on this device. Sign in again to retry.', { id: record.id, status: result.status })
  return null
}

// Re-read after the preceding save so a second press sees the id assigned by the first.
const writing = new Map<string, Promise<string | null>>()
export function saveCourseOnServer(record: SiteExtensionRecord): Promise<string | null> {
  const generation = sessionGeneration()
  const key = generation + ':' + record.id
  const next = (writing.get(key) ?? Promise.resolve()).then(() => {
    if (generation !== sessionGeneration()) return null
    const current = readInstalledExtensions().find(item => item.id === record.id)
    return current ? save(current) : null
  }).finally(() => {
    if (writing.get(key) === next) writing.delete(key)
  })
  writing.set(key, next)
  return next
}

async function sync(generation: number) {
  for (const record of readInstalledExtensions()) {
    if (generation !== sessionGeneration()) return
    if (needsSave(record)) await saveCourseOnServer(record)
  }
  if (generation !== sessionGeneration()) return
  const listed = await call('GET', '/api/courses')
  if (!listed) return
  if (!listed.ok || !Array.isArray(listed.body?.courses)) {
    logWarn('courses', 'courses.server_list_failed', 'Your courses could not be loaded. Try signing in again.', { status: listed.status })
    return
  }
  for (const item of listed.body.courses) {
    if (generation !== sessionGeneration()) return
    if (typeof item?.id !== 'string' || !item.id) continue
    const known = readInstalledExtensions().find(record => record.serverId === item.id)
    if (known && (known.pendingSave || !Number.isSafeInteger(item.version) || item.version <= (known.serverVersion ?? 0))) continue
    const read = await call('GET', `/api/courses/${encodeURIComponent(item.id)}`)
    if (!read?.ok || generation !== sessionGeneration()) continue
    const checked = checkCourse(read.body?.course, siteCourseKinds)
    if (!checked.ok) {
      logWarn('courses', 'courses.server_course_refused', 'This course could not be opened. Try updating Syntax.', { serverId: item.id })
      continue
    }
    const doc = checked.course
    const existing = readInstalledExtensions().find(record => record.id === doc.id)
    if (readLeftLibrary().has(doc.id) || existing?.pendingSave || (existing && existing.serverId !== item.id)) continue
    const version = read.body?.version
    if (existing && (!Number.isSafeInteger(version) || version <= (existing.serverVersion ?? 0))) continue
    installSiteExtension({ id: doc.id, kind: 'course', name: doc.name, doc, source: 'device', serverId: item.id, serverVersion: version })
  }
}

let active: { generation: number; task: Promise<void> } | undefined
export function syncCoursesWithServer(): Promise<void> {
  const generation = sessionGeneration()
  if (!courseServerUrl()) return Promise.resolve()
  if (active?.generation === generation) return active.task
  const task = sync(generation).finally(() => {
    if (active?.task === task) active = undefined
  })
  active = { generation, task }
  return task
}
