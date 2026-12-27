// Numbered course releases, publish checks, publishing (by the person, or by an AI they allowed) and unpublishing.
import { and, desc, eq, gte, isNull } from 'drizzle-orm'
import { besideCourse, checkCourse, publicCheck } from '@syntax-platform/course'
import { courseLessonTypes } from '@syntax-platform/course/parts'
import type { Db } from './db/index.ts'
import { courses, releases, users } from './db/schema.ts'
import { toMs } from './db/time.ts'
import { events, fail, serialize, type Actor, type Done } from './events.ts'
import { log } from './log.ts'
import { PUBLISHING } from '@syntax-platform/mcp/directions'
import { makerForOwner, makerOf, publicRefusal, setMakerName } from './makers.ts'
import { addNote } from './notes.ts'
import { ownerNotBanned } from './users.ts'

const lessonTypes = courseLessonTypes()
const courseReleases = (id: string) => and(eq(releases.docType, 'course'), eq(releases.docId, id))

export async function readRelease(db: Db, id: string, number?: number) {
  const [release] = await db.select({
    number: releases.number, version: releases.version, course: releases.document, note: releases.note,
    publishedAt: releases.publishedAt, user: users,
    ownerId: courses.ownerId,
  }).from(releases)
    .innerJoin(courses, eq(courses.id, releases.docId))
    .leftJoin(users, eq(users.id, releases.publishedBy))
    .where(and(courseReleases(id), eq(courses.listed, true), ownerNotBanned, number === undefined ? undefined : eq(releases.number, number)))
    .orderBy(desc(releases.number)).limit(1)
  if (!release) return undefined
  return {
    number: release.number,
    version: release.version,
    ...besideCourse(release.course),
    note: release.note,
    publishedAt: toMs(release.publishedAt),
    maker: release.user ? makerOf(release.user) : null,
  }
}

export async function readLatestReleaseWithOwner(db: Db, id: string) {
  const [release] = await db.select({
    number: releases.number,
    version: releases.version,
    course: releases.document,
    ownerId: courses.ownerId,
  }).from(releases)
    .innerJoin(courses, eq(courses.id, releases.docId))
    .where(and(courseReleases(id), eq(courses.listed, true), isNull(courses.removedAt), ownerNotBanned))
    .orderBy(desc(releases.number))
    .limit(1)
  return release ?? null
}

// The person's permission for an AI to publish one course: given in the card (allow_publish), for that
// AI connection, once, for 30 minutes. Kept in memory: a restart ends it, and the person presses again.
const ALLOW_MS = 30 * 60_000
const allowed = new Map<string, { connectionId: string; ownerId: string; until: number }>()

/** Whether this course may be published by this connection now. */
export function mayPublish(courseId: string, connectionId?: string | null): boolean {
  const grant = allowed.get(courseId)
  return Boolean(grant && grant.until > Date.now() && (connectionId === undefined || grant.connectionId === connectionId))
}

/** The person, in the card, lets the AI of this connection publish the course. */
export async function allowPublish(db: Db, courseId: string, actor: Actor): Promise<Done<{ courseId: string; until: number; guide: string }>> {
  if (actor.kind !== 'person' || !actor.connectionId) return fail(403, 'Only the person can allow publishing, from the card in their AI app.')
  const [row] = await db.select().from(courses).where(and(eq(courses.id, courseId), eq(courses.ownerId, actor.id), isNull(courses.removedAt)))
  if (!row) return fail(404, 'This course is unavailable. Check your courses in Removed.')
  const until = Date.now() + ALLOW_MS
  allowed.set(courseId, { connectionId: actor.connectionId, ownerId: actor.id, until })
  await addNote(db, courseId, 'publish_allowed', actor, row.version)
  log('info', 'course.publish_allowed', { courseId, connectionId: actor.connectionId })
  return { ok: true, courseId, until, guide: PUBLISHING }
}

