// Which AI connections have an MCP session open right now. A session opens at initialize and ends
// when the client closes it, the server closes it as idle, or the person disconnects the AI.
import { events } from './events.ts'

const open = new Map<string, { userId: string; sessions: Set<string>; since: number }>()

export function sessionOpened(connectionId: string, userId: string, sessionId: string) {
  const entry = open.get(connectionId)
  if (entry) return void entry.sessions.add(sessionId)
  const since = Date.now()
  open.set(connectionId, { userId, sessions: new Set([sessionId]), since })
  events.emit('presence', { userId, connectionId, connected: true, connectedSince: since })
}

export function sessionClosed(connectionId: string, sessionId: string) {
  const entry = open.get(connectionId)
  if (!entry?.sessions.delete(sessionId) || entry.sessions.size) return
  open.delete(connectionId)
  events.emit('presence', { userId: entry.userId, connectionId, connected: false, connectedSince: null })
}

/** When this connection's open sessions began, or null when it has none. */
export const connectedSince = (connectionId: string): number | null => open.get(connectionId)?.since ?? null
