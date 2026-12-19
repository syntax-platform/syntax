// Calls to Syntax's course server for the AI screens, and the shapes it answers with
// (server/src/app.ts, server/src/live.ts).
import type { OpCall } from '@syntax-platform/course'
import { getSessionToken, sessionGeneration } from '../core/auth/sessionToken'
import { courseServerUrl } from '../courses/serverCourses'
import type { Result } from './types'

const TIMEOUT_MS = 10_000

export interface WireCourse {
  id: string
  name: string
  version: number
  updatedAt: number
}

export interface WireChange {
  version: number
  kind: 'create' | 'edit' | 'undo' | 'redo' | 'remove'
  undoes: number | null
  actor: { kind: 'person' | 'ai' | 'cli'; id: string; runId?: string }
  summary: string | null
  ops: OpCall[]
  createdAt: number
}

export interface WireRun {
  id: string
  actorId: string
  aiName: string | null
  job: string | null
  status: string
  summary: string | null
  startedAt: number
  endedAt: number | null
}

export interface WireOutline {
  name: string
  lessons: { id: string; name: string; pages: { id: string }[] }[]
}

export interface WirePerson {
  clientId: string
  userId: string
}

export type RoomMessage =
  | { type: 'ready'; clientId: string; version: number; people: WirePerson[] }
  | ({ type: 'change' } & WireChange)
  | { type: 'people'; joined?: WirePerson; moved?: WirePerson; left?: string }
  | { type: 'published' | 'role' | 'error' }

/** One call as the signed-in person. A refusal carries the server's own sentence. */
export async function callServer<T>(method: string, path: string): Promise<Result<T>> {
  const base = courseServerUrl()
  if (!base) return { ok: false, why: 'not-set-up', say: 'This copy of Syntax has no course server yet.' }
  if (navigator.onLine === false) return { ok: false, why: 'offline', say: "You're offline. Reconnect, then try again." }
  const generation = sessionGeneration()
  const token = await getSessionToken()
  if (!token || generation !== sessionGeneration()) return { ok: false, why: 'signed-out', say: 'Sign in, then try again.' }
  try {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    const body = await response.json().catch(() => null)
    // An answer for someone who has since signed out is nobody's.
    if (generation !== sessionGeneration()) return { ok: false, why: 'signed-out', say: 'Sign in, then try again.' }
    if (response.ok && body) return { ok: true, value: body as T }
    if (response.status === 401) return { ok: false, why: 'signed-out', say: 'Your sign-in ran out. Sign in again.' }
    const say = typeof body?.error === 'string' ? body.error : 'Syntax could not answer. Try again.'
    return { ok: false, why: 'failed', say }
  } catch {
    return { ok: false, why: 'failed', say: 'Syntax did not answer. Check your connection, then try again.' }
  }
}

export function liveRoomUrl(): string | null {
  const base = courseServerUrl()
  return base ? `${base.replace(/^http/, 'ws')}/api/live` : null
}
