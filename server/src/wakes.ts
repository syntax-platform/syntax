// Asks a service that sleeps while nobody uses it. Railway wakes it at the first request but turns that one away, so it is
// sent again until somebody is there. Only what never arrived is sent again: a connection that was made and then broke may
// have done its work already.
const AGAIN_MS = 300
const NOBODY = new Set(['ECONNREFUSED', 'EHOSTUNREACH', 'ENETUNREACH', 'UND_ERR_CONNECT_TIMEOUT'])

interface Cause { code?: string; errors?: Cause[] }
const nobodyThere = ({ code, errors = [] }: Cause): boolean => NOBODY.has(code ?? '') || errors.some(nobodyThere)

/** `wakesMs`: how long it may take to wake. `takesMs`: how long it may take to answer once it is awake. */
export async function askAwake(url: string, init: RequestInit, { wakesMs, takesMs }: { wakesMs: number; takesMs: number }): Promise<Response> {
  for (const until = Date.now() + wakesMs; ;) {
    try {
      return await fetch(url, { ...init, signal: AbortSignal.timeout(takesMs) })
    } catch (error) {
      if (Date.now() > until || !nobodyThere((error as Error).cause as Cause ?? {})) throw error
      await new Promise(done => setTimeout(done, AGAIN_MS))
    }
  }
}
