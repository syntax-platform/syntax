// Writes down a query that kept somebody waiting. Only its words, never its values.
import { log } from '../log.ts'

const SLOW_MS = Number(process.env.SYNTAX_SLOW_QUERY_MS ?? 300)

type Queries = { query: (...args: any[]) => any }

/** The same client or pool, whose promised queries are timed, and those of a client the pool lends for a transaction. */
export function timed<T extends Queries>(client: T, slowMs = SLOW_MS): T {
  return new Proxy(client, {
    get(target, key) {
      const value = Reflect.get(target, key, target)
      if (typeof value !== 'function') return value
      if (key === 'connect') return async () => timed(await value.apply(target), slowMs)
      if (key !== 'query') return value.bind(target)
      return (...args: unknown[]) => {
        const started = performance.now()
        const answer = value.apply(target, args)
        if (typeof answer?.then !== 'function') return answer
        const say = (failed?: unknown) => {
          const ms = Math.round(performance.now() - started)
          if (ms < slowMs) return
          const words = typeof args[0] === 'string' ? args[0] : (args[0] as { text?: string })?.text ?? ''
          log('warn', 'db.slow_query', { ms, sql: words.replace(/\s+/g, ' ').slice(0, 300), ...(failed ? { code: (failed as { code?: string }).code ?? 'failed' } : {}) })
        }
        answer.then(() => say(), say)
        return answer
      }
    },
  })
}
