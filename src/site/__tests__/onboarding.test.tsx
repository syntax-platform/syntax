import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import { resetSiteExtensionsForTest } from '../courses'
import { clearLogEntries, getLogEntries } from '../core/log'
import { SiteApp } from './site-app-warm'
import { DEFAULT_SITE_PREFS, loadSitePrefs, saveSitePrefs } from '../settings/settingsModel'
import { resetPartsRegistry } from '../slots/registry'
import { BUILTIN_CATEGORIES } from '../ui/planet/categories'
import { WelcomePage } from '../welcome/WelcomePage'
import { decideRootScreen, resetHasEverHadCourseForTest } from '../welcome/welcomeRule'

function mockMatchMedia(overrides?: { dark?: boolean; phone?: boolean; reducedMotion?: boolean }) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-color-scheme: dark')
        ? Boolean(overrides?.dark)
        : query.includes('max-width: 639px')
          ? Boolean(overrides?.phone)
          : query.includes('prefers-reduced-motion: reduce')
            ? Boolean(overrides?.reducedMotion)
            : false,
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
  resetHasEverHadCourseForTest()
  resetSiteExtensionsForTest()
  window.scrollTo = vi.fn()
  resetPartsRegistry()
})

afterEach(() => {
  cleanup()
  resetPartsRegistry()
  vi.restoreAllMocks()
})

