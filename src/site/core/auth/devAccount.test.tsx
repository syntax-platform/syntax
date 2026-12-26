import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render } from '@testing-library/react'
import { createContext, useContext } from 'react'
import { getSiteAccount, useAccount, resetAccountStoreForTest } from '../../account'
import { openDevHome } from '../../__tests__/devHome'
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

let close: () => void
beforeEach(() => {
  localStorage.clear()
  close = openDevHome()
  vi.stubEnv('VITE_SYNTAX_DEV_SERVER', '1')
  resetAccountStoreForTest()
  vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(url.includes('session-token') ? 'a.b.c' : '{"courses":[]}')))
})
afterEach(() => {
  cleanup()
  close()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  resetAccountStoreForTest()
})

describe("Dev's own account", () => {
  it('opens signed in, and calls the course server with the token the dev server signs', async () => {
    open()
    expect(getSiteAccount()?.uid).toBe('dev-account')
    expect(actions.isSignedIn).toBe(true)
    expect(actions.isClerkActive).toBe(false)
    expect(await getSessionToken()).toBe('a.b.c')
  })

  it('is there from the first drawing, as a remembered account is', () => {
    const seen: (string | undefined)[] = []
    const Page = () => {
      seen.push(useAccount()?.uid)
      return null
    }
    render(<DevAccount context={Auth}><Page /></DevAccount>)
    expect(seen).toEqual(['dev-account'])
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

  it('has no token where no course server runs beside it, so no real server ever lets it in', async () => {
    vi.stubEnv('VITE_SYNTAX_DEV_SERVER', '')
    open()
    expect(getSiteAccount()?.uid).toBe('dev-account')
    expect(await getSessionToken()).toBeNull()
  })

  it('offers a real account only where this copy can sign one in', () => {
    open()
    expect(actions.useRealAccount).toBeUndefined()
    cleanup()
    vi.stubEnv('VITE_CLERK_PUBLISHABLE_KEY', 'pk_test_x')
    open()
    expect(actions.useRealAccount).toBeTruthy()
  })
})
