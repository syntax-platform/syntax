// The one place the course server mounts Syntax's MCP (packages/mcp). This tells the MCP who is calling, and runs its
// actions through the same door as everything else (door.ts). Without this file and its line in main.ts, the server
// runs as before.
import { plainly } from '@syntax-platform/course'
import { createMcp, type Connection, type SignIn } from '@syntax-platform/mcp'
import type { Context, Hono } from 'hono'
import { z } from 'zod'
import { adminTools, type Admin } from './admin.ts'
import type { Db } from './db/index.ts'
import { authenticate, type AuthConfig, type Caller } from './auth.ts'
import { setRun, type Actor } from './courses.ts'
import { runAction } from './door.ts'
import { log } from './log.ts'
import { ADMIN_MCP, type OAuthUrls } from './oauth.ts'
import { connectionCalled, connectionLeft, connectionSeen } from './presence.ts'
import { publishCourse } from './releases.ts'
import { arrive, bannedWords, isBanned } from './users.ts'

const WRITES = new Set(['create_course', 'write_lesson', 'edit_course', 'undo', 'redo'])

type AiCaller = Extract<Caller, { via: 'connection' }>
/** On an admin's connection this takes the place of the course tool that waits for the person. */
const PUBLISH = z.object({
  courseId: z.string().min(1).max(100).describe('One of the admin\'s own courses, from list_courses.'),
  note: z.string().max(500).optional().describe('What changed, for the people who have the course.'),
})
const PUBLISH_TOOL = {
  name: 'publish_course', title: 'Publish Course', inputSchema: z.toJSONSchema(PUBLISH, { io: 'input' }) as { type: 'object' },
  description: 'Publish one of the admin\'s own courses, or its newest version, at once. Anyone can then find it in Search and add it. Only when the admin asked for it.',
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
}

/** An admin's skills, for an AI app that cannot open them. */
const GUIDE = z.object({ topic: z.string().max(100).optional().describe('One of the topics. Leave it out to start.') })
const guideTool = (skills: readonly { name: string }[]) => ({
  name: 'guide', title: 'Guide', inputSchema: z.toJSONSchema(GUIDE, { io: 'input' }) as { type: 'object' },
  description: `How an admin's jobs are done well. Topics: ${skills.map(({ name }) => name).join(', ')}.`,
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
})

const no = (reason: string) => ({ ok: false as const, reason })

export function mountMcp(app: Pick<Hono<any>, 'all' | 'get'>, db: Db, auth: AuthConfig, urls: OAuthUrls, admin: Admin): void {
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

  const answer = (c: Context, path: string, signed: SignIn, own: Pick<Parameters<typeof createMcp>[0], 'name' | 'more'> = {}) =>
    createMcp({
      ...own,
      site: urls.site,
      signInAt: `${urls.server}/.well-known/oauth-protected-resource${path}`,
      origins: [...auth.origins, new URL(urls.server).origin],
      log,
      signIn: async () => signed,
    })(c.req.raw)

  app.all('/mcp', async c => {
    const who = await callerOf(c)
    return answer(c, '/mcp', who.ok ? { ok: true, connection: connectionOf(who.caller) } : who)
  })

  // Asked again at every call: someone who stops being an admin is one no longer at the next.
  app.all(ADMIN_MCP, async c => {
    const who = await callerOf(c)
    if (!who.ok) return answer(c, ADMIN_MCP, who)
    const { caller } = who
    const power = caller.scope === 'admin' ? await admin.powerOf(caller.userId) : null
    if (!power) {
      log('warn', 'admin.mcp_refused', { userId: caller.userId, connectionId: caller.connectionId, scope: caller.scope })
      return answer(c, ADMIN_MCP, no('this address is for an admin of Syntax who connected their AI here'))
    }
    const theirs = await adminTools(admin, c.req.raw.headers)
    if ('ok' in theirs) return answer(c, ADMIN_MCP, { ok: false, reason: theirs.error, status: 503 })
    return answer(c, ADMIN_MCP, { ok: true, connection: connectionOf(caller) }, {
      name: 'syntax-admin',
      more: {
        ...theirs,
        tools: [...theirs.tools, ...(theirs.skills.length ? [guideTool(theirs.skills)] : []), PUBLISH_TOOL],
        async call(name, input) {
          if (name === 'guide' && theirs.skills.length) {
            const topic = GUIDE.safeParse(input).data?.topic ?? theirs.skills[0]!.name
            const skill = theirs.skills.find(one => one.name === topic)
            return skill ? { text: skill.body } : { text: `No topic "${topic}". The topics are: ${theirs.skills.map(one => one.name).join(', ')}.`, refused: true }
          }
          if (name !== 'publish_course') return theirs.call(name, input)
          const checked = PUBLISH.safeParse(input, { error: plainly })
          if (!checked.success) return { text: `${checked.error.issues[0]!.path.join('.')}: ${checked.error.issues[0]!.message}`, refused: true }
          const done = await publishCourse(db, checked.data.courseId, caller.userId, checked.data.note)
          return done.ok ? { text: `Published as release ${done.number}. Anyone can find it in Search now.` } : { text: [done.error, done.next].filter(Boolean).join('\n'), refused: true }
        },
      },
    })
  })
}
