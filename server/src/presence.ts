// Whether an AI is at work, from the calls it makes itself (plan/blueprints/mcp-extension.md D2 and D10).
// Connected means the person allowed the AI and has not removed it. Active means a call of its own in the
// last three minutes; the card's presses, tool lists and resource reads never count. Create works out
// Idle with its own clock, so only a call after a quiet spell is pushed.
import { eq } from 'drizzle-orm'
import type { Db } from './db/index.ts'
import { aiConnections } from './db/schema.ts'
import { events } from './events.ts'
import { log } from './log.ts'

export const IDLE_AFTER_MS = 3 * 60_000
/** The stored time is written at most this often; the time in memory is exact. */
const WRITE_EVERY_MS = 30_000

const lastCalls = new Map<string, { at: number; written: number }>()

/** A call the AI made. Records it, and tells Create when the AI wakes from Idle. */
export async function aiCalled(db: Db, connectionId: string, userId: string): Promise<void> {
  const now = Date.now()
  const before = lastCalls.get(connectionId)
  const written = !before || now - before.written >= WRITE_EVERY_MS ? now : before.written
  lastCalls.set(connectionId, { at: now, written })
  if (written === now) {
    await db.update(aiConnections).set({ lastAiCallAt: now }).where(eq(aiConnections.id, connectionId))
      .catch(error => log('warn', 'presence.write_failed', { connectionId, error: String(error) }))
  }
  if (!before || now - before.at >= IDLE_AFTER_MS) {
    events.emit('presence', { userId, connectionId, connected: true, connectedSince: null, lastCallAt: now })
  }
}

/** The newest call of this connection: the one in memory, else the stored one from before a restart. */
export function lastCallAt(connectionId: string, stored: number | null): number | null {
  const seen = lastCalls.get(connectionId)?.at ?? null
  return seen !== null && (stored === null || seen > stored) ? seen : stored
}

/** The lesson an AI said it is writing, per course, until a write fills it, the AI clears it, or it goes Idle. */
const working = new Map<string, { connectionId: string; lessonId: string }>()

export function setWorking(courseId: string, connectionId: string, lessonId: string | null): void {
  if (lessonId) working.set(courseId, { connectionId, lessonId })
  else if (working.get(courseId)?.connectionId === connectionId) working.delete(courseId)
}

export function workingOn(courseId: string): { connectionId: string; lessonId: string } | null {
  const claim = working.get(courseId)
  if (!claim) return null
  const last = lastCalls.get(claim.connectionId)?.at
  if (last === undefined || Date.now() - last >= IDLE_AFTER_MS) {
    working.delete(courseId)
    return null
  }
  return claim
}

/** A removed connection's claims end with it. */
export function forgetConnection(connectionId: string): void {
  lastCalls.delete(connectionId)
  for (const [courseId, claim] of working) if (claim.connectionId === connectionId) working.delete(courseId)
}
