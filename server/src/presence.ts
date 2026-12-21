// Which AI connections have an MCP session open right now. A session opens at initialize and ends
// when the client closes it, the server closes it as idle, or the person disconnects the AI.
import { events } from './events.ts'

const open = new Map<string, { userId: string; sessions: Set<string>; since: number }>()
const lastCalls = new Map<string, number>()
/** After this long with no call, Create shows the AI as Idle; the first call after it is pushed. */
export const IDLE_AFTER_MS = 3 * 60_000

const tell = (userId: string, connectionId: string) => {
  const since = connectedSince(connectionId)
  events.emit('presence', { userId, connectionId, connected: since !== null, connectedSince: since, lastCallAt: lastCallAt(connectionId) })
}

export function sessionOpened(connectionId: string, userId: string, sessionId: string) {
  const entry = open.get(connectionId)
  if (entry) return void entry.sessions.add(sessionId)
  const since = Date.now()
  open.set(connectionId, { userId, sessions: new Set([sessionId]), since })
  tell(userId, connectionId)
}

export function sessionClosed(connectionId: string, sessionId: string) {
  const entry = open.get(connectionId)
  if (!entry?.sessions.delete(sessionId) || entry.sessions.size) return
  open.delete(connectionId)
  tell(entry.userId, connectionId)
}

/** When this connection's open sessions began, or null when it has none. */
export const connectedSince = (connectionId: string): number | null => open.get(connectionId)?.since ?? null

/** When this connection's AI last called a tool, while this server has run. */
export const lastCallAt = (connectionId: string): number | null => lastCalls.get(connectionId) ?? null

/** A tool call. Only a call after a quiet spell is pushed; Create counts the quiet itself. */
export function toolCalled(connectionId: string, userId: string) {
  const before = lastCalls.get(connectionId)
  const now = Date.now()
  lastCalls.set(connectionId, now)
  if (before === undefined || now - before >= IDLE_AFTER_MS) tell(userId, connectionId)
}
