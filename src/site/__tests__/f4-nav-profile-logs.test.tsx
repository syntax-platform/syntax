import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import { ErrorScreen, formatErrorReport } from '../components/ErrorScreen'
import {
  installSiteExtension,
  markCourseLessonFinished,
  markLeftLibrary,
  readCourseProgress,
  setSamplesEnabledForTest,
} from '../courses'
import { LogViewer, shouldShowLogViewer } from '../core/dev/LogViewer'
import { openLogViewer } from '../core/dev/logViewerControl'
import {
  clearLogEntries,
  getLogEntries,
  getLogSessionId,
  logDebug,
  logError,
  logInfo,
  logWarn,
  setLogChannel,
  setLogRoute,
  setLogSender,
} from '../core/log'
import { SiteApp } from './site-app-warm'
import { resetAccountStoreForTest, syncClerkUser } from '../account'

function mockMatchMedia(overrides?: { phone?: boolean; dark?: boolean }) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('max-width: 639px')
        ? Boolean(overrides?.phone)
        : query.includes('prefers-color-scheme: dark')
          ? Boolean(overrides?.dark)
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
  setLogSender(null)
  setLogChannel(null)
  setLogRoute(null)
  window.scrollTo = vi.fn()
})

afterEach(() => {
  cleanup()
  clearLogEntries()
  setLogSender(null)
  setLogChannel(null)
  setLogRoute(null)
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('F4 item 1: Desktop tab nav sliding pill stays inside the active tab after leaving a course', () => {
  it('uses the measured capsule pill and snaps cleanly onto Library when the course tab unmounts', () => {
    const loc = memoryLocation({ path: '/library', record: true })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} samplesOverride={true} />)

    const deskBar = screen.getByTestId('desktop-bar')
    const nav = within(deskBar).getByRole('navigation', { name: 'Main' })
    const pillBefore = within(nav).getByTestId('active-tab-pill')
    expect(pillBefore.getAttribute('data-place')).toBe('measured')

    // Open a course from Library -> transient course tab mounts
    fireEvent.click(screen.getAllByTestId('library-course-card')[0]!)
    expect(screen.getByTestId('page-course')).toBeTruthy()
    expect(nav.querySelector('[data-nav-tab="course"]')).toBeTruthy()

    // Return to Library via the nav tab: the lesson bubble stays (AGREED.md R10) and the pill moves onto Library
    const libraryTab = nav.querySelector<HTMLElement>('[data-nav-tab="library"]')!
    fireEvent.click(libraryTab)
    expect(screen.getByTestId('page-library')).toBeTruthy()
    expect(nav.querySelector('[data-nav-tab="course"]')).toBeTruthy()
    expect(libraryTab.getAttribute('data-active')).toBe('true')

    const pillAfter = within(nav).getByTestId('active-tab-pill')
    expect(pillAfter.getAttribute('data-place')).toBe('measured')
    expect(pillAfter.style.transform).toBe('translateX(0px)')

    // Its × closes it; the pill stays on Library
    fireEvent.click(within(nav).getByTestId('course-tab-close'))
    expect(screen.getByTestId('page-library')).toBeTruthy()
    expect(libraryTab.getAttribute('data-active')).toBe('true')
  })
})

describe('F4 item 3: Course Back flow returns to where the learner was', () => {
  it('returns straight to Home from a lesson opened via Home lead without showing a second remake page', () => {
    const loc = memoryLocation({ path: '/', record: true })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} samplesOverride={true} />)

    // Click the Home Continue lead -> opens fullscreen lesson remake
    fireEvent.click(screen.getByTestId('home-lead'))
    expect(screen.getByTestId('page-lesson-remake')).toBeTruthy()

    // F2 (map 5): one Close at the left, which returns to Home where the lesson was opened
    const topBack = screen.getByTestId('remake-back-course')
    expect(topBack.getAttribute('aria-label')).toBe('Close')
    expect(topBack.getAttribute('href')).toBe('#/')
    expect(screen.queryByTestId('remake-back-origin')).toBeNull()
  })

  it('preserves Library origin when returning from a course opened in Library', () => {
    const loc = memoryLocation({ path: '/library', record: true })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} samplesOverride={true} />)

    fireEvent.click(screen.getAllByTestId('library-course-card')[0]!)
    expect(screen.getByTestId('page-course')).toBeTruthy()
    // F2: the page no longer repeats "Back to Library"; the frame keeps the Library origin
    expect(screen.queryByTestId('remake-back-library')).toBeNull()
    expect(within(screen.getByTestId('desktop-bar')).getByRole('link', { name: 'Library' })).toBeTruthy()
  })
})

