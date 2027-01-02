// The way to the admin system. How Syntax is run (the portal, an admin's tools, the record) is a system of its own with
// its own releases, in the private repository syntax-platform/syntax-admin. This server only knows who runs Syntax, and
// hands their calls on. It is also the only way in: the admin system has no address of its own on the internet.
import type { Db } from './db/index.ts'
import type { AuthConfig } from './auth.ts'
import { events, fail, type Fail } from './events.ts'
import { log } from './log.ts'
import { askAwake } from './wakes.ts'
import { arrive, isBanned, type Account } from './users.ts'

export type Power = 'owner' | 'admin'
/** The admin system: one request in, one answer out. It checks who is asking again, by itself. */
export type AdminSystem = (request: Request) => Promise<Response>

export interface Admin {
  /** Null for everyone who does not run Syntax, and for everyone while there is no admin system here. */
  powerOf(userId: string): Promise<Power | null>
  /** Hands a call on, as the person or the AI connection whose token it carries. */
  send(method: string, path: string, headers: Headers, body?: string): Promise<Response>
}

/** An owner is named in the hosting settings (SYNTAX_ADMIN_USER_IDS) and nowhere else, so nothing a website, an AI or a
 *  database row says can make one. An owner makes admins in the portal, and that is a role in `users`. */
export function powerOf(account: Pick<Account, 'id' | 'role' | 'bannedUntil'>, owners: readonly string[]): Power | null {
  if (owners.includes(account.id)) return 'owner'
  return account.role === 'admin' && !isBanned(account) ? 'admin' : null
}

const PASSED_ON = ['authorization', 'content-type', 'if-none-match', 'x-request-id']
const ANSWERED_WITH = ['content-type', 'cache-control', 'etag']

export function adminOf(db: Db, owners: readonly string[], system: AdminSystem | null): Admin {
  return {
    async powerOf(userId) {
      return system && powerOf(await arrive(db, userId), owners)
    },
    async send(method, path, headers, body) {
      if (!system) return Response.json({ code: 'not_found', error: 'There is nothing here.' }, { status: 404 })
      const passed = new Headers()
      for (const name of PASSED_ON) if (headers.has(name)) passed.set(name, headers.get(name)!)
      try {
        const answer = await system(new Request(`http://admin${path}`, { method, headers: passed, ...(body === undefined ? {} : { body }) }))
        const kept = new Headers()
        for (const name of ANSWERED_WITH) if (answer.headers.has(name)) kept.set(name, answer.headers.get(name)!)
        return new Response(answer.body, { status: answer.status, headers: kept })
      } catch (error) {
        log('error', 'admin.no_answer', { path, error: String(error) })
        return Response.json({ code: 'server_error', error: 'The admin system is starting again. Try once more in a minute.' }, { status: 503 })
      }
    },
  }
}

/**
 * Where SYNTAX_ADMIN_URL says it is. On Railway that is an address only Syntax's own services can reach. In Dev and in
 * tests it is a file, run inside this process, because their database lets only one process in.
 */
export async function openAdminSystem(at: string | undefined, db: Db, auth: AuthConfig, owners: readonly string[], site: string): Promise<AdminSystem | null> {
  if (!at) return null
  if (at.startsWith('file:')) return ((await import(at)) as { beside(db: Db, auth: AuthConfig, owners: readonly string[], site: string): Promise<AdminSystem> }).beside(db, auth, owners, site)
  const base = at.replace(/\/+$/, '')
  return async request => {
    const { pathname, search } = new URL(request.url)
    const { method, headers } = request
    return askAwake(base + pathname + search, { method, headers, body: request.body && await request.text() }, WAITS)
  }
}

/** It sleeps while nobody has the portal open, and wakes in about 5 seconds. The app waits 20 for the portal (portal.ts). */
const WAITS = { wakesMs: 15_000, takesMs: 25_000 }

/** What the admin system tells open pages about, once its change is saved. Anything else it says is not listened to. */
const HEARD = new Set(['unpublished', 'course', 'access', 'run', 'connection_revoked'])
/** The Postgres channel it speaks on. */
export const ADMIN_CHANNEL = 'syntax_admin'
export function hearAdmin(message: string): void {
  try {
    const [event, ...about] = JSON.parse(message) as [string, ...never[]]
    if (HEARD.has(event)) events.emit(event as 'unpublished', ...(about as unknown as [string]))
  } catch (error) {
    log('warn', 'admin.not_understood', { error: String(error) })
  }
}

export interface AdminTools {
  instructions: string
  tools: { name: string; title?: string; description: string; inputSchema: { type: 'object' } & Record<string, unknown>; annotations?: Record<string, boolean> }[]
  skills: { name: string; description: string; text: string; body: string }[]
}

/** The tools and skills an admin's AI has beside the course ones. The admin system decides what they are and what they do. */
export async function adminTools(admin: Admin, headers: Headers): Promise<AdminTools & { call(name: string, input: Record<string, unknown>): Promise<{ text: string; refused?: boolean }> } | Fail> {
  const found = await admin.send('GET', '/ai', headers)
  const about = await found.json().catch(() => null) as AdminTools & { error?: string } | null
  if (!found.ok || !about) return fail(409, about?.error ?? 'The admin system did not answer. Try again in a minute.')
  return {
    ...about,
    async call(name, input) {
      const sent = new Headers(headers)
      sent.set('content-type', 'application/json')
      const answer = await admin.send('POST', `/ai/${encodeURIComponent(name)}`, sent, JSON.stringify(input))
      const said = await answer.json().catch(() => null) as { text?: string; refused?: boolean; error?: string } | null
      return typeof said?.text === 'string' ? { text: said.text, refused: said.refused } : { text: said?.error ?? 'The admin system did not answer. Look at how things are before you try again.', refused: true }
    },
  }
}
