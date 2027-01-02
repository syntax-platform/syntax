import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { saveProfileCard } from '../profile/profileCard'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import type { ClerkProviderProps } from '@clerk/react'
import type { ReactNode } from 'react'

// Hoisted mock state for @clerk/react so tests can toggle signed-out / signed-in / sync failures.
const clerkMock = vi.hoisted(() => ({
  user: null as {
    id: string
    fullName: string | null
    firstName: string | null
    username: string | null
    imageUrl: string
    primaryEmailAddress?: { emailAddress: string }
    createdAt?: Date
    unsafeMetadata: Record<string, unknown>
    update: ReturnType<typeof vi.fn>
  } | null,
  isLoaded: true,
  isSignedIn: false,
  /** Clerk's form comes from another server than Clerk itself, so it can stay away alone. */
  formArrives: true,
  providerProps: vi.fn(),
  formProps: vi.fn(),
  openSignIn: vi.fn(),
  openUserProfile: vi.fn(),
  signOut: vi.fn().mockResolvedValue(undefined),
  getToken: async () => 'token',
}))

vi.mock('@clerk/react', () => ({
  ClerkProvider: ({ children, ...props }: ClerkProviderProps) => {
    clerkMock.providerProps(props)
    return <>{children}</>
  },
  useUser: () => ({ user: clerkMock.user, isLoaded: clerkMock.isLoaded }),
  useAuth: () => ({ isLoaded: clerkMock.isLoaded, isSignedIn: clerkMock.isSignedIn, getToken: clerkMock.getToken }),
  SignIn: (props: Record<string, unknown>) => {
    clerkMock.formProps('sign-in', props)
    // Like Clerk's own: only its fallback until Clerk has loaded.
    if (!clerkMock.isLoaded || !clerkMock.formArrives) return <>{props.fallback as ReactNode}</>
    return (
      <div className="sx-ck-root" data-testid="clerk-sign-in-form">
        <input name="identifier" aria-label="Email Address or Username" />
      </div>
    )
  },
  SignUp: (props: Record<string, unknown>) => {
    clerkMock.formProps('sign-up', props)
    if (!clerkMock.isLoaded || !clerkMock.formArrives) return <>{props.fallback as ReactNode}</>
    return <div className="sx-ck-root" data-testid="clerk-sign-up-form" />
  },
  useClerk: () => ({
    loaded: clerkMock.isLoaded,
    user: clerkMock.user,
    openSignIn: clerkMock.openSignIn,
    openUserProfile: clerkMock.openUserProfile,
    signOut: clerkMock.signOut,
  }),
}))

import { resetAccountStoreForTest, syncClerkUser } from '../account'
import {
  CLERK_LOAD_TIMEOUT_MS,
  resetMissingClerkKeyWarningForTest,
  resetSigningOutForTest,
  SyntaxAuthProvider,
} from '../core/auth/clerkAuth'
import { resetCloudSyncState, setAccountAnswer } from '../core/sync/syncState'
import { installOfficialCourseById } from '../courses/installCourse'
import {
  saveCourse,
  markCourseLessonFinished,
  officialCourses,
  readCourseProgress,
  readSavedCourses,
  type SiteCourse,
} from '../courses'
import { readReturnRoute } from '../welcome/returnPath'
import { FORM_TIMEOUT_MS } from '../welcome/ClerkForm'
import { clearLogEntries, getLogEntries, setLogChannel, setLogRoute } from '../core/log'
import { SiteApp } from './site-app-warm'

function mockMatchMedia() {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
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

/** The course server, holding one account's progress the way server/src/progress.ts does. */
function accountServer(library: string[] = []) {
  const account = { progress: {}, activity: [] as unknown[], library, preferences: {}, firstLessonDay: null, updatedAt: 1 as number | null }
  const calls: string[] = []
  vi.stubEnv('VITE_SYNTAX_SERVER_URL', 'https://courses.test')
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    const path = new URL(url, 'https://courses.test').pathname
    calls.push(`${init?.method ?? 'GET'} ${path}`)
    if (path === '/api/courses') return new Response(JSON.stringify({ courses: [] }))
    if (path !== '/api/progress' && path !== '/api/account') return new Response('{}', { status: 404 })
    if (init?.method === 'DELETE') Object.assign(account, { progress: {}, activity: [], library: [], updatedAt: null })
    else Object.assign(account, JSON.parse(String(init?.body ?? '{}')), { updatedAt: 2 })
    return new Response(JSON.stringify(init?.method === 'DELETE' ? { deleted: true } : account))
  }))
  return { account, calls }
}

beforeEach(() => {
  mockMatchMedia()
  localStorage.clear()
  sessionStorage.clear()
  clearLogEntries()
  setLogChannel(null)
  setLogRoute(null)
  resetAccountStoreForTest()
  resetCloudSyncState()
  setAccountAnswer(null)
  resetMissingClerkKeyWarningForTest()
  resetSigningOutForTest()
  clerkMock.user = null
  clerkMock.isLoaded = true
  clerkMock.isSignedIn = false
  clerkMock.providerProps.mockClear()
  clerkMock.formProps.mockClear()
  clerkMock.openSignIn.mockClear()
  clerkMock.openUserProfile.mockClear()
  clerkMock.signOut.mockClear()
  window.scrollTo = vi.fn()
})

