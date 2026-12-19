// The shapes the course server answers the AI screens with: the actions' own (packages/course/src/actions.ts),
// and the runs and the live room's messages, which are the website's alone (server/src/app.ts, server/src/live.ts).
import type { ActionAnswer } from '@syntax-platform/course/actions'
import { serverUrl } from '../core/server'

export type WireCourse = ActionAnswer<'list_courses'>['courses'][number]
export type WireChange = ActionAnswer<'edit_course'>['change']
export type WireOutline = ActionAnswer<'read_outline'>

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

export interface WirePerson {
  clientId: string
  userId: string
}

export type RoomMessage =
  | { type: 'ready'; clientId: string; version: number; people: WirePerson[] }
  | ({ type: 'change' } & WireChange)
  | { type: 'people'; joined?: WirePerson; moved?: WirePerson; left?: string }
  | { type: 'published' | 'role' | 'error' }

export function liveRoomUrl(): string | null {
  const base = serverUrl()
  return base ? `${base.replace(/^http/, 'ws')}/api/live` : null
}
