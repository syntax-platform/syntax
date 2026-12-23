// The one place the course server mounts Syntax's MCP, which lives in its own repository (syntax-platform/syntax-mcp).
// Two released versions of it are installed side by side, Stable's and Beta's, and a connection gets the one of the
// website it was made on, at the same address. This tells the MCP who is calling, and runs its actions through the
// same door as everything else (door.ts). Without this file and its line in main.ts, the server runs as before.
import type { Context, Hono } from 'hono'
import { createMcp as stable, type Connection, type SignIn } from 'mcp-stable'
import { createMcp as beta } from 'mcp-beta'
import type { AdminDoor } from './admin/door.ts'
import { adminTools } from './admin/mcp.ts'
import type { Db } from './db/index.ts'
import type { McpChannel } from './db/schema.ts'
import { authenticate, type AuthConfig, type Caller } from './auth.ts'
import { setRun, type Actor } from './courses.ts'
import { runAction } from './door.ts'
import { log } from './log.ts'
import { ADMIN_MCP, type OAuthUrls } from './oauth.ts'
import { connectionCalled, connectionLeft, connectionSeen } from './presence.ts'
import { publishCourse } from './releases.ts'
import { arrive, bannedWords, isBanned } from './users.ts'

const MCP: Record<McpChannel, typeof stable> = { stable, beta }
const WRITES = new Set(['create_course', 'edit_course', 'undo', 'redo'])

type AiCaller = Extract<Caller, { via: 'connection' }>
const no = (reason: string) => ({ ok: false as const, reason })

export function mountMcp(app: Pick<Hono<any>, 'all'>, db: Db, auth: AuthConfig, urls: OAuthUrls, admin: AdminDoor): void {
  async function callerOf(c: Context): Promise<{ ok: true; caller: AiCaller } | { ok: false; reason: string }> {
    const checked = await authenticate(db, auth, /^Bearer\s+(\S+)$/i.exec(c.req.header('authorization') ?? '')?.[1])
    if (!checked.ok) return checked
    const { caller } = checked
    if (caller.via !== 'connection') return no('an AI app connects with its own access token')
    const account = await arrive(db, caller.userId)
    return isBanned(account) ? no(bannedWords(account)) : { ok: true, caller }
  }

  function connectionOf(caller: AiCaller): Connection {
    const { userId, connectionId, app: aiName } = caller
    return {
      id: connectionId,
      aiName,
      seen(what) {
        if (what === 'left') connectionLeft(connectionId)
        else if (what === 'called') connectionCalled(connectionId, userId, db)
        else connectionSeen(connectionId, userId)
      },
      async act(action, input, by, runId) {
        const ai: Actor = { kind: 'ai', id: userId, connectionId, aiName, runId }
        // What the person does in the card is theirs and outside the AI's run, so undo_run never takes it
        // back. Allowing publishing names the connection the permission is for.
        const person: Actor = { kind: 'person', id: userId, ...(action === 'allow_publish' ? { connectionId } : {}) }
        const done = await runAction(db, caller, by === 'ai' ? ai : person, action, input, urls.site)
        // A run is Working only while a write is made: a host never says when its AI stopped.
        if (done.ok && WRITES.has(action)) {
          await setRun(db, ai, runId, { status: 'finished' }).catch(error => log('error', 'mcp.run_not_settled', { runId, error: String(error) }))
        }
        return done
      },
    }
  }

  const answer = (c: Context, path: string, channel: McpChannel, signed: SignIn, own: Pick<Parameters<typeof stable>[0], 'name' | 'more'> = {}) =>
    MCP[channel]({
      ...own,
      site: urls.site,
      signInAt: `${urls.server}/.well-known/oauth-protected-resource${path}`,
      origins: [...auth.origins, new URL(urls.server).origin],
      log,
      signIn: async () => signed,
    })(c.req.raw)

  app.all('/mcp', async c => {
    const who = await callerOf(c)
    return answer(c, '/mcp', who.ok ? who.caller.channel : 'stable', who.ok ? { ok: true, connection: connectionOf(who.caller) } : who)
  })

  // Asked again at every call: someone who stops being an admin is one no longer at the next.
  app.all(ADMIN_MCP, async c => {
    const who = await callerOf(c)
    if (!who.ok) return answer(c, ADMIN_MCP, 'stable', who)
    const { caller } = who
    const power = caller.scope === 'admin' ? await admin.admin(caller.userId) : null
    if (!power) {
      log('warn', 'admin.mcp_refused', { userId: caller.userId, connectionId: caller.connectionId, scope: caller.scope })
      return answer(c, ADMIN_MCP, 'stable', no('this address is for an admin of Syntax who connected their AI here'))
    }
    const asked = { ...power, ai: { connectionId: caller.connectionId, name: caller.app } }
    return answer(c, ADMIN_MCP, caller.channel, { ok: true, connection: connectionOf(caller) }, {
      name: 'syntax-admin',
      more: adminTools(admin, asked, urls.site, (courseId, note) => publishCourse(db, courseId, caller.userId, note)),
    })
  })
}
