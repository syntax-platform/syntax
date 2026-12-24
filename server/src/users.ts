// An account's life: made the first time someone signs in, noted when it is used, banned and let back, and deleted.
import { createHash } from 'node:crypto'
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { Db } from './db/index.ts'
import { aiConnections, courses, userDays, users } from './db/schema.ts'
import { events } from './events.ts'
import { log } from './log.ts'

/** An account's id as others see it, so the Clerk sign-in id itself is never public. */
export const publicMakerId = (userId: string) =>
  createHash('sha256').update(userId).digest('base64url').slice(0, 16)

/**
 * Ensures a row exists in `users` for this Clerk user id. Safe to call on every authenticated
 * interaction or before adding a collaborator by user id.
 */
export async function ensureUser(db: Pick<Db, 'insert'>, userId: string): Promise<void> {
  const now = new Date()
  await db
    .insert(users)
    .values({
      id: userId,
      publicId: publicMakerId(userId),
      createdAt: now,
      updatedAt: now,
    })
    // On any key: someone new sends several requests at once, and the public id is as taken as the id then.
    .onConflictDoNothing()
}

/** The end of a ban that has none. */
export const FOREVER = new Date('9999-12-31T00:00:00.000Z')
/** How often one account's last visit is written down. */
const SEEN_EVERY_MS = 5 * 60_000

export type Account = Pick<typeof users.$inferSelect, 'id' | 'role' | 'bannedUntil' | 'banReason'>

/** Someone signed in and called: their account, made if it is new, with today noted as a day they were here. */
export async function arrive(db: Db, userId: string): Promise<Account> {
  const read = () => db
    .select({ id: users.id, role: users.role, bannedUntil: users.bannedUntil, banReason: users.banReason, lastSeenAt: users.lastSeenAt })
    .from(users).where(eq(users.id, userId))
  let [account] = await read()
  if (!account) {
    await ensureUser(db, userId)
    ;[account] = await read()
  }
  const now = new Date()
  const seen = account!.lastSeenAt
  // The day too: someone here at midnight is here on both days.
  if (!seen || now.getTime() - seen.getTime() > SEEN_EVERY_MS || seen.getUTCDate() !== now.getUTCDate()) {
    await db.update(users).set({ lastSeenAt: now }).where(eq(users.id, userId))
    await db.insert(userDays).values({ userId, day: now.toISOString().slice(0, 10) }).onConflictDoNothing()
  }
  return account!
}

export const isBanned = (account: Pick<Account, 'bannedUntil'>) => account.bannedUntil !== null && account.bannedUntil.getTime() > Date.now()

/** What a banned person is told, by every door. */
export function bannedWords({ bannedUntil, banReason }: Account): string {
  const until = bannedUntil!.getTime() === FOREVER.getTime() ? '' : ` until ${bannedUntil!.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}`
  return `This account is banned from making and sharing on Syntax${until}.${banReason ? ` The reason: ${/[.!?]$/.test(banReason) ? banReason : `${banReason}.`}` : ''} You can still learn.`
}

/** For a query over `courses`: the owner is not banned, so what they published may be shown. */
export const ownerNotBanned = sql`not exists (select 1 from ${users} as owner where owner.id = ${courses.ownerId} and owner.banned_until > now())`

/**
 * Permanently deletes a user row, and relies on Postgres foreign keys (`ON DELETE CASCADE` on owned tables and
 * `ON DELETE SET NULL` on other people's course history) to clean up cleanly.
 * Also announces connection revocations and course access loss to live rooms and MCP sessions.
 */
export async function deleteAccount(db: Db, userId: string): Promise<{ deleted: boolean }> {
  const [ownedCourses, activeConnections] = await Promise.all([
    db.select({ id: courses.id }).from(courses).where(eq(courses.ownerId, userId)),
    db
      .select({ id: aiConnections.id })
      .from(aiConnections)
      .where(and(eq(aiConnections.userId, userId), isNull(aiConnections.revokedAt))),
  ])

  const removed = await db.delete(users).where(eq(users.id, userId)).returning({ id: users.id })
  if (removed.length === 0) return { deleted: false }

  for (const conn of activeConnections) {
    events.emit('connection_revoked', conn.id, userId)
  }
  for (const course of ownedCourses) {
    events.emit('access', course.id)
  }
  log('info', 'user.deleted', {
    userId,
    courses: ownedCourses.length,
    connections: activeConnections.length,
  })
  return { deleted: true }
}
