// Who is calling. A person signs in with Syntax's Clerk: their session token is checked on every
// request and websocket, and their id is the token's `sub`. AIs and the CLI connect like signing in,
// through OAuth (oauth.ts), and call with that connection's access token.
//
// The Clerk check is ported from canvas/server/clerkToken.ts (written for Syntax in the old fork,
// 113ec4a5), now on @clerk/backend's verifyToken instead of a hand-made JWKS check.
import { createHash, randomBytes } from 'node:crypto'
import { verifyToken } from '@clerk/backend'
import type { Db } from './db/index.ts'
import { ACCESS_PREFIX, checkAccessToken } from './oauth.ts'

export const PERSON_EDIT_PREFIX = 'spe_'
const PERSON_EDIT_TTL_MS = 15 * 60_000
const personEditTokens = new Map<string, { userId: string; courseId: string; expiresAt: number }>()
const hashEditToken = (value: string) => createHash('sha256').update(value).digest('hex')

/** Mints a short-lived token scoped to editing one course as the signed-in person (never an AI). */
export function mintPersonEditToken(userId: string, courseId: string): { token: string; expiresAt: number } {
  const now = Date.now()
  for (const [hash, entry] of personEditTokens) if (entry.expiresAt <= now) personEditTokens.delete(hash)
  const token = PERSON_EDIT_PREFIX + randomBytes(32).toString('base64url')
  const expiresAt = now + PERSON_EDIT_TTL_MS
  personEditTokens.set(hashEditToken(token), { userId, courseId, expiresAt })
  return { token, expiresAt }
}

function checkPersonEditToken(token: string): AuthResult {
  const hash = hashEditToken(token)
  const entry = personEditTokens.get(hash)
  if (!entry) return { ok: false, reason: 'this edit token is unknown or expired; open the course again' }
  if (entry.expiresAt <= Date.now()) {
    personEditTokens.delete(hash)
    return { ok: false, reason: 'this edit token has expired; open the course again' }
  }
  return { ok: true, caller: { userId: entry.userId, via: 'person-edit', courseId: entry.courseId } }
}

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
  | { userId: string; via: 'connection'; connectionId: string; app: string }
  | { userId: string; via: 'person-edit'; courseId: string }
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

/** A bearer value: a Clerk session token, an AI connection access token, or a person edit token. */
export async function authenticate(db: Db, config: AuthConfig, bearer: string | undefined): Promise<AuthResult> {
  if (!bearer) return { ok: false, reason: 'send Authorization: Bearer with a Clerk session token or a connection access token' }
  if (bearer.startsWith(ACCESS_PREFIX)) return checkAccessToken(db, bearer)
  if (bearer.startsWith(PERSON_EDIT_PREFIX)) return checkPersonEditToken(bearer)
  return verifyClerkToken(bearer, config)
}
