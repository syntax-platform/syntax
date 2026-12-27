// A course server reached over HTTP: the same actions its website uses, with the token the person's AI app was
// given when they signed in. Nothing else is needed, so there is no secret here to keep or to leak.
import { spellOut, type OpCall } from '@syntax-platform/course'
import { ACTIONS, codeOf, type ActionName } from '@syntax-platform/course/actions'
import type { Answered, Connection, Refused, SignIn } from './connection.ts'
import { guide } from './guide.ts'
import { hash } from './session.ts'

export interface Remote {
  /** The course server, like https://api.syntax1.one. */
  server: string
  /** The website, where the person does what an AI may not. */
  site: string
}

const WRITES = new Set<ActionName>(['create_course', 'write_lesson', 'edit_course', 'undo', 'redo'])

const no = (status: number, error: string, next?: string): Refused => ({ ok: false, status, code: codeOf(status), error, ...(next ? { next } : {}) })

/** What only the person may do. The server cannot tell a press in the card from an AI's call here, so it is done in Syntax. */
const IN_SYNTAX: Partial<Record<ActionName, string>> = {
  person_edit: 'change the course by hand',
  allow_publish: 'publish it',
  take_back: 'take it back',
}

async function call({ server }: Remote, token: string | undefined, method: string, path: string, input: Record<string, unknown> | undefined, runId?: string): Promise<Answered> {
  let response: Response
  try {
    response = await fetch(server + path, {
      method,
      headers: {
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(runId ? { 'x-syntax-run': runId } : {}),
        ...(input ? { 'content-type': 'application/json' } : {}),
      },
      ...(input ? { body: JSON.stringify(input) } : {}),
      signal: AbortSignal.timeout(30_000),
    })
  } catch {
    return no(503, `Syntax at ${server} did not answer.`, 'Nothing is known to have changed. Read the course again before you send an edit twice.')
  }
  const answer = await response.json().catch(() => null) as Record<string, any> | null
  if (response.ok && answer) return { ok: true, answer }
  return { ...no(response.status, typeof answer?.error === 'string' ? answer.error : `Syntax at ${server} answered ${response.status}.`), ...answer, ok: false, status: response.status } as Refused
}

/** The path with its words filled in, and what is left of the input: the body, or a GET's query. */
function addressed(name: ActionName, input: Record<string, unknown>) {
  const { method, path } = ACTIONS[name]
  const rest = { ...input }
  const filled = path.replace(/:(\w+)/g, (_, word: string) => {
    const value = String(rest[word] ?? '')
    delete rest[word]
    return encodeURIComponent(value)
  })
  if (method !== 'GET') return { method, path: filled, body: rest }
  const query = new URLSearchParams(Object.entries(rest).flatMap(([key, value]) => (value === undefined ? [] : [[key, String(value)]])))
  return { method, path: query.size ? `${filled}?${query}` : filled, body: undefined }
}

export function remoteConnection(remote: Remote, token: string): Connection {
  const send = (name: ActionName, input: Record<string, unknown>, runId?: string) => {
    const { method, path, body } = addressed(name, input)
    return call(remote, token, method, path, body, runId)
  }
  return {
    id: 'remote',
    // A new token, about every hour, starts a new run. The token itself is all this side knows of who is calling.
    holder: hash(token),
    aiName: 'Your AI',
    seen() {},
    async act(name, input, _by, runId) {
      const inSyntax = IN_SYNTAX[name]
      if (inSyntax) return no(403, `Only the person can ${inSyntax}. They do it in Syntax: ${remote.site}/create?course=${encodeURIComponent(String(input.courseId ?? ''))}`)
      // Skills are part of the MCP, not of the server, so an older server never answers with older ones.
      if (name === 'guide') return guide(input.topic)
      // The next two are sent in the form every Syntax server knows, so this MCP works with Beta's and Stable's.
      if (name === 'read_lesson_types') {
        const names = String(input.types ?? '').split(',').map(part => part.trim()).filter(Boolean)
        if (names.length < 2) return send(name, input, runId)
        const each = await Promise.all(names.map(types => send(name, { types }, runId)))
        const refused = each.find(done => !done.ok)
        return refused ?? { ok: true, answer: { lessonTypes: each.map(done => (done as { answer: unknown }).answer) } }
      }
      const done = await send(name, name === 'edit_course' && Array.isArray(input.ops) ? { ...input, ops: spellOut(input.ops as OpCall[]) } : input, runId)
      // A run is Working only while a write is made: no AI app says when its AI has stopped.
      const courseId = done.ok && WRITES.has(name) ? input.courseId ?? done.answer.id : undefined
      if (courseId) await call(remote, token, 'PUT', `/api/courses/${encodeURIComponent(String(courseId))}/runs/${runId}`, { status: 'finished' })
      return done
    },
  }
}

/** Signs a request in by asking the course server, which alone knows which tokens are good. */
export async function signInWith(remote: Remote, token: string | undefined): Promise<SignIn> {
  if (!token) return { ok: false, reason: 'connect to Syntax first' }
  const checked = await call(remote, token, 'GET', '/api/runs?status=working', undefined)
  if (checked.ok) return { ok: true, connection: remoteConnection(remote, token) }
  if (checked.status === 401) return { ok: false, reason: 'this connection has ended' }
  return { ok: false, reason: checked.error, status: 503 }
}
