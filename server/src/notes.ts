// Notes on a course that are not changes: the person allowing their AI to publish, the AI publishing on
// that permission, unpublishing. Changes stay in course_changes.
import { randomUUID } from 'node:crypto'
import { and, asc, desc, eq, inArray } from 'drizzle-orm'
import type { Db } from './db/index.ts'
import { courseNotes, runs } from './db/schema.ts'
import type { Actor } from './events.ts'
import { log } from './log.ts'

/** asked, publish_asked and publish_closed are no longer written (2026-12-21), but older courses hold them. */
export type NoteKind = 'asked' | 'publish_allowed' | 'published_by_ai' | 'unpublished' | 'publish_asked' | 'publish_closed'

const TEXT_MAX = 500

export async function addNote(db: Db, courseId: string, kind: NoteKind, actor: Actor, version: number, text?: string | null) {
  await db.insert(courseNotes).values({
    id: randomUUID(), courseId, kind, actorKind: actor.kind, actorId: actor.id,
    connectionId: actor.connectionId ?? null, runId: actor.runId ?? null, version,
    text: text ? text.slice(0, TEXT_MAX) : null, createdAt: Date.now(),
  })
  log('info', 'course.noted', { courseId, kind, version, runId: actor.runId })
}

/** The newest note of these kinds on a course, or null. */
export async function lastNote(db: Db, courseId: string, kinds: NoteKind[], runId?: string) {
  const [row] = await db.select().from(courseNotes)
    .where(and(eq(courseNotes.courseId, courseId), inArray(courseNotes.kind, kinds), runId ? eq(courseNotes.runId, runId) : undefined))
    .orderBy(desc(courseNotes.createdAt)).limit(1)
  return row ?? null
}

/** For Create's list and the AI's: the newest run on each course, as its state and AI's name. */
export async function lastRunByCourse(db: Db, courseIds: string[]) {
  if (!courseIds.length) return new Map<string, { state: 'working' | 'finished' | 'stopped'; aiName: string | null }>()
  const rows = await db.selectDistinctOn([runs.courseId], { courseId: runs.courseId, status: runs.status, aiName: runs.aiName })
    .from(runs).where(inArray(runs.courseId, courseIds)).orderBy(asc(runs.courseId), desc(runs.startedAt))
  const state = (s: string) => (s === 'working' || s === 'running' ? 'working' : s === 'stopped' ? 'stopped' : 'finished') as 'working' | 'finished' | 'stopped'
  return new Map(rows.map(r => [r.courseId!, { state: state(r.status), aiName: r.aiName }]))
}
