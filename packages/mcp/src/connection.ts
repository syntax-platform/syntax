// All the MCP needs from a course server. The server that mounts it supplies this in process, and
// remote.ts supplies it over HTTP.
import type { ActionName, ErrorCode } from '@syntax-platform/course/actions'

export type Refused = {
  ok: false
  status: number
  code?: ErrorCode
  error: string
  problems?: readonly { at: string; message: string; fix?: string }[]
  next?: string
}
export type Answered = { ok: true; answer: Record<string, unknown> } | Refused

/** Whose hand an action is by: the AI's own call, or the person pressing something in the course card. */
export type By = 'ai' | 'person'

/** One AI app a person connected, signed in for this request. */
export interface Connection {
  id: string
  /** Whose the connection is, when `id` is the same for everyone, as it is over HTTP. */
  holder?: string
  /** The AI app's name, like "Claude". */
  aiName: string
  act(action: ActionName, input: Record<string, unknown>, by: By, runId: string): Promise<Answered>
  /** Any request keeps the connection shown as connected; `left` ends that at once. */
  seen(what: 'here' | 'called' | 'left'): void
}
/** `status` 503: nobody could be asked, so the AI app must keep its sign-in and try again. */
export type SignIn = { ok: true; connection: Connection } | { ok: false; reason: string; status?: 503 }
