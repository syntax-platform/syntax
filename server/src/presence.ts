// Which AI connections have an MCP session open right now, plus persisted last_ai_call_at so
// activity survives server restarts without losing presence.
import { eq } from 'drizzle-orm'
import type { Db } from './db/index.ts'
import { aiConnections } from './db/schema.ts'
import { events } from './events.ts'
import { log } from './log.ts'

const open = new Map<string, { userId: string; sessions: Set<string>; since: number }>()
const lastCalls = new Map<string, { at: number; written: number }>()
/** After this long with no call, Create shows the AI as Idle; the first call after it is pushed. */
export const IDLE_AFTER_MS = 3 * 60_000
/** The stored time is written at most this often; the time in memory is exact. */
const WRITE_EVERY_MS = 30_000

const tell = (userId: string, connectionId: string) => {
  const since = connectedSince(connectionId)
  events.emit('presence', {
    userId,
    connectionId,
    connected: since !== null,
    connectedSince: since,
    lastCallAt: lastCallAt(connectionId),
  })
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

/** When this connection's AI last called a tool: memory first, falling back to stored DB timestamp. */
export function lastCallAt(connectionId: string, stored: number | null = null): number | null {
  const seen = lastCalls.get(connectionId)?.at ?? null
  return seen !== null && (stored === null || seen > stored) ? seen : stored
}

const MAX_LAST_CALLS = 500

/** Drops idle, already-persisted entries so presence memory stays bounded. */
export function pruneLastCalls(now = Date.now()): void {
  const cutoff = now - IDLE_AFTER_MS * 2
  for (const [connectionId, entry] of lastCalls) {
    if (!open.has(connectionId) && entry.at < cutoff && entry.written === entry.at) {
      lastCalls.delete(connectionId)
    }
  }
}

/** A tool call. Persists last_ai_call_at (throttled) and pushes on wake from Idle. */
export function toolCalled(connectionId: string, userId: string, db?: Db) {
  const before = lastCalls.get(connectionId)
  const now = Date.now()
  if (lastCalls.size > MAX_LAST_CALLS) pruneLastCalls(now)
  const written = !before || now - before.written >= WRITE_EVERY_MS ? now : before.written
  lastCalls.set(connectionId, { at: now, written })
  if (db && written === now) {
    void db
      .update(aiConnections)
      .set({ lastAiCallAt: new Date(now) })
      .where(eq(aiConnections.id, connectionId))
      .catch(error => log('warn', 'presence.write_failed', { connectionId, error: String(error) }))
  }
  if (!before || now - before.at >= IDLE_AFTER_MS) tell(userId, connectionId)
}
