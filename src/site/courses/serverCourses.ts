// Courses a signed-in person made live on Syntax's course server, so they are on every device they
// sign in on and an AI can later reach them. This device keeps a copy, so the Library works offline
// and for people with no account. Nothing here blocks the screen: a save that fails is retried at the
// next sign-in, and every failure is logged.
import { checkCourse, type CourseDoc } from '@syntax-platform/course'
import { getSessionToken } from '../core/auth/sessionToken'
import { logInfo, logWarn } from '../core/log'
import { siteCourseKinds } from '../course/kinds'
import { installSiteExtension, readInstalledExtensions, setSiteExtensionServerId } from './deviceStore'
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
  const token = await getSessionToken()
  if (!token) return null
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
    if (!res.ok) return { ok: false, status: res.status, error: typeof parsed?.error === 'string' ? parsed.error : `status ${res.status}` }
    return { ok: true, status: res.status, body: parsed }
  } catch (error) {
    return { ok: false, status: 0, error: controller.signal.aborted ? 'the server did not answer in time' : String(error) }
  } finally {
    clearTimeout(timer)
  }
}

/** A course this person made on this device, as opposed to one of Syntax's own. */
function isMadeHere(record: SiteExtensionRecord): boolean {
  return record.kind === 'course' && !record.isSample && Boolean(record.doc)
}

/**
 * Saves one made course on the server: the first time as a new course, after that as a replacement
 * of the server's copy. Returns the server's id for it, or null when it was not saved (no server in
 * this build, nobody signed in, or a failure that is logged and retried at the next sign-in).
 */
export async function saveCourseOnServer(record: SiteExtensionRecord): Promise<string | null> {
  if (!isMadeHere(record) || !record.doc) return null
  const doc = record.doc
  if (record.serverId) {
    const replaced = await call('POST', `/api/courses/${encodeURIComponent(record.serverId)}/ops`, {
      ops: [{ op: 'course.replace', args: { course: doc } }],
      summary: 'Made again in Syntax Create',
    })
    if (!replaced) return null
    if (replaced.ok) {
      logInfo('courses', 'courses.server_updated', `Saved ${doc.name} to your account.`, { id: doc.id, serverId: record.serverId })
      return record.serverId
    }
    if (replaced.status !== 404) {
      logWarn('courses', 'courses.server_save_failed', `${doc.name} is saved on this device. It will be saved to your account next time you sign in.`, {
        id: doc.id,
        status: replaced.status,
        error: replaced.error,
      })
      return null
    }
    // The server no longer has it: make it again below.
  }
  const made = await call('POST', '/api/courses', { course: doc })
  if (!made) return null
  if (!made.ok || typeof made.body?.id !== 'string') {
    logWarn('courses', 'courses.server_save_failed', `${doc.name} is saved on this device. It will be saved to your account next time you sign in.`, {
      id: doc.id,
      status: made.status,
      error: made.ok ? 'no id came back' : made.error,
    })
    return null
  }
  setSiteExtensionServerId(record.id, made.body.id)
  logInfo('courses', 'courses.server_saved', `Saved ${doc.name} to your account.`, { id: doc.id, serverId: made.body.id })
  return made.body.id as string
}

let syncing: Promise<void> | null = null

/**
 * After sign-in: saves made courses the server does not have yet, then brings onto this device the
 * courses the server has that this device does not. One run at a time.
 */
export function syncCoursesWithServer(): Promise<void> {
  if (!courseServerUrl()) return Promise.resolve()
  if (syncing) return syncing
  syncing = (async () => {
    for (const record of readInstalledExtensions()) {
      if (isMadeHere(record) && !record.serverId) await saveCourseOnServer(record)
    }
    const listed = await call('GET', '/api/courses')
    if (!listed) return
    if (!listed.ok) {
      logWarn('courses', 'courses.server_list_failed', 'Your courses from your account could not be loaded. The ones on this device still work.', {
        status: listed.status,
        error: listed.error,
      })
      return
    }
    const known = new Set(readInstalledExtensions().map(record => record.serverId).filter(Boolean))
    let brought = 0
    for (const item of (listed.body?.courses ?? []) as { id: string; role?: string }[]) {
      if (typeof item?.id !== 'string' || known.has(item.id)) continue
      const read = await call('GET', `/api/courses/${encodeURIComponent(item.id)}`)
      if (!read?.ok) continue
      const checked = checkCourse(read.body?.course, siteCourseKinds)
      if (!checked.ok) {
        logWarn('courses', 'courses.server_course_refused', 'A course in your account could not be opened by this version of Syntax.', {
          serverId: item.id,
          problem: `${checked.problems[0]!.at}: ${checked.problems[0]!.message}`,
        })
        continue
      }
      const doc: CourseDoc = checked.course
      const saved = installSiteExtension({ id: doc.id, kind: 'course', name: doc.name, doc, source: 'device', serverId: item.id })
      if (saved.ok) brought += 1
    }
    if (brought > 0) logInfo('courses', 'courses.server_brought', `Brought ${brought} of your courses onto this device.`, { count: brought })
  })().finally(() => {
    syncing = null
  })
  return syncing
}
