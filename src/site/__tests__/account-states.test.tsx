import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import { resetAccountStoreForTest, setClerkActive, setSessionStatus, syncClerkUser } from '../account'
import {
  DEMO_BACKUP_KEY,
  DEMO_FLAG_KEY,
  deriveAccountState,
  deriveSignIn,
  getAccountState,
  isDemoActive,
  leaveDemo,
  resetAccountStateForTest,
  setAccountChannel,
  setAccountOfflineForTest,
  signInProblem,
  startDemo,
} from '../account/accountState'
import {
  areSamplesEnabled,
  getSiteCourses,
  installSiteExtension,
  markCourseLessonFinished,
  readAllCourseProgress,
} from '../courses'
import { clearLogEntries, getLogEntries } from '../core/log'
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

function logEvents(): string[] {
  return getLogEntries().map(entry => entry.event)
}

beforeEach(() => {
  mockMatchMedia()
  localStorage.clear()
  sessionStorage.clear()
  window.scrollTo = vi.fn()
  clearLogEntries()
  resetAccountStoreForTest()
  resetAccountStateForTest()
  setAccountChannel('dev')
})

afterEach(() => {
  cleanup()
  if (isDemoActive()) leaveDemo('test')
  resetAccountStoreForTest()
  resetAccountStateForTest()
  vi.restoreAllMocks()
})

