// The MCP endpoint (/mcp) on the course server: Streamable HTTP via the official MCP SDK.
// One tool per action in packages/course/src/actions.ts, each running through server/src/door.ts.
// One MCP session equals one run. Publishing, unpublishing, removing and restoring stay person-only.
import { randomUUID } from 'node:crypto'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js'
import { ACTIONS, inputJsonSchema, type ActionName } from '@syntax-platform/course/actions'
import { authenticate, type AuthConfig, type Caller } from './auth.ts'
import { events, readRun, setRun, type Actor, type Fail } from './courses.ts'
import type { Db } from './db/index.ts'
import { runAction } from './door.ts'
import { log } from './log.ts'
import type { OAuthUrls } from './oauth.ts'

const ACTION_NAMES = Object.keys(ACTIONS) as ActionName[]
const WRITE_ACTIONS = new Set<ActionName>(['create_course', 'edit_course', 'undo', 'redo'])

const TOOLS = ACTION_NAMES.map(name => ({
  name,
  description: ACTIONS[name].does,
  inputSchema: inputJsonSchema(name) as { type: 'object'; properties?: Record<string, object>; required?: string[] },
}))

export interface McpOptions {
  /** Idle timeout before an abandoned session closes itself and stops its run. Default 15 minutes. */
  idleMs?: number
  /** Maximum concurrent open MCP sessions per account. Default 16. */
  maxSessionsPerUser?: number
}

const DEFAULT_IDLE_MS = 15 * 60_000
const DEFAULT_MAX_SESSIONS_PER_USER = 16

interface Session {
  id: string
  runId: string
  userId: string
  connectionId: string | null
  aiName: string | null
  actor: Actor
  caller: Caller
  touchedRun: boolean
  idleTimer: NodeJS.Timeout | null
  server: Server
  transport: WebStandardStreamableHTTPServerTransport
}

function actorFrom(caller: Caller, runId: string): Actor {
  if (caller.via === 'connection') {
    return { kind: 'ai', id: caller.userId, connectionId: caller.connectionId, aiName: caller.app, runId }
  }
  return { kind: 'person', id: caller.userId, runId }
}

function formatRefusal(done: Fail, sessionRunId?: string): string {
  const lines = [done.error]
  if (done.problems?.length) {
    for (const p of done.problems.slice(0, 8)) {
      const fix = p.fix && p.fix !== p.message ? ` ${p.fix}` : ''
      lines.push(`- ${p.at}: ${p.message}${fix}`)
    }
    if (done.problems.length > 8) lines.push(`- and ${done.problems.length - 8} more problems.`)
  }
  if (sessionRunId && done.status === 403 && /belongs to someone else/i.test(done.error)) {
    lines.push(`Your current session runId is "${sessionRunId}".`)
  }
  return lines.join('\n')
}

function originAllowed(origin: string, auth: AuthConfig, urls: OAuthUrls): boolean {
  if (auth.origins.includes(origin)) return true
  try {
    return new URL(urls.server).origin === origin
  } catch {
    return false
  }
}

