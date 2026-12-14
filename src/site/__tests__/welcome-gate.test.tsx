import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { ClerkProviderProps } from '@clerk/react'

// The way in (plan/blueprints/onboarding-v2.md): Clerk is replaced by a mock whose user the test sets.
const clerkMock = vi.hoisted(() => ({
  user: null as Record<string, unknown> | null,
  isLoaded: true,
  signOut: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('@clerk/react', () => ({
  ClerkProvider: ({ children }: ClerkProviderProps) => <>{children}</>,
  useUser: () => ({ user: clerkMock.user, isLoaded: clerkMock.isLoaded }),
  useAuth: () => ({ isLoaded: clerkMock.isLoaded, isSignedIn: Boolean(clerkMock.user) }),
  SignIn: () => <div data-testid="clerk-sign-in-form" />,
  SignUp: () => <div data-testid="clerk-sign-up-form" />,
  useClerk: () => ({
    loaded: clerkMock.isLoaded,
    user: clerkMock.user,
    openUserProfile: vi.fn(),
    signOut: clerkMock.signOut,
  }),
}))

import { getSiteAccount, resetAccountStoreForTest } from '../account'
import { isDemoActive, leaveDemo, resetAccountStateForTest } from '../account/accountState'
import { clerkRouter, DEVICE_OWNER_KEY, SyntaxAuthProvider } from '../core/auth/clerkAuth'
import { resetCloudSyncStoreForTest } from '../core/sync/clerkSync'
import { installSiteExtension, markCourseLessonFinished, readCourseProgress, readInstalledExtensions } from '../courses'
import { clearLogEntries, getLogEntries } from '../core/log'
import { AGE_METADATA_KEY, readAgeAnswer } from '../welcome/ageAnswer'
import { clearReturnRoute, isKeepableRoute, keepArrivalRoute, readReturnRoute } from '../welcome/returnPath'
import { STARTER_COURSE_ID } from '../welcome/welcomeData'
import { resetWelcomeHoldForTest } from '../welcome/welcomeStore'
import { SiteApp } from './site-app-warm'

function mockMatchMedia() {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      // Reduced motion, so every moment is there at once.
      matches: query.includes('prefers-reduced-motion: reduce'),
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

function newUser(overrides: Record<string, unknown> = {}) {
  const user: Record<string, unknown> = {
    id: 'user_new_1',
    fullName: 'Sam Rivera',
    firstName: 'Sam',
    username: 'sam',
    imageUrl: '',
    createdAt: new Date(),
    unsafeMetadata: {},
    ...overrides,
  }
  user.update = vi.fn(async (params: { unsafeMetadata: Record<string, unknown> }) => {
    user.unsafeMetadata = params.unsafeMetadata
  })
  user.reload = vi.fn().mockResolvedValue(undefined)
  return user
}

function renderSite() {
  return render(
    <SyntaxAuthProvider publishableKeyOverride="pk_test_mock_key_value">
      <SiteApp channelOverride="stable" samplesOverride={false} preloadLibraryOnIdle={false} />
    </SyntaxAuthProvider>,
  )
}

/** The person finishes Clerk's form: Clerk now has a user, and the page re-renders. */
function signInAs(user: Record<string, unknown>, view: ReturnType<typeof renderSite>) {
  clerkMock.user = user
  view.rerender(
    <SyntaxAuthProvider publishableKeyOverride="pk_test_mock_key_value">
      <SiteApp channelOverride="stable" samplesOverride={false} preloadLibraryOnIdle={false} />
    </SyntaxAuthProvider>,
  )
}

function events(): string[] {
  return getLogEntries().map(entry => entry.event)
}

beforeEach(() => {
  mockMatchMedia()
  localStorage.clear()
  sessionStorage.clear()
  window.history.replaceState(null, '', '/')
  window.scrollTo = vi.fn()
  clearLogEntries()
  clearReturnRoute()
  resetAccountStoreForTest()
  resetAccountStateForTest()
  resetCloudSyncStoreForTest()
  resetWelcomeHoldForTest()
  clerkMock.user = null
  clerkMock.isLoaded = true
  clerkMock.signOut.mockClear()
})

afterEach(() => {
  vi.useRealTimers()
  cleanup()
  if (isDemoActive()) leaveDemo('test')
  resetWelcomeHoldForTest()
  vi.restoreAllMocks()
})

describe('The address to come back to', () => {
  it("keeps Syntax's own addresses, never Home, the welcome or a step of Clerk's form", () => {
    expect(isKeepableRoute('/course/a/lesson/b')).toBe(true)
    expect(isKeepableRoute('/library')).toBe(true)
    expect(isKeepableRoute('/create')).toBe(true)
    expect(isKeepableRoute('/')).toBe(false)
    expect(isKeepableRoute('/welcome?from=settings')).toBe(false)
    expect(isKeepableRoute('/verify-email-address')).toBe(false)
    expect(isKeepableRoute('/factor-one')).toBe(false)
    expect(isKeepableRoute('/sso-callback?x=1')).toBe(false)
  })

  it('is kept in the tab, and goes stale after six hours', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    expect(keepArrivalRoute('#/course/a')).toEqual({ route: '/course/a', saved: true })
    expect(readReturnRoute()).toBe('/course/a')
    vi.setSystemTime(Date.now() + 6 * 60 * 60 * 1000 + 1)
    expect(readReturnRoute()).toBeNull()
    expect(keepArrivalRoute('#/')).toBeNull()
  })
})

describe("Clerk's moves inside this page", () => {
  it('change the address in place and say so, so Clerk carries on instead of waiting for a reload', () => {
    const seen: string[] = []
    const onPop = () => seen.push('popstate')
    const onHash = () => seen.push('hashchange')
    window.addEventListener('popstate', onPop)
    window.addEventListener('hashchange', onHash)
    try {
      clerkRouter(false)('/#/verify-email-address')
      expect(window.location.hash).toBe('#/verify-email-address')
      clerkRouter(true)(`${window.location.origin}/#/`)
      expect(window.location.hash).toBe('#/')
      expect(seen).toEqual(['popstate', 'hashchange', 'popstate', 'hashchange'])
    } finally {
      window.removeEventListener('popstate', onPop)
      window.removeEventListener('hashchange', onHash)
    }
  })
})

describe('The welcome, where accounts are set up', () => {
  it('a shared link is kept through sign-up and opened after, with no first lesson card in the way', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    window.history.replaceState(null, '', '/#/library')
    const view = renderSite()
    expect(screen.getByTestId('welcome')).toBeTruthy()
    // The form starts at its first step; the link waits.
    expect(window.location.hash).toBe('#/')
    expect(readReturnRoute()).toBe('/library')

    act(() => signInAs(newUser({ unsafeMetadata: { [AGE_METADATA_KEY]: '16-or-older' } }), view))
    await act(async () => {
      await Promise.resolve()
    })
    expect(screen.getByTestId('welcome-said').textContent).toBe("You're in, Sam!")
    act(() => {
      vi.advanceTimersByTime(1700)
    })
    vi.useRealTimers()
    await waitFor(() => expect(screen.queryByTestId('welcome')).toBeNull())
    expect(window.location.hash).toBe('#/library')
    expect(readReturnRoute()).toBeNull()
    expect(events()).toContain('welcome.finished')
  })

  it('a new account answers the one age question, then gets the first lesson card, and Start opens it', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const view = renderSite()
    const user = newUser({ id: 'user_new_2' })
    act(() => signInAs(user, view))
    act(() => {
      vi.advanceTimersByTime(1700)
    })
    // The moments change with a short slide, in real time.
    vi.useRealTimers()
    const age = await screen.findByTestId('welcome-age')
    expect(age.textContent).toContain('Are You 16 or Older?')
    fireEvent.click(within(age).getByTestId('welcome-age-no'))
    expect(readAgeAnswer('user_new_2')).toBe('under-16')
    await waitFor(() => expect(user.update).toHaveBeenCalled())
    expect((user.unsafeMetadata as Record<string, unknown>)[AGE_METADATA_KEY]).toBe('under-16')

    const first = await screen.findByTestId('welcome-first')
    expect(first.textContent).toContain('When Is a Wire On?')
    fireEvent.click(within(first).getByTestId('welcome-start'))
    await waitFor(() => expect(screen.queryByTestId('welcome')).toBeNull())
    expect(window.location.hash).toBe(`#/course/${STARTER_COURSE_ID}/lesson/when-is-a-wire-on`)
    expect(readInstalledExtensions().some(entry => entry.id === STARTER_COURSE_ID)).toBe(true)
  })

  it('an account that already answered on another device is not asked again', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const view = renderSite()
    act(() =>
      signInAs(newUser({ createdAt: new Date('2026-01-01'), unsafeMetadata: { [AGE_METADATA_KEY]: '16-or-older' } }), view),
    )
    expect(readAgeAnswer('user_new_1')).toBe('16-or-older')
    act(() => {
      vi.advanceTimersByTime(1700)
    })
    expect(screen.queryByTestId('welcome-age')).toBeNull()
    // An older account goes straight in.
    expect(screen.queryByTestId('welcome')).toBeNull()
    expect(screen.getByTestId('desktop-bar')).toBeTruthy()
  })

  it('progress made on this device before the account joins it, and You’re In says so', () => {
    installSiteExtension({
      id: 'local-one',
      kind: 'course',
      name: 'One',
      subject: 'Math',
      author: 'You',
      quietLine: '',
      cover: { hue: 'blue', art: 'slope', description: 'One' },
      lessons: [{ id: 'a', name: 'A' }],
      source: 'device',
      isSample: false,
    })
    markCourseLessonFinished('local-one', 'a', 1, '2026-12-13')
    const view = renderSite()
    act(() => signInAs(newUser({ unsafeMetadata: { [AGE_METADATA_KEY]: '16-or-older' } }), view))
    expect(screen.getByTestId('welcome-said').textContent).toBe("You're in, Sam! Your progress came with you.")
    expect(readCourseProgress('local-one').completedLessonIds).toEqual(['a'])
    expect(localStorage.getItem(DEVICE_OWNER_KEY)).toBe('user_new_1')
  })

  it("another account's progress on this device is not given to the next person who signs in", () => {
    localStorage.setItem(DEVICE_OWNER_KEY, 'user_someone_else')
    installSiteExtension({
      id: 'theirs',
      kind: 'course',
      name: 'Theirs',
      subject: 'Math',
      author: 'You',
      quietLine: '',
      cover: { hue: 'blue', art: 'slope', description: 'Theirs' },
      lessons: [{ id: 'a', name: 'A' }],
      source: 'device',
      isSample: false,
    })
    markCourseLessonFinished('theirs', 'a', 1, '2026-12-13')
    const view = renderSite()
    // Someone had an account here, so the welcome opens on Sign In.
    expect(
      within(screen.getByTestId('welcome-tabs')).getByRole('button', { name: 'Sign In' }).getAttribute('aria-pressed'),
    ).toBe('true')
    act(() => signInAs(newUser(), view))
    expect(readCourseProgress('theirs').completedLessonIds).toEqual([])
    expect(events()).toContain('sync.other_account_cleared')
    expect(localStorage.getItem(DEVICE_OWNER_KEY)).toBe('user_new_1')
  })

  it('someone already signed in never sees the welcome ceremony', () => {
    clerkMock.user = newUser({ createdAt: new Date('2026-01-01') })
    renderSite()
    expect(screen.queryByTestId('welcome')).toBeNull()
    expect(getSiteAccount()?.uid).toBe('user_new_1')
  })

  it('offline, the form is replaced by what to do, and nothing else is on screen', () => {
    clerkMock.isLoaded = false
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    window.dispatchEvent(new Event('offline'))
    renderSite()
    const problem = screen.getByTestId('welcome-problem')
    expect(problem.getAttribute('data-kind')).toBe('offline')
    expect(problem.textContent).toContain('Connect to the internet')
    expect(screen.queryByTestId('desktop-bar')).toBeNull()
    expect(events()).toContain('welcome.offline')
    online.mockRestore()
    window.dispatchEvent(new Event('online'))
  })

  it('the small question on the welcome hints first, then says why, and Sema says it', () => {
    renderSite()
    fireEvent.click(screen.getByTestId('welcome-try-3'))
    expect(screen.getByTestId('welcome-said').textContent).toBe("Not quite. The two switches don't have to match.")
    fireEvent.click(screen.getByTestId('welcome-try-4'))
    expect(screen.getByTestId('welcome-said').textContent).toContain('Yes, four!')
    expect(screen.getByTestId('welcome-try-2')).toHaveProperty('disabled', true)
    expect(events()).toContain('welcome.try_answered')
  })

  it('Sign In gets Sema smiling, and switching tabs keeps the same page', () => {
    renderSite()
    const page = document.querySelector('[data-testid^="welcome-moment-"]')
    const signIn = within(screen.getByTestId('welcome-tabs')).getByRole('button', { name: 'Sign In' })
    // A real press: the pointer goes down (which also ends the arrival), then the click.
    fireEvent.pointerDown(signIn)
    fireEvent.click(signIn)
    expect(screen.getByTestId('welcome-said').textContent).toBe('Welcome back!')
    expect(document.querySelector('[data-sema-renderer]')?.getAttribute('data-sema-expression')).toBe('laughing')
    // Nothing slides: the form's page is the same element, with the other form in it.
    expect(document.querySelector('[data-testid^="welcome-moment-"]')).toBe(page)
  })

  it('on a phone, touching the form folds the top up, and tapping the top opens it again', () => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query.includes('max-width') || query.includes('prefers-reduced-motion: reduce'),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
      })),
    })
    renderSite()
    const welcome = screen.getByTestId('welcome')
    expect(welcome.getAttribute('data-layout')).toBe('phone')
    expect(welcome.getAttribute('data-folded')).toBe('false')
    fireEvent.pointerDown(within(screen.getByTestId('welcome-tabs')).getByRole('button', { name: 'Sign Up' }))
    expect(welcome.getAttribute('data-folded')).toBe('true')
    fireEvent.click(document.querySelector('.sx-wel-title')!)
    expect(welcome.getAttribute('data-folded')).toBe('false')
  })

  it('Show Sema off holds on the welcome: the words stay, Sema does not', () => {
    localStorage.setItem('syntax.site.prefs.v1', JSON.stringify({ showSema: false }))
    renderSite()
    expect(screen.getByTestId('welcome')).toBeTruthy()
    expect(document.querySelector('[data-sema-renderer]')).toBeNull()
    expect(screen.getByTestId('welcome-bubble').getAttribute('data-plain')).toBe('true')
  })

  it('plays the CRT turn-on animation when motion is allowed and tells the person to sign in first', () => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
      })),
    })
    renderSite()
    expect(screen.getByTestId('welcome-crt-stage').getAttribute('data-crt')).toBe('playing')
    expect(screen.getByTestId('welcome-crt-beam')).toBeTruthy()
    expect(screen.getByTestId('welcome-crt-flash')).toBeTruthy()
    expect(screen.getByTestId('welcome-required-note').textContent).toContain('Sign in or create a free account')
  })
})
