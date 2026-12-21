// Parent user lifecycle: transparent ensureUser on authenticated interactions and cascading account deletion.
import { createHash } from 'node:crypto'
import { and, eq, inArray, isNull } from 'drizzle-orm'
import type { Db } from './db/index.ts'
import { aiConnections, courses, releases, users, type UserRole } from './db/schema.ts'
import { events } from './events.ts'
import { log } from './log.ts'

/** An account's id as others see it, so the Clerk sign-in id itself is never public. */
export const publicMakerId = (userId: string) =>
  createHash('sha256').update(userId).digest('base64url').slice(0, 16)

/**
 * Ensures a row exists in `users` for this Clerk user id. Safe to call on every authenticated
 * interaction or before adding a collaborator by user id.
 */
export async function ensureUser(
  db: Pick<Db, 'insert'>,
  userId: string,
  options: { role?: UserRole } = {},
): Promise<void> {
  const now = new Date()
  await db
    .insert(users)
    .values({
      id: userId,
      publicId: publicMakerId(userId),
      role: options.role ?? 'learner',
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing({ target: users.id })
}

/**
 * Permanently deletes a user row and the releases of their courses, and relies on Postgres foreign keys (`ON DELETE CASCADE` on owned
 * tables and `ON DELETE SET NULL` on other people's course history) to clean up cleanly.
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

  const removed = await db.transaction(async tx => {
    const owned = tx.select({ id: courses.id }).from(courses).where(eq(courses.ownerId, userId))
    await tx.delete(releases).where(and(eq(releases.docType, 'course'), inArray(releases.docId, owned)))
    return tx.delete(users).where(eq(users.id, userId)).returning({ id: users.id })
  })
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