export function mcpRoutes(db: Db, auth: AuthConfig, urls: OAuthUrls, options: McpOptions = {}) {
  const idleMs = options.idleMs ?? DEFAULT_IDLE_MS
  const maxSessionsPerUser = options.maxSessionsPerUser ?? DEFAULT_MAX_SESSIONS_PER_USER
  const app = new Hono()
  const sessions = new Map<string, Session>()

  const clearIdle = (session: Session) => {
    if (session.idleTimer) {
      clearTimeout(session.idleTimer)
      session.idleTimer = null
    }
  }

  const endRunIfWorking = (session: Session, status: 'finished' | 'stopped') => {
    if (!session.touchedRun) return
    void readRun(db, session.runId).then(run => {
      if (run && run.status === 'working') {
        return setRun(db, session.actor, session.runId, { status })
      }
    }).catch(() => undefined)
  }

  const armIdle = (session: Session) => {
    clearIdle(session)
    session.idleTimer = setTimeout(() => {
      if (!sessions.delete(session.id)) return
      clearIdle(session)
      endRunIfWorking(session, 'stopped')
      log('info', 'mcp.session_idle_closed', { sessionId: session.id, runId: session.runId, userId: session.userId })
      void session.transport.close().catch(() => undefined)
      void session.server.close().catch(() => undefined)
    }, idleMs)
    session.idleTimer.unref()
  }

  // Disconnecting an AI immediately closes any active MCP session for that connection.
  const onRevoked = (connectionId: string) => {
    for (const [id, session] of sessions) {
      if (session.connectionId !== connectionId) continue
      sessions.delete(id)
      clearIdle(session)
      log('info', 'mcp.session_revoked', { sessionId: id, connectionId })
      void session.transport.close().catch(() => undefined)
      void session.server.close().catch(() => undefined)
    }
  }
  events.on('connection_revoked', onRevoked)

  // Defend against DNS rebinding and browser CSRF: if an Origin header is sent, it must be an allowed origin.
  app.use('*', async (c, next) => {
    const origin = c.req.header('origin')
    if (origin && !originAllowed(origin, auth, urls)) {
      log('warn', 'mcp.origin_refused', { origin })
      return c.json({ code: 'not_allowed', error: 'This origin is not allowed to reach Syntax MCP.' }, 403)
    }
    await next()
  })

  app.use(
    '*',
    cors({
      origin: (origin: string) => (originAllowed(origin, auth, urls) ? origin : null),
      allowHeaders: ['Authorization', 'Content-Type', 'mcp-session-id', 'mcp-protocol-version', 'last-event-id'],
      allowMethods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
      exposeHeaders: ['mcp-session-id'],
    }),
  )

  function createSession(caller: Caller): Session {
    const id = randomUUID()
    const runId = `mcp_${id.replace(/-/g, '').slice(0, 32)}`
    const actor = actorFrom(caller, runId)
    const server = new Server(
      { name: 'syntax-course-server', version: '0.1.0' },
      { capabilities: { tools: {} } },
    )

    const session: Session = {
      id,
      runId,
      userId: caller.userId,
      connectionId: caller.via === 'connection' ? caller.connectionId : null,
      aiName: caller.via === 'connection' ? caller.app : null,
      actor,
      caller,
      touchedRun: false,
      idleTimer: null,
      server,
      transport: null as unknown as WebStandardStreamableHTTPServerTransport,
    }

    server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }))

    server.setRequestHandler(CallToolRequestSchema, async request => {
      const name = request.params.name as ActionName
      if (!(name in ACTIONS)) {
        const publishHint = /publish/i.test(request.params.name)
          ? ' Only the person can publish a course; ask them to press Publish in Syntax.'
          : ''
        return {
          isError: true,
          content: [{ type: 'text', text: `Unknown tool "${request.params.name}".${publishHint} The tools are: ${ACTION_NAMES.join(', ')}.` }],
        }
      }
      const rawArgs = (request.params.arguments ?? {}) as Record<string, unknown>
      const args = name === 'undo_run' && !rawArgs.runId ? { ...rawArgs, runId: session.runId } : rawArgs
      const done = await runAction(db, session.caller, session.actor, name, args)
      if (!done.ok) {
        log('warn', 'mcp.tool_refused', { tool: name, code: done.code, status: done.status, runId: session.runId })
        return {
          isError: true,
          content: [{ type: 'text', text: formatRefusal(done, name === 'undo_run' ? session.runId : undefined) }],
        }
      }
      if (WRITE_ACTIONS.has(name)) session.touchedRun = true
      const run = session.touchedRun ? await readRun(db, session.runId) : null
      const answer = done.answer as Record<string, unknown>
      const courseId =
        (typeof args.courseId === 'string' ? args.courseId : null) ??
        (name === 'create_course' && typeof answer.id === 'string' ? answer.id : null) ??
        run?.courseId ??
        null
      const version = typeof answer.version === 'number' ? answer.version : null
      return {
        content: [{ type: 'text', text: JSON.stringify(done.answer) }],
        _meta: {
          syntax: {
            runId: session.runId,
            courseId,
            lessonId: run?.lessonId ?? (typeof args.lessonId === 'string' ? args.lessonId : null),
            pageId: run?.pageId ?? null,
            status: run?.status ?? null,
            version,
          },
        },
      }
    })

    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: () => id,
      onsessioninitialized: () => {
        sessions.set(id, session)
        armIdle(session)
        log('info', 'mcp.session_started', { sessionId: id, runId, userId: session.userId, connectionId: session.connectionId })
      },
      onsessionclosed: () => {
        const wasOpen = sessions.delete(id)
        clearIdle(session)
        if (wasOpen) endRunIfWorking(session, 'finished')
        log('info', 'mcp.session_closed', { sessionId: id, runId })
      },
    })
    session.transport = transport
    return session
  }

  app.all('/', async c => {
    const bearer = c.req.header('authorization')?.match(/^Bearer (.+)$/)?.[1]
    const checked = await authenticate(db, auth, bearer)
    if (!checked.ok) {
      log('warn', 'mcp.auth_refused', { reason: checked.reason })
      c.header('www-authenticate', `Bearer resource_metadata="${urls.server}/.well-known/oauth-protected-resource"`)
      return c.json({ code: 'not_signed_in', error: `Not signed in: ${checked.reason}.` }, 401)
    }
    const { caller } = checked
    const sessionId = c.req.header('mcp-session-id')
    if (sessionId) {
      const existing = sessions.get(sessionId)
      if (!existing || existing.userId !== caller.userId) {
        return c.json({ code: 'not_found', error: 'This MCP session has ended. Start a new session with initialize.' }, 404)
      }
      const connId = caller.via === 'connection' ? caller.connectionId : null
      if (existing.connectionId !== connId) {
        return c.json({ code: 'not_allowed', error: 'This MCP session belongs to another connection. Start a new session.' }, 403)
      }
      existing.caller = caller
      existing.actor = actorFrom(caller, existing.runId)
      armIdle(existing)
      return existing.transport.handleRequest(c.req.raw)
    }
    if (c.req.method !== 'POST') {
      return c.json({ code: 'bad_input', error: 'Start an MCP session with an initialize POST first.' }, 400)
    }
    let openForUser = 0
    for (const s of sessions.values()) if (s.userId === caller.userId) openForUser++
    if (openForUser >= maxSessionsPerUser) {
      log('warn', 'mcp.session_limit', { userId: caller.userId, openForUser, maxSessionsPerUser })
      return c.json({ code: 'too_many', error: `Too many open MCP sessions for this account (limit ${maxSessionsPerUser}). Close an unused session and try again.` }, 429)
    }
    const session = createSession(caller)
    await session.server.connect(session.transport)
    return session.transport.handleRequest(c.req.raw)
  })

  return app
}
