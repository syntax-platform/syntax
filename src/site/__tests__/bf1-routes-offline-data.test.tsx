import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SiteApp } from './site-app-warm'
import {
  installSiteExtension,
  setSiteExtensionEnabled,
} from '../courses'
import { DEFAULT_SETTINGS_ORIGIN } from '../frame/routeState'
import { lazyPage } from '../lazyPage'
import { LibraryPage } from '../library/LibraryPage'
import { clearLogEntries, getLogEntries } from '../core/log'
import { registerOfflineShell } from '../core/offline/registerSw'
import { generateServiceWorkerSource, SW_CACHE_PREFIX } from '../core/offline/swGenerator'
import { clearRecentSearches, readRecentSearches } from '../search/searchData'
import { AddPage } from '../settings/AddPage'

describe('BF1 bug batch: routes, offline, and data', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    clearRecentSearches()
    clearLogEntries()
    window.history.replaceState(null, '', '/')
    window.location.hash = ''
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    window.history.replaceState(null, '', '/')
    window.location.hash = ''
  })

  it('B1: lazyPage shows a retry screen once on offline chunk failure without flooding requests or logs, and recovers on retry', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    // Offline: a missing page file is not a new version, so no reload, just the retry screen.
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    let attempts = 0
    const TestPage = lazyPage('Profile', async () => {
      attempts += 1
      if (attempts === 1) {
        throw new Error('Failed to fetch dynamically imported module')
      }
      return function LoadedProfile() {
        return <div data-testid="loaded-profile">Profile ready</div>
      }
    })

    render(<TestPage />)

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /try again/i })).toBeTruthy()
    })

    // Must not flood requests or error logs
    expect(attempts).toBe(1)
    const failureLogs = getLogEntries().filter(entry => entry.event === 'app.page_load_failed')
    expect(failureLogs.length).toBe(1)

    // Clicking Try again retries once and opens the page
    fireEvent.click(screen.getByRole('button', { name: /try again/i }))

    await waitFor(() => {
      expect(screen.getByTestId('loaded-profile')).toBeTruthy()
    })
    expect(attempts).toBe(2)
  })

  it('B4: Back to Library from a course does not reopen the lesson just left', async () => {
    window.location.hash = '#/library?show=not-started'
    render(<SiteApp channelOverride="dev" samplesOverride={true} preloadLibraryOnIdle={false} />)

    // Open a Not started course (Orbits and Gravity)
    const courseCard = await screen.findByText('Orbits and Gravity')
    fireEvent.click(courseCard)

    await waitFor(() => {
      expect(screen.getByTestId('page-course')).toBeTruthy()
    })

    // Open its first lesson
    // The dock's button opens the lesson the path has chosen, the first one here.
    fireEvent.click(screen.getByTestId('course-primary-action'))

    await waitFor(() => {
      expect(screen.getByTestId('page-lesson-remake')).toBeTruthy()
    })

    // Tap Back to Orbits and Gravity
    fireEvent.click(screen.getByTestId('remake-back-course'))

    await waitFor(() => {
      expect(screen.getByTestId('page-course')).toBeTruthy()
    })

    // Tap top Back to Library button in phone bar
    const topBack = within(screen.getByTestId('phone-top-bar')).getByRole('button', {
      name: /back to library/i,
    })
    fireEvent.click(topBack)

    // Must land on Library, not loop back to the lesson
    await waitFor(() => {
      expect(screen.getByTestId('page-library')).toBeTruthy()
    })
    expect(screen.queryByTestId('page-lesson-remake')).toBeNull()
  })

  it('B8: offline service worker is versioned, precaches the app shell, cleans old caches, and registers safely', async () => {
    const swSource = generateServiceWorkerSource({
      version: 'abc12345',
      precacheUrls: ['./favicon.svg', './assets/index-test.js', './assets/index-test.css'],
    })
    expect(swSource).toContain(`${SW_CACHE_PREFIX}abc12345`)
    expect(swSource).toContain('./index.html')
    expect(swSource).toContain('./assets/index-test.js')
    expect(swSource).toContain('./assets/index-test.css')
    expect(swSource).toContain('caches.delete(key)')
    expect(swSource).toContain("request.mode === 'navigate'")

    const registerMock = vi.fn().mockResolvedValue({
      scope: 'http://localhost/',
      addEventListener: vi.fn(),
    })
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { register: registerMock },
    })

    const reg = await registerOfflineShell({ allowInDev: true })
    expect(reg).not.toBeNull()
    expect(registerMock).toHaveBeenCalledWith('./sw.js', {
      scope: './',
      updateViaCache: 'none',
    })
    expect(getLogEntries().some(entry => entry.event === 'offline.sw_registered')).toBe(true)
  })

  it('B10: a turned-off course explains its state with a Turn on button and hides lesson links', async () => {
    const installed = installSiteExtension({
      id: 'ext-small-machines',
      kind: 'course',
      name: 'Springs and Pendulums',
      subject: 'Science',
      author: 'Syntax',
      quietLine: 'Levers and gears.',
      lessons: [
        { id: 'sm-1', name: 'Levers' },
        { id: 'sm-2', name: 'Pulleys' },
      ],
      source: 'file',
      isSample: false,
    })
    expect(installed.ok).toBe(true)
    setSiteExtensionEnabled('ext-small-machines', false)

    const loc = memoryLocation({ path: '/course/ext-small-machines' })
    render(
      <SiteApp
        channelOverride="dev"
        routerHook={loc.hook}
        samplesOverride={true}
        preloadLibraryOnIdle={false}
      />,
    )

    await waitFor(() => {
      expect(screen.getByTestId('page-course').getAttribute('data-standing')).toBe('turned-off')
    })
    expect(screen.queryByTestId('course-journey')).toBeNull()
    expect(screen.queryByText('Levers')).toBeNull()

    // Turning it back on restores the course and lesson links
    expect(screen.getByTestId('course-primary-action').textContent).toBe('Turn On')
    fireEvent.click(screen.getByTestId('course-primary-action'))
    await waitFor(() => {
      expect(screen.getByTestId('course-journey')).toBeTruthy()
      expect(screen.getAllByText('Levers').length).toBeGreaterThan(0)
    })
  })

  it('B11: unknown course and lesson URLs show the not-found screen inside the site frame', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})

    const locCourse = memoryLocation({ path: '/course/missing-bh1' })
    render(
      <SiteApp
        channelOverride="dev"
        routerHook={locCourse.hook}
        samplesOverride={true}
        preloadLibraryOnIdle={false}
      />,
    )

    await waitFor(() => {
      expect(screen.getByTestId('page-not-here')).toBeTruthy()
    })
    expect(screen.queryByTestId('page-course')).toBeNull()
    expect(screen.getByTestId('desktop-bar')).toBeTruthy()

    cleanup()

    const locLesson = memoryLocation({ path: '/course/sample-boolean-circuits/lesson/missing-bh1' })
    render(
      <SiteApp
        channelOverride="dev"
        routerHook={locLesson.hook}
        samplesOverride={true}
        preloadLibraryOnIdle={false}
      />,
    )

    // An unknown lesson in a known course keeps the learner in that course
    // with a Back to course recovery (C51), in the focused lesson frame.
    await waitFor(() => {
      expect(screen.getByTestId('page-lesson-not-found')).toBeTruthy()
    })
    expect(screen.queryByTestId('page-lesson-remake')).toBeNull()
    expect(screen.getByRole('button', { name: 'Back to Course' })).toBeTruthy()
  })

  it('B12: Add and start opens the first lesson directly after importing a course', async () => {
    const onNavigate = vi.fn()
    render(
      <AddPage
        searchValue=""
        onSearchChange={() => {}}
        catalogStatus="ready"
        isOffline={false}
        onRetryCatalog={() => {}}
        onNavigate={onNavigate}
        samplesOverride={true}
      />,
    )

    fireEvent.click(screen.getByTestId('add-from-file-trigger'))

    const fileInput = screen.getByTestId('add-file-input') as HTMLInputElement
    const payload = JSON.stringify({
      id: 'imported-orbits',
      kind: 'course',
      name: 'Orbits Lab',
      subject: 'Physics',
      lessons: [
        { id: 'orb-1', name: 'Kepler first law', pages: [{ id: 'p1', kind: 'text', input: { body: 'Planets move on ellipses.' } }] },
        { id: 'orb-2', name: 'Ellipses', pages: [{ id: 'p2', kind: 'text', input: { body: 'An ellipse has two foci.' } }] },
      ],
    })
    const file = new File([payload], 'orbits.json', { type: 'application/json' })
    Object.defineProperty(file, 'text', { value: async () => payload })

    await act(async () => {
      fireEvent.change(fileInput, { target: { files: [file] } })
    })

    const addAndStartBtn = await screen.findByRole('button', { name: /add and start/i })
    fireEvent.click(addAndStartBtn)

    expect(onNavigate).toHaveBeenCalledWith('/course/imported-orbits/lesson/orb-1')
  })

  it('B19: Library search is preserved across course and lesson navigation back to Library', async () => {
    const loc = memoryLocation({ path: '/library' })
    render(
      <SiteApp
        channelOverride="dev"
        routerHook={loc.hook}
        samplesOverride={true}
        preloadLibraryOnIdle={false}
      />,
    )

    const deskBar = screen.getByTestId('desktop-bar')
    const searchInput = deskBar.querySelector('input[type="search"]') as HTMLInputElement
    fireEvent.change(searchInput, { target: { value: 'Circuits' } })
    expect(searchInput.value).toBe('Circuits')

    // Open course
    fireEvent.click(screen.getByText('Circuits That Decide'))
    await waitFor(() => {
      expect(screen.getByTestId('page-course')).toBeTruthy()
    })

    // Open lesson
    fireEvent.click(screen.getByTestId('course-primary-action'))
    await waitFor(() => {
      expect(screen.getByTestId('page-lesson-remake')).toBeTruthy()
    })

    // Return to course, then to Library
    act(() => {
      loc.navigate('/course/sample-boolean-circuits')
    })
    await waitFor(() => {
      expect(screen.getByTestId('page-course')).toBeTruthy()
    })

    act(() => {
      loc.navigate('/library')
    })
    await waitFor(() => {
      expect(screen.getByTestId('page-library')).toBeTruthy()
    })

    const restoredInput = screen
      .getByTestId('desktop-bar')
      .querySelector('input[type="search"]') as HTMLInputElement
    expect(restoredInput.value).toBe('Circuits')
  })

  it('B26: fullscreen lesson view exposes a main landmark', async () => {
    const loc = memoryLocation({ path: '/course/sample-boolean-circuits/lesson/when-is-a-wire-on' })
    render(
      <SiteApp
        channelOverride="dev"
        routerHook={loc.hook}
        samplesOverride={true}
        preloadLibraryOnIdle={false}
      />,
    )

    await waitFor(() => {
      expect(screen.getByTestId('page-lesson-remake')).toBeTruthy()
    })
    expect(screen.getByRole('main')).toBeTruthy()
  })

  it('B28: deep link with a hash query does not log a spurious navigation.not_found warning', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    window.location.hash = '#/welcome?from=settings'

    render(<SiteApp channelOverride="dev" samplesOverride={true} preloadLibraryOnIdle={false} />)

    await waitFor(() => {
      // v3: #/welcome is the full-screen onboarding (EXPERIENCE.md section 4).
      expect(screen.getByTestId('onboarding')).toBeTruthy()
    })

    const notFoundLogs = getLogEntries().filter(entry => entry.event === 'navigation.not_found')
    expect(notFoundLogs).toEqual([])
  })

  it('B30: visiting an unknown course URL does not record it in Recent searches', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const loc = memoryLocation({ path: '/course/missing-bh1' })
    render(
      <SiteApp
        channelOverride="dev"
        routerHook={loc.hook}
        samplesOverride={true}
        preloadLibraryOnIdle={false}
      />,
    )

    await waitFor(() => {
      expect(screen.getByTestId('page-not-here')).toBeTruthy()
    })

    expect(readRecentSearches()).toEqual([])
  })

  it('B31: a subject chosen on the Library is kept for the visit, across other pages and a reload', () => {
    const loc = memoryLocation({ path: '/library', searchPath: 'subject=Science', record: true })
    const app = () => (
      <SiteApp channelOverride="dev" routerHook={loc.hook} samplesOverride={true} preloadLibraryOnIdle={false} />
    )
    const first = render(app())
    const filterOn = () => screen.getByTestId('library-filter').getAttribute('aria-label')

    expect(filterOn()).toBe('Filter: Science')
    const narrowed = screen.getAllByTestId('library-course-card').length
    expect(narrowed).toBeGreaterThan(0)

    act(() => loc.navigate('/course/sample-boolean-circuits'))
    expect(screen.getByTestId('page-course')).toBeTruthy()
    act(() => loc.navigate('/library'))
    expect(filterOn()).toBe('Filter: Science')
    expect(screen.getAllByTestId('library-course-card').length).toBe(narrowed)

    // A reload in the same tab keeps it too.
    first.unmount()
    render(app())
    expect(filterOn()).toBe('Filter: Science')
    expect(screen.getAllByTestId('library-course-card').length).toBe(narrowed)
  })

  it('B32: #/add deep link opens Courses with Add, Courses marked in the section list, and the way back to Your Courses', async () => {
    expect(DEFAULT_SETTINGS_ORIGIN.phoneTab).toBe('profile')

    const loc = memoryLocation({ path: '/add' })
    render(
      <SiteApp
        channelOverride="dev"
        routerHook={loc.hook}
        samplesOverride={true}
        preloadLibraryOnIdle={false}
      />,
    )

    await waitFor(() => {
      expect(screen.getByTestId('page-add')).toBeTruthy()
    })

    const phoneTop = screen.getByTestId('phone-top-bar')
    expect(within(phoneTop).getByRole('button', { name: 'Back to Your Courses', hidden: true })).toBeTruthy()

    // Add opens inside Settings' Courses: the page's own section list marks Courses, and the phone
    // keeps its tab bar (the settings dock was removed when Settings became one page).
    const sections = within(screen.getByTestId('settings-sections'))
    expect(sections.getByRole('button', { name: 'Courses', hidden: true }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByTestId('settings-add-course-panel').contains(screen.getByTestId('page-add'))).toBe(true)
    const dock = screen.getByTestId('phone-bottom-bar')
    expect(within(dock).queryByTestId('phone-settings-dock')).toBeNull()
    expect(dock.querySelector('[data-nav-tab="home"]')).toBeTruthy()
  })

  it('B37: Home errorPreview=1 recovers and shows Home after clicking Try again', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    window.history.replaceState(null, '', '/?errorPreview=1')
    const loc = memoryLocation({ path: '/' })

    render(
      <SiteApp
        channelOverride="dev"
        routerHook={loc.hook}
        samplesOverride={true}
        preloadLibraryOnIdle={false}
      />,
    )

    expect(screen.getByTestId('page-error-state')).toBeTruthy()
    expect(screen.getByText("Home didn't load")).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /try again/i }))

    await waitFor(() => {
      expect(screen.queryByTestId('page-error-state')).toBeNull()
      expect(screen.getByTestId('page-home')).toBeTruthy()
    })
  })
})
