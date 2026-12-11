// Structured logs: one JSON line per event, with the request id of the request it belongs to.
import { AsyncLocalStorage } from 'node:async_hooks'

type Level = 'debug' | 'info' | 'warn' | 'error'
const requests = new AsyncLocalStorage<string>()
let quiet = process.env.SYNTAX_LOG_QUIET === '1'

export function setQuiet(value: boolean): void {
  quiet = value
}

export function withRequestId<T>(requestId: string, work: () => T): T {
  return requests.run(requestId, work)
}

export function log(level: Level, event: string, fields: Record<string, unknown> = {}): void {
  if (quiet && level !== 'error') return
  const line = JSON.stringify({ time: new Date().toISOString(), level, event, requestId: requests.getStore(), ...fields })
  if (level === 'error' || level === 'warn') process.stderr.write(line + '\n')
  else process.stdout.write(line + '\n')
}
