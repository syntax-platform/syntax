import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { LazyMotion, domAnimation } from 'framer-motion'
import { resetAccountStoreForTest, setClerkActive, syncClerkUser } from '../account'
import { SyntaxAuthProvider } from '../core/auth/clerkAuth'
import { SIGNED_OUT_KEY } from '../core/dev/devHomeKeys'
import { startNewDevAccount } from '../core/auth/devAccount'
import { serverUrl } from '../core/server'
import { chooseDevHome, chooseRealAccount, hasDevHome, inDevHome, takeOpenState, usingRealAccount } from '../core/dev/devHome'
import DevRoom from '../core/dev/page/DevRoom'
import { resetDevDoorForTest } from '../core/dev/page/devDoor'
import { DEV_STATES, setDevStateReloadForTest } from '../core/dev/devStates'
import { saveCourses } from './testCourses'
import { openDevHome } from './devHome'

let close: (() => void) | null = null
let reloads = 0
const open = (options?: Parameters<typeof openDevHome>[0]) => (close = openDevHome(options))
/** The Dev page at its States. */
async function openStates() {
  window.history.replaceState(null, '', '/dev/states')
  render(<LazyMotion features={domAnimation}><SyntaxAuthProvider><DevRoom /></SyntaxAuthProvider></LazyMotion>)
  await screen.findByTestId('dev-states-search', {}, { timeout: 10_000 })
}
/** Everything in the browser's own storage, exactly, apart from what Dev keeps. */
const real = localStorage
const realKeys = () => Object.fromEntries(Array.from({ length: real.length }, (_, i) => real.key(i)!).filter(key => !key.startsWith('syntax-dev/')).map(key => [key, real.getItem(key)]))

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  reloads = 0
  setDevStateReloadForTest(() => {
    reloads += 1
  })
})
afterEach(() => {
  cleanup()
  close?.()
  close = null
  setClerkActive(false)
  resetAccountStoreForTest()
  resetDevDoorForTest()
  setDevStateReloadForTest(null)
  vi.unstubAllEnvs()
  localStorage.clear()
  sessionStorage.clear()
})

describe("Dev's own home in the browser", () => {
  it('keeps everything apart from what a real account saved at the same address, under the same names', () => {
    saveCourses()
    localStorage.setItem('syntax.account.v3', '{"uid":"user_real","displayName":"Real","provider":"clerk"}')
    const before = realKeys()
    open()
    expect(inDevHome()).toBe(true)
    expect(localStorage.getItem('syntax.site.progress.v1')).toBeNull()
    expect(JSON.parse(localStorage.getItem('syntax.account.v3')!).uid).toBe('dev-account')
    localStorage.setItem('syntax.site.progress.v1', 'dev')
    expect(Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)).sort()).toEqual(['syntax.account.v3', 'syntax.site.progress.v1'])
    expect(localStorage.key(99)).toBeNull()
    localStorage.clear()
    expect(localStorage.length).toBe(0)
    expect(realKeys()).toEqual(before)
  })

  it("starts no page but Dev's: not Beta, not the public site, and not a Dev build opened at another address", () => {
    for (const setting of ['beta', 'stable']) {
      open({ setting })
      expect(hasDevHome(), setting).toBe(false)
      expect(localStorage).toBe(real)
    }
  })

  it('works as before, with nothing half swapped, when the browser will not allow the swap', () => {
    const define = Object.defineProperty
    vi.spyOn(Object, 'defineProperty').mockImplementation(((target: object, name: PropertyKey, what: PropertyDescriptor) => {
      if (name === 'sessionStorage' && 'value' in what) throw new Error('not here')
      return define(target, name, what)
    }) as never)
    open()
    vi.mocked(Object.defineProperty).mockRestore()
    expect(hasDevHome()).toBe(false)
    expect(localStorage).toBe(real)
  })

  it('has nothing of it in a build for Beta or the public site', () => {
    open()
    vi.stubEnv('VITE_SYNTAX_DEV_HOME', '')
    expect([hasDevHome(), inDevHome(), usingRealAccount(), takeOpenState()]).toEqual([false, false, false, null])
  })

  it('never uses a real course server for the dev account', () => {
    vi.stubEnv('VITE_SYNTAX_SERVER_URL', 'https://real.example')
    expect(serverUrl()).toBe('https://real.example')
    open()
    expect(serverUrl()).toBeNull()
    vi.stubEnv('VITE_SYNTAX_DEV_SERVER', '1')
    expect(serverUrl()).toBe(window.location.origin)
  })

  it("cannot start Dev's account again anywhere else, where it would clear a real one", () => {
    expect(() => startNewDevAccount()).toThrow()
  })
})

// The owner, on a Dev build signed in with a real account: "why is states blocking me because im not on dev account".
describe('States on a Dev build, signed in with a real account', () => {
  beforeEach(() => {
    saveCourses()
    open({ real: true })
    setClerkActive(true)
    syncClerkUser({ uid: 'user_real', displayName: 'Real Person', provider: 'clerk' })
  })

  it('refuses nothing', async () => {
    await openStates()
    const refused = DEV_STATES.filter(state => screen.getByTestId(`dev-state-${state.id}`).tagName !== 'A')
    expect(refused.map(state => state.id)).toEqual([])
  })

  it.each(DEV_STATES.map(state => state.id))("%s goes to Dev's own account first, and the real one's data does not change by a byte", async id => {
    const before = realKeys()
    await openStates()
    await act(async () => {
      fireEvent.click(screen.getByTestId(`dev-state-${id}`))
    })
    expect(reloads).toBe(1)
    expect(realKeys()).toEqual(before)
    // The next page has Dev's home, and opens what was asked for there.
    cleanup()
    close!()
    open()
    resetAccountStoreForTest()
    expect(inDevHome()).toBe(true)
    render(<SyntaxAuthProvider><DevRoom /></SyntaxAuthProvider>)
    await waitFor(() => expect(reloads).toBe(2))
    // Signing in shows only to someone signed out; every other state is the dev account's.
    expect(localStorage.getItem(SIGNED_OUT_KEY)).toBe(id.startsWith('sign-') ? '1' : null)
    expect(takeOpenState()).toBeNull()
    expect(realKeys()).toEqual(before)
  })
})

describe('Choosing a real account on Dev', () => {
  it('lasts for the tab until the dev account is chosen again', () => {
    open()
    chooseRealAccount()
    close!()
    open()
    expect(usingRealAccount()).toBe(true)
    expect(localStorage).toBe(real)
    chooseDevHome()
    close!()
    open()
    expect(inDevHome()).toBe(true)
  })
})
