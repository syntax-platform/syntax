// Numbered course releases, publish checks, publishing (by the person, or by an AI they allowed) and unpublishing.
import { and, desc, eq, gte, isNull } from 'drizzle-orm'
import { checkCourse, isPlanned, publicCheck, type CourseDoc, type Problem } from '@syntax-platform/course'
import type { Maker } from '@syntax-platform/course/actions'
import { courseKinds } from '@syntax-platform/course/parts'
import type { Db } from './db/index.ts'
import { courses, makers, releases } from './db/schema.ts'
import { events, fail, serialize, type Actor, type Done } from './events.ts'
import { log } from './log.ts'
import { makerForOwner, makerOf, publicRefusal, setMakerName } from './makers.ts'
import { addNote, lastNote } from './notes.ts'

const kinds = courseKinds()
const courseReleases = (id: string) => and(eq(releases.docType, 'course'), eq(releases.docId, id))

/** Learners only get written lessons, so a course with a planned one is not published yet. */
function plannedProblems(course: CourseDoc): Problem[] {
  return course.lessons.flatMap((lesson, li) => isPlanned(lesson)
    ? [{ at: `lessons[${li}].pages`, code: 'planned-lesson', message: `Lesson ${li + 1} "${lesson.name}" is planned but not written yet.`, fix: 'Write it with lesson.write, or remove it with lesson.remove.' }]
    : [])
}

export async function readRelease(db: Db, id: string, number?: number) {
  const [release] = await db.select({
    number: releases.number, version: releases.version, course: releases.document, note: releases.note,
    publishedAt: releases.publishedAt, maker: makers,
  }).from(releases)
    .innerJoin(courses, eq(courses.id, releases.docId))
    .leftJoin(makers, eq(makers.userId, releases.publishedBy))
    .where(and(courseReleases(id), eq(courses.listed, true), number === undefined ? undefined : eq(releases.number, number)))
    .orderBy(desc(releases.number)).limit(1)
  return release && { ...release, maker: release.maker && makerOf(release.maker) }
}

// The person's permission for an AI to publish one course: given in the card (card_allow_publish), for that
// AI connection, once, for 30 minutes. Kept in memory: a restart ends it, and the person presses again.
const ALLOW_MS = 30 * 60_000
const allowed = new Map<string, { ownerId: string; until: number }>()
const grantKey = (courseId: string, connectionId: string) => `${courseId}\u0000${connectionId}`

/** Whether this course may be published by this connection now. */
export function mayPublish(courseId: string, connectionId?: string | null): boolean {
  if (!connectionId) return false
  const grant = allowed.get(grantKey(courseId, connectionId))
  return Boolean(grant && grant.until > Date.now())
}

/** The person, in the card, lets the AI of this connection publish the course. */
export async function allowPublish(db: Db, courseId: string, actor: Actor): Promise<Done<{ courseId: string; until: number }>> {
  if (actor.kind !== 'card' || !actor.connectionId) return fail(403, 'Only the person can allow publishing, from the card in their AI app.')
  const [row] = await db.select().from(courses).where(and(eq(courses.id, courseId), eq(courses.ownerId, actor.id), isNull(courses.removedAt)))
  if (!row) return fail(404, 'This course is unavailable. Check your courses in Removed.')
  const until = Date.now() + ALLOW_MS
  allowed.set(grantKey(courseId, actor.connectionId), { ownerId: actor.id, until })
  await addNote(db, courseId, 'publish_allowed', actor, row.version)
  log('info', 'course.publish_allowed', { courseId, connectionId: actor.connectionId })
  return { ok: true, courseId, until }
}

