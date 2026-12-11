// Who is calling. A person signs in with Syntax's Clerk: their session token is checked on every
// request, websocket and MCP call, and their id is the token's `sub`. AIs and the CLI use personal
// API keys, stored only as a SHA-256 hash.
//
// The Clerk check is ported from canvas/server/clerkToken.ts (written for Syntax in the old fork,
// 113ec4a5), now on @clerk/backend's verifyToken instead of a hand-made JWKS check.
import { createHash, randomBytes } from 'node:crypto'
import { verifyToken } from '@clerk/backend'
import { and, desc, eq } from 'drizzle-orm'
import type { Db } from './db/index.ts'
import { apiKeys } from './db/schema.ts'

export interface AuthConfig {
  /** CLERK_JWT_KEY: the PEM public key, so tokens are checked without a network call. */
  jwtKey?: string
  /** CLERK_SECRET_KEY: used to fetch Clerk's keys when no jwtKey is set. */
  secretKey?: string
  /** The sites a token may be made for (`azp`): the website's origins. */
  origins: readonly string[]
}

export type Caller = { userId: string; via: 'clerk' | 'key'; expiresAt?: number }
export type AuthResult = { ok: true; caller: Caller } | { ok: false; reason: string }

export const KEY_PREFIX = 'sk_syntax_'
const hashOf = (key: string) => createHash('sha256').update(key).digest('hex')

/** Checks a Clerk session token: signature, time, the site it was made for and an active session. */
export async function verifyClerkToken(token: unknown, config: AuthConfig): Promise<AuthResult> {
  if (typeof token !== 'string' || token.split('.').length !== 3) return { ok: false, reason: 'no Clerk session token was sent' }
  if (!config.jwtKey && !config.secretKey) return { ok: false, reason: 'the server has no Clerk key set' }
  try {
    const payload = await verifyToken(token, {
      jwtKey: config.jwtKey,
      secretKey: config.secretKey,
      authorizedParties: [...config.origins],
      clockSkewInMs: 5000,
    })
    if (typeof payload.sub !== 'string' || !payload.sub) return { ok: false, reason: 'the token names nobody' }
    if (typeof payload.azp !== 'string' || !config.origins.includes(payload.azp))
      return { ok: false, reason: `the token was made for ${typeof payload.azp === 'string' ? payload.azp : 'no site'}, which is not Syntax` }
    if (typeof payload.sid !== 'string' || !payload.sid || payload.sts === 'pending')
      return { ok: false, reason: 'an active session is required' }
    return { ok: true, caller: { userId: payload.sub, via: 'clerk', expiresAt: payload.exp * 1000 } }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (/expired/i.test(message)) return { ok: false, reason: 'the token has expired' }
    return { ok: false, reason: `the token could not be checked (${message})` }
  }
}

/** A bearer value: an API key or a Clerk session token. */
export async function authenticate(db: Db, config: AuthConfig, bearer: string | undefined): Promise<AuthResult> {
  if (!bearer) return { ok: false, reason: 'send Authorization: Bearer with a Clerk session token or a Syntax API key' }
  if (!bearer.startsWith(KEY_PREFIX)) return verifyClerkToken(bearer, config)
  const [row] = await db.select().from(apiKeys).where(eq(apiKeys.hash, hashOf(bearer)))
  if (!row) return { ok: false, reason: 'the API key is unknown or was deleted' }
  await db.update(apiKeys).set({ lastUsedAt: Date.now() }).where(eq(apiKeys.id, row.id))
  return { ok: true, caller: { userId: row.userId, via: 'key' } }
}

export async function createApiKey(db: Db, userId: string, name: string): Promise<{ id: string; key: string }> {
  const key = KEY_PREFIX + randomBytes(24).toString('base64url')
  const id = randomBytes(8).toString('hex')
  await db.insert(apiKeys).values({ id, userId, hash: hashOf(key), name, createdAt: Date.now() })
  return { id, key }
}

export function listApiKeys(db: Db, userId: string) {
  return db
    .select({ id: apiKeys.id, name: apiKeys.name, createdAt: apiKeys.createdAt, lastUsedAt: apiKeys.lastUsedAt })
    .from(apiKeys)
    .where(eq(apiKeys.userId, userId))
    .orderBy(desc(apiKeys.createdAt))
}

export async function deleteApiKey(db: Db, userId: string, id: string): Promise<boolean> {
  const gone = await db.delete(apiKeys).where(and(eq(apiKeys.id, id), eq(apiKeys.userId, userId))).returning({ id: apiKeys.id })
  return gone.length === 1
}
