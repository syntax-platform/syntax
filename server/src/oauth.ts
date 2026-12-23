// Connecting an AI works like signing in. An AI app (an MCP client, or the CLI) registers itself,
// sends the person to Syntax's approval screen, and gets tokens once they approve. This is OAuth 2.1
// with PKCE and dynamic client registration, as the MCP authorization spec asks. A person sees only
// "connections": the apps they allowed, which they can revoke. No one ever handles a key.
//
// Written new for Syntax from the specs (RFC 6749, 7591, 7636, 8414, 9728); no Doop code.
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { and, desc, eq, isNull, lt } from 'drizzle-orm'
import type { AuthResult } from './auth.ts'
import type { Db } from './db/index.ts'
import { aiConnections, oauthClients, oauthTokens, type ConnectionScope, type McpChannel } from './db/schema.ts'
import { toMs, toMsOrNull } from './db/time.ts'
import { events, stopRunsForConnection } from './courses.ts'
import { log } from './log.ts'
import { connectedSince, lastCallAt } from './presence.ts'
import { ensureUser } from './users.ts'

export const ACCESS_PREFIX = 'sat_'
const REFRESH_PREFIX = 'srt_'
const MINUTE = 60_000
const LIFETIME = { code: 10 * MINUTE, access: 60 * MINUTE, refresh: 90 * 24 * 60 * MINUTE }
/** Short idempotent grace window so concurrent refreshes or dropped responses never burn a live connection. */
const DEFAULT_REFRESH_GRACE_MS = 15_000

interface CachedRefresh {
  connectionId: string
  clientId: string
  tokens: { access_token: string; token_type: 'Bearer'; expires_in: number; refresh_token: string }
  until: number
}
const recentRefreshes = new Map<string, CachedRefresh>()

function pruneRecentRefreshes(now: number) {
  for (const [key, entry] of recentRefreshes) {
    if (entry.until <= now) recentRefreshes.delete(key)
  }
}

export function clearRecentRefreshesForTest(): void {
  recentRefreshes.clear()
}

export interface OAuthUrls {
  /** SYNTAX_SERVER_URL: this server, as AI apps reach it. */
  server: string
  /** SYNTAX_SITE_URL: the website, which shows the approval screen at /connect. */
  site: string
}

const hashOf = (value: string) => createHash('sha256').update(value).digest('hex')
const secret = (prefix = '') => prefix + randomBytes(32).toString('base64url')

/** A redirect an app may use: https anywhere, or http only back to this computer. */
function redirectAllowed(uri: unknown): uri is string {
  if (typeof uri !== 'string') return false
  try {
    const url = new URL(uri)
    if (url.hash) return false
    if (url.protocol === 'https:') return true
    return url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  } catch {
    return /^[a-z][a-z0-9+.-]*\.[a-z0-9+.-]+:\/[^\s]*$/i.test(uri) // a native app's own scheme, like com.example.app:/cb
  }
}

type Fail = { ok: false; status: 400 | 403 | 404; error: string; description: string }
const fail = (error: string, description: string, status: Fail['status'] = 400): Fail => ({ ok: false, status, error, description })

async function clientOf(db: Db, clientId: unknown) {
  if (typeof clientId !== 'string') return undefined
  const [client] = await db.select().from(oauthClients).where(eq(oauthClients.id, clientId))
  return client
}

/** The checks shared by the authorize redirect and the approval. */
async function checkRequest(db: Db, params: Record<string, unknown>) {
  const client = await clientOf(db, params.client_id)
  if (!client) return fail('invalid_client', 'This AI app is not registered with Syntax. Connect it again.')
  if (typeof params.redirect_uri !== 'string' || !client.redirectUris.includes(params.redirect_uri))
    return fail('invalid_request', 'The redirect_uri is not one this app registered.')
  if (params.response_type !== undefined && params.response_type !== 'code') return fail('unsupported_response_type', 'Only response_type=code is supported.')
  if (typeof params.code_challenge !== 'string' || !/^[A-Za-z0-9_-]{43,128}$/.test(params.code_challenge) || params.code_challenge_method !== 'S256')
    return fail('invalid_request', 'PKCE is required: send code_challenge with code_challenge_method=S256.')
  return { ok: true as const, client, redirectUri: params.redirect_uri, challenge: params.code_challenge }
}

/** Where the admin MCP is, under a course server's address. */
export const ADMIN_MCP = '/mcp/admin'
/** The app asks to run Syntax as an admin (admin/mcp.ts), not only to make courses. */
export const asksForAdmin = (params: Record<string, unknown>, urls: OAuthUrls) =>
  params.resource === urls.server + ADMIN_MCP || (typeof params.scope === 'string' && params.scope.split(' ').includes('admin'))

