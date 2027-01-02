// Maker identity, official check marks, and public maker profiles backed by the parent users table.
import { and, desc, eq, inArray, isNotNull, isNull } from 'drizzle-orm'
import { publicCheck, type Problem } from '@syntax-platform/course'
import type { Maker } from '@syntax-platform/course/actions'
import type { Db } from './db/index.ts'
import { courses, releases, users } from './db/schema.ts'
import { toMs } from './db/time.ts'
import { fail, type Done, type Fail } from './events.ts'
import { isBanned, publicMakerId } from './users.ts'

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

export async function makerInfo(db: Db, userId: string) {
  const [user] = await db.select().from(users).where(eq(users.id, userId))
  return {
    id: user?.publicId ?? publicMakerId(userId),
    displayName: user?.displayName ?? null,
    official: user?.official ?? false,
    github: user?.github ?? null,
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
  if (!user || user.displayName === null || isBanned(user)) return null
  const latest = await db
    .selectDistinctOn([releases.docId], {
      id: releases.docId, name: releases.name, description: releases.description, lessons: releases.lessons,
      picture: releases.picture, colour: releases.colour, level: releases.level, subject: releases.subject,
      number: releases.number, publishedAt: releases.publishedAt,
    })
    .from(releases)
    .innerJoin(courses, eq(courses.id, releases.docId))
    .where(and(eq(courses.ownerId, user.id), eq(courses.listed, true), isNull(courses.removedAt)))
    .orderBy(releases.docId, desc(releases.number))
  latest.sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime())
  return {
    maker: { ...makerOf(user)!, github: user.github },
    courses: latest.map(({ publishedAt, ...row }) => ({ ...row, name: row.name ?? row.id, publishedAt: toMs(publishedAt) })),
  }
}
