import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import { readInstalledExtensions, resetSiteExtensionsForTest } from '../courses'
import { SiteApp } from '../SiteApp'
import {
  add,
  defineMod,
  getModSystemSnapshot,
  registerMod,
  resetPartsRegistry,
} from '../slots/registry'
import { clearRecentSearches, recordRecentSearch } from '../search/searchData'
import { buildSearchGroups, buildSettingsEntries } from '../search/searchModel'
import { SOUND_STORAGE_KEY } from '../settings/settingsModel'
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

function makeCourse(id: string, name: string, subject: string | null = 'Math'): LibraryCourse {
  return {
    id,
    name,
    subject,
    author: 'Syntax',
    completedLessons: 3,
    totalLessons: 8,
    hasOpenedLesson: true,
    lastOpenedAt: 1_765_000_000_000,
    addedAt: 1_765_000_000_000,
    finishedAt: null,
    hue: 'blue',
    art: 'arc',
  }
}

beforeEach(() => {
  mockMatchMedia()
  localStorage.clear()
  sessionStorage.clear()
  clearRecentSearches()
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

describe('Search model grouping, accents, case, and See all capping', () => {
  it('groups results in fixed order and matches accents and capitals', () => {
    const installed = [makeCourse('sample-curves-and-motion', 'Curves in Motion', 'Math')]
    const catalog = [
      makeCourse('sample-light-and-lenses', 'Curves of Light', 'Science'),
      makeCourse('sample-visual-algebre', 'Visual Algèbre', 'Math'),
    ]
    const lessons = [
      {
        id: 'cm-1',
        courseId: 'sample-curves-and-motion',
        courseName: 'Curves in Motion',
        lessonNumber: 1,
        title: 'Distance over time',
        status: 'next' as const,
        path: '/course/sample-curves-and-motion/lesson/cm-1',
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
    const curvesRes = buildSearchGroups({
      query: 'cÚrv',
      installedCourses: installed,
      lessons,
      catalogCourses: catalog,
      settings,
      isOffline: false,
      catalogStatus: 'ready',
    })
    expect(curvesRes.groups.map(g => g.label)).toEqual(['Your courses', 'Lessons', 'More to add'])
  })

  it('caps groups at 4 rows and appends a See all row with exact count', () => {
    const lessons = Array.from({ length: 9 }, (_, i) => ({
      id: `l-${i + 1}`,
      courseId: 'sample-curves-and-motion',
      courseName: 'Curves in Motion',
      lessonNumber: i + 1,
      title: `Motion Topic ${i + 1}`,
      status: 'not-started' as const,
      path: `/course/sample-curves-and-motion/lesson/l-${i + 1}`,
    }))

    const res = buildSearchGroups({
      query: 'motion',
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
    render(<SiteApp channelOverride="dev" routerHook={hook} samplesOverride={true} />)

    expect(screen.getByTestId('page-home')).toBeTruthy()
    const deskBar = screen.getByTestId('desktop-bar')
    const searchInput = deskBar.querySelector('input[type="search"]') as HTMLInputElement
    const homeTab = deskBar.querySelector('[data-nav-tab="home"]') as HTMLElement

    homeTab.focus()
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    expect(document.activeElement).toBe(searchInput)

    const panel = within(deskBar).getByTestId('search-results-panel')
    // With samples installed and no search history, the panel offers the person's own courses.
    expect(within(panel).getByTestId('search-group-recent').getAttribute('aria-label')).toBe(
      'Your courses',
    )
    expect(within(panel).getAllByTestId('search-recent-row').length).toBeGreaterThan(0)
    expect(screen.getByTestId('page-home')).toBeTruthy()

    fireEvent.change(searchInput, { target: { value: 'turning' } })
    expect(within(panel).getByTestId('search-group-lessons')).toBeTruthy()
    expect(screen.getByTestId('page-home')).toBeTruthy()

    const rows = within(panel).getAllByRole('option')
    expect(rows[0]?.getAttribute('data-active')).toBe('true')
    expect(document.activeElement).toBe(searchInput)

    fireEvent.keyDown(searchInput, { key: 'ArrowUp' })
    expect(rows[0]?.getAttribute('data-active')).toBe('true')

    for (let i = 0; i < rows.length + 2; i += 1) {
      fireEvent.keyDown(searchInput, { key: 'ArrowDown' })
    }
    expect(rows[rows.length - 1]?.getAttribute('data-active')).toBe('true')
    expect(document.activeElement).toBe(searchInput)

    fireEvent.keyDown(searchInput, { key: 'Escape' })
    expect(searchInput.value).toBe('')
    expect(within(deskBar).getByTestId('search-results-panel')).toBeTruthy()

    fireEvent.keyDown(searchInput, { key: 'Escape' })
    expect(within(deskBar).queryByTestId('search-results-panel')).toBeNull()
  })

  it('shows Recent before typing when history exists', () => {
    recordRecentSearch({
      id: 'sample-curves-and-motion',
      kind: 'course',
      title: 'Curves in Motion',
      meta: 'Course',
      path: '/course/sample-curves-and-motion',
      hue: 'blue',
      art: 'arc',
    })

    const { hook } = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="dev" routerHook={hook} samplesOverride={true} />)

    const deskBar = screen.getByTestId('desktop-bar')
    const searchInput = deskBar.querySelector('input[type="search"]') as HTMLInputElement
    fireEvent.focus(searchInput)

    const recentGroup = within(deskBar).getByTestId('search-group-recent')
    expect(within(recentGroup).getByText('Recent')).toBeTruthy()
    expect(within(recentGroup).getByText('Curves in Motion')).toBeTruthy()
  })

  it('expands a group with See all and returns via the back arrow', () => {
    const { hook } = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="dev" routerHook={hook} samplesOverride={true} />)

    const deskBar = screen.getByTestId('desktop-bar')
    const searchInput = deskBar.querySelector('input[type="search"]') as HTMLInputElement
    fireEvent.focus(searchInput)
    fireEvent.change(searchInput, { target: { value: 'curves' } })

    const seeAllBtn = within(deskBar).getByTestId('search-see-all-lessons')
    expect(seeAllBtn.textContent).toBe('See all 8 lessons')

    fireEvent.click(seeAllBtn)
    const expanded = within(deskBar).getByTestId('search-expanded-lessons')
    expect(within(expanded).getAllByTestId('search-result-row')).toHaveLength(8)

    fireEvent.click(within(deskBar).getByTestId('search-expanded-back'))
    expect(within(deskBar).queryByTestId('search-expanded-lessons')).toBeNull()
    expect(within(deskBar).getByTestId('search-group-lessons')).toBeTruthy()
  })

  it('executes a setting action from Search and shows a notice with Undo', () => {
    const { hook } = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="dev" routerHook={hook} samplesOverride={true} />)

    const deskBar = screen.getByTestId('desktop-bar')
    const searchInput = deskBar.querySelector('input[type="search"]') as HTMLInputElement
    fireEvent.focus(searchInput)
    fireEvent.change(searchInput, { target: { value: 'sounds' } })

    expect(within(deskBar).getByText('Turn sounds off')).toBeTruthy()
    fireEvent.keyDown(searchInput, { key: 'Enter' })

    expect(within(deskBar).queryByTestId('search-results-panel')).toBeNull()
    const notice = screen.getByTestId('site-notice')
    expect(within(notice).getByText('Sounds are off')).toBeTruthy()
    expect(localStorage.getItem(SOUND_STORAGE_KEY)).toBe('false')

    fireEvent.click(within(notice).getByText('Undo'))
    expect(localStorage.getItem(SOUND_STORAGE_KEY)).toBe('true')
  })

  it('renders exact nothing-found words and opens Add from the row', () => {
    const { hook } = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="dev" routerHook={hook} samplesOverride={true} />)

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
    render(
      <SiteApp
        channelOverride="dev"
        routerHook={hook}
        isOfflineOverride={true}
        samplesOverride={true}
      />,
    )

    const deskBar = screen.getByTestId('desktop-bar')
    const searchInput = deskBar.querySelector('input[type="search"]') as HTMLInputElement
    fireEvent.focus(searchInput)
    fireEvent.change(searchInput, { target: { value: 'science' } })

    expect(within(deskBar).getByTestId('search-group-your-courses')).toBeTruthy()
    expect(within(deskBar).queryByTestId('search-group-more-to-add')).toBeNull()
    expect(within(deskBar).getByTestId('search-offline-note').textContent).toBe(
      'Offline. Showing what is on this device.',
    )
  })

  it('shows loading shapes while catalogue loads and logs silently on catalogue failure', () => {
    const { hook: hookLoading } = memoryLocation({ path: '/' })
    render(
      <SiteApp
        channelOverride="dev"
        routerHook={hookLoading}
        catalogStatusOverride="loading"
        samplesOverride={true}
      />,
    )

    const deskBar = screen.getByTestId('desktop-bar')
    const searchInput = deskBar.querySelector('input[type="search"]') as HTMLInputElement
    fireEvent.focus(searchInput)
    fireEvent.change(searchInput, { target: { value: 'curves' } })

    expect(within(deskBar).getByTestId('search-group-your-courses')).toBeTruthy()
    expect(within(deskBar).getByTestId('search-catalog-loading')).toBeTruthy()

    cleanup()

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { hook: hookFailed } = memoryLocation({ path: '/' })
    render(
      <SiteApp
        channelOverride="dev"
        routerHook={hookFailed}
        catalogStatusOverride="failed"
        samplesOverride={true}
      />,
    )

    const deskBar2 = screen.getByTestId('desktop-bar')
    const searchInput2 = deskBar2.querySelector('input[type="search"]') as HTMLInputElement
    fireEvent.focus(searchInput2)
    fireEvent.change(searchInput2, { target: { value: 'curves' } })

    expect(within(deskBar2).getByTestId('search-group-your-courses')).toBeTruthy()
    expect(within(deskBar2).queryByTestId('search-group-more-to-add')).toBeNull()

    const hasLog = warnSpy.mock.calls.some(call => {
      try {
        const parsed = JSON.parse(String(call[0]))
        return parsed.area === 'search' && parsed.event === 'search.catalog_failed'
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

    registerMod(
      defineMod({
        id: 'broken-search-extra',
        name: 'Broken search helper',
        contributions: [add('search.results.end@1', BrokenSearchExtra, { order: 1 })],
      }),
    )
    registerMod(
      defineMod({
        id: 'healthy-search-extra',
        name: 'Healthy search helper',
        contributions: [add('search.results.end@1', HealthySearchExtra, { order: 2 })],
      }),
    )

    const { hook } = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="dev" routerHook={hook} samplesOverride={true} />)

    const deskBar = screen.getByTestId('desktop-bar')
    const searchInput = deskBar.querySelector('input[type="search"]') as HTMLInputElement
    fireEvent.focus(searchInput)
    fireEvent.change(searchInput, { target: { value: 'curves' } })

    expect(within(deskBar).getByTestId('search-group-your-courses')).toBeTruthy()
    expect(screen.getByTestId('mod-fault-broken-search-extra').textContent).toContain(
      'Broken search helper',
    )
    expect(within(deskBar).getByTestId('healthy-search-slot')).toBeTruthy()

    const hasSlotErrorLog = errSpy.mock.calls.some(call => {
      try {
        const parsed = JSON.parse(String(call[0]))
        return parsed.area === 'mods' && parsed.event === 'mod.render_crash'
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

  it('starts a sample lesson from /welcome without an account and opens the quiet lesson remake page', () => {
    resetHasEverHadCourseForTest()
    resetSiteExtensionsForTest()

    const loc = memoryLocation({ path: '/welcome', record: true })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} samplesOverride={true} />)

    expect(screen.getByTestId('page-welcome')).toBeTruthy()
    expect(screen.getByText('Learn by doing.')).toBeTruthy()
    expect(screen.getByTestId('welcome-sema').querySelector('[data-sema-renderer="pixel"]')).toBeTruthy()

    const deskBar = screen.getByTestId('desktop-bar')
    expect(deskBar.querySelector('[data-nav-tab="home"]')?.getAttribute('aria-current')).toBe('page')

    fireEvent.click(screen.getByTestId('welcome-lead-action'))
    expect(loc.history[loc.history.length - 1]).toBe(
      '/course/sample-curves-and-motion/lesson/cm-4',
    )
    expect(screen.getByTestId('page-lesson-remake')).toBeTruthy()
    expect(readInstalledExtensions().some(r => r.id === 'sample-curves-and-motion')).toBe(true)

    // Returning to / now shows Home
    cleanup()
    const loc2 = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="dev" routerHook={loc2.hook} samplesOverride={true} />)
    expect(screen.getByTestId('page-home')).toBeTruthy()

    // Even if all courses are later removed, Home stays at /
    cleanup()
    resetSiteExtensionsForTest()
    markHasHadCourse()
    const loc3 = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="dev" routerHook={loc3.hook} samplesOverride={false} />)
    expect(screen.getByTestId('page-home')).toBeTruthy()
  })

  it('renders every Welcome state with exact words, next steps, and structured logs', () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

    const { rerender } = render(
      <WelcomePage
        onNavigate={vi.fn()}
        onOpenSignIn={vi.fn()}
        isSignedIn={false}
        stateOverride="loading"
        samplesOverride={true}
      />,
    )
    expect(screen.getByText('Learn by doing.')).toBeTruthy()
    expect(screen.getByTestId('welcome-state-loading')).toBeTruthy()
    expect(screen.getByText('Loading a first lesson')).toBeTruthy()

    rerender(
      <WelcomePage
        onNavigate={vi.fn()}
        onOpenSignIn={vi.fn()}
        isSignedIn={false}
        stateOverride="first-failed"
        samplesOverride={true}
      />,
    )
    expect(screen.getByText("The first lesson didn't load.")).toBeTruthy()
    expect(screen.getByText('Try again')).toBeTruthy()
    expect(screen.getAllByTestId('welcome-alt-card')).toHaveLength(2)

    rerender(
      <WelcomePage
        onNavigate={vi.fn()}
        onOpenSignIn={vi.fn()}
        isSignedIn={false}
        stateOverride="all-failed"
        samplesOverride={true}
      />,
    )
    expect(
      screen.getByText("Courses didn't load. Check your connection and try again."),
    ).toBeTruthy()
    expect(screen.queryAllByTestId('welcome-alt-card')).toHaveLength(0)
    expect(screen.getByTestId('welcome-add-link')).toBeTruthy()

    rerender(
      <WelcomePage
        onNavigate={vi.fn()}
        onOpenSignIn={vi.fn()}
        isSignedIn={false}
        isOfflineOverride={true}
        samplesOverride={true}
      />,
    )
    expect(
      screen.getByText("You're offline. Connect once to get your first course."),
    ).toBeTruthy()

    rerender(
      <WelcomePage
        onNavigate={vi.fn()}
        onOpenSignIn={vi.fn()}
        isSignedIn={true}
        isOfflineOverride={false}
        seenAgainFromSettings={true}
        samplesOverride={true}
      />,
    )
    expect(screen.getByTestId('welcome-seen-again')).toBeTruthy()
    expect(screen.getByText('This is what a newcomer sees.')).toBeTruthy()
    expect(screen.queryByTestId('welcome-signin-line')).toBeNull()

    const events = [
      ...errSpy.mock.calls.map(c => String(c[0])),
      ...warnSpy.mock.calls.map(c => String(c[0])),
    ]
      .map(raw => {
        try {
          return JSON.parse(raw) as { area?: string; event?: string }
        } catch {
          return null
        }
      })
      .filter(Boolean)

    expect(events.some(e => e?.area === 'welcome' && e?.event === 'welcome.first_course_failed')).toBe(
      true,
    )
    expect(events.some(e => e?.area === 'welcome' && e?.event === 'welcome.catalog_failed')).toBe(
      true,
    )
    expect(events.some(e => e?.area === 'welcome' && e?.event === 'welcome.offline_first_visit')).toBe(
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

    registerMod(
      defineMod({
        id: 'broken-welcome-extra',
        name: 'Broken welcome card',
        contributions: [add('welcome.end@1', BrokenWelcomeExtra, { order: 1 })],
      }),
    )
    registerMod(
      defineMod({
        id: 'healthy-welcome-extra',
        name: 'Healthy welcome card',
        contributions: [add('welcome.end@1', HealthyWelcomeExtra, { order: 2 })],
      }),
    )

    render(
      <WelcomePage
        onNavigate={vi.fn()}
        onOpenSignIn={vi.fn()}
        isSignedIn={false}
        samplesOverride={true}
      />,
    )

    expect(screen.getByTestId('welcome-lead-action')).toBeTruthy()
    expect(getModSystemSnapshot().disabledModIds).toContain('broken-welcome-extra')
    expect(screen.getByTestId('healthy-welcome-slot')).toBeTruthy()

    const hasSlotErrorLog = errSpy.mock.calls.some(call => {
      try {
        const parsed = JSON.parse(String(call[0]))
        return parsed.area === 'mods' && parsed.event === 'mod.render_crash'
      } catch {
        return false
      }
    })
    expect(hasSlotErrorLog).toBe(true)
  })
})
