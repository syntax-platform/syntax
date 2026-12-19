import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import {
  LESSON_ACTIVITY_STORAGE_KEY,
  countRecordsByLocalDay,
  deleteCourseLessonActivity,
  readLocalLessonActivityRecords,
  recordLessonFinish,
} from '../courses'
import { SiteApp } from './site-app-warm'
import { SiteToaster } from '../notice/SiteToaster'
import { HomePage, type HomeStateFixture } from '../home/HomePage'
import type { HomeCourseItem } from '../home/homeData'
import {
  FIXED_PREVIEW_TODAY,
  SAMPLE_COURSES_THREE_IN_PROGRESS,
  SAMPLE_TRY_NEXT_COURSES,
} from '../home/homeFixtures'
import { add, defineMod, registerMod, resetPartsRegistry } from '../slots/registry'
import { turnSchoolOn } from './schoolOn'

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

function makeCourse(overrides: Partial<HomeCourseItem> & { id: string; name: string }): HomeCourseItem {
  return {
    hue: 'blue',
    art: 'slope',
    completedLessons: 2,
    totalLessons: 8,
    hasOpenedLesson: true,
    nextLessonId: 'lesson-3',
    nextLessonTitle: 'Next Lesson',
    nextLessonNumber: 3,
    lastOpenedAt: 1000,
    installedAt: 500,
    inLibrary: true,
    needsConnection: false,
    ...overrides,
  }
}

beforeEach(() => {
  mockMatchMedia()
  localStorage.clear()
  window.scrollTo = vi.fn()
  resetPartsRegistry()
})

