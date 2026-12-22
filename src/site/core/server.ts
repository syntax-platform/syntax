// The website's one way to Syntax's course server. Actions are called by name, with the shapes the
// server and the MCP use (packages/course/src/actions.ts). Every answer is a value or a refusal in
// words the person can act on; an answer for someone who has since signed out is nobody's.
import type { ActionAnswer, ActionInput, ActionName, ErrorCode } from '@syntax-platform/course/actions'
import { ROUTES } from '@syntax-platform/course/routes'
import { inDevHome } from './dev/devHome'
import { getSessionToken, sessionGeneration } from './auth/sessionToken'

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
  body?: unknown,
): Promise<Response> {
  const headers: Record<string, string> = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  return fetch(`${base}${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
}

/**
 * One call to the course server. Signed-in routes use the default `auth: 'required'`, retrying once on 401
 * with a force-refreshed token before treating the person as signed out.
 */
export async function callServer<T>(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  body?: unknown,
  options?: CallServerOptions,
): Promise<ServerReply<T>> {
  const base = options?.server ?? serverUrl()
  if (!base) return refused('not-set-up', 'This copy of Syntax has no course server yet.')
  if (navigator.onLine === false) return refused('offline', "You're offline. Reconnect, then try again.")
  const needsAuth = options?.auth !== 'none'
  const generation = sessionGeneration()
  const token = needsAuth ? await getSessionToken() : null
  if (needsAuth && (!token || generation !== sessionGeneration())) return refused('signed-out', 'Sign in, then try again.')
  try {
    let response = await fetchWithToken(base, method, path, token, body)
    if (needsAuth && response.status === 401 && generation === sessionGeneration()) {
      const freshToken = await getSessionToken({ skipCache: true })
      if (freshToken && freshToken !== token && generation === sessionGeneration()) {
        response = await fetchWithToken(base, method, path, freshToken, body)
      }
    }
    const answer = await response.json().catch(() => null)
    if (needsAuth && generation !== sessionGeneration()) return refused('signed-out', 'Sign in, then try again.')
    if (response.ok && answer) return { ok: true, value: answer as T }
    if (needsAuth && response.status === 401) return refused('signed-out', 'Your sign-in ran out. Sign in again.', 401)
    const say = typeof answer?.error === 'string' ? answer.error : 'Syntax could not answer. Try again.'
    return refused('failed', say, response.status, answer?.code)
  } catch {
    return refused('failed', 'Syntax did not answer. Check your connection, then try again.')
  }
}

/** Calls one action by name. The path's words (`:courseId`) come from the input; the rest is the body, or a GET's query. */
export function callAction<N extends ActionName>(name: N, input: ActionInput<N>): Promise<ServerReply<ActionAnswer<N>>> {
  const { method, path } = ROUTES[name]
  const rest: Record<string, unknown> = { ...input }
  const filled = path.replace(/:(\w+)/g, (_, word: string) => {
    const value = String(rest[word])
    delete rest[word]
    return encodeURIComponent(value)
  })
  if (method === 'POST') return callServer(method, filled, rest)
  const query = new URLSearchParams(Object.entries(rest).filter(([, value]) => value !== undefined).map(([key, value]) => [key, String(value)]))
  return callServer(method, query.size ? `${filled}?${query}` : filled)
}
