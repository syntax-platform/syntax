// AI run tracking, place inference, disconnect stopping, and restart recovery.
import { and, desc, eq, inArray, or, sql } from 'drizzle-orm'
import type { OpCall } from '@syntax-platform/course'
import { JOB_STATES } from '@syntax-platform/course/actions'
import type { Db } from './db/index.ts'
import { aiConnections, courseChanges, runs } from './db/schema.ts'
import { toMs, toMsOrNull } from './db/time.ts'
import { events, fail, type Actor, type Done, type RunStatus, type RunSummary } from './events.ts'
import { log } from './log.ts'
import { ensureUser } from './users.ts'

export const wrongRun = () => fail(403, 'This job belongs to someone else. Start a new job.')
export const connectionRevoked = () => fail(401, 'This connection was removed; connect the AI again.', 'not_signed_in')

export async function connectionActive(db: Pick<Db, 'select'>, connectionId: string): Promise<boolean> {
  const [conn] = await db
    .select({ revokedAt: aiConnections.revokedAt })
    .from(aiConnections)
    .where(eq(aiConnections.id, connectionId))
  return !!conn && conn.revokedAt === null
}

const RUN_STATUSES: readonly RunStatus[] = JOB_STATES
const normalizeRunStatus = (value: string): RunStatus =>
  value === 'running' ? 'working' : value === 'ended' ? 'finished' : RUN_STATUSES.includes(value as RunStatus) ? (value as RunStatus) : 'stopped'

type RunRow = typeof runs.$inferSelect
export const runOf = (row: RunRow, actorKind: Actor['kind'] = row.connectionId ? 'ai' : 'person'): RunSummary => ({
  id: row.id,
  actorId: row.userId,
  actorKind,
  connectionId: row.connectionId,
  aiName: row.aiName,
  job: row.job,
  status: normalizeRunStatus(row.status),
  summary: row.line,
  courseId: row.courseId,
  lessonId: row.lessonId,
  pageId: row.pageId,
  startedAt: toMs(row.startedAt),
  updatedAt: toMs(row.updatedAt ?? row.endedAt ?? row.startedAt),
  endedAt: toMsOrNull(row.endedAt),
})

export function placeFromOps(ops: OpCall[]): { lessonId?: string | null; pageId?: string | null } {
  for (let i = ops.length - 1; i >= 0; i--) {
    const call = ops[i]
    if (!call || typeof call.args !== 'object' || !call.args) continue
    const args = call.args as Record<string, any>
    if (call.op === 'batch' && Array.isArray(args.calls)) {
      const nested = placeFromOps(args.calls as OpCall[])
      if (nested.lessonId !== undefined || nested.pageId !== undefined) return nested
    } else if (call.op === 'page.add' && typeof args.lessonId === 'string') {
      return { lessonId: args.lessonId, pageId: typeof args.page?.id === 'string' ? args.page.id : null }
    } else if (call.op === 'page.set' || call.op === 'page.remove') {
      if (typeof args.lessonId === 'string') return { lessonId: args.lessonId, pageId: typeof args.pageId === 'string' ? args.pageId : null }
    } else if (call.op === 'page.move') {
      const lessonId = typeof args.toLessonId === 'string' ? args.toLessonId : typeof args.lessonId === 'string' ? args.lessonId : null
      if (lessonId) return { lessonId, pageId: typeof args.pageId === 'string' ? args.pageId : null }
    } else if (call.op === 'lesson.add' && typeof args.id === 'string') {
      return { lessonId: args.id, pageId: typeof args.firstPage?.id === 'string' ? args.firstPage.id : null }
    } else if ((call.op === 'lesson.rename' || call.op === 'lesson.remove' || call.op === 'lesson.move') && typeof args.lessonId === 'string') {
      return { lessonId: args.lessonId, pageId: null }
    }
  }
  return {}
}

// A run id is visible in shared history. Knowing it never grants access to it.
export async function claimRun(
  db: Db,
  actor: Actor,
  id: string,
  place?: { courseId?: string; lessonId?: string | null; pageId?: string | null },
): Promise<RunSummary | null> {
  const now = new Date()
  await ensureUser(db, actor.id)
  await db.insert(runs).values({
    id, userId: actor.id, connectionId: actor.connectionId, aiName: actor.aiName,
    status: 'working', courseId: place?.courseId ?? null, lessonId: place?.lessonId ?? null, pageId: place?.pageId ?? null,
    startedAt: now, updatedAt: now,
  }).onConflictDoNothing()
  const [run] = await db.select().from(runs).where(eq(runs.id, id))
  if (!run || run.userId !== actor.id || run.connectionId !== (actor.connectionId ?? null)) return null
  if (place && (place.courseId !== undefined || place.lessonId !== undefined || place.pageId !== undefined)) {
    const [updated] = await db.update(runs).set({
      ...(place.courseId !== undefined ? { courseId: place.courseId } : {}),
      ...(place.lessonId !== undefined ? { lessonId: place.lessonId } : {}),
      ...(place.pageId !== undefined ? { pageId: place.pageId } : {}),
      updatedAt: now,
    }).where(eq(runs.id, id)).returning()
    return runOf(updated ?? run, actor.kind)
  }
  return runOf(run, actor.kind)
}