/** The AI publishes, on the person's permission. The person's own public name is kept when they have one. */
export async function publishAllowed(db: Db, courseId: string, actor: Actor, shownName: string | undefined, site: string): Promise<Done<{
  courseId: string; number: number; publishedVersion: number; shownName: string; url: string
}>> {
  const grant = allowed.get(courseId)
  if (actor.kind !== 'ai' || !grant || grant.until <= Date.now() || grant.connectionId !== actor.connectionId) {
    log('warn', 'course.publish_not_allowed', { courseId, connectionId: actor.connectionId })
    return { ...fail(403, 'The person has not allowed you to publish this course.'), next: 'Tell them to press Publish in the card under your answer, then Allow, or to publish it themselves in Syntax.' }
  }
  let maker = await makerForOwner(db, grant.ownerId)
  if (!maker) {
    if (!shownName) return { ...fail(400, 'The person has no shown name yet.'), next: 'Ask them what name to show, then call publish_course again with shownName.' }
    const named = await setMakerName(db, grant.ownerId, shownName)
    if (!named.ok) return named
    maker = await makerForOwner(db, grant.ownerId)
  }
  const done = await publishCourse(db, courseId, grant.ownerId)
  if (!done.ok) return done
  allowed.delete(courseId)
  return { ok: true, courseId, number: done.number, publishedVersion: done.publishedVersion, shownName: maker!.name, url: `${site}/maker/${encodeURIComponent(grant.ownerId)}` }
}

type Publication = { number: number; publishedVersion: number }

/** The queue keeps edits ordered. Row locks also serialize submissions from other servers. */
export function publishCourse(db: Db, courseId: string, userId: string, note?: unknown): Promise<Done<Publication>> {
  return serialize(courseId, async () => {
    if (note !== undefined && typeof note !== 'string') return fail(400, 'Write an update note or leave it out.')
    const result = await db.transaction(async (tx): Promise<Done<Publication>> => {
      // Lock by person before counting, even when two courses publish at once.
      const [user] = await tx.select().from(users).where(eq(users.id, userId)).for('update')
      if (!user || !user.displayName) return fail(409, 'Choose a maker name first, then press Publish again.')
      const [row] = await tx.select().from(courses)
        .where(and(eq(courses.id, courseId), eq(courses.ownerId, userId), isNull(courses.removedAt))).for('update')
      if (!row) return fail(404, 'This course is unavailable. Check your courses in Removed.')
      if (row.takenDownAt) return fail(403, `Syntax took this course out of Community${row.takenDownReason ? `: ${row.takenDownReason}` : '.'} It is still yours. Ask for it back with Report a Problem.`)
      const now = new Date()
      const dayMs = new Date(now.getTime()).setUTCHours(0, 0, 0, 0)
      const total = await tx.$count(releases, and(eq(releases.publishedBy, userId), gte(releases.publishedAt, new Date(dayMs))))
      if (total >= 20) {
        const resetAt = dayMs + 86_400_000
        return {
          ok: false, status: 429, resetAt,
          error: 'You reached the daily limit of 20 publications or updates. Try again at midnight UTC.',
          next: 'Stop publishing and tell the person when the daily limit resets.',
        }
      }
      const checked = checkCourse(row.document, lessonTypes)
      if (!checked.ok) return publicRefusal(checked.problems)
      const problems = [...publicCheck(checked.course), ...publicCheck({ displayName: user.displayName, note })]
      if (problems.length) return publicRefusal(problems)

      const [last] = await tx.select({ number: releases.number }).from(releases)
        .where(courseReleases(courseId)).orderBy(desc(releases.number)).limit(1)
      const number = (last?.number ?? 0) + 1
      await tx.insert(releases).values({
        docType: 'course', docId: courseId, number, version: row.version, document: checked.course,
        note, publishedAt: now, publishedBy: userId,
      })
      await tx.update(courses).set({ listed: true, publishedVersion: row.version })
        .where(eq(courses.id, courseId))
      return { ok: true, number, publishedVersion: row.version }
    })
    if (result.ok) {
      log('info', 'course.published', { courseId, number: result.number, version: result.publishedVersion })
      events.emit('published', courseId, result.publishedVersion, result.number)
      events.emit('course', { userId, courseId, version: result.publishedVersion, kind: 'publish', status: 'published', lastAi: null })
    } else {
      log('warn', 'course.publish_refused', { courseId, status: result.status, code: result.problems?.[0]?.code })
    }
    return result
  })
}

export function unpublishCourse(db: Db, courseId: string, userId: string): Promise<Done<object>> {
  return serialize(courseId, async () => {
    const [updated] = await db
      .update(courses)
      .set({ listed: false, updatedAt: new Date() })
      .where(and(eq(courses.id, courseId), eq(courses.ownerId, userId), isNull(courses.removedAt)))
      .returning({ id: courses.id, version: courses.version })
    if (!updated) return fail(404, 'This course is unavailable. Check your courses in Removed.')
    await addNote(db, courseId, 'unpublished', { kind: 'person', id: userId }, updated.version)
    log('info', 'course.unpublished', { courseId, userId })
    events.emit('unpublished', courseId)
    events.emit('course', { userId, courseId, version: updated.version, kind: 'unpublish', status: 'draft', lastAi: null })
    return { ok: true }
  })
}
