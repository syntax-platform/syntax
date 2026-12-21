// Whether a connected AI is Idle: no call for three minutes. Worked out here with a timer, so it turns
// Idle on time with no message from the server, and turns back the moment a newer lastCallAt arrives.
import { useEffect, useState } from 'react'
import type { AiConnection } from './types'

export const IDLE_AFTER_MS = 3 * 60_000

export function isIdle(connection: AiConnection, now: number): boolean {
  const last = connection.lastCallAt
  return Boolean(connection.connected && last != null && now - last >= IDLE_AFTER_MS)
}

/** The time now, renewed exactly when the next of these AIs turns Idle. */
export function useIdleClock(connections: readonly AiConnection[]): number {
  const [now, setNow] = useState(() => Date.now())
  const next = connections
    .filter(item => item.connected && item.lastCallAt != null && now - item.lastCallAt < IDLE_AFTER_MS)
    .map(item => item.lastCallAt! + IDLE_AFTER_MS)
    .sort((a, b) => a - b)[0]
  useEffect(() => {
    if (next == null) return
    const timer = window.setTimeout(() => setNow(Date.now()), Math.max(0, next - Date.now()) + 50)
    return () => window.clearTimeout(timer)
  }, [next])
  // A newer call is judged against the time it arrived, not the last tick.
  const calls = connections.map(item => `${item.id}:${item.lastCallAt ?? ''}`).join(',')
  useEffect(() => setNow(Date.now()), [calls])
  return now
}
