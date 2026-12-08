import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { HomePage } from '../home/HomePage'
import { LessonSteps } from '../home/HomeDecor'
import { CourseCover } from '../components/CourseCover'
import {
  FIXED_PREVIEW_TODAY,
  SAMPLE_COURSES_THREE_IN_PROGRESS,
  SAMPLE_TRY_NEXT_COURSES,
  getDevHomePreviewFixture,
} from '../home/homeFixtures'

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
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('UA3 Home board, Lead, and Lane audit fixes', () => {
  it('C6: Lead Island is the single inset/outline owner (not is-flush)', () => {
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

    const island = screen.getByTestId('home-continue-island')
    expect(island.classList.contains('sx-island')).toBe(true)
    expect(island.classList.contains('is-flush')).toBe(false)
    expect(island.classList.contains('is-interactive')).toBe(false)
    expect(screen.getByTestId('home-lead')).toBeTruthy()
  })

  it('C62: Home tiles do not apply mount stagger classes and LessonSteps animates only when requested', () => {
    const { container } = render(
      <HomePage
        firstName="Ada"
        signedIn={true}
        onNavigate={vi.fn()}
        fixture={getDevHomePreviewFixture('forty-samples')}
      />,
    )

    expect(container.querySelector('.sx-home-tile-enter')).toBeNull()
    expect(container.querySelector('.sx-lesson-step.is-animating')).toBeNull()

    const { container: animated } = render(
      <LessonSteps total={8} done={3} hue="blue" animate={true} />,
    )
    expect(animated.querySelectorAll('.sx-lesson-step.is-done.is-animating').length).toBe(3)
    expect(animated.querySelectorAll('.sx-lesson-step.is-next').length).toBe(1)
  })

  it('C17/C72: Also in progress and Not started both render as sideways Lanes with up to 5 cards', () => {
    render(
      <HomePage
        firstName="Ada"
        signedIn={true}
        onNavigate={vi.fn()}
        fixture={getDevHomePreviewFixture('forty-samples')}
      />,
    )

    const alsoLane = screen.getByTestId('home-also-in-progress').querySelector('[data-lane="true"]')
    const notStartedLane = screen.getByTestId('home-not-started').querySelector('[data-lane="true"]')

    expect(alsoLane).toBeTruthy()
    expect(notStartedLane).toBeTruthy()
    expect(alsoLane?.querySelectorAll('.sx-course-card').length).toBe(5)
    expect(notStartedLane?.querySelectorAll('.sx-course-card').length).toBe(5)
  })

  it('CourseCover animates progress fill via compositor transform scaleX', () => {
    const { container } = render(
      <CourseCover
        course={{
          id: 'c1',
          name: 'Curves in Motion',
          completedLessons: 4,
          totalLessons: 8,
          hasOpenedLesson: true,
          hue: 'blue',
          art: 'slope',
        }}
        showProgressLine={true}
      />,
    )

    const fill = container.querySelector('.sx-lib-prog-fill') as HTMLElement | null
    expect(fill).toBeTruthy()
    expect(fill?.style.transform).toBe('scaleX(0.5)')
  })

  it('HomeSema and LeadSema observe visibility via IntersectionObserver and disconnect on unmount', () => {
    const observe = vi.fn()
    const disconnect = vi.fn()
    class MockIntersectionObserver {
      observe = observe
      disconnect = disconnect
      unobserve = vi.fn()
    }
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver)

    const { unmount } = render(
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

    expect(observe.mock.calls.length).toBeGreaterThanOrEqual(2)
    unmount()
    expect(disconnect.mock.calls.length).toBe(observe.mock.calls.length)
  })
})
