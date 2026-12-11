import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import { resetAccountStoreForTest, setSessionStatus, syncClerkUser } from '../account'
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
import { resetSignInWindowForTest } from '../account/signInWindowStore'
import {
  areSamplesEnabled,
  getSiteCourses,
  installSiteExtension,
  markCourseLessonFinished,
  readAllCourseProgress,
} from '../courses'
import { clearLogEntries, getLogEntries } from '../log'
import { SiteApp } from '../SiteApp'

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

function skipWelcome() {
  localStorage.setItem(
    'syntax.site.prefs.v1',
    JSON.stringify({ onboarding: { status: 'skipped', step: 1, subject: null, goal: null } }),
  )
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
  resetSignInWindowForTest()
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
  it('is only on Dev', () => {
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
    expect(getSiteCourses().courses.length).toBeGreaterThan(30)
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
    markCourseLessonFinished('sample-curves-and-motion', 'cm-4', 8, '2026-12-08')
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
  it('signed out with nothing saved: Home is the calm first-course block, no days tile, no Your progress', () => {
    skipWelcome()
    const loc = memoryLocation({ path: '/', record: true })
    render(<SiteApp channelOverride="stable" routerHook={loc.hook} preloadLibraryOnIdle={false} />)
    const home = screen.getByTestId('page-home')
    expect(home.getAttribute('data-account')).toBe('signed-out')
    expect(screen.getByTestId('home-greeting').textContent).toContain('Welcome to Syntax')
    expect(screen.getByTestId('home-state-first-course')).toBeTruthy()
    expect(screen.queryByTestId('home-days')).toBeNull()
    expect(screen.queryByTestId('home-stats-island')).toBeNull()
    fireEvent.click(screen.getByTestId('home-first-course-library'))
    expect(loc.history.at(-1)).toContain('/library')
  })

  it('signed out with one lesson finished: the lead shows, still no account tiles', () => {
    skipWelcome()
    addLocalCourse(1)
    const loc = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="stable" routerHook={loc.hook} preloadLibraryOnIdle={false} />)
    expect(screen.getByTestId('home-lead')).toBeTruthy()
    expect(screen.getByTestId('home-greeting').textContent).toContain('Welcome Back')
    expect(screen.queryByTestId('home-days')).toBeNull()
    expect(screen.queryByTestId('home-stats-island')).toBeNull()
  })

  it('signed in: Home has the days tile and Your progress', () => {
    skipWelcome()
    addLocalCourse(1)
    syncClerkUser({ uid: 'u1', displayName: 'Ada Lovelace', firstName: 'Ada', provider: 'clerk' })
    const loc = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="stable" routerHook={loc.hook} preloadLibraryOnIdle={false} />)
    expect(screen.getByTestId('page-home').getAttribute('data-account')).toBe('signed-in')
    expect(screen.getByTestId('home-greeting').textContent).toContain('Welcome Back, Ada')
    // The streak is off Home for now (owner, 2026-12-09).
    expect(screen.queryByTestId('home-days')).toBeNull()
    expect(screen.getByTestId('home-stats-island')).toBeTruthy()
  })

  it('signed out, Profile is its own page: Sign in at the top, grey orbit, no activity, progress or days', async () => {
    addLocalCourse(2)
    const loc = memoryLocation({ path: '/profile' })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />)
    const page = await screen.findByTestId('page-profile')
    expect(page.getAttribute('data-account')).toBe('signed-out')
    expect(screen.getByTestId('profile-sign-in')).toBeTruthy()
    expect(screen.getByTestId('profile-sign-in-line').textContent).toBeTruthy()
    expect(page.querySelector('.sx-profile-hero-orbit[data-grey]')).toBeTruthy()
    expect(screen.getByTestId('profile-device-summary').textContent).toContain('1 course, 2 lessons finished')
    expect(screen.queryByTestId('profile-activity-island')).toBeNull()
    expect(screen.queryByTestId('profile-stats-island')).toBeNull()
    expect(screen.queryByTestId('profile-streak-value')).toBeNull()
    expect(page.textContent).not.toMatch(/days in a row/i)
  })

  it('the Sign In window on Dev offers the demo from its bubble; starting it shows the samples and says so', async () => {
    skipWelcome()
    const loc = memoryLocation({ path: '/profile' })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />)
    expect(within(screen.getByTestId('desktop-bar')).queryByTestId('bar-sign-in')).toBeNull()
    fireEvent.click(await screen.findByTestId('profile-sign-in'))
    const win = screen.getByTestId('sign-in-window')
    expect(document.querySelector('.sx-sw-beam')).toBeTruthy()
    expect(within(win).getByTestId('sign-in-problem').textContent).toContain("isn't set up here")
    const seat = document.querySelector('[data-testid="sign-in-bubble"]')
    expect(seat?.textContent).toContain('Syntax')
    expect(seat?.textContent).toContain('Dev')
    expect(seat?.textContent).toContain('Demo')
    const tabs = within(win).getByTestId('sign-in-tabs')
    expect(tabs.querySelector('[data-choice="demo"]')).toBeNull()
    fireEvent.click(seat!)
    expect(within(win).getByTestId('sign-in-demo-tab')).toBeTruthy()
    expect(tabs.querySelector('[data-choice="demo"]')?.textContent).toBe('Demo')
    expect(tabs.querySelector('[data-choice="demo"]')?.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(tabs.querySelector('[data-choice="sign-in"]')!)
    expect(tabs.querySelector('[data-choice="sign-in"]')?.getAttribute('aria-pressed')).toBe('true')
    expect(tabs.querySelector('[data-choice="demo"]')).toBeTruthy()
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 320))
    })
    expect(tabs.querySelector('[data-choice="demo"]')).toBeNull()
    fireEvent.click(seat!)
    expect(tabs.querySelector('[data-choice="demo"]')).toBeTruthy()
    act(() => {
      fireEvent.click(within(win).getByTestId('sign-in-option-demo'))
    })
    expect(isDemoActive()).toBe(true)
    // The notice comes from Sonner, which shows it on the next frame.
    expect((await screen.findByTestId('site-notice')).textContent).toContain("You're in the demo account")

    // The pancake menu holds no account rows (owner, 2026-12-09); the profile dropdown says it is the demo, with the way out.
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
    expect(document.querySelector('[data-account="signed-out"]')).toBeTruthy()
  })

  it('offline on a Clerk build, the dialog says to connect first', () => {
    setSessionStatus('hydrating')
    setAccountOfflineForTest(true)
    expect(getAccountState().signIn).toBe('not-configured')
    // With Clerk configured, hydrating while offline reads as offline.
    expect(deriveSignIn('hydrating', true, true)).toBe('offline')
    expect(signInProblem('offline')?.title).toBe("You're offline")
  })

  it('the old link ?homePreview=forty-samples signs in to the demo on Dev and leaves the URL', () => {
    skipWelcome()
    window.history.replaceState(null, '', '/?homePreview=forty-samples')
    const loc = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />)
    expect(isDemoActive()).toBe(true)
    expect(window.location.search).toBe('')
    expect(screen.getByTestId('page-home').getAttribute('data-account')).toBe('demo')
  })

  it('the same link on Stable does nothing', () => {
    skipWelcome()
    setAccountChannel('stable')
    window.history.replaceState(null, '', '/?homePreview=forty-samples')
    const loc = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="stable" routerHook={loc.hook} preloadLibraryOnIdle={false} />)
    expect(isDemoActive()).toBe(false)
    expect(window.location.search).toBe('?homePreview=forty-samples')
    expect(screen.getByTestId('page-home').getAttribute('data-account')).not.toBe('demo')
    window.history.replaceState(null, '', '/')
  })
})
