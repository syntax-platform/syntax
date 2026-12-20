// Numbered course releases, publish checks, publishing and unpublishing (person-only).
import { and, desc, eq, gte, isNull } from 'drizzle-orm'
import { checkCourse, publicCheck, type Problem } from '@syntax-platform/course'
import type { Maker } from '@syntax-platform/course/actions'
import { courseKinds } from '@syntax-platform/course/parts'
import type { Db } from './db/index.ts'
import { courses, makers, releases } from './db/schema.ts'
import { events, fail, serialize, type Done } from './events.ts'
import { log } from './log.ts'
import { makerForOwner, makerOf, publicRefusal } from './makers.ts'

const kinds = courseKinds()
const courseReleases = (id: string) => and(eq(releases.docType, 'course'), eq(releases.docId, id))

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

/** Checks a saved course for publishing without writing anything, so an AI can open the human-only Publish window. */
export async function preparePublish(db: Db, courseId: string, userId: string, site = ''): Promise<Done<{
  ready: boolean
  courseId: string
  version: number
  maker: Maker | null
  problems: Problem[]
  publishUrl: string
}>> {
  const [row] = await db.select().from(courses).where(eq(courses.id, courseId))
  if (!row || row.removedAt !== null) return fail(404, 'This course is unavailable. Check your courses in Removed.')
  const maker = await makerForOwner(db, userId)
  const checked = checkCourse(row.document, kinds)
  const problems: Problem[] = checked.ok ? [...publicCheck(checked.course, site)] : [...checked.problems]
  if (maker) problems.push(...publicCheck({ displayName: maker.name }, site))
  else problems.push({ code: 'missing-maker', at: 'maker', message: 'Choose a maker name before publishing.', fix: 'The person will choose a maker name in the Publish window.' })
  return {
    ok: true,
    ready: Boolean(maker && problems.length === 0),
    courseId,
    version: row.version,
    maker,
    problems,
    publishUrl: `${site}/#/create?publish=${encodeURIComponent(courseId)}`,
  }
}

type Publication = { number: number; publishedVersion: number }

/** The queue keeps edits ordered. Row locks also serialize submissions from other servers. */
export function publishCourse(db: Db, courseId: string, userId: string, note?: unknown, site?: string): Promise<Done<Publication>> {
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
      const problems = [...publicCheck(checked.course, site), ...publicCheck({ displayName: maker.displayName, note }, site)]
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
    log('info', 'course.unpublished', { courseId, userId })
    events.emit('unpublished', courseId)
    events.emit('course', { userId, courseId, version: updated.version, kind: 'unpublish', status: 'draft', lastAi: null })
    return { ok: true }
  })
}