describe('F4 item 4: Rebuilt Profile page with reused ProgressDonut and local stores', () => {
  it('renders hero, summary stats, reused ProgressDonut, ActivityTimeline, installed items, and clears local progress', async () => {
    installSiteExtension({
      id: 'profile-test-course',
      kind: 'course',
      name: 'Linear Algebra',
      subject: 'Math',
      author: 'Syntax',
      quietLine: 'Vectors and transforms.',
      cover: { hue: 'violet', art: 'slope', description: 'Violet grid' },
      lessons: [
        { id: 'la-1', name: 'Vectors' },
        { id: 'la-2', name: 'Matrices' },
      ],
      source: 'device',
      isSample: false,
    })
    markCourseLessonFinished('profile-test-course', 'la-1', 2)

    // The full Profile is the signed-in (and demo) Profile (owner, 2026-12-08).
    syncClerkUser({ uid: 'u-f4', displayName: 'Ada Lovelace', provider: 'clerk' })
    const loc = memoryLocation({ path: '/profile', record: true })
    render(<SiteApp channelOverride="stable" routerHook={loc.hook} samplesOverride={false} />)

    expect(screen.getByTestId('page-profile')).toBeTruthy()
    expect(screen.getByTestId('profile-hero').textContent).not.toContain('Guest learner')
    expect(screen.getByTestId('profile-display-name').textContent).toBe('Ada Lovelace')
    expect(screen.queryByTestId('profile-sign-in')).toBeNull()
    // Overview: the person, Your Progress and This Week. The numbers are on Statistics.
    expect(screen.getByTestId('profile-stats-island')).toBeTruthy()
    expect(screen.getByTestId('progress-donut')).toBeTruthy()
    expect(screen.getByTestId('profile-week').textContent).toContain('+1 lesson in the last 7 days')
    expect(screen.queryByTestId('profile-summary-stats')).toBeNull()
    const tabs = within(screen.getByTestId('profile-tabs'))

    // Statistics: four numbers, the activity, and how far into each course.
    fireEvent.click(tabs.getByRole('button', { name: 'Statistics' }))
    expect(screen.queryByTestId('profile-hero')).toBeNull()
    const figures = screen.getByTestId('profile-summary-stats')
    expect(screen.getByTestId('stat-value-lessonsFinished').textContent).toBe('1')
    expect(figures.textContent).toContain('Lesson Finished')
    expect(figures.textContent).toContain('Day You Learned')
    expect(figures.textContent).toContain('Most Days in a Row')
    expect(screen.getByTestId('profile-by-course').textContent).toContain('Linear Algebra1 of 2 lessons finished')
    expect(screen.getByTestId('profile-activity-island')).toBeTruthy()
    expect(screen.getByTestId('activity-timeline')).toBeTruthy()

    // Account: where it is kept, this device, and each course's saved progress.
    fireEvent.click(screen.getByTestId('profile-open-account'))
    expect(screen.getByTestId('profile-sync-line')).toBeTruthy()
    expect(screen.getByTestId('profile-storage-section')).toBeTruthy()
    act(() => loc.navigate('/profile/statistics'))
    expect(screen.getByTestId('profile-saved-course-profile-test-course').textContent).toContain(
      'Linear Algebra1 of 2 lessons finished',
    )

    // Delete progress asks once, and Cancel leaves the lessons finished.
    expect(readCourseProgress('profile-test-course').completedLessonIds).toEqual(['la-1'])
    fireEvent.click(screen.getByTestId('profile-delete-profile-test-course'))
    expect(screen.getByRole('dialog', { name: 'Delete progress?' })).toBeTruthy()
    expect(screen.getByText('Saved progress for Linear Algebra is deleted for good.')).toBeTruthy()
    fireEvent.click(screen.getByTestId('profile-delete-progress-dialog-cancel'))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Delete progress?' })).toBeNull())
    expect(readCourseProgress('profile-test-course').completedLessonIds).toEqual(['la-1'])
    fireEvent.click(screen.getByTestId('profile-delete-profile-test-course'))
    fireEvent.click(screen.getByTestId('profile-delete-progress-dialog-confirm'))
    expect(readCourseProgress('profile-test-course').completedLessonIds).toEqual([])
    resetAccountStoreForTest()
  })

  it('lists a course that left the Library under Saved on this device and opens it', () => {
    setSamplesEnabledForTest(true)
    markLeftLibrary('sample-boolean-circuits')
    const loc = memoryLocation({ path: '/profile/statistics', record: true })
    render(<SiteApp channelOverride="stable" routerHook={loc.hook} samplesOverride={true} />)

    const row = screen.getByTestId('profile-saved-course-sample-boolean-circuits')
    expect(row.textContent).toContain('Circuits That Decide')
    expect(row.textContent).toContain('Not in your Library yet.')
    expect(row.textContent).toContain('lessons finished')
    fireEvent.click(screen.getByTestId('profile-saved-open-sample-boolean-circuits'))
    expect(screen.getByTestId('page-course')).toBeTruthy()
    expect(screen.getByTestId('course-primary-action').getAttribute('data-lead-word')).toBe('Add and Start')
    setSamplesEnabledForTest(null)
  })

  it('asks once before a backup replaces what is saved on this device', async () => {
    localStorage.setItem('syntax.site.progress.v1', '{"before":{}}')
    localStorage.setItem('keep-me', 'yes')
    syncClerkUser({ uid: 'u-f4', displayName: 'Ada Lovelace', provider: 'clerk' })
    const loc = memoryLocation({ path: '/profile/account', record: true })
    render(<SiteApp channelOverride="stable" routerHook={loc.hook} samplesOverride={false} />)

    const input = document.querySelector('[data-testid="profile-restore-file"]') as HTMLInputElement
    expect(input).toBeTruthy()
    const backup = new File(
      [JSON.stringify({ version: 1, data: { 'syntax.site.progress.v1': '{"after":{}}' } })],
      'syntax-backup.json',
      { type: 'application/json' },
    )
    fireEvent.change(input, { target: { files: [backup] } })

    expect(await screen.findByTestId('profile-restore-dialog')).toBeTruthy()
    expect(screen.getByText('This replaces what is saved on this device.')).toBeTruthy()
    expect(localStorage.getItem('syntax.site.progress.v1')).toBe('{"before":{}}')

    fireEvent.click(screen.getByTestId('profile-restore-dialog-cancel'))
    await waitFor(() => expect(screen.queryByTestId('profile-restore-dialog')).toBeNull())
    expect(localStorage.getItem('syntax.site.progress.v1')).toBe('{"before":{}}')

    fireEvent.change(input, { target: { files: [backup] } })
    expect(await screen.findByTestId('profile-restore-dialog')).toBeTruthy()
    fireEvent.click(screen.getByTestId('profile-restore-dialog-confirm'))
    expect(localStorage.getItem('syntax.site.progress.v1')).toBe('{"after":{}}')
    expect(localStorage.getItem('keep-me')).toBe('yes')

    const bad = new File(['{"version":2,"data":{}}'], 'notes.json', { type: 'application/json' })
    fireEvent.change(input, { target: { files: [bad] } })
    expect(await screen.findByText("This file isn't a Syntax backup. Choose another file.")).toBeTruthy()
    expect(localStorage.getItem('syntax.site.progress.v1')).toBe('{"after":{}}')
    resetAccountStoreForTest()
  })
})

