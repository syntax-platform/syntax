import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import {
  LESSON_ACTIVITY_STORAGE_KEY,
  countRecordsByLocalDay,
  deleteCourseLessonActivity,
  readLocalLessonActivityRecords,
  recordLessonFinish,
} from '../../services/lessonActivity'
import { SiteApp } from '../SiteApp'
import { HomePage, type HomeStateFixture } from '../home/HomePage'
import type { HomeCourseItem } from '../home/homeData'
import {
  FIXED_PREVIEW_TODAY,
  SAMPLE_COURSES_THREE_IN_PROGRESS,
  SAMPLE_TRY_NEXT_COURSES,
} from '../home/homeFixtures'
import { clearSlots, registerSlot } from '../slots/registry'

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
    color: '#2563EB',
    hasArtwork: true,
    completedLessons: 2,
    totalLessons: 8,
    hasOpenedLesson: true,
    nextLessonId: 'lesson-3',
    nextLessonTitle: 'Next Lesson',
    nextLessonNumber: 3,
    lastOpenedAt: 1000,
    installedAt: 500,
    inLibrary: true,
    requiresConnection: false,
    ...overrides,
  }
}

beforeEach(() => {
  mockMatchMedia()
  localStorage.clear()
  window.scrollTo = vi.fn()
  clearSlots()
})

