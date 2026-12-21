// Maker identity, official check marks, and public maker profiles backed by the parent users table.
import { and, desc, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm'
import { publicCheck, type Problem } from '@syntax-platform/course'
import type { Maker } from '@syntax-platform/course/actions'
import type { Db } from './db/index.ts'
import { courses, releases, users } from './db/schema.ts'
import { toMs } from './db/time.ts'
import { fail, type Done, type Fail } from './events.ts'
import { log } from './log.ts'
import { publicMakerId } from './users.ts'

export { publicMakerId } from './users.ts'

export const makerOf = (row: typeof users.$inferSelect): Maker | null =>
  row.displayName === null
    ? null
    : { id: row.publicId ?? publicMakerId(row.id), name: row.displayName, official: row.official }

export function publicRefusal(problems: Problem[]): Fail {
  const first = problems[0]!
  return { ok: false, status: 422, error: first.message + ' ' + first.fix, problems }
}

export async function makerForOwner(db: Db, userId: string): Promise<Maker | null> {
  const [row] = await db.select().from(users).where(eq(users.id, userId))
  return row ? makerOf(row) : null
}

export async function makersOf(db: Db, userIds: string[]): Promise<Map<string, Maker>> {
  const rows = userIds.length
    ? await db.select().from(users).where(and(inArray(users.id, userIds), isNotNull(users.displayName)))
    : []
  const map = new Map<string, Maker>()
  for (const row of rows) {
    const maker = makerOf(row)
    if (maker) map.set(row.id, maker)
  }
  return map
}

/** Gives an account the official check, or takes it away. The route lets only an admin this far. */
export async function setOfficial(db: Db, adminId: string, userId: string, official: unknown): Promise<Done<{ maker: Maker }>> {
  if (typeof official !== 'boolean') return fail(400, 'Send { official: true } or { official: false }.')
  const [row] = await db
    .update(users)
    .set({ official, publicId: publicMakerId(userId), updatedAt: new Date() })
    .where(and(eq(users.id, userId), isNotNull(users.displayName)))
    .returning()
  if (!row || row.displayName === null) {
    return fail(404, 'This account has no maker name yet. Choose one first, then try again.')
  }
  log('info', 'maker.official_changed', { adminId, userId, official })
  return { ok: true, maker: makerOf(row)! }
}

export async function makerInfo(db: Db, userId: string) {
  const [user] = await db.select().from(users).where(eq(users.id, userId))
  return {
    id: user?.publicId ?? publicMakerId(userId),
    displayName: user?.displayName ?? null,
    official: user?.official ?? false,
  }
}

export async function setMakerName(db: Db, userId: string, name: unknown): Promise<Done<{ id: string; displayName: string; official: boolean }>> {
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 80 || /[\r\n]/.test(name))
    return fail(422, 'Enter a maker name on one line, up to 80 characters.')
  const displayName = name.trim()
  const problems = publicCheck({ displayName })
  if (problems.length) return publicRefusal(problems)
  if (/^syntax$/i.test(displayName.normalize('NFKC'))) {
    const [user] = await db.select({ official: users.official }).from(users).where(eq(users.id, userId))
    if (!user?.official) return fail(422, 'Syntax is the name of the people who make Syntax. Choose another name.')
  }
  const publicId = publicMakerId(userId)
  const now = new Date()
  const [saved] = await db
    .insert(users)
    .values({ id: userId, publicId, displayName, createdAt: now, updatedAt: now })
    .onConflictDoUpdate({ target: users.id, set: { displayName, publicId, updatedAt: now } })
    .returning()
  return { ok: true, id: publicId, displayName, official: saved?.official ?? false }
}

export async function readPublicProfile(db: Db, makerId: string) {
  const [user] = await db
    .select()
    .from(users)
    .where(and(eq(users.publicId, makerId), isNotNull(users.displayName)))
  if (!user || user.displayName === null) return null
  const latest = await db
    .selectDistinctOn([releases.docId], {
      id: releases.docId,
      name: sql<string>`${releases.document} ->> 'name'`,
      description: sql<string | null>`${releases.document} ->> 'description'`,
      lessons: sql<number>`coalesce(jsonb_array_length(${releases.document} -> 'lessons'), 0)::int`,
      picture: sql<string | null>`${releases.document} ->> 'picture'`,
      colour: sql<string | null>`${releases.document} ->> 'colour'`,
      subject: sql<string | null>`${releases.document} ->> 'subject'`,
      number: releases.number,
      publishedAt: releases.publishedAt,
    })
    .from(releases)
    .innerJoin(courses, eq(courses.id, releases.docId))
    .where(and(eq(releases.docType, 'course'), eq(courses.ownerId, user.id), eq(courses.listed, true), isNull(courses.removedAt)))
    .orderBy(releases.docId, desc(releases.number))
  latest.sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime())
  return {
    maker: makerOf(user)!,
    courses: latest.map(row => ({
      id: row.id,
      name: row.name,
      description: row.description ?? null,
      lessons: Number(row.lessons),
      picture: row.picture ?? null,
      colour: row.colour ?? null,
      subject: row.subject ?? null,
      number: row.number,
      publishedAt: toMs(row.publishedAt),
    })),
  }
}