afterEach(() => {
  cleanup()
  resetPartsRegistry()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('Home lead and course navigation', () => {
  it('opens the exact next lesson when the lead is pressed and the course page when a card is pressed', () => {
    const onNavigate = vi.fn()
    const fixture: HomeStateFixture = {
      firstName: 'Ada',
      signedIn: true,
      courses: [
        ...SAMPLE_COURSES_THREE_IN_PROGRESS.slice(0, 1),
        { ...SAMPLE_COURSES_THREE_IN_PROGRESS[1]!, completedLessons: 0, hasOpenedLesson: false },
      ],
      todayKey: FIXED_PREVIEW_TODAY,
    }

    render(
      <HomePage
        firstName="Ada"
        signedIn={true}
        onNavigate={onNavigate}
        fixture={fixture}
      />,
    )

    const lead = screen.getByTestId('home-lead')
    expect(lead.getAttribute('aria-label')).toBe(
      'Continue Is One Wire Enough?. Circuits That Decide, lesson 3 of 4.',
    )
    fireEvent.click(lead)
    expect(onNavigate).toHaveBeenCalledWith('/course/sample-boolean-circuits/lesson/is-one-enough')

    // The course picker at the top right puts another course on Home.
    fireEvent.click(screen.getByTestId('home-course-switch'))
    fireEvent.click(screen.getByTestId('home-course-sample-patterns-in-sound'))
    expect(screen.getByTestId('home-lead-meta').textContent).toBe('Patterns in Sound')
  })

  it('opens the real lesson route inside SiteApp when pressing the lead', () => {
    const { hook } = memoryLocation({ path: '/' })
    render(
      <SiteApp
        channelOverride="dev"
        routerHook={hook}
        homeFixture={{
          firstName: 'Ada',
          signedIn: true,
          courses: SAMPLE_COURSES_THREE_IN_PROGRESS,
          tryNext: SAMPLE_TRY_NEXT_COURSES,
          todayKey: FIXED_PREVIEW_TODAY,
        }}
      />,
    )

    fireEvent.click(screen.getByTestId('home-lead'))
    expect(screen.getByTestId('site-frame-fullscreen')).toBeTruthy()
    expect(screen.getByTestId('page-lesson-remake')).toBeTruthy()
  })
})

describe('Home Section 7 states render exact required words', () => {
  it('renders first lesson started today signed out with its quiet line', () => {
    turnSchoolOn()
    render(
      <HomePage
        firstName={null}
        signedIn={false}
        onNavigate={vi.fn()}
        fixture={{
          firstName: null,
          signedIn: false,
          firstLessonStartedToday: true,
          courses: [
            makeCourse({
              id: 'sample-boolean-circuits',
              name: 'Circuits That Decide',
              completedLessons: 0,
              totalLessons: 8,
              hasOpenedLesson: true,
              nextLessonId: 'when-is-a-wire-on',
              nextLessonTitle: 'Distance over time',
              nextLessonNumber: 1,
            }),
          ],
          tryNext: SAMPLE_TRY_NEXT_COURSES,
          todayKey: FIXED_PREVIEW_TODAY,
        }}
      />,
    )

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Welcome Back')
    expect(screen.getByText('Your progress is saved on this device.')).toBeTruthy()
    expect(screen.getByTestId('home-lead-title').textContent).toBe('Distance over time')
    expect(screen.getByTestId('home-lead-meta').textContent).toBe('Circuits That Decide')
    expect(screen.getByTestId('home-lead-pos').textContent).toMatch(/^Lesson \d+ of \d+$/)
    expect(screen.getByTestId('home-lead-verb').textContent).toBe('Continue')
    expect(screen.queryByTestId('home-also-in-progress')).toBeNull()
    // On your own, School is mentioned once as the recommended way, and Not Now hides it for good.
    expect(screen.getByTestId('home-school-invite').textContent).toContain('Recommended')
    fireEvent.click(screen.getByTestId('home-school-invite-hide'))
    expect(screen.queryByTestId('home-school-invite')).toBeNull()
    expect(localStorage.getItem('syntax.home.school-invite-hidden.v1')).toBe('1')
  })

  it('renders signed in on a fresh device with Start and does not repeat the lead in Not started', () => {
    const courses = [
      makeCourse({
        id: 'sample-boolean-circuits',
        name: 'Circuits That Decide',
        completedLessons: 0,
        totalLessons: 8,
        hasOpenedLesson: false,
        nextLessonId: 'when-is-a-wire-on',
        nextLessonTitle: 'Distance over time',
        nextLessonNumber: 1,
        installedAt: 2000,
      }),
      makeCourse({
        id: 'sample-patterns-in-sound',
        name: 'Patterns in Sound',
        completedLessons: 0,
        totalLessons: 6,
        hasOpenedLesson: false,
        nextLessonId: 'ps-1',
        nextLessonTitle: 'Vibrations and pitch',
        nextLessonNumber: 1,
        installedAt: 1000,
      }),
    ]

    render(
      <HomePage
        firstName="Ada"
        signedIn={true}
        onNavigate={vi.fn()}
        fixture={{
          firstName: 'Ada',
          signedIn: true,
          noLessonsStartedOnDevice: true,
          courses,
          tryNext: SAMPLE_TRY_NEXT_COURSES,
          todayKey: FIXED_PREVIEW_TODAY,
        }}
      />,
    )

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Welcome Back, Ada')
    expect(
      screen.getByText('Progress is kept on each device, so this one starts fresh.'),
    ).toBeTruthy()
    expect(screen.getByTestId('home-lead-verb').textContent).toBe('Start')
    expect(screen.getByTestId('home-lead').querySelector('.sx-home-lead-object, [data-testid="lead-cover"]')).toBeTruthy()
    expect(screen.getByTestId('home-next-up')).toBeTruthy()
  })

  it('keeps each shelf to one row of 6, yours before ones to add, each heading a way to the Library', () => {
    const inProgress = Array.from({ length: 8 }, (_, idx) =>
      makeCourse({
        id: `ip-${idx}`,
        name: `In Progress ${idx + 1}`,
        completedLessons: 1,
        totalLessons: 5,
        hasOpenedLesson: true,
        lastOpenedAt: 10000 - idx * 10,
      }),
    )
    const notStarted = Array.from({ length: 7 }, (_, idx) =>
      makeCourse({
        id: `ns-${idx}`,
        name: `Waiting ${idx + 1}`,
        completedLessons: 0,
        totalLessons: 5,
        hasOpenedLesson: false,
        installedAt: 5000 - idx * 10,
      }),
    )

    render(
      <HomePage
        firstName="Ada"
        signedIn={true}
        onNavigate={vi.fn()}
        fixture={{
          firstName: 'Ada',
          signedIn: true,
          courses: [...inProgress, ...notStarted],
          tryNext: SAMPLE_TRY_NEXT_COURSES,
          todayKey: FIXED_PREVIEW_TODAY,
        }}
      />,
    )

    // Home shows no shelves; every course you have is one press away in the course picker.
    expect(screen.queryByTestId('home-yours')).toBeNull()
    fireEvent.click(screen.getByTestId('home-course-switch'))
    expect(screen.getAllByRole('menuitemradio')).toHaveLength(inProgress.length + notStarted.length)
    expect(screen.getByTestId('home-course-find-more')).toBeTruthy()
    expect(screen.queryByTestId('home-add-course')).toBeNull()
  })

  it('renders every course finished with a way to add another and lessons to try', () => {
    render(
      <HomePage
        firstName="Ada"
        signedIn={true}
        onNavigate={vi.fn()}
        fixture={{
          firstName: 'Ada',
          signedIn: true,
          courses: [makeCourse({ id: 'done-1', name: 'Done', completedLessons: 8, totalLessons: 8 })],
          tryNext: SAMPLE_TRY_NEXT_COURSES,
          todayKey: FIXED_PREVIEW_TODAY,
        }}
      />,
    )

    expect(screen.getByText("You've Finished Every Lesson You Have")).toBeTruthy()
    expect(screen.getByText('Revisit any finished lesson anytime, or add a new one.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Add a Lesson' })).toBeTruthy()
    expect(screen.queryByTestId('home-lead')).toBeNull()
    expect(screen.getByTestId('home-course-switch')).toBeTruthy()
  })

  it('renders empty Library state', () => {
    turnSchoolOn()
    render(
      <HomePage
        firstName="Ada"
        signedIn={true}
        onNavigate={vi.fn()}
        fixture={{
          firstName: 'Ada',
          signedIn: true,
          courses: [],
          tryNext: SAMPLE_TRY_NEXT_COURSES,
          todayKey: FIXED_PREVIEW_TODAY,
        }}
      />,
    )

    // A new account with nothing: one choice with two ways in, the one for this mode first and raised.
    // No Next Up and no shelf beside it.
    expect(screen.queryByTestId('home-lead')).toBeNull()
    const ways = within(screen.getByTestId('home-first-step')).getAllByRole('button')
    expect(ways.map(way => way.getAttribute('data-testid'))).toEqual(['home-first-step-add', 'home-first-step-join'])
    expect(ways[0]!.textContent).toContain('Pick Some Lessons')
    expect(ways[1]!.textContent).toContain('Join Your School')
    expect(ways.map(way => way.classList.contains('sx-key-choice'))).toEqual([true, false])
    expect(screen.getByTestId('home-greeting').textContent).toBe('Welcome, Ada')
    expect(screen.queryByTestId('home-try-next')).toBeNull()
  })

  it('renders loading shapes with spoken status and transitions to failure after 8 seconds', () => {
    vi.useFakeTimers()
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

    render(
      <HomePage
        firstName="Ada"
        signedIn={true}
        onNavigate={vi.fn()}
        fixture={{
          firstName: 'Ada',
          signedIn: true,
          loading: true,
          loadingTimeoutMs: 8000,
          todayKey: FIXED_PREVIEW_TODAY,
        }}
      />,
    )

    expect(screen.getByTestId('home-loading')).toBeTruthy()
    expect(screen.getByRole('status', { name: 'Loading your next lesson' })).toBeTruthy()
    expect(screen.queryByTestId('home-days')).toBeNull()

    act(() => {
      vi.advanceTimersByTime(8050)
    })

    expect(screen.getByText("Your Lessons Didn't Load")).toBeTruthy()
    expect(
      screen.getByText('Nothing is lost. They are still saved on this device.'),
    ).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Try Again' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Open Your Library' })).toBeTruthy()
    expect(warnSpy).toHaveBeenCalled()

    // Try Again really tries again.
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }))
    expect(screen.getByTestId('home-loading')).toBeTruthy()
  })

  it('renders lead course load error while keeping the shelves, and Enter tries again', () => {
    render(
      <HomePage
        firstName="Ada"
        signedIn={true}
        onNavigate={vi.fn()}
        fixture={{
          firstName: 'Ada',
          signedIn: true,
          courses: [
            makeCourse({
              id: 'broken-lead',
              name: 'Broken Course',
              loadFailed: true,
              lastOpenedAt: 5000,
            }),
            makeCourse({
              id: 'healthy-second',
              name: 'Patterns in Sound',
              completedLessons: 0,
              hasOpenedLesson: false,
              lastOpenedAt: 2000,
            }),
          ],
          tryNext: [],
          todayKey: FIXED_PREVIEW_TODAY,
        }}
      />,
    )

    expect(screen.getByText("This Lesson Didn't Load")).toBeTruthy()
    expect(screen.getByText('Your progress in it is safe.')).toBeTruthy()
    expect(screen.getByTestId('home-lead-verb').textContent).toBe('Try Again')
    expect(within(screen.getByTestId('home-lead')).getByTestId('plain-letter-cover').textContent).toBe('B')
    const lead = screen.getByRole('button', { name: /^Try again/ })
    expect(lead.getAttribute('tabindex')).toBe('0')
    fireEvent.keyDown(lead, { key: 'Enter' })
    expect(screen.queryByText("This Lesson Didn't Load")).toBeNull()
  })

  it('shows a notice when opening a lesson fails', async () => {
    vi.useFakeTimers()
    const onNavigate = vi.fn()
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    render(
      <>
      <SiteToaster />
      <HomePage
        firstName="Ada"
        signedIn={true}
        onNavigate={onNavigate}
        fixture={{
          firstName: 'Ada',
          signedIn: true,
          courses: SAMPLE_COURSES_THREE_IN_PROGRESS,
          tryNext: [],
          openLessonShouldFail: true,
          todayKey: FIXED_PREVIEW_TODAY,
        }}
      />
      </>,
    )

    fireEvent.click(screen.getByTestId('home-lead'))

    await act(async () => {
      vi.advanceTimersByTime(60)
    })
    await act(async () => {
      vi.advanceTimersByTime(20)
    })

    const notice = screen.getByTestId('home-lesson-notice')
    expect(notice.textContent).toContain("Is One Wire Enough? didn't open")
    expect(notice.textContent).toContain('Try Again')
    expect(screen.getByTestId('home-lead-verb').textContent).toBe('Continue')
    expect(onNavigate).not.toHaveBeenCalled()
    expect(errSpy).toHaveBeenCalled()
  })

  it('handles offline partial and offline none states with exact wording', () => {
    const { rerender } = render(
      <HomePage
        firstName="Ada"
        signedIn={true}
        onNavigate={vi.fn()}
        fixture={{
          firstName: 'Ada',
          signedIn: true,
          offline: true,
          courses: [
            makeCourse({
              id: 'cloud-only',
              name: 'Cloud Course',
              needsConnection: true,
              completedLessons: 0,
              hasOpenedLesson: false,
              lastOpenedAt: 5000,
            }),
            makeCourse({
              id: 'local-course',
              name: 'Circuits That Decide',
              needsConnection: false,
              lastOpenedAt: 2000,
              nextLessonTitle: 'Turning points',
              nextLessonNumber: 4,
              totalLessons: 8,
            }),
          ],
          tryNext: SAMPLE_TRY_NEXT_COURSES,
          todayKey: FIXED_PREVIEW_TODAY,
        }}
      />,
    )

    expect(screen.getByTestId('home-lead-title').textContent).toBe('Turning points')

    rerender(
      <HomePage
        firstName="Ada"
        signedIn={true}
        onNavigate={vi.fn()}
        fixture={{
          firstName: 'Ada',
          signedIn: true,
          offline: true,
          courses: [
            makeCourse({
              id: 'cloud-only',
              name: 'Cloud Course',
              needsConnection: true,
              nextLessonTitle: 'Remote Lesson',
            }),
          ],
          tryNext: [],
          todayKey: FIXED_PREVIEW_TODAY,
        }}
      />,
    )

    const disabledLead = screen.getByTestId('home-lead')
    expect(disabledLead.getAttribute('aria-disabled')).toBe('true')
    expect(disabledLead.getAttribute('aria-label')).toBe(
      'Remote Lesson. Cloud Course. Needs a connection.',
    )
    expect(screen.getByTestId('home-lead-meta').textContent).toBe('Needs a connection')
    expect(screen.getByTestId('home-lead-verb').getAttribute('data-unavailable')).toBe('true')
  })

  it('preserves lesson position on very long course names and uses plain letter cover without artwork', () => {
    render(
      <HomePage
        firstName="Alexandria-Bartholomew"
        signedIn={true}
        onNavigate={vi.fn()}
        fixture={{
          firstName: 'Alexandria-Bartholomew',
          signedIn: true,
          courses: [
            makeCourse({
              id: 'long-course',
              name: 'Reading Graphs and Charts in the Modern Quantitative World',
              hue: 'neutral',
              art: 'letter',
              nextLessonTitle:
                'Understanding Multi-Variable Slopes, Intercepts, and Perpendicular Projections',
              nextLessonNumber: 5,
              totalLessons: 16,
            }),
          ],
          tryNext: [],
          todayKey: FIXED_PREVIEW_TODAY,
        }}
      />,
    )

    expect(screen.getByTestId('home-lead-pos').textContent).toBe('Lesson 5 of 16')
    expect(within(screen.getByTestId('home-lead')).getByTestId('plain-letter-cover').textContent).toBe('R')
  })
})