afterEach(() => {
  vi.useRealTimers()
  cleanup()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  clearLogEntries()
  resetAccountStoreForTest()
  resetCloudSyncState()
  vi.restoreAllMocks()
})

describe('Clerk auth, cloud sync, and account data controls', () => {
  it('renders full-screen Sign In Is Not Available Here without a Clerk key and logs a warning once', () => {
    const loc = memoryLocation({ path: '/profile', record: true })
    const { rerender } = render(
      <SyntaxAuthProvider publishableKeyOverride="">
        <SiteApp channelOverride="stable" routerHook={loc.hook} />
      </SyntaxAuthProvider>,
    )

    expect(screen.getByTestId('welcome-not-available')).toBeTruthy()
    expect(screen.getByText('Sign In Is Not Available Here')).toBeTruthy()
    expect(screen.queryByTestId('page-profile')).toBeNull()
    expect(screen.queryByRole('button', { name: /Sign In/i })).toBeNull()

    rerender(
      <SyntaxAuthProvider publishableKeyOverride="">
        <SiteApp channelOverride="stable" routerHook={loc.hook} />
      </SyntaxAuthProvider>,
    )

    const warnings = getLogEntries().filter(
      e => e.level === 'warn' && e.event === 'auth.clerk_unconfigured',
    )
    expect(warnings).toHaveLength(1)
  })

  it('passes shared theme tokens and recovery copy into Clerk while keeping the sign-in action', () => {
    const loc = memoryLocation({ path: '/profile', record: true })
    render(
      <SyntaxAuthProvider publishableKeyOverride="pk_test_mock_key_value">
        <SiteApp channelOverride="dev" routerHook={loc.hook} />
      </SyntaxAuthProvider>,
    )

    expect(clerkMock.providerProps).toHaveBeenLastCalledWith(expect.objectContaining({
      appearance: expect.objectContaining({
        variables: expect.objectContaining({
          colorPrimary: 'var(--sx-accent)',
          colorBackground: 'var(--sx-bg)',
          colorRing: 'var(--sx-accent)',
        }),
        elements: expect.objectContaining({
          modalBackdrop: 'sx-ck-backdrop',
          modalContent: 'sx-ck-modal',
          modalCloseButton: 'sx-ck-close',
          cardBox: 'sx-ck-card-box',
          header: 'sx-ck-header',
          formFieldInput: 'sx-ck-input',
          formButtonPrimary: 'sx-ck-primary',
          navbar: 'sx-ck-navbar',
          profilePage: 'sx-ck-profile',
          userButtonPopoverCard: 'sx-ck-popover',
        }),
        options: expect.objectContaining({ animations: false, shimmer: false }),
      }),
      localization: expect.objectContaining({
        signIn: expect.objectContaining({
          start: expect.objectContaining({ title: 'Welcome Back' }),
          forgotPassword: expect.objectContaining({ title: 'Reset Your Password' }),
        }),
        signUp: expect.objectContaining({
          start: expect.objectContaining({ title: 'Create Your Account' }),
        }),
        userProfile: expect.objectContaining({
          navbar: expect.objectContaining({ title: 'Your Account' }),
        }),
      }),
    }))
    // Signed out with accounts set up, the welcome fills the screen: no frame, no Profile.
    expect(screen.getByTestId('welcome')).toBeTruthy()
    expect(screen.queryByTestId('desktop-bar')).toBeNull()
    expect(screen.queryByTestId('page-profile')).toBeNull()
    expect(screen.getByTestId('welcome-form')).toBeTruthy()
    expect(clerkMock.openSignIn).not.toHaveBeenCalled()
    // A first visit opens on Sign Up; Sign In is one press away in the same place.
    expect(screen.getByTestId('clerk-sign-up-form')).toBeTruthy()
    fireEvent.click(within(screen.getByTestId('welcome-tabs')).getByRole('button', { name: 'Sign In' }))
    expect(screen.getByTestId('clerk-sign-in-form')).toBeTruthy()
    // Clerk returns to this page with only the hash changed, so nothing reloads.
    const lastForm = clerkMock.formProps.mock.calls.at(-1)!
    expect(lastForm[0]).toBe('sign-in')
    expect(lastForm[1]).toMatchObject({ routing: 'hash', fallbackRedirectUrl: expect.stringMatching(/\/$/) })
  })

  it('shows the signed-in user name and Clerk picture in Profile, bar, and menu, and logs auth + sync events', async () => {
    const server = accountServer()
    const updateMock = vi.fn().mockResolvedValue(undefined)
    clerkMock.user = {
      id: 'user_ada_123',
      fullName: 'Ada Lovelace',
      firstName: 'Ada',
      username: 'adalovelace',
      imageUrl: 'https://img.clerk.com/ada.png',
      primaryEmailAddress: { emailAddress: 'ada@example.com' },
      createdAt: new Date('2026-01-01T00:00:00Z'),
      unsafeMetadata: {},
      update: updateMock,
    }
    clerkMock.isSignedIn = true
    const loc = memoryLocation({ path: '/profile', record: true })
    render(
      <SyntaxAuthProvider publishableKeyOverride="pk_test_mock_key_value">
        <SiteApp channelOverride="dev" routerHook={loc.hook} />
      </SyntaxAuthProvider>,
    )

    await waitFor(() => {
      expect(screen.getByTestId('profile-display-name').textContent).toBe('Ada Lovelace')
    })
    // The initial is the default picture; the photo shows once chosen in Edit Profile.
    expect(screen.getByTestId('profile-initial-avatar').textContent).toBe('A')
    act(() => {
      saveProfileCard({ bio: '', banner: 'blue', picture: 'photo' })
    })

    // Profile avatar shows the Clerk image.
    const profileImg = screen.getByTestId('profile-avatar-image') as HTMLImageElement
    expect(profileImg.src).toBe('https://img.clerk.com/ada.png')

    // Top bar profile button shows the Clerk picture.
    const barProfileBtn = screen.getByTestId('profile-button')
    const barImg = within(barProfileBtn).getByRole('presentation') as HTMLImageElement
    expect(barImg.src).toBe('https://img.clerk.com/ada.png')
    expect(screen.queryByTestId('shell-sign-in')).toBeNull()

    // Its panel shows the user's name and Sign Out.
    act(() => {
      fireEvent.click(barProfileBtn)
    })
    expect(screen.getByTestId('profile-panel-name').textContent).toBe('Ada Lovelace')
    expect(screen.getByTestId('profile-menu-sign-out').textContent).toContain('Sign Out')
    act(() => {
      fireEvent.keyDown(document, { key: 'Escape' })
    })

    // Structured logs recorded sign-in and initial cloud sync.
    await waitFor(() => {
      const events = getLogEntries().map(e => e.event)
      expect(events).toContain('auth.sign_in')
      expect(events).toContain('sync.start')
      expect(events).toContain('sync.done')
    })
    expect(server.calls).toContain('POST /api/progress')
    // Clerk keeps the sign-in and nothing else.
    expect(updateMock).not.toHaveBeenCalled()

    // The account's buttons are on Profile's Account tab.
    fireEvent.click(screen.getByTestId('profile-open-account'))
    expect(loc.history?.at(-1)).toBe('/profile/account')
    fireEvent.click(screen.getByTestId('profile-manage-account'))
    expect(clerkMock.openUserProfile).toHaveBeenCalledOnce()

    // Clicking Sign out logs auth.sign_out.
    fireEvent.click(screen.getByTestId('profile-sign-out'))
    await waitFor(() => {
      expect(getLogEntries().some(e => e.event === 'auth.sign_out')).toBe(true)
    })
  })

  it('says so when the account cannot be reached', async () => {
    accountServer()
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network timeout')))
    const updateMock = vi.fn()
    clerkMock.user = {
      id: 'user_fail_456',
      fullName: 'Grace Hopper',
      firstName: 'Grace',
      username: 'grace',
      imageUrl: 'https://img.clerk.com/grace.png',
      unsafeMetadata: {},
      update: updateMock,
    }
    clerkMock.isSignedIn = true

    const loc = memoryLocation({ path: '/profile', record: true })
    render(
      <SyntaxAuthProvider publishableKeyOverride="pk_test_mock_key_value">
        <SiteApp channelOverride="dev" routerHook={loc.hook} />
      </SyntaxAuthProvider>,
    )

    await waitFor(() => {
      const failed = getLogEntries().find(e => e.event === 'sync.failed')
      expect(failed).toBeTruthy()
      expect(failed?.data?.reason).toBe('Syntax did not answer. Check your connection, then try again.')
    })
  })

  it('uninstalling a course removes it from the library without deleting progress', () => {
    saveCourse({
      id: 'keep-progress-course',
      name: 'Analytic Geometry',
      subject: 'Math',
      author: 'Syntax',
      quietLine: 'Lines and slopes.',
      cover: { hue: 'blue', art: 'rising-line', description: 'Blue slope' },
      lessons: [
        { id: 'ag-1', name: 'Slope' },
        { id: 'ag-2', name: 'Midpoint' },
      ],
      source: 'device',
      isSample: false,
    })
    markCourseLessonFinished('keep-progress-course', 'ag-1', 2)

    syncClerkUser({ uid: 'uninstall-user', displayName: 'Ada', firstName: 'Ada', provider: 'clerk' })
    const loc = memoryLocation({ path: '/settings/courses', record: true })
    render(
      <SyntaxAuthProvider publishableKeyOverride="">
        <SiteApp channelOverride="stable" routerHook={loc.hook} />
      </SyntaxAuthProvider>,
    )

    fireEvent.click(screen.getByTestId('extension-open-keep-progress-course'))
    fireEvent.click(screen.getByTestId('extension-remove-keep-progress-course'))
    const dialog = screen.getByTestId('extensions-remove-dialog')
    expect(dialog.textContent).toContain('Your progress stays saved')
    fireEvent.click(screen.getByTestId('extensions-remove-dialog-confirm'))

    // Removed from installed extensions, but progress stays intact.
    expect(readSavedCourses().some(e => e.id === 'keep-progress-course')).toBe(false)
    expect(readCourseProgress('keep-progress-course').completedLessonIds).toEqual(['ag-1'])
  })

  it('asks to confirm before deleting account data, and clears cloud and device data on confirm', async () => {
    const server = accountServer()
    const updateMock = vi.fn().mockResolvedValue(undefined)
    clerkMock.user = {
      id: 'user_del_789',
      fullName: 'Alan Turing',
      firstName: 'Alan',
      username: 'aturing',
      imageUrl: 'https://img.clerk.com/alan.png',
      unsafeMetadata: {
        syntaxCloudV1: {
          v: 1,
          updatedAt: '2026-01-01T00:00:00Z',
          soundOn: true,
        },
      },
      update: updateMock,
    }
    clerkMock.isSignedIn = true

    saveCourse({
      id: 'wipe-test-course',
      name: 'Logic 101',
      subject: 'Math',
      author: 'Syntax',
      quietLine: 'Truth tables.',
      cover: { hue: 'teal', art: 'logic-gate', description: 'Logic gate' },
      lessons: [{ id: 'l-1', name: 'Gates' }],
      source: 'device',
      isSample: false,
    })
    markCourseLessonFinished('wipe-test-course', 'l-1', 1)

    const loc = memoryLocation({ path: '/profile', record: true })
    render(
      <SyntaxAuthProvider publishableKeyOverride="pk_test_mock_key_value">
        <SiteApp channelOverride="stable" routerHook={loc.hook} />
      </SyntaxAuthProvider>,
    )

    await waitFor(() => {
      expect(screen.getByTestId('profile-display-name').textContent).toBe('Alan Turing')
    })
    fireEvent.click(screen.getByTestId('profile-open-account'))

    // Click Delete account data -> confirmation dialog opens; data is NOT deleted yet.
    fireEvent.click(screen.getByTestId('profile-delete-account-data'))
    const dialog = screen.getByTestId('delete-account-data-dialog')
    expect(dialog.textContent).toContain('Delete account data?')
    for (const said of ['every course you made, published ones too', 'Your AI apps are disconnected', 'keep their copy', 'cannot be undone']) expect(dialog.textContent).toContain(said)
    expect(readCourseProgress('wipe-test-course').completedLessonIds).toEqual(['l-1'])

    // Cancel keeps data intact.
    fireEvent.click(screen.getByTestId('delete-account-data-dialog-cancel'))
    expect(screen.queryByTestId('delete-account-data-dialog')).toBeNull()
    expect(readCourseProgress('wipe-test-course').completedLessonIds).toEqual(['l-1'])

    // Confirm clears both cloud metadata and local device data.
    updateMock.mockClear()
    server.calls.length = 0
    fireEvent.click(screen.getByTestId('profile-delete-account-data'))
    fireEvent.click(screen.getByTestId('delete-account-data-dialog-confirm'))

    await waitFor(() => {
      expect(updateMock).toHaveBeenCalledWith({
        unsafeMetadata: expect.objectContaining({ syntaxCloudV1: null }),
      })
    })
    expect(server.calls[0]).toBe('DELETE /api/account')
    await waitFor(() => expect(readSavedCourses()).toEqual([]))
    expect(readCourseProgress('wipe-test-course').completedLessonIds).toEqual([])
  })
})

