// The shapes the course server answers the AI screens with: the actions' own (packages/course/src/actions.ts),
// and the runs and the live room's messages, which are the website's alone (server/src/app.ts, server/src/live.ts).
import type { ActionAnswer, JobState } from '@syntax-platform/course/actions'
import { serverUrl } from '../core/server'

export type WireCourse = ActionAnswer<'list_courses'>['courses'][number]
export type WireChange = ActionAnswer<'edit_course'>['change']
export type WireOutline = ActionAnswer<'read_outline'>

export interface WireRun {
  id: string
  actorId: string
  actorKind?: string
  connectionId?: string | null
  aiName: string | null
  job: string | null
  status: JobState | string
  summary: string | null
  courseId?: string | null
  lessonId?: string | null
  pageId?: string | null
  startedAt: number
  updatedAt?: number
  endedAt: number | null
}

export interface WirePerson {
  clientId: string
  userId: string
}

export type RoomMessage =
  | { type: 'ready'; clientId: string; version: number; people: WirePerson[]; runs?: WireRun[] }
  | ({ type: 'change' } & WireChange)
  | { type: 'people'; joined?: WirePerson; moved?: WirePerson; left?: string }
  | { type: 'run'; run: WireRun }
  | { type: 'published' | 'unpublished' | 'role' | 'error' }

export type AccountRoomMessage =
  | { type: 'ready'; clientId: string; runs: WireRun[] }
  | { type: 'run'; run: WireRun }
  | { type: 'course'; courseId: string; version: number; kind: string; status: 'draft' | 'published'; lastAi: string | null }
  | { type: 'connection_revoked'; connectionId: string }
  /** An AI opened or closed its session with Syntax (GET /api/connections has the same `connected`). */
  | { type: 'connection'; connectionId: string; connected: boolean; connectedSince: number | null; lastCallAt?: number | null }
  | { type: 'error' }

export function liveRoomUrl(): string | null {
  const base = serverUrl()
  return base ? `${base.replace(/^http/, 'ws')}/api/live` : null
}