describe('F4 item 5: Structured logging, ring buffer, debounced search, ErrorScreen report, and Dev/Beta LogViewer', () => {
  it('emits one canonical structured entry shape with sessionId, route, time, area, event, data, and extension', () => {
    setLogRoute('/settings/extensions')
    const entry = logInfo(
      'extensions',
      'extensions.turned_on',
      'Curves turned on.',
      { kind: 'course' },
      { id: 'curves-101', version: '1.2.0' },
    )

    expect(entry.time).toMatch(/^\d{4}-\d{2}-\d{2}T/)
    expect(entry.level).toBe('info')
    expect(entry.area).toBe('extensions')
    expect(entry.event).toBe('extensions.turned_on')
    expect(entry.message).toBe('Curves turned on.')
    expect(entry.route).toBe('/settings/extensions')
    expect(entry.sessionId).toBe(getLogSessionId())
    expect(entry.data).toEqual({ kind: 'course' })
    expect(entry.extension).toEqual({ id: 'curves-101', version: '1.2.0' })
    expect('scope' in entry).toBe(false)
    expect('details' in entry).toBe(false)
  })

  it('caps the ring buffer at 250 entries and includes recent logs in ErrorScreen Copy Error', async () => {
    for (let i = 0; i < 275; i += 1) {
      logDebug('test', 'test.tick', `Tick ${i}`)
    }
    const entries = getLogEntries()
    expect(entries).toHaveLength(250)
    expect(entries[0]?.message).toBe('Tick 25')
    expect(entries[entries.length - 1]?.message).toBe('Tick 274')

    const report = formatErrorReport({
      error: new Error('Boom'),
      route: '#/library',
      channel: 'dev',
      build: 'test',
    })
    expect(report).toContain(`Session: ${getLogSessionId()}`)
    expect(report).toContain('Recent logs (30):')
    expect(report).toContain('Tick 274')

    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(window, 'isSecureContext', { configurable: true, value: true })
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })

    render(
      <ErrorScreen
        heading="Broken"
        error={new Error('Boom')}
        channel="dev"
        primaryLabel="Retry"
        onPrimary={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByTestId('copy-error-button'))
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1))
    expect(String(writeText.mock.calls[0]?.[0])).toContain('Recent logs (30):')
  })

  it('debounces search query logs so typing does not log in a hot loop', () => {
    vi.useFakeTimers()
    const loc = memoryLocation({ path: '/', record: true })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} samplesOverride={true} />)
    clearLogEntries()

    const deskBar = screen.getByTestId('desktop-bar')
    const input = within(deskBar).getByRole('combobox')
    fireEvent.change(input, { target: { value: 'cu' } })
    fireEvent.change(input, { target: { value: 'cur' } })
    fireEvent.change(input, { target: { value: 'curv' } })
    fireEvent.change(input, { target: { value: 'curve' } })
    fireEvent.change(input, { target: { value: 'curves' } })

    expect(getLogEntries().filter(e => e.event === 'search.query_submitted')).toHaveLength(0)

    vi.advanceTimersByTime(400)
    const searchLogs = getLogEntries().filter(e => e.event === 'search.query_submitted')
    expect(searchLogs).toHaveLength(1)
    expect(searchLogs[0]?.data?.query).toBe('curves')
  })

  it('mounts LogViewer only on Dev/Beta/local and supports filtering by level and area and copying', async () => {
    expect(shouldShowLogViewer('stable')).toBe(false)
    expect(shouldShowLogViewer('dev')).toBe(true)
    expect(shouldShowLogViewer('beta')).toBe(true)
    expect(shouldShowLogViewer('local')).toBe(true)

    const { container, rerender } = render(<LogViewer channel="stable" />)
    expect(container.firstChild).toBeNull()

    logInfo('navigation', 'navigation.route_changed', 'Went to Library.')
    logWarn('network', 'network.offline', 'Connection lost.')
    logError('course', 'course.lesson_open_failed', 'Lesson failed.')

    rerender(<LogViewer channel="dev" />)
    // Nothing floats over the page: the drawer opens from the Menu's Logs row.
    expect(screen.queryByTestId('log-viewer-toggle')).toBeNull()
    act(() => openLogViewer())
    const panel = screen.getByTestId('log-viewer-panel')
    expect(within(panel).getAllByTestId('log-viewer-row')).toHaveLength(3)

    // Filter by level = error
    fireEvent.click(panel.querySelector('[data-level-filter="error"]')!)
    expect(within(panel).getAllByTestId('log-viewer-row')).toHaveLength(1)
    expect(within(panel).getByTestId('log-viewer-row').textContent).toContain('course.lesson_open_failed')

    // Reset level to all, filter by area = network
    fireEvent.click(panel.querySelector('[data-level-filter="all"]')!)
    fireEvent.change(screen.getByTestId('log-viewer-area-select'), { target: { value: 'network' } })
    expect(within(panel).getAllByTestId('log-viewer-row')).toHaveLength(1)
    expect(within(panel).getByTestId('log-viewer-row').textContent).toContain('network.offline')

    // Copy filtered logs
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(window, 'isSecureContext', { configurable: true, value: true })
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })
    fireEvent.click(screen.getByTestId('log-viewer-copy'))
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1))
    expect(String(writeText.mock.calls[0]?.[0])).toContain('network.offline')
  })
})
