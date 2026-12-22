import { createHash, randomUUID } from 'node:crypto'
import { Hono, type Context } from 'hono'
import { cors } from 'hono/cors'
import type { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { SyntaxApiClient } from './api-client.js'
import type { CardHtmlOptions } from './card-html.js'
import { createSyntaxMcpServer } from './mcp-server.js'

export interface McpHttpOptions extends CardHtmlOptions {
  /** Base URL of the core Syntax course server (SYNTAX_API_URL). */
  apiUrl: string
  /** Public URL of the Syntax web app (SYNTAX_SITE_URL). */
  siteUrl?: string
  /** Public URL of this standalone MCP server, used in OAuth resource metadata. */
  publicUrl?: string
  /** Allowed browser origins for CORS and DNS rebinding checks. */
  origins?: readonly string[]
  /** Idle timeout before an abandoned session closes itself. Default 30 minutes. */
  idleMs?: number
  /** Maximum concurrent open MCP sessions per token. Default 16. */
  maxSessionsPerToken?: number
  /** Optional custom fetch implementation. */
  fetchImpl?: typeof fetch
}

const DEFAULT_IDLE_MS = 30 * 60_000
const DEFAULT_MAX_SESSIONS_PER_TOKEN = 16

interface HttpSession {
  id: string
  runId: string
  token: string
  tokenHash: string
  startedAt: number
  lastUsedAt: number
  lastCourseId: string | null
  touchedRun: boolean
  idleTimer: NodeJS.Timeout | null
  streams: number
  server: Server
  transport: WebStandardStreamableHTTPServerTransport
}

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

function originAllowed(origin: string, allowedOrigins: readonly string[], publicOrigin: string | null): boolean {
  if (allowedOrigins.includes('*') || allowedOrigins.includes(origin)) return true
  if (publicOrigin && origin === publicOrigin) return true
  return false
}

export function createMcpHttpApp(options: McpHttpOptions) {
  const apiUrl = options.apiUrl.replace(/\/+$/, '')
  const siteUrl = (options.siteUrl ?? 'https://app.syntax1.one').replace(/\/+$/, '')
  const publicUrl = (options.publicUrl ?? apiUrl).replace(/\/+$/, '')
  let publicOrigin: string | null = null
  try {
    publicOrigin = new URL(publicUrl).origin
  } catch {
    publicOrigin = null
  }
  const allowedOrigins = options.origins ?? [siteUrl]
  const idleMs = options.idleMs ?? DEFAULT_IDLE_MS
  const maxSessionsPerToken = options.maxSessionsPerToken ?? DEFAULT_MAX_SESSIONS_PER_TOKEN
  const apiClient = new SyntaxApiClient({ apiUrl, fetchImpl: options.fetchImpl })

  const app = new Hono()
  const sessions = new Map<string, HttpSession>()

  const clearIdle = (session: HttpSession) => {
    if (session.idleTimer) {
      clearTimeout(session.idleTimer)
      session.idleTimer = null
    }
  }

  const endRunIfWorking = (session: HttpSession, status: 'finished' | 'stopped') => {
    if (!session.touchedRun || !session.lastCourseId) return
    void apiClient.updateRunStatus(session.lastCourseId, session.runId, status, session.token)
  }

  const closeSession = (session: HttpSession, reason: 'idle_closed' | 'evicted') => {
    if (!sessions.delete(session.id)) return
    clearIdle(session)
    if (reason === 'idle_closed') endRunIfWorking(session, 'stopped')
    void session.transport.close().catch(() => undefined)
    void session.server.close().catch(() => undefined)
  }

  const armIdle = (session: HttpSession) => {
    clearIdle(session)
    if (session.streams > 0) return
    session.idleTimer = setTimeout(() => closeSession(session, 'idle_closed'), idleMs)
    session.idleTimer.unref()
  }

  app.use('*', async (c, next) => {
    const origin = c.req.header('origin')
    if (origin && !originAllowed(origin, allowedOrigins, publicOrigin)) {
      return c.json({ code: 'not_allowed', error: 'This origin is not allowed to reach Syntax MCP.' }, 403)
    }
    await next()
  })

  app.use(
    '*',
    cors({
      origin: (origin: string) => (originAllowed(origin, allowedOrigins, publicOrigin) ? origin : null),
      allowHeaders: ['Authorization', 'Content-Type', 'mcp-session-id', 'mcp-protocol-version', 'last-event-id'],
      allowMethods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
      exposeHeaders: ['mcp-session-id'],
    }),
  )

  app.get('/health', c => c.json({ ok: true, service: 'syntax-mcp', apiUrl }))

  app.get('/.well-known/oauth-protected-resource', c =>
    c.json({ resource: publicUrl, authorization_servers: [apiUrl], bearer_methods_supported: ['header'] }),
  )

  app.get('/.well-known/oauth-protected-resource/mcp', c =>
    c.json({ resource: `${publicUrl}/mcp`, authorization_servers: [apiUrl], bearer_methods_supported: ['header'] }),
  )

  const handleMcp = async (c: Context) => {
    const bearer = c.req.header('authorization')?.match(/^Bearer (.+)$/)?.[1]
    if (!bearer) {
      c.header('www-authenticate', `Bearer resource_metadata="${publicUrl}/.well-known/oauth-protected-resource"`)
      return c.json({ code: 'not_signed_in', error: 'Not signed in: send Authorization: Bearer with an OAuth access token.' }, 401)
    }

    const tokenHash = hashToken(bearer)
    const sessionId = c.req.header('mcp-session-id')
    if (sessionId) {
      const existing = sessions.get(sessionId)
      if (!existing || existing.tokenHash !== tokenHash) {
        return c.json({ code: 'not_found', error: 'This MCP session has ended. Start a new session with initialize.' }, 404)
      }
      existing.token = bearer
      existing.lastUsedAt = Date.now()
      if (c.req.method === 'GET') {
        existing.streams++
        clearIdle(existing)
        c.req.raw.signal.addEventListener(
          'abort',
          () => {
            existing.streams--
            if (sessions.has(existing.id)) armIdle(existing)
          },
          { once: true },
        )
      } else {
        armIdle(existing)
      }
      return existing.transport.handleRequest(c.req.raw)
    }

    if (c.req.method !== 'POST') {
      return c.json({ code: 'bad_input', error: 'Start an MCP session with an initialize POST first.' }, 400)
    }

    const verified = await apiClient.verifyToken(bearer)
    if (!verified.ok) {
      if (verified.status === 401) {
        c.header('www-authenticate', `Bearer resource_metadata="${publicUrl}/.well-known/oauth-protected-resource"`)
      }
      return c.json(
        { code: verified.status === 401 ? 'not_signed_in' : 'server_error', error: verified.error },
        verified.status === 401 ? 401 : 502,
      )
    }

    const tokenSessions: HttpSession[] = []
    for (const s of sessions.values()) {
      if (s.tokenHash === tokenHash) tokenSessions.push(s)
    }
    if (tokenSessions.length >= maxSessionsPerToken) {
      tokenSessions.sort(
        (a, b) => (a.streams > 0 ? 1 : 0) - (b.streams > 0 ? 1 : 0) || a.lastUsedAt - b.lastUsedAt || a.startedAt - b.startedAt,
      )
      const toEvict = tokenSessions.slice(0, tokenSessions.length - maxSessionsPerToken + 1)
      for (const old of toEvict) closeSession(old, 'evicted')
    }

    const id = randomUUID()
    const runId = `mcp_${id.replace(/-/g, '').slice(0, 32)}`
    const startedAt = Date.now()
    const session: HttpSession = {
      id,
      runId,
      token: bearer,
      tokenHash,
      startedAt,
      lastUsedAt: startedAt,
      lastCourseId: null,
      touchedRun: false,
      idleTimer: null,
      streams: 0,
      server: null as unknown as Server,
      transport: null as unknown as WebStandardStreamableHTTPServerTransport,
    }

    session.server = createSyntaxMcpServer({
      apiClient,
      siteUrl,
      runId,
      startedAt,
      appHtmlText: options.appHtmlText,
      appHtmlPath: options.appHtmlPath,
      appHtmlUrl: options.appHtmlUrl,
      fetchImpl: options.fetchImpl,
      getToken: () => session.token,
      onWriteCourse: courseId => {
        session.touchedRun = true
        session.lastCourseId = courseId
      },
    })

    session.transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: () => id,
      onsessioninitialized: () => {
        sessions.set(id, session)
        armIdle(session)
      },
      onsessionclosed: () => {
        const wasOpen = sessions.delete(id)
        clearIdle(session)
        if (wasOpen) endRunIfWorking(session, 'finished')
      },
    })

    await session.server.connect(session.transport)
    return session.transport.handleRequest(c.req.raw)
  }

  app.all('/mcp', handleMcp)
  app.all('/', handleMcp)

  return app
}
