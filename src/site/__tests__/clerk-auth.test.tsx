import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import type { ClerkProviderProps } from '@clerk/react'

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
  providerProps: vi.fn(),
  formProps: vi.fn(),
  openSignIn: vi.fn(),
  openUserProfile: vi.fn(),
  signOut: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('@clerk/react', () => ({
  ClerkProvider: ({ children, ...props }: ClerkProviderProps) => {
    clerkMock.providerProps(props)
    return <>{children}</>
  },
  useUser: () => ({ user: clerkMock.user, isLoaded: clerkMock.isLoaded }),
  useAuth: () => ({ isLoaded: clerkMock.isLoaded, isSignedIn: clerkMock.isSignedIn }),
  // Clerk's forms, as the Sign In window mounts them: a root with our class.
  SignIn: (props: Record<string, unknown>) => {
    clerkMock.formProps('sign-in', props)
    return <div className="sx-ck-root" data-testid="clerk-sign-in-form" />
  },
  SignUp: (props: Record<string, unknown>) => {
    clerkMock.formProps('sign-up', props)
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
  isDemoActive,
  leaveDemo,
  resetAccountStateForTest,
  setAccountChannel,
  startDemo,
} from '../account/accountState'
import {
  CLERK_LOAD_TIMEOUT_MS,
  resetMissingClerkKeyWarningForTest,
  SyntaxAuthProvider,
} from '../clerkAuth'
import { resetCloudSyncStoreForTest } from '../clerkSync'
import {
  installSiteExtension,
  markCourseLessonFinished,
  readCourseProgress,
  readInstalledExtensions,
} from '../courses'
import { clearLogEntries, getLogEntries, setLogChannel, setLogRoute, setLogSender } from '../log'
import { resetSignInWindowForTest } from '../account/signInWindowStore'
import { SiteApp } from '../SiteApp'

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

beforeEach(() => {
  mockMatchMedia()
  localStorage.clear()
  sessionStorage.clear()
  clearLogEntries()
  setLogSender(null)
  setLogChannel(null)
  setLogRoute(null)
  resetAccountStoreForTest()
  resetCloudSyncStoreForTest()
  resetMissingClerkKeyWarningForTest()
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
  cleanup()
  resetSignInWindowForTest()
  clearLogEntries()
  resetAccountStoreForTest()
  resetCloudSyncStoreForTest()
  vi.restoreAllMocks()
})

describe('Clerk auth, cloud sync, and account data controls', () => {
  it('renders signed-out without a Clerk key, shows Sign in, and logs a warning once', () => {
    const loc = memoryLocation({ path: '/profile', record: true })
    const { rerender } = render(
      <SyntaxAuthProvider publishableKeyOverride="">
        <SiteApp channelOverride="stable" routerHook={loc.hook} samplesOverride={false} />
      </SyntaxAuthProvider>,
    )

    expect(screen.getByTestId('page-profile')).toBeTruthy()
    // Signed out, Profile is its own page; without a Clerk key (and no demo
    // on Stable) there is nothing to press, so it says where progress lives.
    expect(screen.getByTestId('profile-local-only').textContent).toContain('saved on this device')
    // Without a Clerk key sign-in cannot open, so no Sign in is offered:
    // not in the top bar's centre, not on Profile.
    expect(screen.queryByTestId('bar-sign-in')).toBeNull()
    expect(screen.queryByTestId('profile-sign-in')).toBeNull()

    // Re-rendering without key should not spam the warning.
    rerender(
      <SyntaxAuthProvider publishableKeyOverride="">
        <SiteApp channelOverride="stable" routerHook={loc.hook} samplesOverride={false} />
      </SyntaxAuthProvider>,
    )

    const warnings = getLogEntries().filter(
      e => e.level === 'warn' && e.event === 'auth.clerk_unconfigured',
    )
    expect(warnings).toHaveLength(1)

    // Sign in lives on Profile, not in the Menu (map 5).
    const deskBar = screen.getByTestId('desktop-bar')
    fireEvent.click(within(deskBar).getByTestId('site-menu-trigger'))
    expect(screen.queryByTestId('site-menu-sign-in')).toBeNull()
  })

  it('passes shared theme tokens and recovery copy into Clerk while keeping the sign-in action', () => {
    const loc = memoryLocation({ path: '/profile', record: true })
    render(
      <SyntaxAuthProvider publishableKeyOverride="pk_test_mock_key_value">
        <SiteApp channelOverride="dev" routerHook={loc.hook} samplesOverride={false} />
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
          rootBox: 'sx-ck-root',
          modalBackdrop: 'sx-ck-backdrop',
          modalContent: 'sx-ck-modal',
          cardBox: 'sx-ck-card-box',
          headerTitle: 'sx-ck-title',
          socialButtonsBlockButton: 'sx-ck-capsule',
          formFieldInput: 'sx-ck-input',
          otpCodeFieldInput: 'sx-ck-code',
          formButtonPrimary: 'sx-ck-primary',
          navbar: 'sx-ck-navbar',
          userButtonPopoverCard: 'sx-ck-popover',
        }),
        options: expect.objectContaining({ animations: false, shimmer: false, socialButtonsVariant: 'blockButton' }),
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
    // Every element style is a class string: a nested selector would be
    // "structural CSS" that Clerk warns may break on its updates.
    const appearance = clerkMock.providerProps.mock.lastCall![0].appearance as { elements: Record<string, unknown> }
    for (const value of Object.values(appearance.elements)) expect(typeof value).toBe('string')

    // Signed out, Sign in sits at the top middle of Profile and not in the
    // top bar (owner, 2026-12-09). It opens the Sign In window with Clerk's
    // own form mounted inside it, never Clerk's separate modal.
    expect(screen.queryByTestId('bar-sign-in')).toBeNull()
    fireEvent.click(screen.getByTestId('profile-sign-in'))
    const win = screen.getByTestId('sign-in-window')
    expect(win.getAttribute('role')).toBe('dialog')
    expect(win.getAttribute('aria-modal')).toBe('true')
    expect(within(win).getByTestId('clerk-sign-in-form')).toBeTruthy()
    expect(within(win).getByTestId('sign-in-option-demo')).toBeTruthy()
    expect(clerkMock.openSignIn).not.toHaveBeenCalled()
    expect(clerkMock.formProps).toHaveBeenLastCalledWith('sign-in', expect.objectContaining({
      routing: 'hash',
      withSignUp: false,
      fallbackRedirectUrl: expect.any(String),
      signUpFallbackRedirectUrl: expect.any(String),
      appearance: expect.objectContaining({
        options: expect.objectContaining({ elevation: 'flush' }),
        elements: expect.objectContaining({ footerAction: 'sx-ck-hidden' }),
      }),
    }))

    // The capsule switches to Clerk's sign-up form in the same window.
    fireEvent.click(within(win).getByRole('button', { name: 'Sign Up' }))
    expect(win.getAttribute('data-tab')).toBe('sign-up')
    expect(within(win).getByTestId('clerk-sign-up-form')).toBeTruthy()
    expect(clerkMock.formProps).toHaveBeenLastCalledWith('sign-up', expect.objectContaining({ routing: 'hash' }))
    expect(getLogEntries().some(e => e.event === 'auth.sign_in_tab')).toBe(true)

    // Close leaves the page where it was.
    fireEvent.click(within(win).getByTestId('sign-in-close'))
    expect(screen.queryByTestId('sign-in-window')).toBeNull()
    expect(screen.getByTestId('page-profile')).toBeTruthy()
  })

  it('shows the signed-in user name and Clerk picture in Profile, bar, and menu, and logs auth + sync events', async () => {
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
        <SiteApp channelOverride="dev" routerHook={loc.hook} samplesOverride={false} />
      </SyntaxAuthProvider>,
    )

    await waitFor(() => {
      expect(screen.getByTestId('profile-display-name').textContent).toBe('Ada Lovelace')
    })

    // Profile avatar shows the Clerk image.
    const profileImg = screen.getByTestId('profile-avatar-image') as HTMLImageElement
    expect(profileImg.src).toBe('https://img.clerk.com/ada.png')

    // Top bar profile button shows the Clerk picture.
    const barProfileBtn = screen.getByTestId('profile-button')
    const barImg = within(barProfileBtn).getByRole('presentation') as HTMLImageElement
    expect(barImg.src).toBe('https://img.clerk.com/ada.png')
    // Signed in, the centre of the top bar stays empty (no Sign in there).
    expect(screen.queryByTestId('bar-sign-in')).toBeNull()
    expect(screen.queryByTestId('phone-bar-sign-in')).toBeNull()

    // The profile dropdown shows the user's name and Sign Out; the pancake menu holds no account rows.
    const deskBar = screen.getByTestId('desktop-bar')
    fireEvent.click(within(deskBar).getByTestId('site-menu-trigger'))
    expect(within(deskBar).queryByTestId('site-menu-account')).toBeNull()
    fireEvent.click(within(deskBar).getByTestId('site-menu-trigger'))
    act(() => {
      fireEvent.click(barProfileBtn)
    })
    expect(within(deskBar).getByTestId('profile-panel-name').textContent).toBe('Ada Lovelace')
    expect(within(deskBar).getByTestId('profile-menu-sign-out').textContent).toContain('Sign Out')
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
    expect(updateMock).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByTestId('profile-manage-account'))
    expect(clerkMock.openUserProfile).toHaveBeenCalledOnce()

    // Clicking Sign out logs auth.sign_out.
    fireEvent.click(screen.getByTestId('profile-sign-out'))
    await waitFor(() => {
      expect(getLogEntries().some(e => e.event === 'auth.sign_out')).toBe(true)
    })
  })

  it('logs sync.failed with reason when cloud push rejects', async () => {
    const updateMock = vi.fn().mockRejectedValue(new Error('Network timeout'))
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
        <SiteApp channelOverride="dev" routerHook={loc.hook} samplesOverride={false} />
      </SyntaxAuthProvider>,
    )

    await waitFor(() => {
      const failed = getLogEntries().find(e => e.event === 'sync.failed')
      expect(failed).toBeTruthy()
      expect(failed?.data?.reason).toBe('Network timeout')
    })
  })

  it('uninstalling a course removes it from the library without deleting progress', () => {
    installSiteExtension({
      id: 'keep-progress-course',
      kind: 'course',
      name: 'Analytic Geometry',
      subject: 'Math',
      author: 'Syntax',
      quietLine: 'Lines and slopes.',
      cover: { hue: 'blue', art: 'slope', description: 'Blue slope' },
      lessons: [
        { id: 'ag-1', name: 'Slope' },
        { id: 'ag-2', name: 'Midpoint' },
      ],
      source: 'device',
      isSample: false,
    })
    markCourseLessonFinished('keep-progress-course', 'ag-1', 2)

    const loc = memoryLocation({ path: '/settings/extensions', record: true })
    render(
      <SyntaxAuthProvider publishableKeyOverride="">
        <SiteApp channelOverride="stable" routerHook={loc.hook} samplesOverride={false} />
      </SyntaxAuthProvider>,
    )

    fireEvent.click(screen.getByTestId('extension-remove-keep-progress-course'))
    const dialog = screen.getByTestId('extension-remove-dialog')
    expect(dialog.textContent).toContain('keeps your progress')
    fireEvent.click(screen.getByTestId('extension-remove-dialog-confirm'))

    // Removed from installed extensions, but progress stays intact.
    expect(readInstalledExtensions().some(e => e.id === 'keep-progress-course')).toBe(false)
    expect(readCourseProgress('keep-progress-course').completedLessonIds).toEqual(['ag-1'])
  })

  it('asks to confirm before deleting account data, and clears cloud and device data on confirm', async () => {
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

    installSiteExtension({
      id: 'wipe-test-course',
      kind: 'course',
      name: 'Logic 101',
      subject: 'Math',
      author: 'Syntax',
      quietLine: 'Truth tables.',
      cover: { hue: 'teal', art: 'gate', description: 'Logic gate' },
      lessons: [{ id: 'l-1', name: 'Gates' }],
      source: 'device',
      isSample: false,
    })
    markCourseLessonFinished('wipe-test-course', 'l-1', 1)

    const loc = memoryLocation({ path: '/profile', record: true })
    render(
      <SyntaxAuthProvider publishableKeyOverride="pk_test_mock_key_value">
        <SiteApp channelOverride="stable" routerHook={loc.hook} samplesOverride={false} />
      </SyntaxAuthProvider>,
    )

    await waitFor(() => {
      expect(screen.getByTestId('profile-display-name').textContent).toBe('Alan Turing')
    })

    // Click Delete account data -> confirmation dialog opens; data is NOT deleted yet.
    fireEvent.click(screen.getByTestId('profile-delete-account-data'))
    const dialog = screen.getByTestId('delete-account-data-dialog')
    expect(dialog.textContent).toContain('Delete account data?')
    expect(readCourseProgress('wipe-test-course').completedLessonIds).toEqual(['l-1'])

    // Cancel keeps data intact.
    fireEvent.click(screen.getByTestId('delete-account-data-dialog-cancel'))
    expect(screen.queryByTestId('delete-account-data-dialog')).toBeNull()
    expect(readCourseProgress('wipe-test-course').completedLessonIds).toEqual(['l-1'])

    // Confirm clears both cloud metadata and local device data.
    updateMock.mockClear()
    fireEvent.click(screen.getByTestId('profile-delete-account-data'))
    fireEvent.click(screen.getByTestId('delete-account-data-dialog-confirm'))

    await waitFor(() => {
      expect(updateMock).toHaveBeenCalledWith({
        unsafeMetadata: expect.objectContaining({ syntaxCloudV1: null }),
      })
    })
    expect(readInstalledExtensions()).toEqual([])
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
    installSiteExtension({
      id: 'local-edge',
      kind: 'course',
      name: 'Edge Course',
      subject: 'Math',
      author: 'You',
      quietLine: '',
      cover: { hue: 'blue', art: 'slope', description: 'Edge' },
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
    if (isDemoActive()) leaveDemo('test')
    resetAccountStateForTest()
    vi.useRealTimers()
  })

  it('Clerk script blocked: after the timeout Sign in shows and explains, with Try again', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    clerkMock.isLoaded = false
    const loc = memoryLocation({ path: '/profile', record: true })
    render(
      <SyntaxAuthProvider publishableKeyOverride="pk_test_mock_key_value">
        <SiteApp channelOverride="stable" routerHook={loc.hook} samplesOverride={false} />
      </SyntaxAuthProvider>,
    )
    act(() => {
      vi.advanceTimersByTime(CLERK_LOAD_TIMEOUT_MS + 50)
    })
    expect(getLogEntries().some(e => e.event === 'auth.clerk_load_failed')).toBe(true)
    fireEvent.click(screen.getByTestId('profile-sign-in'))
    expect(screen.getByTestId('sign-in-problem').textContent).toContain("Sign in isn't loading")
    expect(screen.getByTestId('sign-in-retry')).toBeTruthy()
    expect(clerkMock.openSignIn).not.toHaveBeenCalled()
  })

  it('signing in with progress on this device: it is kept, joins the account, and the site says so', async () => {
    addLocalCourse()
    const update = vi.fn().mockResolvedValue(undefined)
    clerkMock.user = adaUser(update)
    clerkMock.isSignedIn = true
    const loc = memoryLocation({ path: '/', record: true })
    render(
      <SyntaxAuthProvider publishableKeyOverride="pk_test_mock_key_value">
        <SiteApp channelOverride="stable" routerHook={loc.hook} samplesOverride={false} />
      </SyntaxAuthProvider>,
    )
    await waitFor(() => {
      expect(document.body.textContent).toContain('Your progress on this device is now in your account.')
    })
    expect(getLogEntries().some(e => e.event === 'sync.local_joined')).toBe(true)
    expect(readCourseProgress('local-edge').completedLessonIds).toEqual(['e1'])
    await waitFor(() => expect(update).toHaveBeenCalled())
  })

  it('a reload while signed in does not repeat the notice', async () => {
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
        <SiteApp channelOverride="stable" routerHook={loc.hook} samplesOverride={false} />
      </SyntaxAuthProvider>,
    )
    await waitFor(() => expect(getLogEntries().some(e => e.event === 'sync.done')).toBe(true))
    expect(getLogEntries().some(e => e.event === 'sync.local_joined')).toBe(false)
    expect(document.body.textContent).not.toContain('is now in your account')
  })

  it('signing out with progress on this device keeps it, and says so', async () => {
    addLocalCourse()
    clerkMock.user = adaUser()
    clerkMock.isSignedIn = true
    const loc = memoryLocation({ path: '/profile', record: true })
    render(
      <SyntaxAuthProvider publishableKeyOverride="pk_test_mock_key_value">
        <SiteApp channelOverride="stable" routerHook={loc.hook} samplesOverride={false} />
      </SyntaxAuthProvider>,
    )
    await waitFor(() => expect(screen.getByTestId('profile-sign-out')).toBeTruthy())
    fireEvent.click(screen.getByTestId('profile-sign-out'))
    await waitFor(() => expect(getLogEntries().some(e => e.event === 'auth.sign_out')).toBe(true))
    expect(document.body.textContent).toContain('Signed out. Your progress stays on this device.')
    expect(readCourseProgress('local-edge').completedLessonIds).toEqual(['e1'])
  })

  it('demo, then a real sign-in: the demo is left first and its samples never reach the account', async () => {
    addLocalCourse()
    setAccountChannel('dev')
    expect(startDemo('test')).toEqual({ ok: true })
    const update = vi.fn().mockResolvedValue(undefined)
    clerkMock.user = adaUser(update)
    clerkMock.isSignedIn = true
    const loc = memoryLocation({ path: '/', record: true })
    render(
      <SyntaxAuthProvider publishableKeyOverride="pk_test_mock_key_value">
        <SiteApp channelOverride="dev" routerHook={loc.hook} />
      </SyntaxAuthProvider>,
    )
    await waitFor(() => expect(update).toHaveBeenCalled())
    expect(isDemoActive()).toBe(false)
    expect(readCourseProgress('local-edge').completedLessonIds).toEqual(['e1'])
    const pushed = JSON.stringify(update.mock.calls)
    expect(pushed).not.toContain('sample-')
    expect(getLogEntries().some(e => e.event === 'account.demo_left')).toBe(true)
  })
})
