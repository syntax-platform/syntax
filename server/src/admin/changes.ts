// What an admin can change. Each change does its work inside the transaction that also records it (door.ts), and says
// what would put things back. What follows once it is saved, such as telling the course's open pages, is `after`.
import { and, desc, eq, isNotNull, isNull, sql } from 'drizzle-orm'
import type { Db } from '../db/index.ts'
import { adminActions, aiConnections, courses, problemReports, releases, users } from '../db/schema.ts'
import { events, fail, type Fail } from '../events.ts'
import { revokeConnection } from '../oauth.ts'
import { deleteAccount, FOREVER, isBanned } from '../users.ts'
import type { ChangeName, Power } from './contract.ts'
import { powerOf, type Owners } from './power.ts'

export interface Admin {
  id: string
  power: Power
  /** Their AI is doing this, not they themselves. */
  ai?: { connectionId: string; name: string }
}
export interface Changed {
  target: { kind: 'person' | 'course' | 'report'; id: string; name: string | null }
  back: { action: ChangeName; input: Record<string, unknown> } | null
  after?: () => void
}
export interface Site extends Owners { url: string }
type Input = Record<string, any>
type Work = (tx: Db, admin: Admin, site: Site, input: Input) => Promise<Changed | Fail>

const DAY_MS = 86_400_000

/** The account a change is about. Owners are out of reach, an admin is reached only by an owner, and nobody acts on themselves. */
async function personOf(tx: Db, admin: Admin, site: Site, personId: string, allowSelf = false) {
  const [row] = await tx.select().from(users).where(eq(users.publicId, personId)).for('update')
  if (!row) return fail(404, 'There is no account with that personId.')
  if (row.id === admin.id) return allowSelf ? { row } : fail(403, 'You cannot do this to your own account.')
  const power = powerOf(row, site)
  if (power === 'owner') return fail(403, 'This is an owner of Syntax. Only the hosting settings change an owner.')
  if (row.role === 'admin' && admin.power !== 'owner') return fail(403, 'This is an admin. Only an owner of Syntax can do this to an admin.')
  return { row }
}
const targetOf = (row: typeof users.$inferSelect): Changed['target'] => ({ kind: 'person', id: row.publicId!, name: row.displayName })

async function courseOf(tx: Db, courseId: string) {
  const [row] = await tx.select().from(courses).where(and(eq(courses.id, courseId), isNull(courses.removedAt))).for('update')
  return row ? { row, target: { kind: 'course' as const, id: row.id, name: row.name } } : fail(404, 'There is no course with that courseId.')
}

/** Everyone looking at the course, and its maker's own list, hear that it is or is not in Community. */
const tellCourse = ({ id, ownerId, version }: typeof courses.$inferSelect, listed: boolean) => () => {
  if (!listed) events.emit('unpublished', id)
  events.emit('course', { userId: ownerId, courseId: id, version, kind: listed ? 'publish' : 'unpublish', status: listed ? 'published' : 'draft', lastAi: null })
}

