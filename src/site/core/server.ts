// The website's one way to Syntax's course server. Actions are called by name, with the shapes the
// server and the MCP use (packages/course/src/actions.ts). Every answer is a value or a refusal in
// words the person can act on; an answer for someone who has since signed out is nobody's.
import type { ActionAnswer, ActionInput, ActionName, ErrorCode } from '@syntax-platform/course/actions'
import { ROUTES } from '@syntax-platform/course/routes'
import { getSiteAccount } from '../account'
import { inDevHome } from './dev/devHome'
import { getSessionToken, sessionGeneration, signInKnown } from './auth/sessionToken'
import { logDebug, logWarn } from './log'

const TIMEOUT_MS = 10_000

/**
 * The course server's address, or null when there is none. Dev's own account only ever uses the server `npm run dev`
 * starts beside the app, at the app's own address: never a real one.
 */
export function serverUrl(): string | null {
  if (inDevHome()) return import.meta.env.VITE_SYNTAX_DEV_SERVER === '1' ? window.location.origin : null
  const raw = (import.meta.env.VITE_SYNTAX_SERVER_URL as string | undefined)?.trim()
  return raw ? raw.replace(/\/+$/, '') : null
}

/** Why a call gave nothing: no server in this build, nobody signed in, no network, or the server said no. */
export type Unreached = 'not-set-up' | 'signed-out' | 'offline' | 'failed'
export type ServerReply<T> =
  | { ok: true; value: T }
  | { ok: false; why: Unreached; say: string; status: number; code?: ErrorCode }

const refused = (why: Unreached, say: string, status = 0, code?: ErrorCode): ServerReply<never> => ({
  ok: false, why, say, status, ...(code ? { code } : {}),
})

/** Only someone who really is signed out is told to sign in. For anyone else a missing pass is ours to put right. */
const noPass = (status = 0): ServerReply<never> =>
  getSiteAccount()
    ? refused('failed', 'Syntax could not check your account just now. Try again.', status)
    : refused('signed-out', 'Sign in, then try again.', status)

export interface CallServerOptions {
  /** Use `none` for public server routes that work when signed out. */
  auth?: 'required' | 'none'
  /** Another of Syntax's own servers. The person's sign-in goes with the call, so never an address from outside. */
  server?: string
}

async function fetchWithToken(
  base: string,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  token: string | null,
  requestId: string,
  body?: unknown,
): Promise<Response> {
  const headers: Record<string, string> = { 'x-request-id': requestId }
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  return fetch(`${base}${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
}

/** One id for one press: the server writes it beside everything the call does, down to a slow query. */
const newRequestId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), byte => byte.toString(16).padStart(2, '0')).join('')

/** Questions still waiting for their answer, so many parts of a screen asking the same one ask it once. */
const asking = new Map<string, Promise<ServerReply<unknown>>>()

export function callServer<T>(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  body?: unknown,
  options?: CallServerOptions,
): Promise<ServerReply<T>> {
  if (method !== 'GET') {
    // An answer asked for before a change is done may not hold the change.
    asking.clear()
    return callOnce<T>(method, path, body, options).finally(() => asking.clear())
  }
  if (options?.server) return callOnce<T>(method, path, body, options)
  const key = `${sessionGeneration()} ${options?.auth ?? ''} ${path}`
  const waiting = asking.get(key)
  if (waiting) return waiting as Promise<ServerReply<T>>
  const call = callOnce<T>(method, path, body, options).finally(() => {
    if (asking.get(key) === call) asking.delete(key)
  })
  asking.set(key, call)
  return call
}

/**
 * One call to the course server. Signed-in routes use the default `auth: 'required'`, retrying once on 401
 * with a force-refreshed token.
 */
async function callOnce<T>(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  body?: unknown,
  options?: CallServerOptions,
): Promise<ServerReply<T>> {
  const base = options?.server ?? serverUrl()
  if (!base) return refused('not-set-up', 'This copy of Syntax has no course server yet.')
  if (navigator.onLine === false) return refused('offline', "You're offline. Reconnect, then try again.")
  const needsAuth = options?.auth !== 'none'
  if (needsAuth) await signInKnown()
  const generation = sessionGeneration()
  const token = needsAuth ? await getSessionToken() : null
  if (needsAuth && (!token || generation !== sessionGeneration())) return noPass()
  const requestId = newRequestId()
  const started = performance.now()
  const said = { method, path: path.split('?')[0], requestId }
  const took = () => Math.round(performance.now() - started)
  try {
    let response = await fetchWithToken(base, method, path, token, requestId, body)
    if (needsAuth && response.status === 401 && generation === sessionGeneration()) {
      const freshToken = await getSessionToken({ skipCache: true })
      if (freshToken && freshToken !== token && generation === sessionGeneration()) {
        response = await fetchWithToken(base, method, path, freshToken, requestId, body)
      }
    }
    const answer = await response.json().catch(() => null)
    if (needsAuth && generation !== sessionGeneration()) return noPass()
    if (response.ok && answer) {
      logDebug('server', 'server.answered', 'The course server answered.', { ...said, ms: took() })
      return { ok: true, value: answer as T }
    }
    logWarn('server', 'server.refused', typeof answer?.error === 'string' ? answer.error : 'The course server gave no reason.', { ...said, ms: took(), status: response.status, code: answer?.code })
    if (needsAuth && response.status === 401) return noPass(401)
    const say = typeof answer?.error === 'string' ? answer.error : 'Syntax could not answer. Try again.'
    return refused('failed', say, response.status, answer?.code)
  } catch (error) {
    logWarn('server', 'server.no_answer', 'The course server did not answer.', { ...said, ms: took(), reason: error instanceof Error ? error.name : 'unknown' })
    return refused('failed', 'Syntax did not answer. Check your connection, then try again.')
  }
}

/** Calls one action by name. The path's words (`:courseId`) come from the input; the rest is the body, or a GET's query. */
export function callAction<N extends ActionName>(name: N, input: ActionInput<N>, options?: CallServerOptions): Promise<ServerReply<ActionAnswer<N>>> {
  const { method, path } = ROUTES[name]
  const rest: Record<string, unknown> = { ...input }
  const filled = path.replace(/:(\w+)/g, (_, word: string) => {
    const value = String(rest[word])
    delete rest[word]
    return encodeURIComponent(value)
  })
  if (method === 'POST') return callServer(method, filled, rest, options)
  const query = new URLSearchParams(Object.entries(rest).filter(([, value]) => value !== undefined).map(([key, value]) => [key, String(value)]))
  return callServer(method, query.size ? `${filled}?${query}` : filled, undefined, options)
}