describe('Account states with Clerk: edge cases', () => {
  function adaUser(update = vi.fn().mockResolvedValue(undefined)) {
    return {
      id: 'user_edge_1',
      fullName: 'Ada Lovelace',
      firstName: 'Ada',
      username: 'ada',
      imageUrl: '',
      unsafeMetadata: {},
      update,
    }
  }

  function addLocalCourse() {
    saveCourse({
      id: 'local-edge',
      name: 'Edge Course',
      subject: 'Math',
      author: 'You',
      quietLine: '',
      cover: { hue: 'blue', art: 'rising-line', description: 'Edge' },
      lessons: [
        { id: 'e1', name: 'One' },
        { id: 'e2', name: 'Two' },
      ],
      source: 'device',
      isSample: false,
    })
    markCourseLessonFinished('local-edge', 'e1', 2, '2026-12-06')
  }

  afterEach(() => {
    vi.useRealTimers()
  })

  it('Clerk script blocked: after the timeout the welcome explains, with Try Again', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    clerkMock.isLoaded = false
    const loc = memoryLocation({ path: '/profile', record: true })
    render(
      <SyntaxAuthProvider publishableKeyOverride="pk_test_mock_key_value">
        <SiteApp channelOverride="stable" routerHook={loc.hook} />
      </SyntaxAuthProvider>,
    )
    act(() => {
      vi.advanceTimersByTime(CLERK_LOAD_TIMEOUT_MS + 50)
    })
    expect(getLogEntries().some(e => e.event === 'auth.clerk_load_failed')).toBe(true)
    expect(screen.getByTestId('welcome-problem').textContent).toContain("Sign in isn't loading")
    expect(screen.getByTestId('welcome-retry')).toBeTruthy()
  })

  it('signing in with progress on this device: it is kept and joins the account with no pop-up', async () => {
    const server = accountServer()
    addLocalCourse()
    const update = vi.fn().mockResolvedValue(undefined)
    clerkMock.user = adaUser(update)
    clerkMock.isSignedIn = true
    const loc = memoryLocation({ path: '/', record: true })
    render(
      <SyntaxAuthProvider publishableKeyOverride="pk_test_mock_key_value">
        <SiteApp channelOverride="stable" routerHook={loc.hook} />
      </SyntaxAuthProvider>,
    )
    await waitFor(() => expect(getLogEntries().some(e => e.event === 'sync.local_joined')).toBe(true))
    expect(readCourseProgress('local-edge').completedLessonIds).toEqual(['e1'])
    await waitFor(() => expect(Object.keys(server.account.progress)).toEqual(['local-edge']))
  })

  it('a reload while signed in does not repeat the notice', async () => {
    accountServer()
    addLocalCourse()
    localStorage.setItem(
      'syntax.account.v3',
      JSON.stringify({ uid: 'user_edge_1', displayName: 'Ada Lovelace', provider: 'clerk' }),
    )
    resetAccountStoreForTest()
    syncClerkUser({ uid: 'user_edge_1', displayName: 'Ada Lovelace', provider: 'clerk' })
    clerkMock.user = adaUser()
    clerkMock.isSignedIn = true
    const loc = memoryLocation({ path: '/', record: true })
    render(
      <SyntaxAuthProvider publishableKeyOverride="pk_test_mock_key_value">
        <SiteApp channelOverride="stable" routerHook={loc.hook} />
      </SyntaxAuthProvider>,
    )
    await waitFor(() => expect(getLogEntries().some(e => e.event === 'sync.done')).toBe(true))
    expect(getLogEntries().some(e => e.event === 'sync.local_joined')).toBe(false)
    expect(document.body.textContent).not.toContain('is now in your account')
  })

  it('signing out returns to the welcome on Sign In and keeps progress on this device', async () => {
    addLocalCourse()
    clerkMock.user = adaUser()
    clerkMock.isSignedIn = true
    clerkMock.signOut.mockImplementationOnce(async () => {
      clerkMock.user = null
      clerkMock.isSignedIn = false
    })
    const loc = memoryLocation({ path: '/profile/account', record: true })
    render(
      <SyntaxAuthProvider publishableKeyOverride="pk_test_mock_key_value">
        <SiteApp channelOverride="stable" routerHook={loc.hook} />
      </SyntaxAuthProvider>,
    )
    await waitFor(() => expect(screen.getByTestId('profile-sign-out')).toBeTruthy())
    fireEvent.click(screen.getByTestId('profile-sign-out'))
    await waitFor(() => expect(getLogEntries().some(e => e.event === 'auth.sign_out')).toBe(true))
    await waitFor(() => expect(screen.getByTestId('welcome')).toBeTruthy())
    // On Sign In: the line under the form offers the other one.
    expect(screen.getByTestId('clerk-sign-in-form')).toBeTruthy()
    within(screen.getByTestId('welcome-tabs')).getByRole('button', { name: 'Create Account' })
    expect(screen.queryByTestId('desktop-bar')).toBeNull()
    expect(readCourseProgress('local-edge').completedLessonIds).toEqual(['e1'])
  })

  it("another account's courses on this device are gone before anything shows, plays or is sent", async () => {
    addLocalCourse()
    localStorage.setItem('syntax.device.owner.v1', 'user_someone_else')
    clerkMock.user = adaUser()
    clerkMock.isSignedIn = true
    const loc = memoryLocation({ path: '/course/local-edge/lesson/e2', record: true })
    render(
      <SyntaxAuthProvider publishableKeyOverride="pk_test_mock_key_value">
        <SiteApp channelOverride="stable" routerHook={loc.hook} />
      </SyntaxAuthProvider>,
    )
    // Already on the first frame: the course sync starts in the same pass, so it must find nothing to send.
    expect(readSavedCourses().some(record => record.id === 'local-edge')).toBe(false)
    expect(readCourseProgress('local-edge').completedLessonIds).toEqual([])
    expect(localStorage.getItem('syntax.device.owner.v1')).toBe('user_edge_1')
    expect(getLogEntries().some(e => e.event === 'sync.other_account_cleared')).toBe(true)
    await waitFor(() => expect(screen.getByTestId('page-not-here')).toBeTruthy())
  })

  it("signing out and in as someone else: the first account's course never opens for the second", async () => {
    addLocalCourse()
    clerkMock.user = adaUser()
    clerkMock.isSignedIn = true
    clerkMock.signOut.mockImplementationOnce(async () => {
      clerkMock.user = null
      clerkMock.isSignedIn = false
    })
    const loc = memoryLocation({ path: '/profile/account', record: true })
    const app = () => (
      <SyntaxAuthProvider publishableKeyOverride="pk_test_mock_key_value">
        <SiteApp channelOverride="stable" routerHook={loc.hook} />
      </SyntaxAuthProvider>
    )
    const { rerender } = render(app())
    await waitFor(() => expect(screen.getByTestId('profile-sign-out')).toBeTruthy())
    fireEvent.click(screen.getByTestId('profile-sign-out'))
    await waitFor(() => expect(screen.getByTestId('welcome')).toBeTruthy())
    expect(readCourseProgress('local-edge').completedLessonIds).toEqual(['e1'])

    clerkMock.user = { ...adaUser(), id: 'user_edge_2', fullName: 'Grace Hopper', firstName: 'Grace', username: 'grace' }
    clerkMock.isSignedIn = true
    act(() => loc.navigate('/course/local-edge/lesson/e2'))
    rerender(app())
    await waitFor(() => expect(screen.getByTestId('page-not-here')).toBeTruthy())
    expect(readSavedCourses().some(record => record.id === 'local-edge')).toBe(false)
    expect(localStorage.getItem('syntax.device.owner.v1')).toBe('user_edge_2')
  })

  it('a course the account does not have never shows, not even while the account answers', async () => {
    const [course, theirs] = officialCourses() as [SiteCourse, SiteCourse]
    accountServer([theirs.id])
    installOfficialCourseById(course.id)
    localStorage.setItem('syntax.device.owner.v1', 'user_edge_1')
    syncClerkUser({ uid: 'user_edge_1', displayName: 'Ada', firstName: 'Ada', provider: 'clerk' })
    clerkMock.isLoaded = false
    const loc = memoryLocation({ path: '/library', record: true })
    const app = () => (
      <SyntaxAuthProvider publishableKeyOverride="pk_test_mock_key_value">
        <SiteApp channelOverride="stable" routerHook={loc.hook} />
      </SyntaxAuthProvider>
    )
    const { rerender } = render(app())
    // While the account loads, the Library shows its shape and no course from this device.
    expect(screen.getByTestId('library-waiting')).toBeTruthy()
    expect(document.body.textContent).not.toContain(course.name)

    clerkMock.isLoaded = true
    clerkMock.isSignedIn = true
    clerkMock.user = adaUser()
    rerender(app())
    await waitFor(() => expect(screen.getByTestId('page-library')).toBeTruthy())
    expect(document.body.textContent).not.toContain(course.name)
    expect(readSavedCourses().some(record => record.id === course.id)).toBe(false)
    expect(getLogEntries().some(e => e.event === 'courses.library_matched')).toBe(true)
  })

  it('a course added on another device is in the Library here, and the account keeps the list', async () => {
    const course = officialCourses()[0]!
    const server = accountServer([course.id, 'a-course-from-a-newer-syntax'])
    const update = vi.fn().mockResolvedValue(undefined)
    clerkMock.user = adaUser(update)
    clerkMock.isSignedIn = true
    const loc = memoryLocation({ path: '/library', record: true })
    render(
      <SyntaxAuthProvider publishableKeyOverride="pk_test_mock_key_value">
        <SiteApp channelOverride="stable" routerHook={loc.hook} />
      </SyntaxAuthProvider>,
    )
    await waitFor(() => expect(screen.getByTestId('page-library').textContent).toContain(course.name))
    // An id this copy of Syntax does not know stays on the account.
    expect(server.account.library).toEqual([course.id, 'a-course-from-a-newer-syntax'])
  })

  it("an account saved before it kept a Library takes this device's", async () => {
    const course = officialCourses()[0]!
    const server = accountServer()
    installOfficialCourseById(course.id)
    localStorage.setItem('syntax.device.owner.v1', 'user_edge_1')
    const update = vi.fn().mockResolvedValue(undefined)
    clerkMock.user = { ...adaUser(update), unsafeMetadata: { syntaxCloudV1: { v: 1, updatedAt: '2026-12-20T00:00:00.000Z' } } }
    clerkMock.isSignedIn = true
    const loc = memoryLocation({ path: '/library', record: true })
    render(
      <SyntaxAuthProvider publishableKeyOverride="pk_test_mock_key_value">
        <SiteApp channelOverride="stable" routerHook={loc.hook} />
      </SyntaxAuthProvider>,
    )
    await waitFor(() => expect(server.account.library).toEqual([course.id]))
    await waitFor(() => expect(screen.getByTestId('page-library').textContent).toContain(course.name))
    // The old copy in Clerk has done its work.
    await waitFor(() => expect(update).toHaveBeenCalledWith({ unsafeMetadata: { syntaxCloudV1: null } }))
  })

  it('a lesson of a course not in the Library says so and offers to add it, and saves nothing until then', async () => {
    const official = officialCourses()[0]!
    const lesson = official.lessons[0]!
    clerkMock.user = adaUser()
    clerkMock.isSignedIn = true
    const loc = memoryLocation({ path: `/course/${official.id}/lesson/${lesson.id}`, record: true })
    render(
      <SyntaxAuthProvider publishableKeyOverride="pk_test_mock_key_value">
        <SiteApp channelOverride="stable" routerHook={loc.hook} />
      </SyntaxAuthProvider>,
    )
    await waitFor(() => expect(screen.getByTestId('page-lesson-not-in-library')).toBeTruthy())
    expect(screen.getByText("This course isn't in your Library.")).toBeTruthy()
    expect(readCourseProgress(official.id).lastOpenedAt).toBeNull()
    expect(getLogEntries().some(e => e.event === 'course.lesson_not_in_library')).toBe(true)

    fireEvent.click(screen.getByTestId('lesson-not-in-library-add'))
    expect(readSavedCourses().some(record => record.id === official.id)).toBe(true)
    await waitFor(() => expect(screen.queryByTestId('page-lesson-not-in-library')).toBeNull())
    expect(loc.history!.at(-1)).toBe(`/course/${official.id}/lesson/${lesson.id}`)
  })
})

