// Who is calling. A person signs in with Syntax's Clerk: their session token is checked on every
// request and websocket, and their id is the token's `sub`. AIs and the CLI connect like signing in,
// through OAuth (oauth.ts), and call with that connection's access token.
//
// The Clerk check is ported from canvas/server/clerkToken.ts (written for Syntax in the old fork,
// 113ec4a5), now on @clerk/backend's verifyToken instead of a hand-made JWKS check.
import { verifyToken } from '@clerk/backend'
import type { Db } from './db/index.ts'
import type { ConnectionScope, McpChannel } from './db/schema.ts'
import { ACCESS_PREFIX, checkAccessToken } from './oauth.ts'

export interface AuthConfig {
  /** CLERK_JWT_KEY: the PEM public key, so tokens are checked without a network call. */
  jwtKey?: string
  /** CLERK_SECRET_KEY: used to fetch Clerk's keys when no jwtKey is set. */
  secretKey?: string
  /** The sites a token may be made for (`azp`): the website's origins. */
  origins: readonly string[]
}

export type Caller =
  | { userId: string; via: 'clerk'; expiresAt: number }
  | { userId: string; via: 'connection'; connectionId: string; app: string; scope: ConnectionScope; channel: McpChannel }
export type AuthResult = { ok: true; caller: Caller } | { ok: false; reason: string }

/** How far a token's expiry may disagree with this computer's clock. The live room uses the same allowance. */
export const CLOCK_SKEW_MS = 5000

/**
 * The public keys in CLERK_JWT_KEY. Clerk can have more than one signing key while it changes keys,
 * so several PEM blocks may be given one after another; each is tried in turn.
 */
function publicKeys(jwtKey: string | undefined): (string | undefined)[] {
  const blocks = jwtKey?.match(/-----BEGIN PUBLIC KEY-----[\s\S]+?-----END PUBLIC KEY-----/g)
  return blocks && blocks.length > 0 ? blocks : [jwtKey]
}

/** Checks a Clerk session token: signature, time, the site it was made for and an active session. */
export async function verifyClerkToken(token: unknown, config: AuthConfig): Promise<AuthResult> {
  const keys = publicKeys(config.jwtKey)
  let last: AuthResult = { ok: false, reason: 'the token could not be checked' }
  for (const jwtKey of keys) {
    last = await verifyWithKey(token, { ...config, jwtKey })
    if (last.ok || !/could not be checked/.test(last.reason)) return last
  }
  return last
}

async function verifyWithKey(token: unknown, config: AuthConfig): Promise<AuthResult> {
  if (typeof token !== 'string' || token.split('.').length !== 3) return { ok: false, reason: 'no Clerk session token was sent' }
  if (!config.jwtKey && !config.secretKey) return { ok: false, reason: 'the server has no Clerk key set' }
  try {
    const payload = await verifyToken(token, {
      jwtKey: config.jwtKey,
      secretKey: config.secretKey,
      authorizedParties: [...config.origins],
      clockSkewInMs: CLOCK_SKEW_MS,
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

/** A bearer value: a Clerk session token or an AI connection access token. */
export async function authenticate(db: Db, config: AuthConfig, bearer: string | undefined): Promise<AuthResult> {
  if (!bearer) return { ok: false, reason: 'send Authorization: Bearer with a Clerk session token or a connection access token' }
  if (bearer.startsWith(ACCESS_PREFIX)) return checkAccessToken(db, bearer)
  return verifyClerkToken(bearer, config)
}
