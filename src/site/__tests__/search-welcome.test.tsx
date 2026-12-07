import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import { useRegistryStore } from '../../core/registry'
import { OFFICIAL_CATALOG } from '../../packages/catalog'
import { SiteApp } from '../SiteApp'
import { clearSlots, registerSlot } from '../slots/registry'
import { clearRecentSearches, recordRecentSearch } from '../search/searchData'
import { buildSearchGroups, buildSettingsEntries } from '../search/searchModel'
import type { LibraryCourse } from '../library/libraryModel'
import { WelcomePage } from '../welcome/WelcomePage'
import {
  decideRootScreen,
  markHasHadCourse,
  resetHasEverHadCourseForTest,
} from '../welcome/welcomeRule'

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

function resetOfficialRegistry() {
  const now = new Date().toISOString()
  useRegistryStore.setState({
    records: OFFICIAL_CATALOG.map(manifest => ({
      manifest,
      enabled: true,
      installedAt: now,
      source: 'official' as const,
    })),
    dismissedOfficialIds: [],
  })
}

function makeCourse(id: string, name: string, subject: string | null = 'Math'): LibraryCourse {
  return {
    id,
    name,
    subject,
    author: 'Syntax',
    completedLessons: 4,
    totalLessons: 16,
    hasOpenedLesson: true,
    lastOpenedAt: 1_765_000_000_000,
    addedAt: 1_765_000_000_000,
    finishedAt: null,
    hue: 'blue',
    art: 'slope',
  }
}

beforeEach(() => {
  mockMatchMedia()
  if (typeof globalThis.ResizeObserver === 'undefined') {
    class MockResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    Object.defineProperty(globalThis, 'ResizeObserver', {
      writable: true,
      value: MockResizeObserver,
    })
  }
  localStorage.clear()
  sessionStorage.clear()
  clearRecentSearches()
  resetHasEverHadCourseForTest()
  resetOfficialRegistry()
  window.scrollTo = vi.fn()
  clearSlots()
})

afterEach(() => {
  cleanup()
  clearSlots()
  vi.restoreAllMocks()
})

describe('Search model grouping, accents, case, and See all capping', () => {
  it('groups results in fixed order and matches accents and capitals', () => {
    const installed = [makeCourse('mpm2d-analytic-geometry', 'Analytic Geometry', 'Math')]
    const catalog = [
      makeCourse('coordinate-geometry', 'Coordinate Geometry', 'Math'),
      makeCourse('visual-algebra', 'Visual Algèbre', 'Math'),
    ]
    const lessons = [
      {
        id: 'u2-l1-slopes',
        courseId: 'mpm2d-analytic-geometry',
        courseName: 'Analytic Geometry',
        lessonNumber: 1,
        title: 'Slopes & Lines',
        status: 'next' as const,
        path: '/course/mpm2d-analytic-geometry/lesson/u2-l1-slopes',
      },
    ]
    const settings = buildSettingsEntries({
      soundOn: true,
      colorMode: 'system',
      resolvedTheme: 'light',
      isSignedIn: false,
    })

    // Accent-insensitive and case-insensitive match
    const accentRes = buildSearchGroups({
      query: 'ALGEBRE',
      installedCourses: installed,
      lessons,
      catalogCourses: catalog,
      settings,
      isOffline: false,
      catalogStatus: 'ready',
    })
    expect(accentRes.groups.map(g => g.id)).toEqual(['more-to-add'])
    expect(accentRes.groups[0]?.rows[0]?.title).toBe('Visual Algèbre')

    // Fixed group ordering: Your courses -> Lessons -> More to add
    const geomRes = buildSearchGroups({
      query: 'gÉom',
      installedCourses: installed,
      lessons,
      catalogCourses: catalog,
      settings,
      isOffline: false,
      catalogStatus: 'ready',
    })
    expect(geomRes.groups.map(g => g.label)).toEqual(['Your courses', 'Lessons', 'More to add'])
  })

  it('caps groups at 4 rows and appends a See all row with exact count', () => {
    const lessons = Array.from({ length: 9 }, (_, i) => ({
      id: `l-${i + 1}`,
      courseId: 'mpm2d-analytic-geometry',
      courseName: 'Analytic Geometry',
      lessonNumber: i + 1,
      title: `Geometry Topic ${i + 1}`,
      status: 'not-started' as const,
      path: `/course/mpm2d-analytic-geometry/lesson/l-${i + 1}`,
    }))

    const res = buildSearchGroups({
      query: 'geometry',
      installedCourses: [],
      lessons,
      catalogCourses: [],
      settings: [],
      isOffline: false,
      catalogStatus: 'ready',
    })
    expect(res.groups).toHaveLength(1)
    expect(res.groups[0]?.rows).toHaveLength(5)
    expect(res.groups[0]?.rows[4]).toMatchObject({
      kind: 'see-all',
      title: 'See all 9 lessons',
    })
  })
})

