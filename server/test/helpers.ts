// Test helpers: a database, the app, and Clerk-shaped tokens signed by a key
// made for the test run, so the real token check runs with no network.
import { createHash, randomBytes } from 'node:crypto'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { serve } from '@hono/node-server'
import { exportSPKI, generateKeyPair, SignJWT } from 'jose'
import { Client } from 'pg'
import { WebSocketServer } from 'ws'
import { adminOf, type Admin, type AdminSystem } from '../src/admin.ts'
import { createApp } from '../src/app.ts'
import { openDb, type Db } from '../src/db/index.ts'
import { Live } from '../src/live.ts'
import { Voice } from '../src/voice.ts'
import { setQuiet } from '../src/log.ts'
import type { OAuthUrls } from '../src/oauth.ts'

setQuiet(true)
export const ORIGIN = 'http://localhost:5189'
export const ADMIN = 'user_admin'
export const URLS = { server: 'http://localhost:8787', site: ORIGIN }
const keys = await generateKeyPair('RS256')
export const auth = { jwtKey: await exportSPKI(keys.publicKey), origins: [ORIGIN] }

export async function token(sub: string, options: { azp?: string; expiresIn?: number } = {}): Promise<string> {
  const now = Math.floor(Date.now() / 1000)
  return new SignJWT({ sid: `sess_${sub}`, azp: options.azp ?? ORIGIN })
    /* Clerk marks its session tokens with this header category */
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT', kid: 'test', cat: 'cl_B7d4PD111AAA' })
    .setSubject(sub)
    .setIssuer('https://clerk.test')
    .setIssuedAt(now - 10)
    .setNotBefore(now - 10)
    .setExpirationTime(now + (options.expiresIn ?? 60))
    .sign(keys.privateKey)
}

/** A database of its own: in memory with PGlite, which does one thing at a time, or a new one on the Postgres that
 *  TEST_POSTGRES names (postgres://...), where two requests really do run at once, as they do on the released server. */
export async function openTestDb() {
  const server = process.env.TEST_POSTGRES
  if (!server) return openDb()
  const url = new URL(server)
  url.pathname = `/test_${randomBytes(8).toString('hex')}`
  const client = new Client({ connectionString: server })
  await client.connect()
  await client.query(`create database ${url.pathname.slice(1)}`).finally(() => client.end())
  return openDb(url.href)
}

/** `system`: the admin system to run beside it. Its own repository tests the real one with these helpers.
 *  `voiceUrl`: where its voice is. */
