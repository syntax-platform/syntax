// Whether each AI connection is there, and when it last called a tool. An AI app sends requests and never
// says goodbye (claude.ai does not), so a connection counts as connected until it has been quiet a while.
// The last call is also stored, so Create still knows it after a restart.
import { eq } from 'drizzle-orm'
import type { Db } from './db/index.ts'
import { aiConnections } from './db/schema.ts'
import { events } from './events.ts'
import { log } from './log.ts'

/** After this long with no request, a connection no longer counts as connected. */
const GONE_AFTER_MS = 30 * 60_000
/** After this long with no call, Create shows the AI as Idle; the first call after it is pushed. */
const IDLE_AFTER_MS = 3 * 60_000
/** The stored time is written at most this often; the time in memory is exact. */
const WRITE_EVERY_MS = 30_000

interface Here { userId: string; since: number; gone: NodeJS.Timeout; calledAt: number | null; writtenAt: number }
const here = new Map<string, Here>()

const tell = (connectionId: string, { userId, calledAt }: Here) => {
  events.emit('presence', { userId, connectionId, connected: here.has(connectionId), connectedSince: connectedSince(connectionId), lastCallAt: calledAt })
}

/** Any request from this connection. */
export function connectionSeen(connectionId: string, userId: string, goneAfterMs = GONE_AFTER_MS): void {
  const known = here.get(connectionId)
  if (known) return void known.gone.refresh()
  const gone = setTimeout(() => connectionLeft(connectionId), goneAfterMs)
  gone.unref()
  const entry: Here = { userId, since: Date.now(), gone, calledAt: null, writtenAt: 0 }
  here.set(connectionId, entry)
  tell(connectionId, entry)
}

/** The AI called a tool. */
export function connectionCalled(connectionId: string, userId: string, db: Db): void {
  connectionSeen(connectionId, userId)
  const entry = here.get(connectionId)!
  const now = Date.now()
  const wasIdle = entry.calledAt === null || now - entry.calledAt >= IDLE_AFTER_MS
  entry.calledAt = now
  if (now - entry.writtenAt >= WRITE_EVERY_MS) {
    entry.writtenAt = now
    void db.update(aiConnections).set({ lastAiCallAt: new Date(now) }).where(eq(aiConnections.id, connectionId))
      .catch(error => log('warn', 'presence.write_failed', { connectionId, error: String(error) }))
  }
  if (wasIdle) tell(connectionId, entry)
}

/** The app ended its session, the person disconnected it, or it has been quiet too long. */
export function connectionLeft(connectionId: string): void {
  const entry = here.get(connectionId)
  if (!entry) return
  clearTimeout(entry.gone)
  here.delete(connectionId)
  tell(connectionId, entry)
}
events.on('connection_revoked', connectionLeft)

/** Since when this connection has been here, or null when it is not. */
export const connectedSince = (connectionId: string): number | null => here.get(connectionId)?.since ?? null

/** When this connection's AI last called a tool: memory first, then the stored time. */
export const lastCallAt = (connectionId: string, stored: number | null = null): number | null => here.get(connectionId)?.calledAt ?? stored