describe('The account state: three values', () => {
  it('derives signed-out, signed-in and demo, and what sign-in can do in each case', () => {
    const base = { sessionStatus: 'signed-out' as const, offline: false, configured: true, demoAvailable: true }
    expect(deriveAccountState({ ...base, demo: false, account: null }).mode).toBe('signed-out')
    expect(
      deriveAccountState({ ...base, demo: false, account: { displayName: 'Ada', provider: 'clerk' } }).mode,
    ).toBe('signed-in')
    const demo = deriveAccountState({ ...base, demo: true, account: null })
    expect(demo.mode).toBe('demo')
    expect(demo.account?.displayName).toBe('Ada')
    // A real account wins over a stale demo flag.
    expect(
      deriveAccountState({ ...base, demo: true, account: { displayName: 'Bo', provider: 'clerk' } }).mode,
    ).toBe('signed-in')

    expect(deriveSignIn('hydrating', false, true)).toBe('loading')
    expect(deriveSignIn('hydrating', true, true)).toBe('offline')
    expect(deriveSignIn('unavailable', false, true)).toBe('unavailable')
    expect(deriveSignIn('signed-out', false, false)).toBe('not-configured')
    expect(deriveSignIn('ready', false, true)).toBe('ready')
    // Not settled only while loading: Sign in never flashes for a signed-in person.
    expect(deriveAccountState({ ...base, sessionStatus: 'hydrating', demo: false, account: null }).settled).toBe(false)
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

describe('The demo account', () => {
  it('is refused on Stable when Clerk is active', () => {
    setClerkActive(true)
    setAccountChannel('stable')
    expect(startDemo('test')).toEqual({ ok: false, reason: 'not-dev' })
    expect(isDemoActive()).toBe(false)
    expect(logEvents()).toContain('account.demo_refused')
  })

  it('is refused while signed in', () => {
    syncClerkUser({ uid: 'u1', displayName: 'Ada', provider: 'clerk' })
    expect(startDemo('test')).toEqual({ ok: false, reason: 'signed-in' })
    expect(isDemoActive()).toBe(false)
  })

  it('shows the samples only while it runs; signed out never sees them', () => {
    expect(areSamplesEnabled()).toBe(false)
    expect(getSiteCourses().courses).toEqual([])
    expect(startDemo('test')).toEqual({ ok: true })
    expect(areSamplesEnabled()).toBe(true)
    expect(getSiteCourses().courses.length).toBeGreaterThan(4)
    leaveDemo('test')
    expect(areSamplesEnabled()).toBe(false)
    expect(getSiteCourses().courses).toEqual([])
  })

  it('never writes into the device progress, and leaving restores exactly what was there', () => {
    addLocalCourse(2)
    localStorage.setItem('syntax.search.recent.v1', '[]')
    const before: Record<string, string | null> = {}
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i)!
      before[key] = localStorage.getItem(key)
    }

    startDemo('test')
    // The device's own course is set aside; the demo starts from the samples.
    expect(getSiteCourses().courses.some(c => c.id === 'local-slopes')).toBe(false)
    // Anything done in the demo...
    markCourseLessonFinished('sample-boolean-circuits', 'is-one-enough', 8, '2026-12-08')
    localStorage.setItem('syntax.library.order.v1', 'name')

    leaveDemo('test')
    // ...is gone, and every key is back as it was (keys that were absent stay absent).
    const after: Record<string, string | null> = {}
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i)!
      after[key] = localStorage.getItem(key)
    }
    expect(after).toEqual(before)
    expect(readAllCourseProgress()['local-slopes']?.completedLessonIds).toEqual(['l1', 'l2'])
    expect(logEvents()).toEqual(expect.arrayContaining(['account.demo_started', 'account.demo_left']))
  })

  it('survives a reload: the flag and the copy are kept until it is left', () => {
    addLocalCourse(1)
    startDemo('test')
    expect(localStorage.getItem(DEMO_FLAG_KEY)).toBe('1')
    expect(localStorage.getItem(DEMO_BACKUP_KEY)).toBeTruthy()
    // A reload re-reads the flag.
    resetAccountStateForTest()
    setAccountChannel('dev')
    expect(isDemoActive()).toBe(true)
    leaveDemo('test')
    expect(readAllCourseProgress()['local-slopes']?.completedLessonIds).toEqual(['l1'])
  })

  it('does not start when the copy cannot be saved, and changes nothing', () => {
    addLocalCourse(1)
    const original = Storage.prototype.setItem
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === DEMO_BACKUP_KEY) throw new Error('QuotaExceededError')
      return original.call(this, key, value)
    })
    expect(startDemo('test')).toEqual({ ok: false, reason: 'storage' })
    expect(isDemoActive()).toBe(false)
    expect(readAllCourseProgress()['local-slopes']?.completedLessonIds).toEqual(['l1'])
    expect(logEvents()).toContain('account.demo_storage_failed')
  })

  it('leaves cleanly with a broken copy: the device starts empty and says so in the log', () => {
    startDemo('test')
    localStorage.setItem(DEMO_BACKUP_KEY, '{not json')
    expect(leaveDemo('test')).toBe(false)
    expect(isDemoActive()).toBe(false)
    expect(getSiteCourses().courses).toEqual([])
    expect(logEvents()).toContain('account.demo_restore_failed')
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

  it('signed in with one lesson finished: Home shows Welcome Back, lead, and Your Progress', () => {
    addLocalCourse(1)
    syncClerkUser({ uid: 'u1', displayName: 'Ada Lovelace', firstName: 'Ada', provider: 'clerk' })
    const loc = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="stable" routerHook={loc.hook} preloadLibraryOnIdle={false} />)
    expect(screen.getByTestId('page-home').getAttribute('data-account')).toBe('signed-in')
    expect(screen.getByTestId('home-greeting').textContent).toContain('Welcome Back, Ada')
    expect(screen.getByTestId('home-lead')).toBeTruthy()
    expect(screen.queryByTestId('home-days')).toBeNull()
    expect(screen.getByTestId('home-stats-island')).toBeTruthy()
  })

  it('signed out on Profile still shows the full-screen sign-in gate (no signed-out Profile page)', () => {
    addLocalCourse(2)
    const loc = memoryLocation({ path: '/profile' })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />)
    expect(screen.getByTestId('welcome-not-available')).toBeTruthy()
    expect(screen.queryByTestId('page-profile')).toBeNull()
  })

  it('switching into Home with Lessons from Dev States enters the demo and leaving returns to the sign-in screen', () => {
    const loc = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />)
    expect(screen.queryByTestId('welcome-demo')).toBeNull()
    fireEvent.click(screen.getByTestId('dev-states-trigger'))
    fireEvent.click(screen.getByTestId('dev-state-home-with-lessons'))
    expect(isDemoActive()).toBe(true)

    const bar = screen.getByTestId('desktop-bar')
    fireEvent.click(within(bar).getByTestId('site-menu-trigger'))
    expect(screen.queryByTestId('site-menu-account')).toBeNull()
    expect(screen.queryByTestId('site-menu-sign-out')).toBeNull()
    fireEvent.click(within(bar).getByTestId('site-menu-trigger'))
    act(() => {
      fireEvent.click(within(bar).getByTestId('profile-button'))
    })
    expect(within(bar).getByTestId('profile-panel-sub').textContent).toBe('Demo Account')
    act(() => {
      fireEvent.click(within(bar).getByTestId('profile-menu-sign-out'))
    })
    expect(isDemoActive()).toBe(false)
    expect(screen.getByTestId('welcome-not-available')).toBeTruthy()
  })

  it('offline on a Clerk build, the dialog says to connect first', () => {
    setSessionStatus('hydrating')
    setAccountOfflineForTest(true)
    expect(getAccountState().signIn).toBe('not-configured')
    expect(deriveSignIn('hydrating', true, true)).toBe('offline')
    expect(signInProblem('offline')?.title).toBe("You're offline")
  })

  it('the old link ?homePreview=forty-samples signs in to the demo on Dev and leaves the URL', () => {
    window.history.replaceState(null, '', '/?homePreview=forty-samples')
    const loc = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />)
    expect(isDemoActive()).toBe(true)
    expect(window.location.search).toBe('')
    expect(screen.getByTestId('page-home').getAttribute('data-account')).toBe('demo')
  })

  it('the same link on Stable does not auto-start the demo', () => {
    setAccountChannel('stable')
    window.history.replaceState(null, '', '/?homePreview=forty-samples')
    const loc = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="stable" routerHook={loc.hook} preloadLibraryOnIdle={false} />)
    expect(isDemoActive()).toBe(false)
    expect(window.location.search).toBe('?homePreview=forty-samples')
    expect(screen.getByTestId('welcome-not-available')).toBeTruthy()
    window.history.replaceState(null, '', '/')
  })
})