describe('Search panel interaction, keyboard movement, Escape, and states', () => {
  it('opens under the field without changing the page behind, supports arrows, Enter, and two-step Escape', () => {
    const { hook } = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="dev" routerHook={hook} />)

    expect(screen.getByTestId('page-home')).toBeTruthy()
    const deskBar = screen.getByTestId('desktop-bar')
    const searchInput = deskBar.querySelector('input[type="search"]') as HTMLInputElement
    const homeTab = deskBar.querySelector('[data-nav-tab="home"]') as HTMLElement

    // Focus home tab first so Escape restores focus cleanly
    homeTab.focus()
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    expect(document.activeElement).toBe(searchInput)

    // Before typing, first time shows the quiet prompt
    const panel = within(deskBar).getByTestId('search-results-panel')
    expect(within(panel).getByTestId('search-empty-prompt').textContent).toBe(
      'Search for a course, a lesson or a setting.',
    )
    // Page behind did not change
    expect(screen.getByTestId('page-home')).toBeTruthy()

    // Type to see grouped results
    fireEvent.change(searchInput, { target: { value: 'right' } })
    expect(within(panel).getByTestId('search-group-lessons')).toBeTruthy()
    expect(screen.getByTestId('page-home')).toBeTruthy()

    // First row is highlighted from the start; focus remains in the input
    const rows = within(panel).getAllByRole('option')
    expect(rows[0]?.getAttribute('data-active')).toBe('true')
    expect(document.activeElement).toBe(searchInput)

    // ArrowUp stops at start (index 0)
    fireEvent.keyDown(searchInput, { key: 'ArrowUp' })
    expect(rows[0]?.getAttribute('data-active')).toBe('true')

    // ArrowDown moves down and stops at end
    for (let i = 0; i < rows.length + 2; i += 1) {
      fireEvent.keyDown(searchInput, { key: 'ArrowDown' })
    }
    expect(rows[rows.length - 1]?.getAttribute('data-active')).toBe('true')
    expect(document.activeElement).toBe(searchInput)

    // First Escape clears text while keeping panel open
    fireEvent.keyDown(searchInput, { key: 'Escape' })
    expect(searchInput.value).toBe('')
    expect(within(deskBar).getByTestId('search-results-panel')).toBeTruthy()

    // Second Escape closes panel
    fireEvent.keyDown(searchInput, { key: 'Escape' })
    expect(within(deskBar).queryByTestId('search-results-panel')).toBeNull()
  })

  it('shows Recent before typing when history exists', () => {
    recordRecentSearch({
      id: 'mpm2d-analytic-geometry',
      kind: 'course',
      title: 'Analytic Geometry',
      meta: 'Course',
      path: '/course/mpm2d-analytic-geometry',
      hue: 'blue',
      art: 'slope',
    })

    const { hook } = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="dev" routerHook={hook} />)

    const deskBar = screen.getByTestId('desktop-bar')
    const searchInput = deskBar.querySelector('input[type="search"]') as HTMLInputElement
    fireEvent.focus(searchInput)

    const recentGroup = within(deskBar).getByTestId('search-group-recent')
    expect(within(recentGroup).getByText('Recent')).toBeTruthy()
    expect(within(recentGroup).getByText('Analytic Geometry')).toBeTruthy()
  })

  it('expands a group with See all and returns via the back arrow', () => {
    const { hook } = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="dev" routerHook={hook} />)

    const deskBar = screen.getByTestId('desktop-bar')
    const searchInput = deskBar.querySelector('input[type="search"]') as HTMLInputElement
    fireEvent.focus(searchInput)
    fireEvent.change(searchInput, { target: { value: 'analytic' } })

    const seeAllBtn = within(deskBar).getByTestId('search-see-all-lessons')
    expect(seeAllBtn.textContent).toBe('See all 16 lessons')

    fireEvent.click(seeAllBtn)
    const expanded = within(deskBar).getByTestId('search-expanded-lessons')
    expect(within(expanded).getAllByTestId('search-result-row')).toHaveLength(16)

    fireEvent.click(within(deskBar).getByTestId('search-expanded-back'))
    expect(within(deskBar).queryByTestId('search-expanded-lessons')).toBeNull()
    expect(within(deskBar).getByTestId('search-group-lessons')).toBeTruthy()
  })

  it('executes a setting action from Search and shows a notice with Undo', () => {
    const { hook } = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="dev" routerHook={hook} />)

    const deskBar = screen.getByTestId('desktop-bar')
    const searchInput = deskBar.querySelector('input[type="search"]') as HTMLInputElement
    fireEvent.focus(searchInput)
    fireEvent.change(searchInput, { target: { value: 'sound' } })

    expect(within(deskBar).getByText('Turn sounds off')).toBeTruthy()
    fireEvent.keyDown(searchInput, { key: 'Enter' })

    // Panel closes and confirmation notice with Undo appears
    expect(within(deskBar).queryByTestId('search-results-panel')).toBeNull()
    const notice = screen.getByTestId('site-notice')
    expect(within(notice).getByText('Sounds are off')).toBeTruthy()
    expect(localStorage.getItem('mpm2d-brilliant-sound-v1')).toBe('false')

    fireEvent.click(within(notice).getByText('Undo'))
    expect(localStorage.getItem('mpm2d-brilliant-sound-v1')).toBe('true')
  })

  it('renders exact nothing-found words and opens Add from the row', () => {
    const { hook } = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="dev" routerHook={hook} />)

    const deskBar = screen.getByTestId('desktop-bar')
    const searchInput = deskBar.querySelector('input[type="search"]') as HTMLInputElement
    fireEvent.focus(searchInput)
    fireEvent.change(searchInput, { target: { value: 'trigonometryxyz' } })

    const nothing = within(deskBar).getByTestId('search-nothing-found')
    expect(nothing.textContent).toContain('Nothing matches')
    expect(nothing.textContent).toContain('trigonometryxyz')
    expect(nothing.textContent).toContain(
      'Try a shorter word, or add a course from a file or a link.',
    )

    fireEvent.click(within(nothing).getByTestId('search-nothing-add'))
    expect(screen.getByTestId('page-add')).toBeTruthy()
  })

  it('shows exact offline line and omits More to add when offline', () => {
    const { hook } = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="dev" routerHook={hook} isOfflineOverride={true} />)

    const deskBar = screen.getByTestId('desktop-bar')
    const searchInput = deskBar.querySelector('input[type="search"]') as HTMLInputElement
    fireEvent.focus(searchInput)
    fireEvent.change(searchInput, { target: { value: 'geometry' } })

    expect(within(deskBar).getByTestId('search-group-your-courses')).toBeTruthy()
    expect(within(deskBar).queryByTestId('search-group-more-to-add')).toBeNull()
    expect(within(deskBar).getByTestId('search-offline-note').textContent).toBe(
      'Offline. Showing what is on this device.',
    )
  })

  it('shows loading shapes while catalogue loads and logs silently on catalogue failure', () => {
    const { hook: hookLoading } = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="dev" routerHook={hookLoading} catalogStatusOverride="loading" />)

    const deskBar = screen.getByTestId('desktop-bar')
    const searchInput = deskBar.querySelector('input[type="search"]') as HTMLInputElement
    fireEvent.focus(searchInput)
    fireEvent.change(searchInput, { target: { value: 'geometry' } })

    expect(within(deskBar).getByTestId('search-group-your-courses')).toBeTruthy()
    expect(within(deskBar).getByTestId('search-catalog-loading')).toBeTruthy()

    cleanup()

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { hook: hookFailed } = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="dev" routerHook={hookFailed} catalogStatusOverride="failed" />)

    const deskBar2 = screen.getByTestId('desktop-bar')
    const searchInput2 = deskBar2.querySelector('input[type="search"]') as HTMLInputElement
    fireEvent.focus(searchInput2)
    fireEvent.change(searchInput2, { target: { value: 'geometry' } })

    expect(within(deskBar2).getByTestId('search-group-your-courses')).toBeTruthy()
    expect(within(deskBar2).queryByTestId('search-group-more-to-add')).toBeNull()

    const hasLog = warnSpy.mock.calls.some(call => {
      try {
        const parsed = JSON.parse(String(call[0]))
        return parsed.scope === 'search' && parsed.event === 'search.catalog_failed'
      } catch {
        return false
      }
    })
    expect(hasLog).toBe(true)
  })

  it('isolates a throwing entry in search.results.end without breaking Search', () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    function BrokenSearchExtra(): never {
      throw new Error('search slot boom')
    }
    function HealthySearchExtra() {
      return <span data-testid="healthy-search-slot">Healthy search addition</span>
    }

    registerSlot({
      id: 'broken-search-extra',
      slot: 'search.results.end',
      label: 'Broken search helper',
      order: 1,
      Component: BrokenSearchExtra,
    })
    registerSlot({
      id: 'healthy-search-extra',
      slot: 'search.results.end',
      label: 'Healthy search helper',
      order: 2,
      Component: HealthySearchExtra,
    })

    const { hook } = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="dev" routerHook={hook} />)

    const deskBar = screen.getByTestId('desktop-bar')
    const searchInput = deskBar.querySelector('input[type="search"]') as HTMLInputElement
    fireEvent.focus(searchInput)
    fireEvent.change(searchInput, { target: { value: 'geometry' } })

    expect(within(deskBar).getByTestId('search-group-your-courses')).toBeTruthy()
    expect(within(deskBar).getByText("Broken search helper couldn't load.")).toBeTruthy()
    expect(within(deskBar).getByTestId('healthy-search-slot')).toBeTruthy()

    const hasSlotErrorLog = errSpy.mock.calls.some(call => {
      try {
        const parsed = JSON.parse(String(call[0]))
        return parsed.scope === 'slots' && parsed.event === 'slots.entry_error'
      } catch {
        return false
      }
    })
    expect(hasSlotErrorLog).toBe(true)
  })
})