describe('First-run onboarding with Sema (SM3b)', () => {
  it('walks all four steps on / without courses, leads to Add courses, and never repeats once done', () => {
    const loc = memoryLocation({ path: '/', record: true })
    render(
      <SiteApp
        channelOverride="stable"
        routerHook={loc.hook}
        samplesOverride={false}
        preloadLibraryOnIdle={false}
      />,
    )

    // Step 1: Meet Sema
    expect(screen.getByTestId('page-welcome')).toBeTruthy()
    expect(screen.getByTestId('onboarding-step-1')).toBeTruthy()
    expect(screen.getByTestId('onboarding-sema')).toBeTruthy()
    expect(screen.getByTestId('onboarding-skip')).toBeTruthy()
    // Owner rulings: no "Open library" button and no search button on Welcome
    expect(screen.queryByRole('button', { name: /open library/i })).toBeNull()

    fireEvent.click(screen.getByTestId('onboarding-step1-start'))

    // Step 2: Pick a starting point (all builtin planet categories appear)
    expect(screen.getByTestId('onboarding-step-2')).toBeTruthy()
    // Focus moves to the new step's heading so it is never lost
    expect(document.activeElement?.textContent).toBe('What would you like to explore first?')
    for (const cat of BUILTIN_CATEGORIES) {
      expect(screen.getByTestId(`onboarding-subject-${cat.id}`)).toBeTruthy()
    }
    const continueBtn = screen.getByTestId('onboarding-step2-continue') as HTMLButtonElement
    expect(continueBtn.disabled).toBe(true)

    // Logic is a subject none of Syntax's courses cover yet.
    fireEvent.click(screen.getByTestId('onboarding-subject-logic'))
    fireEvent.click(screen.getByTestId('onboarding-goal-explore'))
    expect(continueBtn.disabled).toBe(false)
    fireEvent.click(continueBtn)

    // Step 3: Try one thing
    expect(screen.getByTestId('onboarding-step-3')).toBeTruthy()
    fireEvent.click(screen.getByTestId('onboarding-hint-toggle'))
    expect(screen.getByTestId('onboarding-hint-text')).toBeTruthy()

    // Answer the logic question correctly
    fireEvent.click(screen.getByTestId('onboarding-answer-a'))
    expect(screen.getByTestId('onboarding-prompt-feedback').textContent).toContain('Shape A must be one')
    fireEvent.click(screen.getByTestId('onboarding-step3-continue'))

    // Step 4: Keep your progress. Sign Up Later goes on without an account.
    expect(screen.getByTestId('onboarding-step-4')).toBeTruthy()
    expect(screen.getByTestId('onboarding-signup')).toBeTruthy()
    fireEvent.click(screen.getByTestId('onboarding-signup-later'))

    // Step 5: Show the route (no course for the subject -> Add a course is highlighted first)
    expect(screen.getByTestId('onboarding-step-5')).toBeTruthy()
    expect(screen.getByTestId('onboarding-no-course')).toBeTruthy()
    const firstRoute = screen.getByTestId('onboarding-route-add-courses')
    expect(firstRoute.classList.contains('is-highlighted')).toBe(true)
    expect(
      getLogEntries().some(
        entry => entry.area === 'onboarding' && entry.event === 'onboarding.no_matching_course',
      ),
    ).toBe(true)

    fireEvent.click(firstRoute)
    expect(loc.history[loc.history.length - 1]).toBe('/add')
    expect(loadSitePrefs().onboarding.status).toBe('done')

    // Returning to / never shows onboarding again
    cleanup()
    const loc2 = memoryLocation({ path: '/' })
    render(
      <SiteApp
        channelOverride="stable"
        routerHook={loc2.hook}
        samplesOverride={false}
        preloadLibraryOnIdle={false}
      />,
    )
    expect(screen.getByTestId('page-home')).toBeTruthy()
    expect(screen.queryByTestId('page-welcome')).toBeNull()
  })

  it('highlights the matching sample course on the route when samples are enabled', async () => {
    const loc = memoryLocation({ path: '/welcome', record: true })
    render(
      <SiteApp
        channelOverride="dev"
        routerHook={loc.hook}
        samplesOverride={true}
        preloadLibraryOnIdle={false}
      />,
    )

    fireEvent.click(screen.getByTestId('onboarding-step1-start'))
    fireEvent.click(screen.getByTestId('onboarding-subject-computing'))
    fireEvent.click(screen.getByTestId('onboarding-step2-continue'))
    fireEvent.click(screen.getByTestId('onboarding-answer-b'))
    fireEvent.click(screen.getByTestId('onboarding-step3-continue'))
    fireEvent.click(screen.getByTestId('onboarding-signup-later'))

    expect(screen.getByTestId('onboarding-step-5')).toBeTruthy()
    const matchBtn = screen.getByTestId('onboarding-route-matching-course')
    expect(matchBtn.classList.contains('is-highlighted')).toBe(true)

    fireEvent.click(matchBtn)
    await waitFor(() => {
      expect(screen.getByTestId('page-lesson-remake')).toBeTruthy()
    })
  })

  it('supports Back on every step and Skip from any step, never repeating once skipped', () => {
    const loc = memoryLocation({ path: '/' })
    render(
      <SiteApp
        channelOverride="stable"
        routerHook={loc.hook}
        samplesOverride={false}
        preloadLibraryOnIdle={false}
      />,
    )

    fireEvent.click(screen.getByTestId('onboarding-step1-start'))
    expect(screen.getByTestId('onboarding-step-2')).toBeTruthy()

    fireEvent.click(screen.getByTestId('onboarding-subject-physics'))
    fireEvent.click(screen.getByTestId('onboarding-step2-continue'))
    expect(screen.getByTestId('onboarding-step-3')).toBeTruthy()

    fireEvent.click(screen.getByTestId('onboarding-step3-continue'))
    expect(screen.getByTestId('onboarding-step-4')).toBeTruthy()
    fireEvent.click(screen.getByTestId('onboarding-signup-later'))

    // Physics has no course of Syntax's own yet, so the route starts with adding one
    expect(screen.getByTestId('onboarding-step-5')).toBeTruthy()
    expect(screen.getByTestId('onboarding-no-course')).toBeTruthy()
    expect(screen.getByTestId('onboarding-route-add-courses').classList.contains('is-highlighted')).toBe(true)
    expect(
      getLogEntries().some(
        entry => entry.area === 'onboarding' && entry.event === 'onboarding.no_matching_course',
      ),
    ).toBe(true)

    // Back 5 -> 4 -> 3 -> 2 -> 1
    fireEvent.click(screen.getByTestId('onboarding-back'))
    expect(screen.getByTestId('onboarding-step-4')).toBeTruthy()
    fireEvent.click(screen.getByTestId('onboarding-back'))
    expect(screen.getByTestId('onboarding-step-3')).toBeTruthy()
    fireEvent.click(screen.getByTestId('onboarding-back'))
    expect(screen.getByTestId('onboarding-step-2')).toBeTruthy()
    fireEvent.click(screen.getByTestId('onboarding-back'))
    expect(screen.getByTestId('onboarding-step-1')).toBeTruthy()

    // Skip is always visible and persists skipped state
    fireEvent.click(screen.getByTestId('onboarding-skip'))
    expect(screen.getByTestId('page-home')).toBeTruthy()
    expect(loadSitePrefs().onboarding.status).toBe('skipped')

    // Reloading / stays on Home
    cleanup()
    const loc2 = memoryLocation({ path: '/' })
    render(
      <SiteApp
        channelOverride="stable"
        routerHook={loc2.hook}
        samplesOverride={false}
        preloadLibraryOnIdle={false}
      />,
    )
    expect(screen.getByTestId('page-home')).toBeTruthy()
  })

  it('resumes at the saved step after reload mid-flow and logs onboarding.resumed', () => {
    const loc1 = memoryLocation({ path: '/' })
    render(
      <SiteApp
        channelOverride="stable"
        routerHook={loc1.hook}
        samplesOverride={false}
        preloadLibraryOnIdle={false}
      />,
    )

    fireEvent.click(screen.getByTestId('onboarding-step1-start'))
    fireEvent.click(screen.getByTestId('onboarding-subject-data'))
    fireEvent.click(screen.getByTestId('onboarding-step2-continue'))
    expect(screen.getByTestId('onboarding-step-3')).toBeTruthy()

    // Simulate reload
    cleanup()
    clearLogEntries()

    const loc2 = memoryLocation({ path: '/' })
    render(
      <SiteApp
        channelOverride="stable"
        routerHook={loc2.hook}
        samplesOverride={false}
        preloadLibraryOnIdle={false}
      />,
    )

    expect(screen.getByTestId('onboarding-step-3')).toBeTruthy()
    expect(screen.getByTestId('onboarding-resumed').textContent).toContain('step 3 of 5')
    expect(
      getLogEntries().some(
        entry => entry.area === 'onboarding' && entry.event === 'onboarding.resumed',
      ),
    ).toBe(true)

    // Start over returns to step 1
    fireEvent.click(screen.getByTestId('onboarding-start-over'))
    expect(screen.getByTestId('onboarding-step-1')).toBeTruthy()
  })

  it('handles storage unavailable with a clear message, next steps, and a warning log', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const onNavigate = vi.fn()
    render(
      <WelcomePage
        onNavigate={onNavigate}
        onOpenSignIn={vi.fn()}
        isSignedIn={false}
        onUpdateOnboarding={() => false}
      />,
    )

    fireEvent.click(screen.getByTestId('onboarding-step1-start'))
    const notice = screen.getByTestId('onboarding-storage-warning')
    expect(notice.textContent).toContain('Browser storage is unavailable')
    expect(within(notice).getByTestId('onboarding-storage-retry')).toBeTruthy()
    expect(within(notice).getByTestId('onboarding-storage-dismiss')).toBeTruthy()
    expect(
      getLogEntries().some(
        entry => entry.area === 'onboarding' && entry.event === 'onboarding.storage_unavailable',
      ),
    ).toBe(true)

    fireEvent.click(screen.getByTestId('onboarding-storage-dismiss'))
    expect(screen.queryByTestId('onboarding-storage-warning')).toBeNull()
  })

  it('honours reduced motion with still poses and paused Sema animations', () => {
    mockMatchMedia({ reducedMotion: true })
    render(
      <WelcomePage
        onNavigate={vi.fn()}
        onOpenSignIn={vi.fn()}
        isSignedIn={false}
      />,
    )

    const sema = screen.getByTestId('onboarding-sema')
    expect(sema.getAttribute('data-reduced-motion')).toBe('true')
    expect(sema.getAttribute('data-motion')).toBe('none')
    expect(sema.getAttribute('data-paused')).toBe('true')
  })

  it('replays onboarding from Settings via Show the welcome again', async () => {
    saveSitePrefs({
      ...DEFAULT_SITE_PREFS,
      onboarding: {
        status: 'done',
        step: 5,
        subject: 'math',
        goal: 'explore',
        triedPrompt: true,
      },
    })

    const loc = memoryLocation({ path: '/settings', record: true })
    render(
      <SiteApp
        channelOverride="dev"
        routerHook={loc.hook}
        samplesOverride={false}
        preloadLibraryOnIdle={false}
      />,
    )

    await waitFor(() => {
      expect(screen.getByTestId('settings-see-welcome')).toBeTruthy()
    })
    const replayLink = screen.getByTestId('settings-see-welcome')
    expect(replayLink.textContent).toBe('Show Welcome Again')

    fireEvent.click(replayLink)
    await waitFor(() => {
      expect(screen.getByTestId('page-welcome')).toBeTruthy()
    })
    expect(screen.getByTestId('onboarding-step-1')).toBeTruthy()
    expect(screen.getByTestId('welcome-seen-again')).toBeTruthy()
  })

  it('decideRootScreen returns home once onboardingDone is true', () => {
    expect(decideRootScreen({ courseCount: 0, hasEverHadCourse: false, onboardingDone: false })).toBe('welcome')
    expect(decideRootScreen({ courseCount: 0, hasEverHadCourse: false, onboardingDone: true })).toBe('home')
  })
})
