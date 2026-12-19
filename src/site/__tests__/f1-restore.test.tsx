import { realCourses } from '../courses/realCourses'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import { ErrorScreen } from '../components/ErrorScreen'
import { SyntaxMark } from '../components/SyntaxMark'
import { getSampleCourses, getSampleLibraryCourses, getSiteCourses } from '../courses'
import { AgentationHost, shouldLoadAgentation } from '../core/dev/AgentationHost'
import { CourseCard } from '../ui/card'
import { LibraryStrip } from '../library/LibraryStrip'
import { getVisibleStripStates } from '../library/libraryModel'
import { siteCourseToLibraryCourse } from '../library/libraryData'
import { clearLogEntries, getLogEntries, setLogChannel, setLogSender, type LogEntry } from '../core/log'
import { SiteApp } from './site-app-warm'
import { SiteRootErrorBoundary } from '../SiteRootErrorBoundary'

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
  window.scrollTo = vi.fn()
})

afterEach(() => {
  cleanup()
  clearLogEntries()
  setLogSender(null)
  setLogChannel(null)
  vi.restoreAllMocks()
})

describe('F1 item 4: Syntax mark matches old site text and channel word', () => {
  it('renders Syntax with no semicolon and exact channel word on Dev, Beta, and Stable', () => {
    const { rerender } = render(<SyntaxMark channel="stable" onNavigate={vi.fn()} />)
    expect(screen.getByTestId('syntax-mark').textContent).toBe('Syntax')
    expect(screen.queryByTestId('channel-badge')).toBeNull()
    expect(screen.queryByText(';')).toBeNull()

    rerender(<SyntaxMark channel="dev" onNavigate={vi.fn()} />)
    expect(screen.getByTestId('syntax-mark').textContent).toBe('SyntaxDev')
    expect(screen.getByTestId('channel-badge').textContent).toBe('Dev')
    expect(screen.getByTestId('channel-badge').className).toContain('sx-mark-rainbow')
    expect(screen.queryByText(';')).toBeNull()

    rerender(<SyntaxMark channel="beta" onNavigate={vi.fn()} />)
    expect(screen.getByTestId('syntax-mark').textContent).toBe('SyntaxBeta')
    expect(screen.getByTestId('channel-badge').textContent).toBe('Beta')
    expect(screen.getByTestId('channel-badge').className).toContain('sx-mark-rainbow')
    expect(screen.queryByText(';')).toBeNull()
  })
})

describe('F1 item 6: The demo Library and phone strip arrows', () => {
  it('fills every Library state from the real course files, and leaves one to find in Add', () => {
    const all = getSampleCourses()
    expect(all.map(course => course.id).sort()).toEqual([...realCourses().keys()].sort())

    const libCourses = getSampleLibraryCourses().map(siteCourseToLibraryCourse)
    expect(libCourses.length).toBeGreaterThanOrEqual(5)
    expect(libCourses.length).toBeLessThan(all.length)

    const states = getVisibleStripStates(libCourses)
    expect(states).toEqual(['all', 'in-progress', 'not-started', 'finished'])

    const subjects = new Set(all.map(c => c.subject))
    expect([...subjects].sort()).toEqual(['Computing', 'Data', 'Math', 'Science'])

    const snapshot = getSiteCourses({ samples: true })
    expect(snapshot.allKnown.length).toBe(all.length)
  })

  it('keeps three long names whole on a course card', () => {
    const longNames = [
      'Vector Fields, Flux, and Twisted Surfaces in Three Dimensions',
      'Distributed Consensus, Clocks, and Fault Tolerant State Machines',
      'Spring Physics and Responsive Motion for Everyday Interfaces',
    ]
    expect(longNames.every(name => name.length >= 42)).toBe(true)

    longNames.forEach((name, index) => {
      render(
        <CourseCard
          course={{
            id: `long-${index}`,
            name,
            completedLessons: 1,
            totalLessons: 6,
            hasOpenedLesson: true,
            hue: 'indigo',
            art: 'slope',
          }}
          meta="1 of 6 lessons"
          testId={`long-card-${index}`}
        />,
      )
      const title = screen.getByTestId(`long-card-${index}`).querySelector('.sx-card-title')
      expect(title?.textContent).toBe(name)
      expect(title?.className).toContain('sx-card-title')
      cleanup()
    })
  })

  it('shows the Library strip scroll arrow when states overflow at phone width (390px)', () => {
    mockMatchMedia({ phone: true })
    const libCourses = getSampleLibraryCourses().map(siteCourseToLibraryCourse)
    const states = getVisibleStripStates(libCourses)

    render(<LibraryStrip states={states} activeState="all" onSelect={vi.fn()} />)

    const scroller = screen.getByTestId('library-strip-scroll')
    Object.defineProperty(scroller, 'clientWidth', { configurable: true, value: 352 })
    Object.defineProperty(scroller, 'scrollWidth', { configurable: true, value: 412 })
    Object.defineProperty(scroller, 'scrollLeft', { configurable: true, writable: true, value: 0 })

    fireEvent.scroll(scroller)

    expect(screen.getByTestId('library-strip-next').getAttribute('data-visible')).toBe('true')
    expect(screen.getByTestId('library-strip-prev').getAttribute('data-visible')).toBe('false')
  })
})

