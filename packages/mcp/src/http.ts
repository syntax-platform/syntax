// Streamable HTTP at /mcp, as one function from a request to its answer, so any server can mount it.
// Each request stands alone: it is signed in, served, and nothing is kept after. A host that speaks 2026-07-28 says all
// there is to know in the request; an older one starts a session, whose id says it.
import { CLIENT_INFO_META_KEY, createMcpHandler, isLegacyRequest } from '@modelcontextprotocol/server'
import { appCalled, callsFromChatGPT } from './apps.ts'
import type { Connection, SignIn } from './connection.ts'
import { newSession, readSession } from './session.ts'
import type { Skill } from './skills.ts'
import { drawsCards, toolServer } from './tools.ts'

/**
 * Tools a course server adds to its own copy, such as the ones an admin of Syntax has. They come before the course
 * tools, and one with the same name takes its place.
 */
export interface MoreTools {
  /** Read by the AI before the course instructions. */
  instructions: string
  tools: readonly { name: string; title?: string; description: string; inputSchema: { type: 'object' } & Record<string, unknown>; annotations?: Record<string, boolean> }[]
  /** Its own skills, for hosts that read them. */
  skills?: readonly Skill[]
  call(name: string, input: Record<string, unknown>, connection: Connection): Promise<{ text: string; refused?: boolean }>
}

export interface McpOptions {
  /** What a host calls this server. */
  name?: string
  more?: MoreTools
  signIn(bearer: string | undefined): Promise<SignIn>
  /** The website, for the links in answers. */
  site: string
  /** Where a host finds how to sign in (RFC 9728), sent with every 401. */
  signInAt: string
  /** The website origins a browser may call from. AI apps send no Origin, or their server calls. */
  origins: readonly string[]
  /** The built card, one HTML file. Left out, it is the one in this package. */
  cardHtml?(): Promise<string>
  log(level: 'info' | 'warn' | 'error', event: string, fields: Record<string, unknown>): void
}

const refuse = (status: number, code: string, error: string, headers: Record<string, string> = {}) =>
  Response.json({ code, error }, { status, headers })

/** What an `initialize` message says of the host, or null when the body holds no such message. */
function initializing(body: unknown): { drawsCards: boolean; client: unknown } | null {
  const first = (Array.isArray(body) ? body : [body]).find(message => message?.method === 'initialize')
  return first ? { drawsCards: drawsCards(first.params?.capabilities), client: first.params?.clientInfo } : null
}
const nameOf = (client: unknown) => (client as { name?: unknown } | undefined)?.name
/** What software says it is, short enough to log. */
const clientSays = (client: unknown) => { const { name, version } = (client ?? {}) as Record<string, unknown>; return `${name} ${version}`.slice(0, 80) }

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
      // Only a host that speaks 2026-07-28 sends this header, and it reads a JSON-RPC error.
      if (request.headers.has('mcp-method')) return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'This request could not be read. Send one complete JSON-RPC message.' } }, { status: 400 })
      return refuse(400, 'bad_input', 'This request could not be read. Send one complete JSON-RPC message.')
    }
    const older = await isLegacyRequest(request, body)
    const starting = older ? initializing(body) : null
    const sent = older ? request.headers.get('mcp-session-id') : null
    const session = starting ? newSession(starting.drawsCards, appCalled(nameOf(starting.client), connection.aiName)) : sent ? readSession(sent) : older && callsFromChatGPT(body) ? newSession(true, 'chatgpt') : null
    if (older && !session) {
      return sent
        ? refuse(404, 'not_found', 'This MCP session has ended. Start a new session with initialize.')
        : refuse(400, 'bad_input', 'Start an MCP session with an initialize POST first.')
    }
    connection.seen('here')
    if (starting) {
      // What the host says it can do, by name, so a host that could draw cards and does not can be told apart.
      const { protocolVersion, capabilities = {} } = (body as { params?: { protocolVersion?: string; capabilities?: Record<string, unknown> } }).params ?? {}
      const can = Object.entries(capabilities).flatMap(([name, value]) => [name, ...(value && typeof value === 'object' ? Object.keys(value).map(key => `${name}.${key}`) : [])]).slice(0, 30)
      log('info', 'mcp.session_started', { drawsCards: starting.drawsCards, app: session?.app, client: clientSays(starting.client), protocolVersion, can, signedInAs: connection.aiName.slice(0, 60) })
    }

    const app = session ? session.app : appCalled(nameOf((body as { params?: { _meta?: Record<string, unknown> } })?.params?._meta?.[CLIENT_INFO_META_KEY]), connection.aiName)
    const mcp = createMcpHandler(() => toolServer(session, connection, { ...options, app }), {
      onerror: error => log('warn', 'mcp.refused', { why: error.message }),
    })
    const answer = await mcp.fetch(request, { parsedBody: body })
    if (starting && session && answer.ok) answer.headers.set('mcp-session-id', session.id)
    return answer
  }
}
