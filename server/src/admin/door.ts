// The one door for running Syntax. The portal and the admin MCP both come through here: who is asking is checked, an
// AI's change is let through, held for an admin to agree to, or refused, and every change is saved together with its
// line in the record. Nothing else changes another person's things.
import { randomUUID } from 'node:crypto'
import { and, eq, gt, isNull, sql } from 'drizzle-orm'
import type { Db } from '../db/index.ts'
import { adminActions, adminRequests, courses, users } from '../db/schema.ts'
import { fail, type Fail } from '../events.ts'
import { log } from '../log.ts'
import { arrive } from '../users.ts'
import { backOf, CHANGE, type Admin, type Site } from './changes.ts'
import { CHANGES, READS, type ChangeAnswer, type ChangeName, type Gate, type ReadAnswers, type ReadName } from './contract.ts'
import type { Directory } from './directory.ts'
import { powerOf } from './power.ts'
import { read } from './reads.ts'

/** How many changes one AI may make, or ask for, in an hour. A mistake then stays small enough to undo. */
export const AI_CHANGES_AN_HOUR = 30
const REQUEST_KEPT_MS = 3 * 86_400_000

export type AdminResult<T = object> = { ok: true; answer: T } | Fail

export interface AdminDoor {
  /** Who this is, or null for everyone who does not run Syntax. */
  admin(userId: string): Promise<Pick<Admin, 'id' | 'power'> | null>
  read<N extends ReadName>(admin: Admin, name: N, input: unknown): Promise<AdminResult<ReadAnswers[N]>>
  change(admin: Admin, name: ChangeName, input: unknown): Promise<AdminResult<ChangeAnswer>>
  /** An admin, in the portal, agrees to what an AI asked for, or says no. */
  decide(admin: Admin, requestId: string, agree: boolean): Promise<AdminResult<ChangeAnswer | { done: false }>>
}

type Parsed = { ok: true; input: Record<string, unknown> } | Fail
function parse(definition: { input: { safeParse(value: unknown): any } }, raw: unknown): Parsed {
  const checked = definition.input.safeParse(raw ?? {})
  if (checked.success) return { ok: true, input: checked.data }
  const issue = checked.error.issues[0]
  return fail(400, `${issue.path.join('.') || 'The input'}: ${issue.message}`)
}

/** Thrown to leave a transaction with a refusal, so that nothing of it is kept. */
class Refused extends Error {
  readonly why: Fail
  constructor(why: Fail) { super(why.error); this.why = why }
}

