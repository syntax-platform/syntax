import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render } from '@testing-library/react'
import { createContext, useContext } from 'react'
import { getSiteAccount, resetAccountStoreForTest } from '../../account'
import type { AuthActions } from './clerkAuth'
import DevAccount from './devAccount'
import { getSessionToken } from './sessionToken'

const Auth = createContext<AuthActions>(null as unknown as AuthActions)
let actions: AuthActions
function Probe() {
  actions = useContext(Auth)
  return null
}
const open = () => render(<DevAccount context={Auth}><Probe /></DevAccount>)

beforeEach(() => {
  localStorage.clear()
  resetAccountStoreForTest()
  vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(url.includes('session-token') ? 'a.b.c' : '{"courses":[]}')))
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  resetAccountStoreForTest()
})

describe('the dev account (npm run dev)', () => {
  it('opens signed in, and calls the course server with the token the dev server signs', async () => {
    open()
    expect(getSiteAccount()?.uid).toBe('dev-account')
    expect(actions.isSignedIn).toBe(true)
    expect(actions.isClerkActive).toBe(false)
    expect(await getSessionToken()).toBe('a.b.c')
  })

  it('stays signed out across a reload until it signs back in', async () => {
    const first = open()
    await act(() => actions.signOut())
    expect(getSiteAccount()).toBeNull()
    expect(await getSessionToken()).toBeNull()
    first.unmount()
    open()
    expect(getSiteAccount()).toBeNull()
    expect(actions.isSignedIn).toBe(false)
    act(() => actions.signInAsDev!())
    expect(getSiteAccount()?.uid).toBe('dev-account')
    expect(actions.isSignedIn).toBe(true)
  })
})
