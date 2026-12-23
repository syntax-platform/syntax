// The admin portal is not in this website. It is a program of its own (syntax-platform/syntax-admin) that only an admin is
// ever sent, and Syntax gives it the window. This is all the two agree on. Beta and Stable open the same portal, so what
// is here is only ever added to, and a portal has to work with a Syntax that does not have the newest of it.
import { getSessionToken } from '../core/auth/sessionToken'
import { logWarn } from '../core/log'
import { serverUrl } from '../core/server'

export interface PortalLesson { name: string; pages: unknown[]; number: number; of: number; onNext?: () => void }

export interface PortalHost {
  /** Asks the admin system. The person's sign-in goes with it. */
  call(action: string, input: unknown): Promise<PortalReply>
  person: { name: string; picture: string | null }
  power: 'owner' | 'admin'
  /** Where an admin's AI connects. */
  mcpUrl: string
  path: string
  /** Moves inside the portal. Syntax owns the address and the way back. */
  go(path: string, options?: { replace?: boolean }): void
  /** Leaves the portal: to where the admin was before it, or to a page of Syntax. */
  leave(to?: string): void
  /** Draws a lesson as learners get it, until the function it gives back is called. */
  drawLesson(into: HTMLElement, lesson: PortalLesson): () => void
  log(level: 'info' | 'warn', event: string, message: string, data?: Record<string, unknown>): void
}
export type PortalReply = { ok: true; value: unknown } | { ok: false; status: number; say: string }

export interface Portal {
  /** The address changed. */
  show(path: string): void
  close(): void
}
export interface PortalFile { open(into: HTMLElement, host: PortalHost): Portal }

/** Gets the portal. The server gives it only to an admin, so it cannot be named in a script tag: it is asked for with the
 *  person's sign-in and opened from what came back. The browser keeps it, and asks each time if there is a newer one. */
export async function fetchPortal(): Promise<PortalFile> {
  const [server, token] = [serverUrl(), await getSessionToken()]
  if (!server || !token) throw new Error('Nobody is signed in.')
  const answer = await fetch(`${server}/api/admin/portal.js`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20_000) })
  if (!answer.ok) {
    logWarn('admin', 'admin.portal_refused', 'The admin portal did not come.', { status: answer.status })
    throw new Error(`The server answered ${answer.status}.`)
  }
  const address = URL.createObjectURL(new Blob([await answer.text()], { type: 'text/javascript' }))
  try {
    return await import(/* @vite-ignore */ address) as PortalFile
  } finally {
    URL.revokeObjectURL(address)
  }
}
