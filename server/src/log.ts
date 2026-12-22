// Structured logs: one JSON line per event, with the id of the request it belongs to. The website makes that id when a
// person presses something, so one id finds the press in their report, the request, and the slow query it caused.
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

/** A failed query's message ends with the values it was given: somebody's words, names and answers. */
const withoutValues = (key: string, value: unknown) => typeof value === 'string' ? value.replace(/\nparams: [\s\S]*?(?=\n {4}at |$)/g, '') : value

export function log(level: Level, event: string, fields: Record<string, unknown> = {}): void {
  if (quiet && level !== 'error') return
  const line = JSON.stringify({ time: new Date().toISOString(), level, event, requestId: requests.getStore(), ...fields }, withoutValues)
  if (level === 'error' || level === 'warn') process.stderr.write(line + '\n')
  else process.stdout.write(line + '\n')
}