export const CHANGE: Record<Exclude<ChangeName, 'undo_action'>, Work> = {
  async approve_course(tx, _admin, _site, { courseId }) {
    const found = await courseOf(tx, courseId)
    if ('ok' in found) return found
    const [latest] = await tx.select({ number: releases.number }).from(releases).where(eq(releases.docId, courseId)).orderBy(desc(releases.number)).limit(1)
    if (!latest || !found.row.listed) return fail(409, 'This course is not published, so there is nothing to approve.')
    await tx.update(releases).set({ reviewedAt: new Date() }).where(and(eq(releases.docId, courseId), eq(releases.number, latest.number)))
    return { target: found.target, back: null }
  },

  async take_down_course(tx, _admin, _site, { courseId, reason }) {
    const found = await courseOf(tx, courseId)
    if ('ok' in found) return found
    if (found.row.takenDownAt) return fail(409, 'This course is already taken down.')
    if (!found.row.listed) return fail(409, 'This course is not published.')
    await tx.update(courses).set({ listed: false, takenDownAt: new Date(), takenDownReason: reason }).where(eq(courses.id, courseId))
    return { target: found.target, back: { action: 'put_back_course', input: { courseId } }, after: tellCourse(found.row, false) }
  },

  async put_back_course(tx, _admin, _site, { courseId }) {
    const found = await courseOf(tx, courseId)
    if ('ok' in found) return found
    if (!found.row.takenDownAt) return fail(409, 'This course is not taken down.')
    await tx.update(courses).set({ listed: true, takenDownAt: null, takenDownReason: null }).where(eq(courses.id, courseId))
    return {
      target: found.target, after: tellCourse(found.row, true),
      back: { action: 'take_down_course', input: { courseId, reason: found.row.takenDownReason ?? 'Taken down again.' } },
    }
  },

  async ban_person(tx, admin, site, { personId, reason, days }) {
    const found = await personOf(tx, admin, site, personId)
    if ('ok' in found) return found
    const { row } = found
    if (row.role === 'admin') return fail(409, 'This is an admin. Take that away first, then ban the account.')
    if (isBanned(row)) return fail(409, 'This account is already banned. Lift the ban first to change it.')
    await tx.update(users).set({ bannedUntil: days === undefined ? FOREVER : new Date(Date.now() + days * DAY_MS), banReason: reason }).where(eq(users.id, row.id))
    return { target: targetOf(row), back: { action: 'lift_ban', input: { personId } } }
  },

  async lift_ban(tx, admin, site, { personId }) {
    const found = await personOf(tx, admin, site, personId)
    if ('ok' in found) return found
    const { row } = found
    if (!isBanned(row)) return fail(409, 'This account is not banned.')
    await tx.update(users).set({ bannedUntil: null, banReason: null }).where(eq(users.id, row.id))
    const left = row.bannedUntil!.getTime() === FOREVER.getTime() ? undefined : Math.max(1, Math.ceil((row.bannedUntil!.getTime() - Date.now()) / DAY_MS))
    return {
      target: targetOf(row),
      back: { action: 'ban_person', input: { personId, reason: row.banReason ?? 'Banned again.', ...(left === undefined ? {} : { days: left }) } },
    }
  },

  async disconnect_ai(tx, admin, site, { personId }) {
    const found = await personOf(tx, admin, site, personId)
    if ('ok' in found) return found
    const open = await tx.select({ id: aiConnections.id }).from(aiConnections).where(and(eq(aiConnections.userId, found.row.id), isNull(aiConnections.revokedAt)))
    if (!open.length) return fail(409, 'This account has no AI app connected.')
    for (const { id } of open) await revokeConnection(tx, found.row.id, id)
    return { target: targetOf(found.row), back: null }
  },

  async finish_report(tx, _admin, _site, { reportId, done }) {
    const [row] = await tx.update(problemReports).set({ doneAt: done ? new Date() : null })
      .where(and(eq(problemReports.id, reportId), done ? isNull(problemReports.doneAt) : isNotNull(problemReports.doneAt))).returning({ id: problemReports.id })
    if (!row) return fail(404, done ? 'There is no open report with that reportId.' : 'There is no finished report with that reportId.')
    return { target: { kind: 'report', id: row.id, name: null }, back: { action: 'finish_report', input: { reportId, done: !done } } }
  },

  async set_official(tx, admin, site, { personId, official }) {
    const found = await personOf(tx, admin, site, personId, true)
    if ('ok' in found) return found
    const { row } = found
    if (row.displayName === null) return fail(409, 'This account has no maker name yet. They choose one first.')
    if (row.official === official) return fail(409, official ? 'This account already has the official check.' : 'This account has no official check.')
    await tx.update(users).set({ official, updatedAt: new Date() }).where(eq(users.id, row.id))
    return { target: targetOf(row), back: { action: 'set_official', input: { personId, official: !official } } }
  },

  async set_admin(tx, admin, site, { personId, admin: make }) {
    const found = await personOf(tx, admin, site, personId)
    if ('ok' in found) return found
    const { row } = found
    if ((row.role === 'admin') === make) return fail(409, make ? 'This account is already an admin.' : 'This account is not an admin.')
    if (make && isBanned(row)) return fail(409, 'This account is banned. Lift the ban first.')
    await tx.update(users).set({ role: make ? 'admin' : 'learner', updatedAt: new Date() }).where(eq(users.id, row.id))
    if (!make) {
      const theirs = await tx.select({ id: aiConnections.id }).from(aiConnections)
        .where(and(eq(aiConnections.userId, row.id), eq(aiConnections.scope, 'admin'), isNull(aiConnections.revokedAt)))
      for (const { id } of theirs) await revokeConnection(tx, row.id, id)
    }
    return { target: targetOf(row), back: { action: 'set_admin', input: { personId, admin: !make } } }
  },

  async erase_person(tx, admin, site, { personId }) {
    const found = await personOf(tx, admin, site, personId)
    if ('ok' in found) return found
    if (found.row.role === 'admin') return fail(409, 'This is an admin. Take that away first, then erase the account.')
    await deleteAccount(tx, found.row.id)
    // The name goes too: the record keeps only that an account was erased, and why.
    return { target: { kind: 'person', id: personId, name: null }, back: null }
  },
}

/** Undoing: the change that puts one entry of the record back, or why it cannot be. */
export async function backOf(tx: Db, actionId: string) {
  const [row] = await tx.select().from(adminActions).where(eq(adminActions.id, actionId))
  if (!row) return fail(404, 'There is no action with that actionId.')
  if (!row.back) return fail(409, 'This cannot be undone.')
  // Only the newest change of its kind to the same thing: undoing an older one would throw the newer one away.
  const kinds = [row.action, row.back.action]
  const [newest] = await tx.select({ id: adminActions.id }).from(adminActions)
    .where(and(eq(adminActions.targetKind, row.targetKind), eq(adminActions.targetId, row.targetId), sql`${adminActions.action} in ${kinds}`))
    .orderBy(desc(adminActions.at), desc(adminActions.id)).limit(1)
  if (newest?.id !== row.id) return fail(409, 'Something newer replaced this, so it cannot be undone. Look at the record.')
  return { name: row.back.action as Exclude<ChangeName, 'undo_action'>, input: row.back.input }
}