describe('Home shows each thing once', () => {
  it('shows the lead and your other lessons; days, the ring and the calendar live on Profile', () => {
    turnSchoolOn()
    render(
      <HomePage
        firstName="Ada"
        signedIn={true}
        onNavigate={vi.fn()}
        fixture={{
          firstName: 'Ada',
          signedIn: true,
          courses: SAMPLE_COURSES_THREE_IN_PROGRESS,
          tryNext: SAMPLE_TRY_NEXT_COURSES,
          todayKey: FIXED_PREVIEW_TODAY,
        }}
      />,
    )

    // The streak is off Home for now (owner, 2026-12-09).
    expect(screen.queryByTestId('home-days')).toBeNull()
    expect(screen.getByTestId('home-lead').querySelector('[data-testid="home-lesson-steps"]')).toBeTruthy()
    expect(screen.queryByTestId('activity-timeline')).toBeNull()
    expect(screen.queryByTestId('progress-donut')).toBeNull()
    expect(screen.getByTestId('page-home').getAttribute('data-state')).toBe('ready')
    // On your own the side holds only the school card.
    expect(screen.getByTestId('home-school-invite')).toBeTruthy()
  })
})

describe('Reduced motion, Sema accessibility, extension slot isolation, and local activity store', () => {
  it('pauses Sema animation under reduced motion and keeps Sema out of keyboard and screen reader order', () => {
    vi.useFakeTimers()
    mockMatchMedia({ reducedMotion: true })

    render(
      <HomePage
        firstName="Ada"
        signedIn={true}
        onNavigate={vi.fn()}
        fixture={{
          firstName: 'Ada',
          signedIn: true,
          courses: SAMPLE_COURSES_THREE_IN_PROGRESS,
          tryNext: SAMPLE_TRY_NEXT_COURSES,
          todayKey: FIXED_PREVIEW_TODAY,
        }}
      />,
    )

    const semaWrap = screen.getByTestId('home-sema')
    expect(semaWrap.getAttribute('aria-hidden')).toBe('true')
    expect(semaWrap.getAttribute('data-reduced-motion')).toBe('true')
    const pixelEl = semaWrap.querySelector('[data-sema-renderer="pixel"]')!
    expect(pixelEl).toBeTruthy()
    expect(pixelEl.getAttribute('tabindex')).toBe('-1')
    expect(pixelEl.getAttribute('aria-hidden')).toBe('true')

    act(() => {
      vi.advanceTimersByTime(150)
    })
    expect(semaWrap.getAttribute('data-animation-paused')).toBe('true')
  })

  it('isolates a throwing entry in home.after-lead while keeping Home working', () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    function BrokenHomeCard(): never {
      throw new Error('broken home extension')
    }
    function HealthyEndNote() {
      return <div data-testid="healthy-home-end">Healthy end note</div>
    }

    registerMod(
      defineMod({
        id: 'broken-home-widget',
        name: 'Study note',
        contributions: [add('home.after-lead@1', BrokenHomeCard)],
      }),
    )
    registerMod(
      defineMod({
        id: 'healthy-end-widget',
        name: 'End note',
        contributions: [add('home.end@1', HealthyEndNote)],
      }),
    )

    const { hook } = memoryLocation({ path: '/' })
    render(
      <SiteApp
        channelOverride="dev"
        routerHook={hook}
        homeFixture={{
          firstName: 'Ada',
          signedIn: true,
          courses: SAMPLE_COURSES_THREE_IN_PROGRESS,
          tryNext: SAMPLE_TRY_NEXT_COURSES,
          todayKey: FIXED_PREVIEW_TODAY,
        }}
      />,
    )

    expect(screen.getByTestId('page-home')).toBeTruthy()
    expect(screen.getByTestId('home-lead')).toBeTruthy()
    expect(screen.getByTestId('mod-fault-broken-home-widget').textContent).toContain('Study note')
    expect(screen.getByTestId('healthy-home-end')).toBeTruthy()

    const loggedSlotError = errSpy.mock.calls.some(call => {
      try {
        const parsed = JSON.parse(String(call[0]))
        return parsed.area === 'mods' && parsed.event === 'mod.render_crash'
      } catch {
        return false
      }
    })
    expect(loggedSlotError).toBe(true)
  })

  it('shows Home error boundary copy when Home itself throws', () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { hook } = memoryLocation({ path: '/' })

    // Force an invalid courses array inside fixture to trigger a render crash inside HomePage
    const badFixture = {
      courses: null as unknown as HomeCourseItem[],
    }
    // Wait: null falls back to liveCourses; pass an object whose .filter throws
    ;(badFixture as unknown as { courses: unknown }).courses = {
      length: 1,
      filter: () => {
        throw new Error('simulated home crash')
      },
    }

    render(<SiteApp channelOverride="dev" routerHook={hook} homeFixture={badFixture} />)

    expect(screen.getByTestId('page-error-state')).toBeTruthy()
    expect(screen.getByText("Home didn't load")).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Try Again' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Open Your Library' })).toBeTruthy()
    expect(errSpy).toHaveBeenCalled()
  })

  it('deduplicates local lesson finishes by (courseId, lessonId, localDay) and supports per-course delete', () => {
    expect(
      recordLessonFinish({
        courseId: 'sample-boolean-circuits',
        lessonId: 'when-is-a-wire-on',
        localDay: '2026-12-07',
      }),
    ).toBe(true)
    expect(
      recordLessonFinish({
        courseId: 'sample-boolean-circuits',
        lessonId: 'when-is-a-wire-on',
        localDay: '2026-12-07',
      }),
    ).toBe(false)
    expect(
      recordLessonFinish({
        courseId: 'sample-boolean-circuits',
        lessonId: 'both-have-to-be-on',
        localDay: '2026-12-07',
      }),
    ).toBe(true)
    expect(
      recordLessonFinish({
        courseId: 'sample-boolean-circuits',
        lessonId: 'when-is-a-wire-on',
        localDay: '2026-12-08',
      }),
    ).toBe(true)
    expect(
      recordLessonFinish({
        courseId: 'sample-patterns-in-sound',
        lessonId: 'ps-1',
        localDay: '2026-12-07',
      }),
    ).toBe(true)

    expect(localStorage.getItem(LESSON_ACTIVITY_STORAGE_KEY)).toBeTruthy()
    const counts = countRecordsByLocalDay(readLocalLessonActivityRecords())
    expect(counts['2026-12-07']).toBe(3)
    expect(counts['2026-12-08']).toBe(1)

    deleteCourseLessonActivity('sample-boolean-circuits')
    const afterDelete = countRecordsByLocalDay(readLocalLessonActivityRecords())
    expect(afterDelete['2026-12-07']).toBe(1)
    expect(afterDelete['2026-12-08']).toBeUndefined()
  })
})