describe('Welcome vs Home root decision rule and Welcome screen', () => {
  it('decideRootScreen switches from welcome to home once a course exists and stays home', () => {
    expect(decideRootScreen({ courseCount: 0, hasEverHadCourse: false })).toBe('welcome')
    expect(decideRootScreen({ courseCount: 1, hasEverHadCourse: false })).toBe('home')
    expect(decideRootScreen({ courseCount: 0, hasEverHadCourse: true })).toBe('home')
    expect(decideRootScreen({ courseCount: 3, hasEverHadCourse: true })).toBe('home')
  })

  it('shows Welcome on / with no course, opens the first lesson without an account, and shows Home once a course exists', () => {
    useRegistryStore.setState({ records: [], dismissedOfficialIds: [] })
    resetHasEverHadCourseForTest()

    const loc = memoryLocation({ path: '/', record: true })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} />)

    // Welcome shows on / with no course, with Home tab marked and real Sema mounted
    expect(screen.getByTestId('page-welcome')).toBeTruthy()
    expect(screen.getByText('Learn by doing.')).toBeTruthy()
    expect(screen.getByTestId('welcome-sema').querySelector('svg.sema-svg')).toBeTruthy()

    const deskBar = screen.getByTestId('desktop-bar')
    expect(deskBar.querySelector('[data-nav-tab="home"]')?.getAttribute('aria-current')).toBe('page')

    // Pressing the lead installs Analytic Geometry without an account and opens the first lesson
    fireEvent.click(screen.getByTestId('welcome-lead-action'))
    expect(loc.history[loc.history.length - 1]).toBe(
      '/course/mpm2d-analytic-geometry/lesson/u2-l1-slopes',
    )
    expect(
      useRegistryStore.getState().records.some(r => r.manifest.id === 'mpm2d-analytic-geometry'),
    ).toBe(true)

    // Returning to / now shows Home
    cleanup()
    const loc2 = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="dev" routerHook={loc2.hook} />)
    expect(screen.getByTestId('page-home')).toBeTruthy()

    // Even if all courses are later removed, Home stays at /
    cleanup()
    useRegistryStore.setState({ records: [], dismissedOfficialIds: [] })
    markHasHadCourse()
    const loc3 = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="dev" routerHook={loc3.hook} />)
    expect(screen.getByTestId('page-home')).toBeTruthy()

    // /welcome always shows Welcome
    cleanup()
    const loc4 = memoryLocation({ path: '/welcome' })
    render(<SiteApp channelOverride="dev" routerHook={loc4.hook} />)
    expect(screen.getByTestId('page-welcome')).toBeTruthy()
  })

  it('renders every Welcome state with exact words, next steps, and structured logs', () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

    // Loading
    const { rerender } = render(
      <WelcomePage
        onNavigate={vi.fn()}
        onOpenSignIn={vi.fn()}
        isSignedIn={false}
        stateOverride="loading"
      />,
    )
    expect(screen.getByText('Learn by doing.')).toBeTruthy()
    expect(screen.getByTestId('welcome-state-loading')).toBeTruthy()
    expect(screen.getByText('Loading a first lesson')).toBeTruthy()

    // First course failed (other two courses stay)
    rerender(
      <WelcomePage
        onNavigate={vi.fn()}
        onOpenSignIn={vi.fn()}
        isSignedIn={false}
        stateOverride="first-failed"
      />,
    )
    expect(screen.getByText("The first lesson didn't load.")).toBeTruthy()
    expect(screen.getByText('Try again')).toBeTruthy()
    expect(screen.getAllByTestId('welcome-alt-card')).toHaveLength(2)

    // All courses failed (file/link line stays, alternatives hidden)
    rerender(
      <WelcomePage
        onNavigate={vi.fn()}
        onOpenSignIn={vi.fn()}
        isSignedIn={false}
        stateOverride="all-failed"
      />,
    )
    expect(
      screen.getByText("Courses didn't load. Check your connection and try again."),
    ).toBeTruthy()
    expect(screen.queryAllByTestId('welcome-alt-card')).toHaveLength(0)
    expect(screen.getByTestId('welcome-add-link')).toBeTruthy()

    // Offline on first visit
    rerender(
      <WelcomePage
        onNavigate={vi.fn()}
        onOpenSignIn={vi.fn()}
        isSignedIn={false}
        isOfflineOverride={true}
      />,
    )
    expect(
      screen.getByText("You're offline. Connect once to get your first course."),
    ).toBeTruthy()

    // Signed in with no courses hides Sign in line
    rerender(
      <WelcomePage
        onNavigate={vi.fn()}
        onOpenSignIn={vi.fn()}
        isSignedIn={true}
        isOfflineOverride={false}
        seenAgainFromSettings={true}
      />,
    )
    expect(screen.getByTestId('welcome-seen-again')).toBeTruthy()
    expect(screen.getByText('This is what a newcomer sees.')).toBeTruthy()
    expect(screen.queryByTestId('welcome-signin-line')).toBeNull()

    // Verify structured logs were emitted for failure and offline states
    const events = [
      ...errSpy.mock.calls.map(c => String(c[0])),
      ...warnSpy.mock.calls.map(c => String(c[0])),
    ]
      .map(raw => {
        try {
          return JSON.parse(raw) as { scope?: string; event?: string }
        } catch {
          return null
        }
      })
      .filter(Boolean)

    expect(events.some(e => e?.scope === 'welcome' && e?.event === 'welcome.first_course_failed')).toBe(
      true,
    )
    expect(events.some(e => e?.scope === 'welcome' && e?.event === 'welcome.catalog_failed')).toBe(
      true,
    )
    expect(events.some(e => e?.scope === 'welcome' && e?.event === 'welcome.offline_first_visit')).toBe(
      true,
    )
  })

  it('isolates a throwing entry in welcome.end without breaking Welcome', () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    function BrokenWelcomeExtra(): never {
      throw new Error('welcome slot boom')
    }
    function HealthyWelcomeExtra() {
      return <span data-testid="healthy-welcome-slot">Healthy welcome addition</span>
    }

    registerSlot({
      id: 'broken-welcome-extra',
      slot: 'welcome.end',
      label: 'Broken welcome card',
      order: 1,
      Component: BrokenWelcomeExtra,
    })
    registerSlot({
      id: 'healthy-welcome-extra',
      slot: 'welcome.end',
      label: 'Healthy welcome card',
      order: 2,
      Component: HealthyWelcomeExtra,
    })

    render(
      <WelcomePage
        onNavigate={vi.fn()}
        onOpenSignIn={vi.fn()}
        isSignedIn={false}
      />,
    )

    expect(screen.getByTestId('welcome-lead-action')).toBeTruthy()
    expect(screen.getByText("Broken welcome card couldn't load.")).toBeTruthy()
    expect(screen.getByTestId('healthy-welcome-slot')).toBeTruthy()

    const hasSlotErrorLog = errSpy.mock.calls.some(call => {
      try {
        const parsed = JSON.parse(String(call[0]))
        return parsed.scope === 'slots' && parsed.event === 'slots.entry_error'
      } catch {
        return false
      }
    })
    expect(hasSlotErrorLog).toBe(true)
  })
})
