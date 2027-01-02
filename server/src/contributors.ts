// Who on GitHub helps to make Syntax, and which account is theirs. An admin says so now (the portal, set_contributor); a
// sign-in with GitHub can say it later through the same step.
import { and, asc, eq, isNotNull, sql } from 'drizzle-orm'
import type { Maker } from '@syntax-platform/course/actions'
import type { Db } from './db/index.ts'
import { users } from './db/schema.ts'
import { fail, type Done } from './events.ts'
import { makerOf } from './makers.ts'
import { isBanned } from './users.ts'

/** GitHub's own rule: letters, numbers and single hyphens, up to 39, and none at either end. */
const GITHUB_NAME = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i

/** Gives an account its name on GitHub, or takes it away with null. A name belongs to one account at a time. */
export async function setContributor(db: Pick<Db, 'select' | 'update'>, userId: string, github: string | null): Promise<Done<{ github: string | null }>> {
  const name = github === null ? null : github.trim().replace(/^@/, '')
  if (name !== null && !GITHUB_NAME.test(name)) return fail(422, 'Write the name as it is on GitHub, such as octocat.')
  if (name !== null) {
    const [taken] = await db.select({ id: users.id }).from(users).where(eq(sql`lower(${users.github})`, name.toLowerCase()))
    if (taken && taken.id !== userId) return fail(409, `${name} already belongs to another account. Take it away there first.`)
  }
  const [saved] = await db.update(users).set({ github: name, updatedAt: new Date() }).where(eq(users.id, userId)).returning({ id: users.id })
  return saved ? { ok: true, github: name } : fail(404, 'There is no such account.')
}

/** Everybody on GitHub with an account that has a public profile. */
export async function listContributors(db: Db): Promise<{ github: string; maker: Maker }[]> {
  const rows = await db.select().from(users).where(and(isNotNull(users.github), isNotNull(users.displayName))).orderBy(asc(users.createdAt))
  return rows.filter(row => !isBanned(row)).map(row => ({ github: row.github!, maker: makerOf(row)! }))
}