// The owner: signing out "signs me back in". The account was dropped before Clerk had signed out, so the sign-in
// screen opened while Clerk still had the person, took them for someone signing in and loaded the page again, which
// stopped the sign-out half way (2026-12-20).
describe('Signing out stays signed out', () => {
  function adaUser() {
    return { id: 'user_out_1', fullName: 'Ada Lovelace', firstName: 'Ada', username: 'ada', imageUrl: '', unsafeMetadata: {}, update: vi.fn().mockResolvedValue(undefined) }
  }
  function renderSignedIn() {
    clerkMock.user = adaUser()
    clerkMock.isSignedIn = true
    const loc = memoryLocation({ path: '/profile/account', record: true })
    render(
      <SyntaxAuthProvider publishableKeyOverride="pk_test_mock_key_value">
        <SiteApp channelOverride="stable" routerHook={loc.hook} />
      </SyntaxAuthProvider>,
    )
  }
  // The sign-in screen also passes by while the page first loads; only a new one after signing out counts.
  const finishes = () => getLogEntries().filter(entry => entry.event === 'welcome.finished').length
  const pressSignOut = async () => {
    await waitFor(() => expect(screen.getByTestId('profile-sign-out')).toBeTruthy())
    const before = finishes()
    fireEvent.click(screen.getByTestId('profile-sign-out'))
    // The line runs round the picture first (AccountWindow), then Syntax asks Clerk to sign out.
    await waitFor(() => expect(clerkMock.signOut).toHaveBeenCalled(), { timeout: 5000 })
    return before
  }

  it('keeps the site until Clerk has signed out, so the sign-in screen never sees the old session', async () => {
    let done!: () => void
    clerkMock.signOut.mockImplementationOnce(() => new Promise<void>(resolve => { done = resolve }))
    renderSignedIn()
    const before = await pressSignOut()
    // Clerk is still signing out and still has the person: nothing has changed yet.
    await act(async () => {})
    expect(screen.queryByTestId('welcome')).toBeNull()
    expect(finishes()).toBe(before)
    await act(async () => {
      clerkMock.user = null
      clerkMock.isSignedIn = false
      done()
    })
    await waitFor(() => expect(screen.getByTestId('welcome')).toBeTruthy())
    // The sign-in screen never took the old session for a new sign-in, which in a browser loads the page again.
    expect(finishes()).toBe(before)
    expect(getLogEntries().some(entry => entry.event === 'auth.sign_out')).toBe(true)
  })

  it('when Clerk says it is done a moment before the person is gone, the sign-in screen still never signs them back in', async () => {
    let done!: () => void
    clerkMock.signOut.mockImplementationOnce(() => new Promise<void>(resolve => { done = resolve }))
    renderSignedIn()
    const before = await pressSignOut()
    // Clerk answers first, while its hooks still hold the old session for a moment.
    await act(async () => done())
    expect(finishes()).toBe(before)
    await act(async () => {
      clerkMock.user = null
      clerkMock.isSignedIn = false
    })
    await waitFor(() => expect(screen.getByTestId('welcome')).toBeTruthy())
    expect(finishes()).toBe(before)
  })

  it('when Clerk cannot sign out, stays signed in and says so', async () => {
    clerkMock.signOut.mockImplementationOnce(async () => { throw new Error('Network down') })
    renderSignedIn()
    await pressSignOut()
    await waitFor(() => expect(getLogEntries().some(entry => entry.event === 'auth.sign_out_failed')).toBe(true))
    expect(screen.queryByTestId('welcome')).toBeNull()
    expect(screen.getByTestId('page-profile')).toBeTruthy()
    expect((await screen.findByTestId('site-notice')).textContent).toContain('Could not sign you out')
  })
})