export function adminDoor(db: Db, site: Site, directory: Directory | null): AdminDoor {
  const gateOf = (name: ChangeName, input: Record<string, unknown>): Gate => {
    const { ai } = CHANGES[name]
    return typeof ai === 'function' ? ai(input) : ai
  }

  async function nameOf(input: Record<string, unknown>): Promise<string | null> {
    if (typeof input.personId === 'string') return (await db.select({ name: users.displayName }).from(users).where(eq(users.publicId, input.personId)))[0]?.name ?? null
    if (typeof input.courseId === 'string') return (await db.select({ name: courses.name }).from(courses).where(eq(courses.id, input.courseId)))[0]?.name ?? null
    return null
  }

  /** One change and its line in the record, both or neither. `asked` is the request it came from. */
  async function make(admin: Admin, name: ChangeName, input: Record<string, unknown>, asked?: { id: string; aiName: string }): Promise<AdminResult<ChangeAnswer>> {
    try {
      const { changed, actionId } = await db.transaction(async tx => {
        const refuseTo = <T extends object>(value: T | Fail): T => {
          if ('ok' in value && value.ok === false) throw new Refused(value as Fail)
          return value as T
        }
        if (asked) {
          // Two admins pressing at once: the second finds it decided.
          const [taken] = await tx.update(adminRequests).set({ decidedAt: new Date(), agreed: true })
            .where(and(eq(adminRequests.id, asked.id), isNull(adminRequests.decidedAt))).returning({ id: adminRequests.id })
          if (!taken) throw new Refused(fail(409, 'This was already decided.'))
        }
        const undoing = name === 'undo_action' ? refuseTo(await backOf(tx as unknown as Db, String(input.actionId))) : null
        const action = undoing?.name ?? (name as Exclude<ChangeName, 'undo_action'>)
        const given = undoing?.input ?? input
        const definition = CHANGES[action]
        if ('owner' in definition && admin.power !== 'owner') throw new Refused(fail(403, 'Only an owner of Syntax can do this.'))
        const changed = refuseTo(await CHANGE[action](tx as unknown as Db, admin, site, given))
        const actionId = randomUUID()
        await tx.insert(adminActions).values({
          id: actionId, at: new Date(), adminId: admin.id,
          connectionId: admin.ai?.connectionId, aiName: admin.ai?.name ?? asked?.aiName,
          action, targetKind: changed.target.kind, targetId: changed.target.id, targetName: changed.target.name,
          reason: typeof given.reason === 'string' ? given.reason : null, back: changed.back, undoes: undoing ? String(input.actionId) : null,
        })
        return { changed, actionId }
      })
      log('info', 'admin.changed', { action: name, actionId, adminId: admin.id, target: changed.target.id, byAi: Boolean(admin.ai) })
      changed.after?.()
      return { ok: true, answer: { done: true, actionId, canUndo: changed.back !== null } }
    } catch (error) {
      if (!(error instanceof Refused)) throw error
      log('warn', 'admin.change_refused', { action: name, adminId: admin.id, status: error.why.status, byAi: Boolean(admin.ai) })
      return error.why
    }
  }

  /** Counted together, so that an AI cannot get past the limit by asking instead of doing. */
  async function tooMany(connectionId: string): Promise<boolean> {
    const since = sql`now() - interval '1 hour'`
    const [made, asked] = await Promise.all([
      db.$count(adminActions, and(eq(adminActions.connectionId, connectionId), gt(adminActions.at, since))),
      db.$count(adminRequests, and(eq(adminRequests.connectionId, connectionId), gt(adminRequests.askedAt, since))),
    ])
    return made + asked >= AI_CHANGES_AN_HOUR
  }

  return {
    async admin(userId) {
      const account = await arrive(db, userId)
      const power = powerOf(account, site)
      return power && { id: userId, power }
    },

    async read(admin, name, raw) {
      const parsed = parse(READS[name], raw)
      if (!parsed.ok) return parsed
      const found = await read(db, { adminId: admin.id, owners: site.owners, directory, byAi: Boolean(admin.ai) }, name, parsed.input)
      return 'ok' in found ? found : { ok: true, answer: found }
    },

    async change(admin, name, raw) {
      const definition = CHANGES[name]
      const parsed = parse(definition, raw)
      if (!parsed.ok) return parsed
      const { input } = parsed
      if ('owner' in definition && admin.power !== 'owner') return fail(403, 'Only an owner of Syntax can do this.')
      if (!admin.ai) return make(admin, name, input)

      let gate = gateOf(name, input)
      if (name === 'undo_action') {
        // Undoing is as serious as what it does: lifting a ban's lift is a ban.
        const back = await backOf(db, String(input.actionId))
        if ('ok' in back) return back
        gate = gateOf(back.name, back.input)
      }
      if (gate === 'never') return { ...fail(403, 'An AI cannot do this.'), next: `The admin does it themselves at ${site.url}/admin.` }
      if (await tooMany(admin.ai.connectionId)) {
        log('warn', 'admin.ai_limit', { connectionId: admin.ai.connectionId })
        return { ...fail(429, `You made ${AI_CHANGES_AN_HOUR} changes in the last hour, which is the most an AI may.`), next: 'Stop and tell the admin what you did and what is left.' }
      }
      if (gate === 'now') return make(admin, name, input)

      const requestId = randomUUID()
      const now = Date.now()
      await db.insert(adminRequests).values({
        id: requestId, askedAt: new Date(now), expiresAt: new Date(now + REQUEST_KEPT_MS), adminId: admin.id,
        connectionId: admin.ai.connectionId, aiName: admin.ai.name, action: name, input, targetName: await nameOf(input),
      })
      log('info', 'admin.asked', { action: name, requestId, adminId: admin.id })
      return { ok: true, answer: { done: false, requestId } }
    },

    async decide(admin, requestId, agree) {
      if (admin.ai) return fail(403, 'Only an admin, in the portal, can agree to this.')
      const [request] = await db.select().from(adminRequests).where(eq(adminRequests.id, requestId))
      if (!request) return fail(404, 'There is no such request.')
      if (request.decidedAt) return fail(409, 'This was already decided.')
      if (request.expiresAt.getTime() < Date.now()) return fail(409, 'This request is too old. The AI has to ask again.')
      if (agree) return make(admin, request.action as ChangeName, request.input, { id: requestId, aiName: request.aiName })
      const [said] = await db.update(adminRequests).set({ decidedAt: new Date(), agreed: false })
        .where(and(eq(adminRequests.id, requestId), isNull(adminRequests.decidedAt))).returning({ id: adminRequests.id })
      if (!said) return fail(409, 'This was already decided.')
      log('info', 'admin.request_refused', { requestId, adminId: admin.id })
      return { ok: true, answer: { done: false } }
    },
  }
}