/** What a person agreed to on the approval screen. */
export interface Agreed { scope: ConnectionScope; channel: McpChannel }

/** The person approved (or declined) on the website, signed in with Clerk. Returns where to send
 *  the browser: back to the app with a one-use code, or with access_denied. */
export async function approve(db: Db, userId: string, params: Record<string, unknown>, allow: boolean, { scope, channel }: Agreed) {
  const checked = await checkRequest(db, params)
  if (!checked.ok) return checked
  const back = new URL(checked.redirectUri)
  if (typeof params.state === 'string') back.searchParams.set('state', params.state)
  if (!allow) {
    back.searchParams.set('error', 'access_denied')
    log('info', 'connection.declined', { userId, clientId: checked.client.id })
    return { ok: true as const, redirect: back.toString() }
  }
  const now = Date.now()
  await ensureUser(db, userId)
  let [connection] = await db
    .select()
    .from(aiConnections)
    .where(and(eq(aiConnections.userId, userId), eq(aiConnections.clientId, checked.client.id), eq(aiConnections.scope, scope), isNull(aiConnections.revokedAt)))
  if (!connection) {
    ;[connection] = await db.insert(aiConnections).values({ id: randomUUID(), userId, clientId: checked.client.id, scope, channel, createdAt: new Date(now) }).returning()
    log('info', 'connection.allowed', { userId, clientId: checked.client.id, app: checked.client.name, scope, channel })
  } else if (connection.channel !== channel) {
    await db.update(aiConnections).set({ channel }).where(eq(aiConnections.id, connection.id))
  }
  const code = secret()
  await db.insert(oauthTokens).values({
    hash: hashOf(code), connectionId: connection!.id, kind: 'code', expiresAt: new Date(now + LIFETIME.code),
    codeChallenge: checked.challenge, redirectUri: checked.redirectUri,
  })
  back.searchParams.set('code', code)
  return { ok: true as const, redirect: back.toString() }
}

async function issueTokens(db: Pick<Db, 'insert'>, connectionId: string) {
  const access = secret(ACCESS_PREFIX)
  const refresh = secret(REFRESH_PREFIX)
  const now = Date.now()
  await db.insert(oauthTokens).values([
    { hash: hashOf(access), connectionId, kind: 'access', expiresAt: new Date(now + LIFETIME.access) },
    { hash: hashOf(refresh), connectionId, kind: 'refresh', expiresAt: new Date(now + LIFETIME.refresh) },
  ])
  return { access_token: access, token_type: 'Bearer' as const, expires_in: LIFETIME.access / 1000, refresh_token: refresh }
}

/** Takes a stored code or refresh token once: it is deleted as it is read. */
async function take(db: Db, value: unknown, kind: 'code' | 'refresh') {
  if (typeof value !== 'string') return undefined
  const [row] = await db.delete(oauthTokens).where(and(eq(oauthTokens.hash, hashOf(value)), eq(oauthTokens.kind, kind))).returning()
  if (!row || row.expiresAt.getTime() < Date.now()) return undefined
  const [connection] = await db.select().from(aiConnections).where(eq(aiConnections.id, row.connectionId))
  if (!connection || connection.revokedAt) return undefined
  return { row, connection }
}