describe('F1 item 7: Agentation loads only on Dev, Beta, and local dev', () => {
  it('does not load Agentation on Stable', () => {
    expect(shouldLoadAgentation('stable')).toBe(false)
    expect(shouldLoadAgentation('dev')).toBe(true)
    expect(shouldLoadAgentation('beta')).toBe(true)
    expect(shouldLoadAgentation('local')).toBe(true)

    const { container } = render(<AgentationHost channel="stable" />)
    expect(container.firstChild).toBeNull()
    expect(screen.queryByTestId('agentation-host')).toBeNull()
  })

  it('mounts the Agentation host on Dev and Beta', () => {
    const { rerender } = render(<AgentationHost channel="dev" />)
    expect(screen.getByTestId('agentation-host').getAttribute('data-channel')).toBe('dev')

    rerender(<AgentationHost channel="beta" />)
    expect(screen.getByTestId('agentation-host').getAttribute('data-channel')).toBe('beta')
  })
})

describe('F1 item 8: Error screen diagnostics on Dev/Beta vs plain message on Stable', () => {
  it('hides stack trace and Copy Error on Stable', () => {
    const boom = new Error('Simulated crash on stable')
    render(
      <ErrorScreen
        heading="This screen didn't load"
        copy="Try loading this screen again."
        error={boom}
        channel="stable"
        primaryLabel="Try Again"
        onPrimary={vi.fn()}
      />,
    )

    expect(screen.getByText("This screen didn't load")).toBeTruthy()
    expect(screen.queryByTestId('error-stack-trace')).toBeNull()
    expect(screen.queryByTestId('copy-error-button')).toBeNull()
  })

  it('shows stack trace and Copy Error on Dev and copies message, trace, route, channel, and build', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(window, 'isSecureContext', { configurable: true, value: true })
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })

    const boom = new Error('Simulated crash on dev')
    render(
      <ErrorScreen
        heading="This screen didn't load"
        copy="Try loading this screen again."
        error={boom}
        channel="dev"
        primaryLabel="Try Again"
        onPrimary={vi.fn()}
      />,
    )

    const traceBlock = screen.getByTestId('error-stack-trace')
    expect(traceBlock.textContent).toContain('Simulated crash on dev')

    const copyBtn = screen.getByTestId('copy-error-button')
    expect(copyBtn.textContent).toContain('Copy Error')
    fireEvent.click(copyBtn)

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(1)
    })

    const copied = String(writeText.mock.calls[0]?.[0] ?? '')
    expect(copied).toContain('Message: Simulated crash on dev')
    expect(copied).toContain('Trace:')
    expect(copied).toContain('Route:')
    expect(copied).toContain('Channel: dev')
    expect(copied).toContain('Build:')
  })

  it('renders SiteRootErrorBoundary without trace on Stable and with Copy Error on Beta', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    function Thrower(): never {
      throw new Error('Root render error')
    }

    render(
      <SiteRootErrorBoundary channel="stable">
        <Thrower />
      </SiteRootErrorBoundary>,
    )
    expect(screen.getByTestId('app-error-state')).toBeTruthy()
    expect(screen.queryByTestId('error-stack-trace')).toBeNull()
    expect(screen.queryByTestId('copy-error-button')).toBeNull()

    cleanup()
    render(
      <SiteRootErrorBoundary channel="beta">
        <Thrower />
      </SiteRootErrorBoundary>,
    )
    expect(screen.getByTestId('app-error-state')).toBeTruthy()
    expect(screen.getByTestId('error-stack-trace')).toBeTruthy()
    expect(screen.getByTestId('copy-error-button').textContent).toContain('Copy Error')
  })
})

describe('F1 item 9: Course press logs one structured entry through the logging module', () => {
  it('logs a structured course.opened entry when a course card is pressed', () => {
    const received: LogEntry[] = []
    setLogSender(entry => received.push(entry))

    const loc = memoryLocation({ path: '/library', record: true })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} samplesOverride={true} />)

    const firstCard = screen.getAllByTestId('library-course-card')[0]!
    const courseId = firstCard.getAttribute('data-course-id')
    fireEvent.click(firstCard)

    const coursePressLogs = received.filter(
      e => e.area === 'course' && e.event === 'course.opened',
    )
    expect(coursePressLogs).toHaveLength(1)
    expect(coursePressLogs[0]?.data?.courseId).toBe(courseId)
    expect(coursePressLogs[0]?.data?.source).toBe('library')

    const buffered = getLogEntries().filter(
      e => e.area === 'course' && e.event === 'course.opened',
    )
    expect(buffered).toHaveLength(1)
  })
})

describe('F1 items 1, 2, 5, and 10: Welcome tab, pixel Sema, progress bar, and remake page', () => {
  it('greets with pixel Sema beside the words on the Board, with the lesson steps and the ring of Your Progress', () => {
    const loc = memoryLocation({ path: '/', record: true })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} samplesOverride={true} />)

    const greeting = screen.getByTestId('home-greeting')
    expect(greeting.tagName).toBe('H1')
    const welcome = greeting.closest('.sx-home-welcome')!
    expect(welcome.querySelector('[data-sema-renderer="pixel"]')).toBeTruthy()
    expect(welcome.querySelectorAll('canvas').length).toBe(3)
    expect(screen.getAllByTestId('home-lesson-steps').length).toBeGreaterThan(0)
    // The Board is back (owner, 2026-12-19): Your Progress shows its ring on Home.
    expect(screen.getByTestId('home-progress')).toBeTruthy()
  })
})
