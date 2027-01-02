// How an AI made a course, kept so that its choices can be looked at afterwards: what it was asked, its plan, every try
// at a lesson and why it was refused. packages/course/src/trail.ts reads it back as one chain. It is private to the
// course's owner and to admins, never part of the course, and goes when the course goes. Nothing here may stop a course
// from being made: what cannot be kept is logged, and the work goes on.
import { and, asc, eq, gt, inArray, isNull, lt, notExists, or, sql } from 'drizzle-orm'
import type { LessonDoc, OpCall } from '@syntax-platform/course'
import { sameValue, type Trail, type TrailEvent, type TrailProblem, type TriedPage } from '@syntax-platform/course/trail'
import { GUIDANCE } from '@syntax-platform/mcp'
import { restoreAfter } from './courses.ts'
import type { Db } from './db/index.ts'
import { courseChanges, coursePlans, courses, courseTrail } from './db/schema.ts'
import { toMs } from './db/time.ts'
import { fail, type Actor, type Done } from './events.ts'
import { log } from './log.ts'
import { ensureUser } from './users.ts'

/** Characters. A long course with many tries takes about a third of it. */
const COURSE_MOST = 800_000
const ENTRY_MOST = 120_000
/** Before a plan is kept nobody knows which course it is for, so what an AI app did is held this long. */
const WAITS_MS = 3 * 60 * 60_000

/** Keeps one thing that happened. `courseId` null: no plan is kept yet, and the one that is takes it on. */
export async function keepTrail(db: Db, actor: Actor, courseId: string | null, event: TrailEvent): Promise<void> {
  if (actor.kind === 'person' || (!courseId && !actor.connectionId)) return
  try {
    const whose = courseId ? eq(courseTrail.courseId, courseId) : and(isNull(courseTrail.courseId), eq(courseTrail.connectionId, actor.connectionId!))
    const [held] = await db.select({ size: sql<number>`coalesce(sum(${courseTrail.size}), 0)::int`, full: sql<boolean>`coalesce(bool_or(${courseTrail.entry} ->> 'kind' = 'full'), false)` }).from(courseTrail).where(whose)
    if (held!.full) return
    let entry = event
    let size = JSON.stringify(entry).length
    if (size > ENTRY_MOST || held!.size + size > COURSE_MOST) {
      log('warn', 'trail.full', { courseId, kind: event.kind, size, held: held!.size })
      entry = { kind: 'full' }
      size = JSON.stringify(entry).length
    }
    await ensureUser(db, actor.id)
    const [course] = courseId ? await db.select({ ownerId: courses.ownerId }).from(courses).where(eq(courses.id, courseId)) : []
    await db.insert(courseTrail).values({
      courseId, ownerId: course?.ownerId ?? actor.id, connectionId: courseId ? null : actor.connectionId, ai: actor.aiName ?? null, guidance: GUIDANCE, entry, size, createdAt: new Date(),
    })
  } catch (error) {
    log('error', 'trail.not_kept', { courseId, kind: event.kind, error: String(error) })
  }
}

/** A plan was kept for a new course: what this AI app asked and was refused on the way belongs to it. */
export async function takeOnTrail(db: Db, actor: Actor, courseId: string, subject: string): Promise<void> {
  if (!actor.connectionId) return
  try {
    await db.update(courseTrail).set({ courseId, connectionId: null }).where(and(
      isNull(courseTrail.courseId), eq(courseTrail.connectionId, actor.connectionId), gt(courseTrail.createdAt, new Date(Date.now() - WAITS_MS)),
      // Two chats of one app may plan at once.
      sql`coalesce(${courseTrail.entry} ->> 'subject', ${subject}) = ${subject}`,
    ))
  } catch (error) {
    log('error', 'trail.not_taken_on', { courseId, error: String(error) })
  }
}

/** The pages of this try that differ from what was kept of the one before, each with the AI's own words where Syntax
 *  read them another way. */
export function triedPages(before: readonly unknown[] | undefined, now: LessonDoc['pages'], sent: readonly unknown[]): { count: number; pages: TriedPage[] } {
  const inPart = before?.length === now.length
  return {
    count: now.length,
    pages: now.flatMap((page, at) => (inPart && sameValue(before[at], page) ? [] : [{ at, page: page as unknown as TriedPage['page'], ...(sent.length === now.length && !sameValue(sent[at], page) ? { sent: sent[at] } : {}) }])),
  }
}