export async function exchange(db: Db, form: Record<string, unknown>, options?: { refreshGraceMs?: number }) {
  if (form.grant_type === 'authorization_code') {
    const taken = await take(db, form.code, 'code')
    if (!taken || taken.connection.clientId !== form.client_id || taken.row.redirectUri !== form.redirect_uri)
      return fail('invalid_grant', 'The code is unknown, used, expired, or was issued to another app or redirect.')
    const verifier = form.code_verifier
    if (typeof verifier !== 'string' || createHash('sha256').update(verifier).digest('base64url') !== taken.row.codeChallenge)
      return fail('invalid_grant', 'The code_verifier does not match the code_challenge.')
    log('info', 'connection.token_issued', { connectionId: taken.connection.id, grant: 'code' })
    return { ok: true as const, tokens: await issueTokens(db, taken.connection.id) }
  }
  if (form.grant_type === 'refresh_token') {
    if (typeof form.refresh_token !== 'string')
      return fail('invalid_grant', 'The refresh token is unknown, used, expired or revoked. Connect the app again.')
    const hash = hashOf(form.refresh_token)
    const now = Date.now()
    const graceMs = options?.refreshGraceMs ?? DEFAULT_REFRESH_GRACE_MS
    pruneRecentRefreshes(now)

    const cached = graceMs > 0 ? recentRefreshes.get(hash) : undefined
    if (cached && cached.until > now) {
      if (form.client_id !== undefined && cached.clientId !== form.client_id)
        return fail('invalid_grant', 'The refresh token was issued to another app. Connect the app again.')
      const [connection] = await db.select().from(aiConnections).where(eq(aiConnections.id, cached.connectionId))
      if (connection && !connection.revokedAt) {
        return { ok: true as const, tokens: cached.tokens }
      }
      recentRefreshes.delete(hash)
    }

    const [row] = await db.select().from(oauthTokens).where(and(eq(oauthTokens.hash, hash), eq(oauthTokens.kind, 'refresh')))
    if (!row || row.expiresAt.getTime() < now)
      return fail('invalid_grant', 'The refresh token is unknown, used, expired or revoked. Connect the app again.')
    const [connection] = await db.select().from(aiConnections).where(eq(aiConnections.id, row.connectionId))
    if (!connection || connection.revokedAt)
      return fail('invalid_grant', 'The refresh token is unknown, used, expired or revoked. Connect the app again.')
    // Check the app before deleting. A wrong client id used to burn a still-valid token.
    if (form.client_id !== undefined && connection.clientId !== form.client_id)
      return fail('invalid_grant', 'The refresh token was issued to another app. Connect the app again.')
    // Together, so a failure between the two never leaves the app with no token at all.
    const tokens = await db.transaction(async tx => {
      const [deleted] = await tx.delete(oauthTokens).where(and(eq(oauthTokens.hash, hash), eq(oauthTokens.kind, 'refresh'))).returning()
      return deleted ? issueTokens(tx, connection.id) : null
    })
    if (!tokens) {
      // A parallel request won the delete race: serve the rotated pair from the grace cache if present.
      const raced = graceMs > 0 ? recentRefreshes.get(hash) : undefined
      if (raced && raced.until > Date.now()) {
        if (form.client_id !== undefined && raced.clientId !== form.client_id)
          return fail('invalid_grant', 'The refresh token was issued to another app. Connect the app again.')
        return { ok: true as const, tokens: raced.tokens }
      }
      return fail('invalid_grant', 'The refresh token is unknown, used, expired or revoked. Connect the app again.')
    }
    if (graceMs > 0) {
      recentRefreshes.set(hash, { connectionId: connection.id, clientId: connection.clientId, tokens, until: Date.now() + graceMs })
    }
    return { ok: true as const, tokens }
  }
  return fail('unsupported_grant_type', 'Use authorization_code or refresh_token.')
}

/** Checks an access token on a call. */
export async function checkAccessToken(db: Db, token: string): Promise<AuthResult> {
  const [row] = await db
    .select({ expiresAt: oauthTokens.expiresAt, connection: aiConnections, app: oauthClients.name })
    .from(oauthTokens)
    .innerJoin(aiConnections, eq(aiConnections.id, oauthTokens.connectionId))
    .innerJoin(oauthClients, eq(oauthClients.id, aiConnections.clientId))
    .where(and(eq(oauthTokens.hash, hashOf(token)), eq(oauthTokens.kind, 'access')))
  if (!row || row.connection.revokedAt) return { ok: false, reason: 'this connection was removed; connect the AI again' }
  if (row.expiresAt.getTime() < Date.now()) return { ok: false, reason: 'the access token has expired; refresh it' }
  const used = row.connection.lastUsedAt
  if (!used || Date.now() - used.getTime() > MINUTE)
    await db.update(aiConnections).set({ lastUsedAt: new Date() }).where(eq(aiConnections.id, row.connection.id))
  return { ok: true, caller: { userId: row.connection.userId, via: 'connection', connectionId: row.connection.id, app: row.app, scope: row.connection.scope, channel: row.connection.channel } }
}

/** The AI apps a person allowed, for Profile. */
export async function listConnections(db: Db, userId: string) {
  const rows = await db
    .select({
      id: aiConnections.id,
      name: oauthClients.name,
      scope: aiConnections.scope,
      channel: aiConnections.channel,
      allowedAt: aiConnections.createdAt,
      lastUsedAt: aiConnections.lastUsedAt,
      lastAiCallAt: aiConnections.lastAiCallAt,
    })
    .from(aiConnections)
    .innerJoin(oauthClients, eq(oauthClients.id, aiConnections.clientId))
    .where(and(eq(aiConnections.userId, userId), isNull(aiConnections.revokedAt)))
    .orderBy(desc(aiConnections.createdAt))
  return rows.map(({ lastAiCallAt, allowedAt, lastUsedAt, ...row }) => ({
    ...row,
    allowedAt: toMs(allowedAt),
    lastUsedAt: toMsOrNull(lastUsedAt),
    connected: connectedSince(row.id) !== null,
    connectedSince: connectedSince(row.id),
    lastCallAt: lastCallAt(row.id, toMsOrNull(lastAiCallAt)),
  }))
}

