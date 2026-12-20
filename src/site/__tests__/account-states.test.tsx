import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import { resetAccountStoreForTest, setClerkActive, setSessionStatus, syncClerkUser } from '../account'
import {
  deriveAccountState,
  deriveSignIn,
  getAccountState,
  setAccountOfflineForTest,
  signInProblem,
} from '../account/accountState'
import {
  installSiteExtension,
  markCourseLessonFinished,
} from '../courses'
import { clearLogEntries } from '../core/log'
import { SiteApp } from './site-app-warm'

function mockMatchMedia() {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('min-width: 1024px'),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })
}

function addLocalCourse(finished: number) {
  installSiteExtension({
    id: 'local-slopes',
    kind: 'course',
    name: 'Slopes and Lines',
    subject: 'Math',
    author: 'You',
    quietLine: '',
    cover: { hue: 'blue', art: 'slope', description: 'Slopes' },
    lessons: [
      { id: 'l1', name: 'Rise over run' },
      { id: 'l2', name: 'Steepness' },
      { id: 'l3', name: 'Lines through a point' },
    ],
    source: 'device',
    isSample: false,
  })
  for (let i = 1; i <= finished; i += 1) {
    markCourseLessonFinished('local-slopes', `l${i}`, 3, '2026-12-06')
  }
}

beforeEach(() => {
  mockMatchMedia()
  localStorage.clear()
  sessionStorage.clear()
  window.scrollTo = vi.fn()
  clearLogEntries()
  resetAccountStoreForTest()
})

afterEach(() => {
  cleanup()
  resetAccountStoreForTest()
  vi.restoreAllMocks()
})

describe('The account state: two values', () => {
  it('derives signed-out and signed-in, and what sign-in can do in each case', () => {
    const base = { sessionStatus: 'signed-out' as const, offline: false, configured: true }
    expect(deriveAccountState({ ...base, account: null }).mode).toBe('signed-out')
    expect(
      deriveAccountState({ ...base, account: { displayName: 'Ada', provider: 'clerk' } }).mode,
    ).toBe('signed-in')
    expect(deriveSignIn('hydrating', false, true)).toBe('loading')
    expect(deriveSignIn('hydrating', true, true)).toBe('offline')
    expect(deriveSignIn('unavailable', false, true)).toBe('unavailable')
    expect(deriveSignIn('signed-out', false, false)).toBe('not-configured')
    expect(deriveSignIn('ready', false, true)).toBe('ready')
    // Not settled only while loading: Sign in never flashes for a signed-in person.
    expect(deriveAccountState({ ...base, sessionStatus: 'hydrating', account: null }).settled).toBe(false)
  })

  it('gives every sign-in problem a title and a next step', () => {
    for (const kind of ['not-configured', 'unavailable', 'offline'] as const) {
      const problem = signInProblem(kind)
      expect(problem?.title).toBeTruthy()
      expect(problem?.body).toMatch(/\.$/)
    }
    expect(signInProblem('ready')).toBeNull()
  })

  it('goes offline and back without changing the mode', () => {
    setSessionStatus('hydrating')
    setAccountOfflineForTest(true)
    expect(getAccountState().mode).toBe('signed-out')
    setAccountOfflineForTest(false)
    expect(getAccountState().mode).toBe('signed-out')
  })
})

describe('Pages in each state', () => {
  it('signed out: always shows the full-screen sign-in gate with no app behind it', () => {
    const loc = memoryLocation({ path: '/', record: true })
    render(<SiteApp channelOverride="stable" routerHook={loc.hook} preloadLibraryOnIdle={false} />)
    expect(screen.getByTestId('welcome-not-available')).toBeTruthy()
    expect(screen.queryByTestId('page-home')).toBeNull()
    expect(screen.queryByTestId('desktop-bar')).toBeNull()
  })

  it('signed in with one lesson finished: Home shows Welcome Back and the lead', () => {
    addLocalCourse(1)
    syncClerkUser({ uid: 'u1', displayName: 'Ada Lovelace', firstName: 'Ada', provider: 'clerk' })
    const loc = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="stable" routerHook={loc.hook} preloadLibraryOnIdle={false} />)
    expect(screen.getByTestId('home-greeting').textContent).toContain('Welcome Back, Ada')
    expect(screen.getByTestId('home-lead')).toBeTruthy()
    expect(screen.queryByTestId('home-days')).toBeNull()
  })

  it('signed out on Profile still shows the full-screen sign-in gate (no signed-out Profile page)', () => {
    addLocalCourse(2)
    const loc = memoryLocation({ path: '/profile' })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />)
    expect(screen.getByTestId('welcome-not-available')).toBeTruthy()
    expect(screen.queryByTestId('page-profile')).toBeNull()
  })

  it('offline on a Clerk build, the dialog says to connect first', () => {
    setSessionStatus('hydrating')
    setAccountOfflineForTest(true)
    expect(getAccountState().signIn).toBe('not-configured')
    expect(deriveSignIn('hydrating', true, true)).toBe('offline')
    expect(signInProblem('offline')?.title).toBe("You're offline")
  })
})