afterEach(() => {
  cleanup()
  clearSlots()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('Home lead and course navigation', () => {
  it('opens the exact next lesson when the lead is pressed and the course page when a card is pressed', () => {
    const onNavigate = vi.fn()
    const fixture: HomeStateFixture = {
      firstName: 'Ada',
      signedIn: true,
      courses: SAMPLE_COURSES_THREE_IN_PROGRESS,
      tryNext: SAMPLE_TRY_NEXT_COURSES,
      todayKey: FIXED_PREVIEW_TODAY,
    }

    render(
      <HomePage
        firstName="Ada"
        signedIn={true}
        catalogPackages={[]}
        onNavigate={onNavigate}
        fixture={fixture}
      />,
    )

    const lead = screen.getByTestId('home-lead')
    expect(lead.getAttribute('aria-label')).toBe(
      'Continue Right Triangles. Analytic Geometry, lesson 5 of 16.',
    )
    fireEvent.click(lead)
    expect(onNavigate).toHaveBeenCalledWith('/course/mpm2d-analytic-geometry/lesson/u2-l5-right-tri')

    const secondCard = screen.getByTestId('course-card-thinking-in-code')
    expect(secondCard.getAttribute('aria-label')).toBe(
      'Thinking in Code. 2 of 4 lessons finished.',
    )
    fireEvent.click(secondCard)
    expect(onNavigate).toHaveBeenCalledWith('/course/thinking-in-code')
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
  })
})

describe('Home Section 7 states render exact required words', () => {
  it('renders first lesson started today signed out with its quiet line', () => {
    render(
      <HomePage
        firstName={null}
        signedIn={false}
        catalogPackages={[]}
        onNavigate={vi.fn()}
        fixture={{
          firstName: null,
          signedIn: false,
          firstLessonStartedToday: true,
          courses: [
            makeCourse({
              id: 'mpm2d-analytic-geometry',
              name: 'Analytic Geometry',
              completedLessons: 0,
              totalLessons: 16,
              hasOpenedLesson: true,
              nextLessonId: 'u2-l1-slopes',
              nextLessonTitle: 'Slopes and Lines',
              nextLessonNumber: 1,
            }),
          ],
          tryNext: SAMPLE_TRY_NEXT_COURSES,
          todayKey: FIXED_PREVIEW_TODAY,
        }}
      />,
    )

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Welcome back')
    expect(screen.getByText('Your progress is saved on this device.')).toBeTruthy()
    expect(screen.getByTestId('home-lead-title').textContent).toBe('Slopes and Lines')
    expect(screen.getByTestId('home-lead-meta').textContent).toBe(
      'Analytic Geometry, lesson 1 of 16',
    )
    expect(screen.getByTestId('home-lead-verb').textContent).toBe('Continue')
    expect(screen.queryByTestId('home-also-in-progress')).toBeNull()
    expect(screen.getByTestId('home-try-next')).toBeTruthy()
  })

  it('renders signed in on a fresh device with Start and does not repeat the lead in Not started', () => {
    const courses = [
      makeCourse({
        id: 'mpm2d-analytic-geometry',
        name: 'Analytic Geometry',
        completedLessons: 0,
        totalLessons: 16,
        hasOpenedLesson: false,
        nextLessonId: 'u2-l1-slopes',
        nextLessonTitle: 'Slopes and Lines',
        nextLessonNumber: 1,
        installedAt: 2000,
      }),
      makeCourse({
        id: 'thinking-in-code',
        name: 'Thinking in Code',
        completedLessons: 0,
        totalLessons: 4,
        hasOpenedLesson: false,
        nextLessonId: 'tappy-onboarding-tic',
        nextLessonTitle: 'Writing Programs',
        nextLessonNumber: 1,
        installedAt: 1000,
      }),
    ]

    render(
      <HomePage
        firstName="Ada"
        signedIn={true}
        catalogPackages={[]}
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

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Welcome back, Ada')
    expect(
      screen.getByText('Progress is kept on each device, so this one starts fresh.'),
    ).toBeTruthy()
    expect(screen.getByTestId('home-lead-verb').textContent).toBe('Start')
    expect(screen.getByTestId('lead-cover').getAttribute('data-has-progress')).toBeNull()
    expect(screen.getByTestId('home-not-started')).toBeTruthy()
    expect(screen.queryByTestId('course-card-mpm2d-analytic-geometry')).toBeNull()
    expect(screen.getByTestId('course-card-thinking-in-code')).toBeTruthy()
  })

  it('caps each row to 5 cards and shows See all when more courses exist', () => {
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
        catalogPackages={[]}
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

    const alsoSection = screen.getByTestId('home-also-in-progress')
    expect(alsoSection.querySelectorAll('.sx-course-card').length).toBe(5)
    expect(screen.getByTestId('home-also-in-progress-see-all').getAttribute('aria-label')).toBe(
      'See all courses in progress',
    )

    const notStartedSection = screen.getByTestId('home-not-started')
    expect(notStartedSection.querySelectorAll('.sx-course-card').length).toBe(5)
    expect(screen.getByTestId('home-not-started-see-all').getAttribute('aria-label')).toBe(
      'See all courses not started',
    )
  })

  it('renders every course finished with Try next', () => {
    render(
      <HomePage
        firstName="Ada"
        signedIn={true}
        catalogPackages={[]}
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

    expect(screen.getByText("You've finished every course in your Library")).toBeTruthy()
    expect(screen.getByText('Pick another below, or add one.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Add a course' })).toBeTruthy()
    expect(screen.getByTestId('home-try-next')).toBeTruthy()
  })

  it('renders every course finished when nothing can be offered', () => {
    render(
      <HomePage
        firstName="Ada"
        signedIn={true}
        catalogPackages={[]}
        onNavigate={vi.fn()}
        fixture={{
          firstName: 'Ada',
          signedIn: true,
          offline: true,
          courses: [makeCourse({ id: 'done-1', name: 'Done', completedLessons: 8, totalLessons: 8 })],
          tryNext: SAMPLE_TRY_NEXT_COURSES,
          todayKey: FIXED_PREVIEW_TODAY,
        }}
      />,
    )

    expect(screen.getByText("You've finished every course in your Library")).toBeTruthy()
    expect(screen.getByText('Any of them can be done again from your Library.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Open your Library' })).toBeTruthy()
    expect(screen.queryByTestId('home-try-next')).toBeNull()
  })

  it('renders empty Library state', () => {
    render(
      <HomePage
        firstName="Ada"
        signedIn={true}
        catalogPackages={[]}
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

    expect(screen.getByText('No courses yet')).toBeTruthy()
    expect(screen.getByText('Add one to start. It is kept in your Library.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Add a course' })).toBeTruthy()
    expect(screen.getByTestId('home-try-next')).toBeTruthy()
  })

  it('renders loading shapes with spoken status and transitions to failure after 8 seconds', () => {
    vi.useFakeTimers()
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

    render(
      <HomePage
        firstName="Ada"
        signedIn={true}
        catalogPackages={[]}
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
    expect(screen.getByText('Loading your next lesson')).toBeTruthy()
    expect(screen.getByText('Loading learning activity')).toBeTruthy()
    expect(screen.getByTestId('activity-placeholder').getAttribute('data-loading')).toBe('true')

    act(() => {
      vi.advanceTimersByTime(8050)
    })

    expect(screen.getByText("Your courses didn't load")).toBeTruthy()
    expect(
      screen.getByText('Nothing is lost. They are still saved on this device.'),
    ).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Open your Library' })).toBeTruthy()
    expect(warnSpy).toHaveBeenCalled()
  })

  it('renders lead course load error while keeping other rows intact', () => {
    render(
      <HomePage
        firstName="Ada"
        signedIn={true}
        catalogPackages={[]}
        onNavigate={vi.fn()}
        fixture={{
          firstName: 'Ada',
          signedIn: true,
          courses: [
            makeCourse({
              id: 'broken-lead',
              name: 'Broken Course',
              loadError: true,
              lastOpenedAt: 5000,
            }),
            makeCourse({
              id: 'healthy-second',
              name: 'Thinking in Code',
              lastOpenedAt: 2000,
            }),
          ],
          tryNext: [],
          todayKey: FIXED_PREVIEW_TODAY,
        }}
      />,
    )

    expect(screen.getByText("This course didn't load")).toBeTruthy()
    expect(screen.getByText('Your progress in it is safe.')).toBeTruthy()
    expect(screen.getByTestId('home-lead-verb').textContent).toBe('Try again')
    expect(screen.getByTestId('plain-letter-cover').textContent).toBe('B')
    expect(screen.getByTestId('course-card-healthy-second')).toBeTruthy()
  })

  it('shows a notice when opening a lesson fails', async () => {
    vi.useFakeTimers()
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    render(
      <HomePage
        firstName="Ada"
        signedIn={true}
        catalogPackages={[]}
        onNavigate={vi.fn()}
        fixture={{
          firstName: 'Ada',
          signedIn: true,
          courses: SAMPLE_COURSES_THREE_IN_PROGRESS,
          tryNext: [],
          openLessonShouldFail: true,
          todayKey: FIXED_PREVIEW_TODAY,
        }}
      />,
    )

    fireEvent.click(screen.getByTestId('home-lead'))
    expect(screen.getByTestId('home-lead-spinner')).toBeTruthy()

    await act(async () => {
      vi.advanceTimersByTime(60)
    })

    const notice = screen.getByTestId('home-lesson-notice')
    expect(notice.textContent).toContain("Right Triangles didn't open")
    expect(notice.textContent).toContain('Try again')
    expect(screen.getByTestId('home-lead-verb').textContent).toBe('Continue')
    expect(errSpy).toHaveBeenCalled()
  })

  it('handles offline partial and offline none states with exact wording', () => {
    const { rerender } = render(
      <HomePage
        firstName="Ada"
        signedIn={true}
        catalogPackages={[]}
        onNavigate={vi.fn()}
        fixture={{
          firstName: 'Ada',
          signedIn: true,
          offline: true,
          courses: [
            makeCourse({
              id: 'cloud-only',
              name: 'Cloud Course',
              requiresConnection: true,
              lastOpenedAt: 5000,
            }),
            makeCourse({
              id: 'local-course',
              name: 'Analytic Geometry',
              requiresConnection: false,
              lastOpenedAt: 2000,
              nextLessonTitle: 'Right Triangles',
              nextLessonNumber: 5,
              totalLessons: 16,
            }),
          ],
          tryNext: SAMPLE_TRY_NEXT_COURSES,
          todayKey: FIXED_PREVIEW_TODAY,
        }}
      />,
    )

    expect(screen.getByTestId('home-lead-title').textContent).toBe('Right Triangles')
    const cloudCard = screen.getByTestId('course-card-cloud-only')
    expect(cloudCard.getAttribute('aria-disabled')).toBe('true')
    expect(cloudCard.textContent).toContain('Needs a connection')
    expect(screen.queryByTestId('home-try-next')).toBeNull()

    rerender(
      <HomePage
        firstName="Ada"
        signedIn={true}
        catalogPackages={[]}
        onNavigate={vi.fn()}
        fixture={{
          firstName: 'Ada',
          signedIn: true,
          offline: true,
          courses: [
            makeCourse({
              id: 'cloud-only',
              name: 'Cloud Course',
              requiresConnection: true,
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
        catalogPackages={[]}
        onNavigate={vi.fn()}
        fixture={{
          firstName: 'Alexandria-Bartholomew',
          signedIn: true,
          courses: [
            makeCourse({
              id: 'long-course',
              name: 'Reading Graphs and Charts in the Modern Quantitative World',
              color: null,
              hasArtwork: false,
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

    const meta = screen.getByTestId('home-lead-meta')
    expect(meta.querySelector('.sx-lead-meta-pos')?.textContent).toBe(', lesson 5 of 16')
    expect(screen.getByTestId('plain-letter-cover').textContent).toBe('R')
  })
})

describe('Reserved activity region placeholder', () => {
  it('holds the Learning activity region with a quiet placeholder below course rows', () => {
    render(
      <HomePage
        firstName="Ada"
        signedIn={true}
        catalogPackages={[]}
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

    const placeholder = screen.getByTestId('activity-placeholder')
    expect(placeholder).toBeTruthy()
    expect(placeholder.textContent).toContain('Learning activity')
    expect(placeholder.textContent).toContain('Last 365 days')
    expect(placeholder.textContent).toContain(
      'Your learning activity timeline will appear here in the next update.',
    )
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
        catalogPackages={[]}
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
    const svg = semaWrap.querySelector('svg')!
    expect(svg.getAttribute('tabindex')).toBe('-1')
    expect(svg.getAttribute('aria-hidden')).toBe('true')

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

    registerSlot({
      id: 'broken-home-widget',
      slot: 'home.after-lead',
      label: 'Study note',
      Component: BrokenHomeCard,
    })
    registerSlot({
      id: 'healthy-end-widget',
      slot: 'home.end',
      label: 'End note',
      Component: HealthyEndNote,
    })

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
    expect(screen.getByTestId('activity-placeholder')).toBeTruthy()
    expect(screen.getByText("Study note couldn't load.")).toBeTruthy()
    expect(screen.getByTestId('healthy-home-end')).toBeTruthy()

    const loggedSlotError = errSpy.mock.calls.some(call => {
      try {
        const parsed = JSON.parse(String(call[0]))
        return parsed.scope === 'slots' && parsed.event === 'slots.entry_error'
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
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Open your Library' })).toBeTruthy()
    expect(errSpy).toHaveBeenCalled()
  })

  it('deduplicates local lesson finishes by (courseId, lessonId, localDay) and supports per-course delete', () => {
    expect(
      recordLessonFinish({
        courseId: 'mpm2d-analytic-geometry',
        lessonId: 'u2-l1-slopes',
        localDay: '2026-12-07',
      }),
    ).toBe(true)
    expect(
      recordLessonFinish({
        courseId: 'mpm2d-analytic-geometry',
        lessonId: 'u2-l1-slopes',
        localDay: '2026-12-07',
      }),
    ).toBe(false)
    expect(
      recordLessonFinish({
        courseId: 'mpm2d-analytic-geometry',
        lessonId: 'u2-l2-midpoint',
        localDay: '2026-12-07',
      }),
    ).toBe(true)
    expect(
      recordLessonFinish({
        courseId: 'mpm2d-analytic-geometry',
        lessonId: 'u2-l1-slopes',
        localDay: '2026-12-08',
      }),
    ).toBe(true)
    expect(
      recordLessonFinish({
        courseId: 'thinking-in-code',
        lessonId: 'tappy-onboarding-tic',
        localDay: '2026-12-07',
      }),
    ).toBe(true)

    expect(localStorage.getItem(LESSON_ACTIVITY_STORAGE_KEY)).toBeTruthy()
    const counts = countRecordsByLocalDay(readLocalLessonActivityRecords())
    expect(counts['2026-12-07']).toBe(3)
    expect(counts['2026-12-08']).toBe(1)

    deleteCourseLessonActivity('mpm2d-analytic-geometry')
    const afterDelete = countRecordsByLocalDay(readLocalLessonActivityRecords())
    expect(afterDelete['2026-12-07']).toBe(1)
    expect(afterDelete['2026-12-08']).toBeUndefined()
  })
})
