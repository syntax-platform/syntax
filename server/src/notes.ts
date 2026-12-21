// The session record of a course: notes (what was asked, the person allowing their AI to publish,
// unpublishing) and read_session, which reads notes, changes, releases and runs as one story.
// Nothing here is a second home for a change: changes stay in course_changes (blueprint mcp.md 1a).
import { randomUUID } from 'node:crypto'
import { and, asc, desc, eq, inArray, or, sql } from 'drizzle-orm'
import type { OpCall } from '@syntax-platform/course'
import type { Db } from './db/index.ts'
import { courseChanges, courseNotes, courses, releases, runs } from './db/schema.ts'
import { toMs } from './db/time.ts'
import type { Actor } from './events.ts'
import { log } from './log.ts'
import { mayPublish } from './releases.ts'
import { ensureUser } from './users.ts'

/** publish_asked and publish_closed are no longer written (2026-12-21), but older courses hold them. */
export type NoteKind = 'asked' | 'publish_allowed' | 'unpublished' | 'publish_asked' | 'publish_closed'

const TEXT_MAX = 500
const ENTRY_MAX = 300
const LIMIT_DEFAULT = 30
const LIMIT_MAX = 100

export async function addNote(db: Db, courseId: string, kind: NoteKind, actor: Actor, version: number, text?: string | null) {
  await ensureUser(db, actor.id)
  await db.insert(courseNotes).values({
    id: randomUUID(), courseId, kind, actorKind: actor.kind, actorId: actor.id,
    connectionId: actor.connectionId ?? null, runId: actor.runId ?? null, version,
    text: text ? text.slice(0, TEXT_MAX) : null, createdAt: new Date(),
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

/** Keeps what the person asked for, in the AI's words, when it differs from the run's last one. */
export async function noteAsked(db: Db, courseId: string, actor: Actor, version: number, asked: unknown) {
  if (typeof asked !== 'string' || !asked.trim() || !actor.runId) return
  const text = asked.trim()
  const last = await lastNote(db, courseId, ['asked'], actor.runId)
  if (last?.text === text.slice(0, TEXT_MAX)) return
  await addNote(db, courseId, 'asked', actor, version, text)
}

export interface SessionEntry {
  position: number
  at: number
  who: string
  kind: string
  text: string
  version: number | null
  run: string | null
}

const clip = (text: string) => (text.length > ENTRY_MAX ? `${text.slice(0, ENTRY_MAX - 1)}…` : text)

/** One short line for an edit: its name and where. */
function editLine(call: OpCall): string {
  const args = (call.args ?? {}) as Record<string, unknown>
  const where = [args.lessonId, args.pageId ?? (args.page as { id?: unknown } | undefined)?.id].filter(x => typeof x === 'string').join('/')
  if (call.op === 'batch' && Array.isArray(args.calls)) return `batch of ${args.calls.length}`
  return where ? `${call.op} ${where}` : call.op
}

/**
 * Everything that happened on a course in time order, numbered from 1, newest first: what was
 * asked, each change (its summary and a line per edit), runs starting and ending, permission to publish,
 * publishing and unpublishing. `before` is a position to read further back from.
 */
export async function readSession(db: Db, courseId: string, before?: number, limit?: number) {
  const [row] = await db.select({
    name: sql<string>`${courses.document} ->> 'name'`, listed: courses.listed, version: courses.version, publishedVersion: courses.publishedVersion,
  }).from(courses).where(eq(courses.id, courseId))
  if (!row) return null
  const aiOf = (name: string | null | undefined) => name ?? 'an AI app'
  const [notes, changes, published, courseRuns] = await Promise.all([
    db.select({ note: courseNotes, aiName: runs.aiName }).from(courseNotes)
      .leftJoin(runs, eq(runs.id, courseNotes.runId)).where(eq(courseNotes.courseId, courseId)),
    db.select({
      change: {
        version: courseChanges.version, kind: courseChanges.kind, undoes: courseChanges.undoes, actorKind: courseChanges.actorKind,
        runId: courseChanges.runId, summary: courseChanges.summary, ops: courseChanges.ops, createdAt: courseChanges.createdAt,
      },
      aiName: runs.aiName,
    }).from(courseChanges)
      .leftJoin(runs, eq(runs.id, courseChanges.runId)).where(eq(courseChanges.courseId, courseId)),
    db.select({ number: releases.number, version: releases.version, publishedAt: releases.publishedAt }).from(releases).where(and(eq(releases.docType, 'course'), eq(releases.docId, courseId))),
    db.select().from(runs).where(or(eq(runs.courseId, courseId),
      inArray(runs.id, db.selectDistinct({ id: courseChanges.runId }).from(courseChanges)
        .where(and(eq(courseChanges.courseId, courseId), sql`${courseChanges.runId} IS NOT NULL`))))),
  ])
  const who = (kind: string, aiName?: string | null) => (kind === 'ai' ? aiOf(aiName) : kind === 'cli' ? 'the command line' : 'the person')
  // Each entry sorts by when it happened, except that a request sits just before the change it came
  // with (written after it) and a run's start just before its first change.
  const all: (Omit<SessionEntry, 'position'> & { sortAt: number })[] = []
  const changedAt = new Map(changes.map(({ change }) => [change.version, toMs(change.createdAt)]))
  const firstOfRun = new Map<string, number>()
  for (const { change } of changes) {
    const at = toMs(change.createdAt)
    if (change.runId && !(firstOfRun.get(change.runId)! <= at)) firstOfRun.set(change.runId, at)
  }
  for (const { note, aiName } of notes) {
    const by = who(note.actorKind, aiName)
    const noteAt = toMs(note.createdAt)
    const text = note.kind === 'asked' ? `${by} says the person asked: ${note.text ?? ''}`
      : note.kind === 'publish_asked' ? `${by} asked the person to publish version ${note.version}.`
      : note.kind === 'publish_closed' ? `The person closed the Publish window without publishing.`
      : note.kind === 'publish_allowed' ? 'The person allowed their AI to publish it, from the card.'
      : 'The person unpublished the course.'
    const sortAt = note.kind === 'asked' ? (changedAt.get(note.version) ?? noteAt) - 0.5 : noteAt
    all.push({ at: noteAt, sortAt, who: by, kind: note.kind, text, version: note.version, run: note.runId })
  }
  for (const { change, aiName } of changes) {
    const changeAt = toMs(change.createdAt)
    const lines = change.ops.slice(0, 6).map(editLine)
    if (change.ops.length > 6) lines.push(`and ${change.ops.length - 6} more`)
    const head = change.kind === 'create' ? 'Made the course.' : change.kind === 'undo' ? `Undid version ${change.undoes}.`
      : change.kind === 'redo' ? `Redid version ${change.undoes}.` : change.summary ?? 'Changed the course.'
    const text = change.kind === 'edit' ? `${head} (${lines.join('; ')})` : head
    all.push({ at: changeAt, sortAt: changeAt, who: who(change.actorKind, aiName), kind: change.kind, text, version: change.version, run: change.runId })
  }
  for (const release of published) {
    const pubAt = toMs(release.publishedAt)
    all.push({ at: pubAt, sortAt: pubAt, who: 'the person', kind: 'published', text: `Published version ${release.version} (release ${release.number}).`, version: release.version, run: null })
  }
  for (const run of courseRuns) {
    const by = aiOf(run.aiName)
    if (!run.connectionId) continue
    const startedMs = toMs(run.startedAt)
    const startAt = Math.min(startedMs, (firstOfRun.get(run.id) ?? startedMs) - 1)
    all.push({ at: startedMs, sortAt: startAt, who: by, kind: 'run_started', text: `${by} started working.`, version: null, run: run.id })
    if (run.endedAt && run.status === 'stopped') {
      const endedMs = toMs(run.endedAt)
      all.push({ at: endedMs, sortAt: endedMs, who: by, kind: 'run_stopped', text: `${by} stopped partway.`, version: null, run: run.id })
    }
  }
  all.sort((a, b) => a.sortAt - b.sortAt || (a.version ?? 0) - (b.version ?? 0))
  const numbered: SessionEntry[] = all.map(({ sortAt: _, ...entry }, i) => ({ position: i + 1, ...entry, text: clip(entry.text) }))
  const take = Math.min(Math.max(1, limit ?? LIMIT_DEFAULT), LIMIT_MAX)
  const end = before === undefined ? numbered.length : Math.min(Math.max(0, before - 1), numbered.length)
  const start = Math.max(0, end - take)
  const entries = numbered.slice(start, end).reverse()
  const hasMore = start > 0
  return {
    course: {
      name: row.name, status: (row.listed ? 'published' : 'draft') as 'draft' | 'published',
      version: row.version, publishedVersion: row.publishedVersion, mayPublish: mayPublish(courseId),
    },
    entries,
    earlierPosition: hasMore ? start + 1 : null,
    hasMore,
    note: hasMore
      ? `Newest first. ${start} earlier entries: call read_session with before: ${start + 1}.`
      : 'Newest first. This is everything.',
  }
}

/** For Create's list and the AI's: the newest run on each course, as its state and AI's name. */
export async function lastRunByCourse(db: Db, courseIds: string[]) {
  if (!courseIds.length) return new Map<string, { state: 'working' | 'finished' | 'stopped'; aiName: string | null }>()
  const rows = await db.selectDistinctOn([runs.courseId], { courseId: runs.courseId, status: runs.status, aiName: runs.aiName })
    .from(runs).where(inArray(runs.courseId, courseIds)).orderBy(asc(runs.courseId), desc(runs.startedAt))
  const state = (s: string) => (s === 'working' || s === 'running' ? 'working' : s === 'stopped' ? 'stopped' : 'finished') as 'working' | 'finished' | 'stopped'
  return new Map(rows.map(r => [r.courseId!, { state: state(r.status), aiName: r.aiName }]))
}