// The owner saw the sign-in screen go blank. These are the causes found (Playwright, 2026-12-18).
describe('The sign-in screen never goes blank or leaves Syntax', () => {
  function renderSignedOut() {
    const loc = memoryLocation({ path: '/', record: true })
    render(
      <SyntaxAuthProvider publishableKeyOverride="pk_test_mock_key_value">
        <SiteApp channelOverride="stable" routerHook={loc.hook} />
      </SyntaxAuthProvider>,
    )
  }

  afterEach(() => {
    window.history.replaceState(null, '', '#/')
  })

  it('gives Clerk this screen as its sign-in and sign-up page, so it never opens its own site', () => {
    renderSignedOut()
    expect(clerkMock.providerProps).toHaveBeenCalledWith(
      expect.objectContaining({
        signInUrl: expect.stringMatching(/#\/sign-in$/),
        signUpUrl: expect.stringMatching(/#\/sign-up$/),
      }),
    )
  })

  it("an address Clerk's form does not know is kept for later and the form stays", () => {
    window.history.replaceState(null, '', '#/library')
    renderSignedOut()
    expect(window.location.hash).toBe('#/')
    expect(readReturnRoute()).toBe('/library')
    expect(screen.getByTestId('clerk-sign-up-form')).toBeTruthy()
    // The same while the form is up: Back, Forward or a typed address.
    window.history.replaceState(null, '', '#/school/a')
    act(() => {
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    expect(window.location.hash).toBe('#/')
    expect(readReturnRoute()).toBe('/school/a')
    expect(screen.getByTestId('welcome-form')).toBeTruthy()
  })

  it("Clerk's own addresses for each page open that form, and a step opens the form it belongs to", () => {
    window.history.replaceState(null, '', '#/sign-in')
    renderSignedOut()
    expect(screen.getByTestId('clerk-sign-in-form')).toBeTruthy()
    expect(window.location.hash).toBe('#/')
    window.history.replaceState(null, '', '#/verify-email-address')
    act(() => {
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    expect(screen.getByTestId('clerk-sign-up-form')).toBeTruthy()
    expect(window.location.hash).toBe('#/verify-email-address')
  })

  it("draws without the motion library: nothing on it waits for a script to become visible", () => {
    renderSignedOut()
    const hidden = [...screen.getByTestId('welcome').querySelectorAll<HTMLElement>('[style]')].filter(
      el => el.style.opacity === '0',
    )
    expect(hidden).toEqual([])
    expect(screen.getByTestId('welcome-tabs').textContent).toContain('Have an account?')
  })

  it("a form that does not arrive in time turns into a message with Try Again", () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    clerkMock.formArrives = false
    renderSignedOut()
    expect(screen.getByTestId('welcome-form-loading')).toBeTruthy()
    act(() => {
      vi.advanceTimersByTime(FORM_TIMEOUT_MS + 50)
    })
    clerkMock.formArrives = true
    expect(screen.getByTestId('welcome-problem')).toBeTruthy()
    expect(screen.getByTestId('welcome-retry')).toBeTruthy()
    expect(getLogEntries().some(e => e.event === 'welcome.form_timeout')).toBe(true)
    vi.useRealTimers()
  })
})

describe('Nobody signed in is asked to sign in', () => {
  it('a link opened before it is known who is here waits, then opens with no sign-in screen', () => {
    clerkMock.isLoaded = false
    const loc = memoryLocation({ path: '/create', searchPath: 'course=one', record: true })
    const site = () => (
      <SyntaxAuthProvider publishableKeyOverride="pk_test_mock_key_value">
        <SiteApp channelOverride="stable" routerHook={loc.hook} />
      </SyntaxAuthProvider>
    )
    const { rerender } = render(site())
    expect(screen.queryByTestId('welcome')).toBeNull()
    expect(screen.getByRole('status', { name: 'Opening Syntax' })).toBeTruthy()
    clerkMock.isLoaded = true
    clerkMock.isSignedIn = true
    clerkMock.user = { id: 'ann', fullName: 'Ann', firstName: 'Ann', username: 'ann', imageUrl: '', unsafeMetadata: {}, update: vi.fn() }
    rerender(site())
    expect(screen.queryByTestId('welcome')).toBeNull()
    expect(screen.getByTestId('shell')).toBeTruthy()
    expect(loc.history?.at(-1)).toBe('/create?course=one')
  })
})

describe("Clerk's code boxes", () => {
  it('are left to Clerk, so the six digits always show in light and dark', async () => {
    const { clerkAppearance } = await import('../core/auth/clerkTheme')
    expect(clerkAppearance.elements).not.toHaveProperty('otpCodeFieldInput')
  })
})
