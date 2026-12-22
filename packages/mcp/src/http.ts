// Streamable HTTP at /mcp, as one function from a request to its answer, so any server can mount it.
// Each request stands alone: it is signed in, its session is read from its id, and nothing is kept after.
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import type { SignIn } from './connection.ts'
import { newSession, readSession } from './session.ts'
import { toolServer } from './tools.ts'

export interface McpOptions {
  signIn(bearer: string | undefined): Promise<SignIn>
  /** The website, for the links in answers. */
  site: string
  /** Where a host finds how to sign in (RFC 9728), sent with every 401. */
  signInAt: string
  /** The website origins a browser may call from. AI apps send no Origin, or their server calls. */
  origins: readonly string[]
  /** The built card: one HTML file. */
  cardHtml(): Promise<string>
  log(level: 'info' | 'warn' | 'error', event: string, fields: Record<string, unknown>): void
}

/** The MCP Apps extension a host declares when it draws cards. */
const APPS_EXTENSION = 'io.modelcontextprotocol/ui'

const refuse = (status: number, code: string, error: string, headers: Record<string, string> = {}) =>
  Response.json({ code, error }, { status, headers })

/** What an `initialize` message says the host can draw, or null when the body holds no such message. */
function initializing(body: unknown): { drawsCards: boolean } | null {
  const first = (Array.isArray(body) ? body : [body]).find(message => message?.method === 'initialize')
  return first ? { drawsCards: !!first.params?.capabilities?.extensions?.[APPS_EXTENSION] } : null
}

export function createMcp(options: McpOptions): (request: Request) => Promise<Response> {
  const { signIn, origins, signInAt, log } = options
  return async request => {
    // A page on another site must not be able to use this address through a person's browser.
    const origin = request.headers.get('origin')
    if (origin && !origins.includes(origin)) {
      log('warn', 'mcp.origin_refused', { origin })
      return refuse(403, 'not_allowed', 'This origin is not allowed to reach Syntax MCP.')
    }
    const signed = await signIn(/^Bearer\s+(\S+)$/i.exec(request.headers.get('authorization') ?? '')?.[1])
    if (!signed.ok) {
      log('warn', 'mcp.auth_refused', { reason: signed.reason })
      if (signed.status === 503) return refuse(503, 'server_error', signed.reason, { 'retry-after': '5' })
      return refuse(401, 'not_signed_in', `Not signed in: ${signed.reason}.`, { 'www-authenticate': `Bearer resource_metadata="${signInAt}"` })
    }
    const { connection } = signed

    if (request.method === 'DELETE') {
      connection.seen('left')
      return new Response(null, { status: 200 })
    }
    // Syntax never speaks first, so there is no stream to hold open. The spec has a host carry on after this answer.
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { allow: 'POST, DELETE' } })

    let body: unknown
    try {
      body = await request.json()
    } catch {
      return refuse(400, 'bad_input', 'This request could not be read. Send one complete JSON-RPC message.')
    }
    const starting = initializing(body)
    const sent = request.headers.get('mcp-session-id')
    const session = starting ? newSession(starting.drawsCards) : sent ? readSession(sent) : null
    if (!session) {
      return sent
        ? refuse(404, 'not_found', 'This MCP session has ended. Start a new session with initialize.')
        : refuse(400, 'bad_input', 'Start an MCP session with an initialize POST first.')
    }
    connection.seen('here')
    if (starting) log('info', 'mcp.session_started', { drawsCards: starting.drawsCards })

    const transport = new WebStandardStreamableHTTPServerTransport()
    await toolServer(session, connection, options).connect(transport)
    const answer = await transport.handleRequest(request, { parsedBody: body })
    if (starting && answer.ok) answer.headers.set('mcp-session-id', session.id)
    return answer
  }
}