/** The AI publishes, on the person's permission. The person's own public name is kept when they have one. */
export async function publishAllowed(db: Db, courseId: string, actor: Actor, shownName: string | undefined, site: string): Promise<Done<{
  courseId: string; number: number; publishedVersion: number; shownName: string; url: string
}>> {
  const key = actor.connectionId ? grantKey(courseId, actor.connectionId) : ''
  const grant = allowed.get(key)
  if (actor.kind !== 'ai' || !grant || grant.until <= Date.now()) {
    log('warn', 'course.publish_not_allowed', { courseId, connectionId: actor.connectionId })
    return { ...fail(403, 'The person has not allowed you to publish this course.'), next: 'Tell them to press Publish in the card under your answer, then Allow.' }
  }
  let maker = await makerForOwner(db, grant.ownerId)
  if (!maker) {
    if (!shownName) return { ...fail(400, 'The person has no shown name yet.'), next: 'Ask them what name to show, set it with edit_settings, then call publish_course again.' }
    const named = await setMakerName(db, grant.ownerId, shownName)
    if (!named.ok) return named
    maker = await makerForOwner(db, grant.ownerId)
  }
  const done = await publishCourse(db, courseId, grant.ownerId)
  if (!done.ok) return done
  allowed.delete(key)
  await addNote(db, courseId, 'published_by_ai', actor, done.publishedVersion)
  return { ok: true, courseId, number: done.number, publishedVersion: done.publishedVersion, shownName: maker!.name, url: `${site}/#/maker/${encodeURIComponent(grant.ownerId)}` }
}

/**
 * The card's Take Back: unpublishes only a publication this connection's AI made on the person's permission
 * (D9). Anything else is taken back by the person in Syntax.
 */
export async function takeBackFromCard(db: Db, courseId: string, actor: Actor): Promise<Done<object>> {
  if (actor.kind !== 'card' || !actor.connectionId) return fail(403, 'Only the person can take a course back, from the card or in Syntax.')
  const [row] = await db.select({ listed: courses.listed }).from(courses).where(and(eq(courses.id, courseId), eq(courses.ownerId, actor.id), isNull(courses.removedAt)))
  if (!row) return fail(404, 'This course is unavailable. Check your courses in Removed.')
  if (!row.listed) return fail(409, 'This course is not published.')
  const last = await lastNote(db, courseId, ['published_by_ai', 'unpublished'])
  const [release] = await db.select({ publishedAt: releases.publishedAt }).from(releases).where(courseReleases(courseId)).orderBy(desc(releases.number)).limit(1)
  const madeHere = last?.kind === 'published_by_ai' && last.connectionId === actor.connectionId && !!release && last.createdAt >= release.publishedAt
  if (!madeHere) return { ...fail(403, 'This publication was not made from this chat.'), next: 'Tell the person to take it back in Syntax, in Create.' }
  return unpublishCourse(db, courseId, actor.id)
}

type Publication = { number: number; publishedVersion: number }

/** The queue keeps edits ordered. Row locks also serialize submissions from other servers. */
export function publishCourse(db: Db, courseId: string, userId: string, note?: unknown): Promise<Done<Publication>> {
  return serialize(courseId, async () => {
    if (note !== undefined && typeof note !== 'string') return fail(400, 'Write an update note or leave it out.')
    const result = await db.transaction(async (tx): Promise<Done<Publication>> => {
      // Lock by person before counting, even when two courses publish at once.
      const [maker] = await tx.select().from(makers).where(eq(makers.userId, userId)).for('update')
      if (!maker) return fail(409, 'Choose a maker name first, then press Publish again.')
      const [row] = await tx.select().from(courses)
        .where(and(eq(courses.id, courseId), eq(courses.ownerId, userId), isNull(courses.removedAt))).for('update')
      if (!row) return fail(404, 'This course is unavailable. Check your courses in Removed.')
      const now = Date.now()
      const day = new Date(now).setUTCHours(0, 0, 0, 0)
      const total = await tx.$count(releases, and(eq(releases.publishedBy, userId), gte(releases.publishedAt, day)))
      if (total >= 20) {
        const resetAt = day + 86_400_000
        return {
          ok: false, status: 429, resetAt,
          error: 'You reached the daily limit of 20 publications or updates. Try again at midnight UTC.',
          next: 'Stop publishing and tell the person when the daily limit resets.',
        }
      }
      const checked = checkCourse(row.document, kinds)
      if (!checked.ok) return publicRefusal(checked.problems)
      const planned = plannedProblems(checked.course)
      if (planned.length) return publicRefusal(planned)
      const problems = [...publicCheck(checked.course), ...publicCheck({ displayName: maker.displayName, note })]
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
      .set({ listed: false, updatedAt: Date.now() })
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