export const problemsSaid = (problems: readonly { at?: string; message?: string; fix?: string; code?: string }[] = []): TrailProblem[] =>
  problems.map(({ at = '', message = '', fix, code }) => ({ at, message, ...(fix ? { fix } : {}), ...(code ? { code } : {}) }))

/** Whether this account may make this course, or the plan of one that is not there yet. */
export async function makes(db: Db, courseId: string, userId: string): Promise<boolean> {
  const [course] = await db.select({ ownerId: courses.ownerId }).from(courses).where(eq(courses.id, courseId))
  const [plan] = course ? [course] : await db.select({ ownerId: coursePlans.ownerId }).from(coursePlans).where(eq(coursePlans.courseId, courseId))
  return plan?.ownerId === userId
}

/** All that was kept, for the owner of the course or of a plan that never became one, and for an admin. */
export async function readTrail(db: Db, courseId: string, userId: string, isAdmin: boolean): Promise<Done<{ trail: Trail }>> {
  const [course] = await db.select({ ownerId: courses.ownerId, name: courses.name, removedAt: courses.removedAt }).from(courses).where(eq(courses.id, courseId))
  const [plan] = await db.select().from(coursePlans).where(eq(coursePlans.courseId, courseId))
  const ownerId = course?.ownerId ?? plan?.ownerId
  if (!ownerId || course?.removedAt || (ownerId !== userId && !isAdmin)) return fail(404, 'There is no course of yours with that id.')
  const [entries, changes] = await Promise.all([
    db.select().from(courseTrail).where(eq(courseTrail.courseId, courseId)).orderBy(asc(courseTrail.id)),
    db.select().from(courseChanges).where(eq(courseChanges.courseId, courseId)).orderBy(asc(courseChanges.version)),
  ])
  // A whole course or lesson stands in the tries already.
  const light = (ops: OpCall[]) => ops.filter(({ op }) => op !== 'course.create' && op !== 'lesson.add')
  const { drafts: _, ...kept } = plan?.plan ?? {}
  return { ok: true, trail: {
    courseId, name: course?.name ?? plan?.plan.name ?? '', asked: plan?.asked ?? null, plan: plan ? kept as Trail['plan'] : null,
    entries: entries.map(({ entry, createdAt, ai, guidance }) => ({ ...entry, at: toMs(createdAt), ai, guidance })),
    changes: changes.map(({ version, kind, actorKind, summary, ops, inverseOps, createdAt }) => ({ version, at: toMs(createdAt), kind, by: actorKind as 'person', summary, ops: light(ops), was: light(inverseOps) })),
  } }
}

/** Takes away the trail of every course that can no longer be put back, of plans nothing came of, and what no plan took on. */
export async function sweepTrails(db: Db): Promise<void> {
  const old = restoreAfter()
  const stillThere = db.select({ one: sql`1` }).from(courses).where(and(eq(courses.id, courseTrail.courseId), or(isNull(courses.removedAt), gt(courses.removedAt, old))))
  const planLives = db.select({ one: sql`1` }).from(coursePlans).where(and(eq(coursePlans.courseId, courseTrail.courseId), gt(coursePlans.updatedAt, old), notExists(db.select({ one: sql`1` }).from(courses).where(eq(courses.id, courseTrail.courseId)))))
  const gone = await db.selectDistinct({ id: courseTrail.courseId }).from(courseTrail).where(and(sql`${courseTrail.courseId} is not null`, notExists(stillThere), notExists(planLives)))
  const ids = gone.flatMap(({ id }) => (id ? [id] : []))
  if (ids.length) await db.delete(courseTrail).where(inArray(courseTrail.courseId, ids))
  const waited = await db.delete(courseTrail).where(and(isNull(courseTrail.courseId), lt(courseTrail.createdAt, new Date(Date.now() - WAITS_MS)))).returning({ id: courseTrail.id })
  if (ids.length || waited.length) log('info', 'trail.swept', { courses: ids.length, waiting: waited.length })
}
