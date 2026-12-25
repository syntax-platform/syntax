// Shared server types, the per-course write queue, and the post-commit event bus.
import { EventEmitter } from 'node:events'
import type { OpCall, Problem } from '@syntax-platform/course'
import type { CourseStatus, ErrorCode, JobState } from '@syntax-platform/course/actions'
import type { McpChannel } from './db/schema.ts'

export interface Actor {
  kind: 'person' | 'ai' | 'cli'
  id: string
  connectionId?: string
  aiName?: string
  runId?: string
  /** The release of the MCP an AI works through. */
  tools?: McpChannel
}

export interface Change {
  version: number
  kind: 'create' | 'edit' | 'undo' | 'redo' | 'remove'
  /** For undo and redo: the version this change reversed. */
  undoes: number | null
  actor: Actor
  summary: string | null
  ops: OpCall[]
  createdAt: number
}

export type Fail = {
  ok: false
  status: 400 | 401 | 403 | 404 | 409 | 422 | 429
  /** Left out, it follows from the status (codeOf). */
  code?: ErrorCode
  error: string
  problems?: Problem[]
  resetAt?: number
  next?: string
  courseId?: string
  lessonId?: string
  prerequisite?: { id: string; name: string; number: number }
}

export type Done<T> = ({ ok: true } & T) | Fail
export const fail = (status: Fail['status'], error: string, code?: ErrorCode): Fail => ({ ok: false, status, error, ...(code ? { code } : {}) })

export type RunStatus = JobState

export interface RunSummary {
  id: string
  actorId: string
  actorKind: 'person' | 'ai' | 'cli'
  connectionId: string | null
  aiName: string | null
  job: string | null
  status: RunStatus
  summary: string | null
  courseId: string | null
  lessonId: string | null
  pageId: string | null
  startedAt: number
  updatedAt: number
  endedAt: number | null
}

export interface CourseEvent {
  userId: string
  courseId: string
  version: number
  kind: string
  status: CourseStatus
  lastAi: string | null
}

/** Changes and access updates, sent after they commit. The live rooms listen here. */
export const events = new EventEmitter<{
  change: [courseId: string, change: Change]
  access: [courseId: string]
  published: [courseId: string, version: number, number: number]
  unpublished: [courseId: string]
  run: [run: RunSummary]
  course: [update: CourseEvent]
  connection_revoked: [connectionId: string, userId: string]
  presence: [update: { userId: string; connectionId: string; connected: boolean; connectedSince: number | null; lastCallAt: number | null }]
}>()

/** One change at a time per key (a course, or a learner's progress), in the order they arrived. The SQL version check still
 *  keeps two server processes from losing each other's work: the loser gets a 409. */
const queues = new Map<string, Promise<unknown>>()
export function serialize<T>(key: string, work: () => Promise<T>): Promise<T> {
  const next = (queues.get(key) ?? Promise.resolve()).then(work, work)
  const settled = next.catch(() => undefined)
  queues.set(key, settled)
  void settled.then(() => queues.get(key) === settled && queues.delete(key))
  return next
}
