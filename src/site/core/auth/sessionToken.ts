// The signed-in person's session token, for calls to Syntax's course server. Set by the sign-in bridge
// while someone is signed in; null when nobody is.
import { getSessionStatus, subscribeAccount } from '../../account'

export interface SessionTokenOptions {
  /** Bypass Clerk's short-lived token cache and mint a fresh JWT (used on 401 retry). */
  skipCache?: boolean
}

type TokenGetter = (options?: SessionTokenOptions) => Promise<string | null>

let generation = 0
export const sessionGeneration = () => generation

let getter: TokenGetter | null = null

export function setSessionTokenGetter(next: TokenGetter | null): void {
  generation++
  getter = next
}

type LinkSigner = (url: string) => string | void
let signer: LinkSigner | null = null

export function setLinkSigner(next: LinkSigner | null): void {
  signer = next
}

/** The address of another of Syntax's own sites, opened as the person who is signed in here. Never write it down: it carries the sign-in. */
export function signedInLink(url: string): string {
  try {
    return signer?.(url) || url
  } catch {
    return url
  }
}

/** Longer than Clerk is given to load (clerkAuth.tsx), so its own answer always comes first. */
const SETTLE_MOST_MS = 12_000

/** Resolves once it is known whether anyone is signed in. Before that nothing may be said about it. */
export function signInKnown(): Promise<void> {
  if (getter || getSessionStatus() !== 'hydrating') return Promise.resolve()
  return new Promise(resolve => {
    const done = () => {
      if (getSessionStatus() === 'hydrating') return
      window.clearTimeout(timer)
      off()
      resolve()
    }
    const off = subscribeAccount(done)
    const timer = window.setTimeout(() => {
      off()
      resolve()
    }, SETTLE_MOST_MS)
  })
}

/** A fresh session token, or null when nobody is signed in or the token cannot be had. */
export async function getSessionToken(options?: SessionTokenOptions): Promise<string | null> {
  await signInKnown()
  if (!getter) return null
  try {
    return await getter(options)
  } catch {
    return null
  }
}
