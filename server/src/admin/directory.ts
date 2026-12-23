// The names, addresses and pictures people sign in with. Clerk keeps them, not Syntax's database, so they are asked for
// when an admin looks at the portal and never given to an AI. Without CLERK_SECRET_KEY the portal shows maker names only.
import { createClerkClient } from '@clerk/backend'
import { log } from '../log.ts'

export interface SignInDetails { name: string | null; email: string | null; picture: string | null }
export interface Directory {
  of(userIds: string[]): Promise<Map<string, SignInDetails>>
  /** The accounts whose name or address holds these words. */
  find(words: string): Promise<string[]>
}

const KEPT_MS = 5 * 60_000
const MOST = 100

export function clerkDirectory(secretKey: string): Directory {
  const { users } = createClerkClient({ secretKey })
  const kept = new Map<string, { details: SignInDetails; until: number }>()
  const failed = (error: unknown) => log('warn', 'admin.directory_failed', { reason: error instanceof Error ? error.name : 'unknown' })
  return {
    async of(userIds) {
      const now = Date.now()
      for (const [id, entry] of kept) if (entry.until <= now) kept.delete(id)
      const missing = userIds.filter(id => !kept.has(id)).slice(0, MOST)
      if (missing.length) {
        const found = await users.getUserList({ userId: missing, limit: MOST }).catch(failed)
        for (const user of found?.data ?? []) {
          kept.set(user.id, {
            until: now + KEPT_MS,
            details: { name: user.fullName, email: user.primaryEmailAddress?.emailAddress ?? null, picture: user.imageUrl || null },
          })
        }
      }
      return new Map(userIds.flatMap(id => (kept.has(id) ? [[id, kept.get(id)!.details]] : [])))
    },
    async find(words) {
      const found = await users.getUserList({ query: words, limit: MOST }).catch(failed)
      return found?.data.map(user => user.id) ?? []
    },
  }
}