export async function revokeConnection(db: Db, userId: string, id: string): Promise<boolean> {
  const done = await db
    .update(aiConnections)
    .set({ revokedAt: new Date() })
    .where(and(eq(aiConnections.id, id), eq(aiConnections.userId, userId), isNull(aiConnections.revokedAt)))
    .returning({ id: aiConnections.id })
  if (done.length !== 1) return false
  for (const [key, entry] of recentRefreshes) {
    if (entry.connectionId === id) recentRefreshes.delete(key)
  }
  await db.delete(oauthTokens).where(eq(oauthTokens.connectionId, id))
  await stopRunsForConnection(db, id)
  events.emit('connection_revoked', id, userId)
  log('info', 'connection.revoked', { userId, connectionId: id })
  return true
}

/** The public OAuth endpoints. AI apps call them, often from other origins, so they allow CORS. */
export function oauthRoutes(db: Db, urls: OAuthUrls) {
  const app = new Hono()
  app.use(cors({ origin: '*', allowHeaders: ['content-type', 'authorization', 'mcp-protocol-version'] }))

  app.get('/.well-known/oauth-protected-resource', c =>
    c.json({ resource: urls.server, authorization_servers: [urls.server], bearer_methods_supported: ['header'] }),
  )
  app.get('/.well-known/oauth-protected-resource/mcp', c =>
    c.json({ resource: `${urls.server}/mcp`, authorization_servers: [urls.server], bearer_methods_supported: ['header'] }),
  )
  app.get(`/.well-known/oauth-protected-resource${ADMIN_MCP}`, c =>
    c.json({ resource: urls.server + ADMIN_MCP, authorization_servers: [urls.server], bearer_methods_supported: ['header'], scopes_supported: ['admin'] }),
  )
  app.get('/.well-known/oauth-authorization-server', c =>
    c.json({
      issuer: urls.server,
      authorization_endpoint: `${urls.server}/oauth/authorize`,
      token_endpoint: `${urls.server}/oauth/token`,
      registration_endpoint: `${urls.server}/oauth/register`,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['none'],
    }),
  )

  app.post('/oauth/register', async c => {
    const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>
    const uris = body?.redirect_uris
    if (!Array.isArray(uris) || uris.length === 0 || uris.length > 10 || !uris.every(redirectAllowed))
      return c.json({ error: 'invalid_redirect_uri', error_description: 'redirect_uris must be https, or http to localhost, or an app scheme.' }, 400)
    const name = typeof body.client_name === 'string' && body.client_name.trim() ? body.client_name.trim().slice(0, 60) : 'An AI app'
    const id = randomUUID()
    await db.insert(oauthClients).values({ id, name, redirectUris: uris, createdAt: new Date() })
    log('info', 'oauth.client_registered', { clientId: id, name })
    return c.json(
      { client_id: id, client_name: name, redirect_uris: uris, token_endpoint_auth_method: 'none', grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'] },
      201,
    )
  })

  /* checked here, then shown to the person by the website, which signs them in with Clerk */
  app.get('/oauth/authorize', async c => {
    const query = c.req.query()
    const checked = await checkRequest(db, query)
    if (!checked.ok) {
      log('warn', 'oauth.authorize_refused', { error: checked.error, clientId: query.client_id })
      // A person is looking at this, not the app: Syntax's own screen says what happened and what to do.
      return c.redirect(`${urls.site}/connect?${new URLSearchParams({ problem: checked.error })}`)
    }
    // Beta's website uses Stable's course server, so it is told which server is asking (src/site/connect/ConnectPage.tsx).
    return c.redirect(`${urls.site}/connect?${new URLSearchParams({ ...query as Record<string, string>, server: urls.server })}`)
  })

  app.post('/oauth/token', async c => {
    const form = Object.fromEntries(Object.entries(await c.req.parseBody().catch(() => ({}))).map(([k, v]) => [k, typeof v === 'string' ? v : undefined]))
    const done = await exchange(db, form)
    c.header('cache-control', 'no-store')
    if (!done.ok) {
      log('warn', 'oauth.token_refused', { error: done.error, grant: form.grant_type })
      return c.json({ error: done.error, error_description: done.description }, 400)
    }
    return c.json(done.tokens)
  })

  return app
}

/** Expired codes and tokens are removed now and then; a stale one is refused either way. */
export async function sweepTokens(db: Db): Promise<void> {
  pruneRecentRefreshes(Date.now())
  await db.delete(oauthTokens).where(lt(oauthTokens.expiresAt, new Date()))
}

export { clientOf }