export async function listRuns(db: Db, courseId: string): Promise<RunSummary[]> {
  const touched = db.selectDistinct({ runId: courseChanges.runId })
    .from(courseChanges)
    .where(and(eq(courseChanges.courseId, courseId), sql`${courseChanges.runId} IS NOT NULL`))
  const actorKinds = new Map(
    (await db.selectDistinctOn([courseChanges.runId], { runId: courseChanges.runId, actorKind: courseChanges.actorKind })
      .from(courseChanges)
      .where(and(eq(courseChanges.courseId, courseId), sql`${courseChanges.runId} IS NOT NULL`))
      .orderBy(courseChanges.runId, courseChanges.version))
      .map(r => [r.runId!, r.actorKind as Actor['kind']]),
  )
  const rows = await db
    .select()
    .from(runs)
    .where(or(eq(runs.courseId, courseId), inArray(runs.id, touched)))
    .orderBy(desc(runs.startedAt))
  return rows.map(row => runOf(row, actorKinds.get(row.id) ?? (row.connectionId ? 'ai' : 'person')))
}

export async function readRun(db: Db, id: string): Promise<RunSummary | null> {
  const [row] = await db.select().from(runs).where(eq(runs.id, id))
  return row ? runOf(row) : null
}

export async function listAccountRuns(db: Db, userId: string, status?: RunStatus): Promise<RunSummary[]> {
  const rows = await db
    .select()
    .from(runs)
    .where(status ? and(eq(runs.userId, userId), eq(runs.status, status)) : eq(runs.userId, userId))
    .orderBy(desc(runs.startedAt))
    .limit(50)
  return rows.map(row => runOf(row))
}

export async function setRun(
  db: Db,
  actor: Actor,
  id: string,
  body: { status?: unknown; summary?: unknown; job?: unknown; courseId?: unknown; lessonId?: unknown; pageId?: unknown },
): Promise<Done<{ run: RunSummary }>> {
  const rawStatus = body.status ?? 'working'
  if (typeof rawStatus !== 'string' || !RUN_STATUSES.includes(rawStatus as RunStatus))
    return fail(400, 'Choose working, finished or stopped.')
  const status = rawStatus as RunStatus
  if (body.summary !== undefined && typeof body.summary !== 'string') return fail(400, 'Write a short summary.')
  if (body.job !== undefined && typeof body.job !== 'string') return fail(400, 'Give the job a short name.')
  if (body.lessonId !== undefined && body.lessonId !== null && (typeof body.lessonId !== 'string' || body.lessonId.length > 64))
    return fail(400, 'lessonId must be a short string or null.')
  if (body.pageId !== undefined && body.pageId !== null && (typeof body.pageId !== 'string' || body.pageId.length > 64))
    return fail(400, 'pageId must be a short string or null.')
  if (actor.connectionId && !await connectionActive(db, actor.connectionId)) return connectionRevoked()
  const claimed = await claimRun(db, actor, id, typeof body.courseId === 'string' ? { courseId: body.courseId } : undefined)
  if (!claimed) return wrongRun()
  const now = new Date()
  const [updated] = await db.update(runs).set({
    status,
    ...(body.summary !== undefined ? { line: body.summary.slice(0, 200) } : {}),
    ...(body.job !== undefined ? { job: body.job.slice(0, 100) } : {}),
    ...(typeof body.courseId === 'string' ? { courseId: body.courseId } : {}),
    ...(body.lessonId !== undefined ? { lessonId: body.lessonId } : {}),
    ...(body.pageId !== undefined ? { pageId: body.pageId } : {}),
    updatedAt: now,
    endedAt: status === 'working' ? null : now,
  }).where(eq(runs.id, id)).returning()
  const summary = runOf(updated!, actor.kind)
  log('info', 'course.run_set', { runId: id, status, courseId: summary.courseId, lessonId: summary.lessonId, pageId: summary.pageId })
  events.emit('run', summary)
  return { ok: true, run: summary }
}

export async function stopRunsForConnection(db: Db, connectionId: string) {
  const now = new Date()
  const stopped = await db
    .update(runs)
    .set({ status: 'stopped', endedAt: now, updatedAt: now })
    .where(and(eq(runs.connectionId, connectionId), inArray(runs.status, ['working', 'running'])))
    .returning()
  for (const row of stopped) events.emit('run', runOf(row, 'ai'))
  return stopped
}

/** Marks any run left working before a server restart as stopped partway. */
export async function recoverRuns(db: Db): Promise<number> {
  const now = new Date()
  const stopped = await db
    .update(runs)
    .set({ status: 'stopped', endedAt: now, updatedAt: now })
    .where(inArray(runs.status, ['working', 'running']))
    .returning({ id: runs.id })
  if (stopped.length) log('info', 'runs.recovered', { stopped: stopped.length })
  return stopped.length
}
