import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SiteWithCourses } from './testCourses'
import {
  installSiteExtension,
  setSiteExtensionEnabled,
} from '../courses'
import { lazyPage } from '../lazyPage'
import { clearLogEntries, getLogEntries } from '../core/log'
import { registerOfflineShell } from '../core/offline/registerSw'
import { generateServiceWorkerSource, SW_CACHE_PREFIX } from '../core/offline/swGenerator'
import { AddPage } from '../settings/AddPage'

describe('BF1 bug batch: routes, offline, and data', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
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

  it('B11: unknown course and lesson URLs show the not-found screen inside the site frame', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})

    const locCourse = memoryLocation({ path: '/course/missing-bh1' })
    render(
      <SiteWithCourses
        channelOverride="dev"
        routerHook={locCourse.hook}
        preloadLibraryOnIdle={false}
      />,
    )

    await waitFor(() => {
      expect(screen.getByTestId('page-not-here')).toBeTruthy()
    })
    expect(screen.queryByTestId('open-course')).toBeNull()
    expect(screen.getByTestId('shell-bar')).toBeTruthy()

    cleanup()

    const locLesson = memoryLocation({ path: '/course/sample-boolean-circuits/lesson/missing-bh1' })
    render(
      <SiteWithCourses
        channelOverride="dev"
        routerHook={locLesson.hook}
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
        catalogStatus="ready"
        isOffline={false}
        onRetryCatalog={() => {}}
        onNavigate={onNavigate}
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

  it('B26: fullscreen lesson view exposes a main landmark', async () => {
    const loc = memoryLocation({ path: '/course/sample-boolean-circuits/lesson/when-is-a-wire-on' })
    render(
      <SiteWithCourses
        channelOverride="dev"
        routerHook={loc.hook}
        preloadLibraryOnIdle={false}
      />,
    )

    await waitFor(() => {
      expect(screen.getByTestId('page-lesson-remake')).toBeTruthy()
    })
    expect(screen.getByRole('main')).toBeTruthy()
  })

  it('B28: a link with a question mark part does not log a spurious navigation.not_found warning', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const loc = memoryLocation({ path: '/welcome', searchPath: 'from=settings' })
    render(<SiteWithCourses channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />)

    await waitFor(() => {
      expect(screen.getByTestId('onboarding')).toBeTruthy()
    })

    const notFoundLogs = getLogEntries().filter(entry => entry.event === 'navigation.not_found')
    expect(notFoundLogs).toEqual([])
  })

  it('B37: Home errorPreview=1 recovers and shows Home after clicking Try again', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    window.history.replaceState(null, '', '/?errorPreview=1')
    const loc = memoryLocation({ path: '/' })

    render(
      <SiteWithCourses
        channelOverride="dev"
        routerHook={loc.hook}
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