export async function setup(system?: (db: Db) => Promise<AdminSystem>, voiceUrl?: string) {
  const { db, close } = await openTestDb()
  const admin = adminOf(db, [ADMIN], (await system?.(db)) ?? null)
  const voice = voiceUrl ? new Voice(db, voiceUrl) : null
  const app = createApp(db, auth, URLS, admin, undefined, voice)
  /** Calls the app in-process. `as` is a user id (a Clerk token is made) or a raw bearer value. */
  const call = async (method: string, path: string, as?: string, body?: unknown, headers: Record<string, string> = {}) => {
    const bearer = as === undefined ? undefined : as.startsWith('sat_') || as.split('.').length === 3 ? as : await token(as)
    const res = await app.request(path, {
      method,
      headers: { 'content-type': 'application/json', ...(bearer ? { authorization: `Bearer ${bearer}` } : {}), ...headers },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
    return { status: res.status, body: (await res.json()) as any }
  }
  /** Connects an AI app for `userId` the way an MCP client does: register, approve, exchange. */
  const connect = async (userId: string, name = 'Claude', more: Record<string, unknown> = {}) => {
    const redirect = 'http://localhost:3999/callback'
    const registered = await (await app.request('/oauth/register', { method: 'POST', body: JSON.stringify({ client_name: name, redirect_uris: [redirect] }) })).json() as any
    const verifier = randomBytes(32).toString('base64url')
    const params = {
      client_id: registered.client_id, redirect_uri: redirect, response_type: 'code', state: 'xyz',
      code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256',
    }
    const approved = await call('POST', '/api/connect', userId, { ...params, allow: true, ...more })
    const back = new URL(approved.body.redirect)
    const form = new URLSearchParams({ grant_type: 'authorization_code', code: back.searchParams.get('code')!, code_verifier: verifier, client_id: registered.client_id, redirect_uri: redirect })
    const res = await app.request('/oauth/token', { method: 'POST', body: form })
    return { clientId: registered.client_id as string, params, verifier, back, status: res.status, tokens: (await res.json()) as any }
  }
  return { db, app, call, connect, close: async () => { voice?.stop(); await close() } }
}

/** Starts a real HTTP + WebSocket server on an ephemeral local port, backed by PGlite. */
export async function setupHttp(dbUrl?: string, more?: (app: ReturnType<typeof createApp>, db: Db, urls: OAuthUrls, admin: Admin) => void, system?: (db: Db) => Promise<AdminSystem>) {
  const { db, close: closeDb } = await (dbUrl ? openDb(dbUrl) : openTestDb())
  let base = ''
  const urls = { get server() { return base }, site: ORIGIN }
  const admin = adminOf(db, [ADMIN], (await system?.(db)) ?? null)
  const app = createApp(db, auth, urls, admin)
  more?.(app, db, urls, admin)
  const live = new Live(db, auth)
  const server = await new Promise<Server>(resolve => {
    const s = serve({ fetch: app.fetch, port: 0, hostname: '127.0.0.1' }, () => resolve(s as Server)) as Server
  })
  const port = (server.address() as AddressInfo).port
  base = `http://127.0.0.1:${port}`
  const wsUrl = `ws://127.0.0.1:${port}/api/live`
  const sockets = new WebSocketServer({ server, path: '/api/live', maxPayload: 16 * 1024 })
  sockets.on('connection', socket => {
    const handlers = live.connect({ send: data => socket.send(data), close: (code, reason) => socket.close(code, reason) })
    socket.on('message', data => void handlers.message(String(data)))
    socket.on('close', () => handlers.closed())
  })
  const call = async (method: string, path: string, as?: string, body?: unknown, headers: Record<string, string> = {}) => {
    const bearer = as === undefined ? undefined : as.startsWith('sat_') || as.split('.').length === 3 ? as : await token(as)
    const res = await fetch(base + path, {
      method,
      headers: { 'content-type': 'application/json', ...(bearer ? { authorization: `Bearer ${bearer}` } : {}), ...headers },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
    return { status: res.status, body: (await res.json()) as any }
  }
  const connect = async (userId: string, name = 'Claude', more: Record<string, unknown> = {}) => {
    const redirect = 'http://localhost:3999/callback'
    const regRes = await fetch(base + '/oauth/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ client_name: name, redirect_uris: [redirect] }) })
    const registered = (await regRes.json()) as any
    const verifier = randomBytes(32).toString('base64url')
    const params = {
      client_id: registered.client_id, redirect_uri: redirect, response_type: 'code', state: 'xyz',
      code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256',
    }
    const approved = await call('POST', '/api/connect', userId, { ...params, allow: true, ...more })
    const back = new URL(approved.body.redirect)
    const form = new URLSearchParams({ grant_type: 'authorization_code', code: back.searchParams.get('code')!, code_verifier: verifier, client_id: registered.client_id, redirect_uri: redirect })
    const res = await fetch(base + '/oauth/token', { method: 'POST', body: form })
    return { clientId: registered.client_id as string, params, verifier, back, status: res.status, tokens: (await res.json()) as any }
  }
  const close = async () => {
    live.close()
    sockets.close()
    await new Promise<void>(resolve => server.close(() => resolve()))
    await closeDb()
  }
  return { db, app, base, wsUrl, call, connect, close }
}

/** A page an AI may send: every one has a line for the robot. */
export const spoken = <Page extends object>(page: Page): Page & { say?: string } => ({ say: 'Something new this time. Take a look.', ...page })

// One owner may not hold two courses with the same short id, so each sample gets its own unless a test names one.
let samples = 0
export function sampleCourse(id = `slopes-${++samples}`) {
  return {
    schemaVersion: 1,
    kind: 'course',
    id,
    name: 'Slopes',
    subject: 'Math',
    lessons: [
      { id: 'rise-over-run', name: 'Rise over run', pages: [spoken({ id: 'intro', kind: 'text', input: { body: 'A slope is rise over run.' } })] },
      { id: 'steeper', name: 'Steeper', pages: [spoken({ id: 'compare', kind: 'text', input: { body: 'Bigger slope, steeper line.' } })] },
    ],
  }
}

export const setText = (lessonId: string, pageId: string, body: string) => ({
  op: 'page.set',
  args: { lessonId, pageId, input: { body } },
})
