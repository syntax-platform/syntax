// The one place the course server mounts Syntax's MCP (packages/mcp). An AI connected from Beta's website gets that one,
// as it is in this repository. Every other gets Stable's, the last one that proved itself, kept as one built file
// (server/mcp/stable.tgz, made by scripts/mcp/stable.mjs). Both answer at the same address. This tells the MCP who is
// calling, and runs its actions through the same door as everything else (door.ts). Without this file and its line in
// main.ts, the server runs as before.
import { asCalledToday, type ActionName } from '@syntax-platform/course/actions'
import { createMcp as beta, VERSION as betaVersion, type Connection, type SignIn } from '@syntax-platform/mcp'
import type { Context, Hono } from 'hono'
import { createMcp as stable, VERSION as stableVersion } from 'mcp-stable'
import { z } from 'zod'
import { adminTools, type Admin } from './admin.ts'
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

const MCP = { stable, beta } as Record<McpChannel, typeof beta>
const WRITES = new Set(['create_course', 'write_lesson', 'edit_course', 'undo', 'redo'])

type AiCaller = Extract<Caller, { via: 'connection' }>
/** On an admin's connection this takes the place of the course tool that waits for the person. */
const PUBLISH = z.object({
  courseId: z.string().min(1).max(100).describe('One of the admin\'s own courses, from list_courses.'),
  note: z.string().max(500).optional().describe('What changed, for the people who have the course.'),
})
const PUBLISH_TOOL = {
  name: 'publish_course', title: 'Publish Course', inputSchema: z.toJSONSchema(PUBLISH, { io: 'input' }) as { type: 'object' },
  description: 'Publish one of the admin\'s own courses, or its newest version, to Community at once. Only when the admin asked for it.',
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
}

const no = (reason: string) => ({ ok: false as const, reason })

export function mountMcp(app: Pick<Hono<any>, 'all' | 'get'>, db: Db, auth: AuthConfig, urls: OAuthUrls, admin: Admin): void {
  // Which releases of the MCP this server answers with, for a release to check and a person to read.
  app.get('/mcp/versions', c => c.json({ stable: stableVersion, beta: betaVersion }))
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
        const ai: Actor = { kind: 'ai', id: userId, connectionId, aiName, runId, tools: caller.channel }
        // What the person does in the card is theirs and outside the AI's run, so undo_run never takes it
        // back. Allowing publishing names the connection the permission is for.
        const person: Actor = { kind: 'person', id: userId, ...(action === 'allow_publish' ? { connectionId } : {}) }
        // Stable's MCP may be older than this server.
        const now = asCalledToday(action, input)
        const done = await runAction(db, caller, by === 'ai' ? ai : person, now.name as ActionName, now.input, urls.site)
        // A run is Working only while a write is made: a host never says when its AI stopped.
        if (done.ok && WRITES.has(action)) {
          await setRun(db, ai, runId, { status: 'finished' }).catch(error => log('error', 'mcp.run_not_settled', { runId, error: String(error) }))
        }
        return done
      },
    }
  }

  const answer = (c: Context, path: string, channel: McpChannel, signed: SignIn, own: Pick<Parameters<typeof beta>[0], 'name' | 'more'> = {}) =>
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
    const power = caller.scope === 'admin' ? await admin.powerOf(caller.userId) : null
    if (!power) {
      log('warn', 'admin.mcp_refused', { userId: caller.userId, connectionId: caller.connectionId, scope: caller.scope })
      return answer(c, ADMIN_MCP, 'stable', no('this address is for an admin of Syntax who connected their AI here'))
    }
    const theirs = await adminTools(admin, c.req.raw.headers)
    if ('ok' in theirs) return answer(c, ADMIN_MCP, caller.channel, { ok: false, reason: theirs.error, status: 503 })
    return answer(c, ADMIN_MCP, caller.channel, { ok: true, connection: connectionOf(caller) }, {
      name: 'syntax-admin',
      more: {
        ...theirs,
        tools: [...theirs.tools, PUBLISH_TOOL],
        async call(name, input) {
          if (name !== 'publish_course') return theirs.call(name, input)
          const checked = PUBLISH.safeParse(input)
          if (!checked.success) return { text: `${checked.error.issues[0]!.path.join('.')}: ${checked.error.issues[0]!.message}`, refused: true }
          const done = await publishCourse(db, checked.data.courseId, caller.userId, checked.data.note)
          return done.ok ? { text: `Published as release ${done.number}. It is in Community now.` } : { text: [done.error, done.next].filter(Boolean).join('\n'), refused: true }
        },
      },
    })
  })
}
