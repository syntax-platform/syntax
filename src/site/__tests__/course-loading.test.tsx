import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { lazyPage } from '../lazyPage'
import {
  COURSE_LOADING_BACK_MS,
  COURSE_LOADING_FADE_MS,
  COURSE_LOADING_SHOW_MS,
  CourseLoading,
} from '../pages/CourseLoading'

const props = { courseId: 'curves', lessonId: null, course: null, onNavigate: vi.fn(), showSema: true }

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms)
  })
}

beforeEach(() => {
  vi.useFakeTimers()
  props.onNavigate.mockClear()
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it('stays hidden for a fast request and transitions straight into ready content', async () => {
  const Course = lazyPage('Test course', async () => () => <h1>Course ready</h1>, CourseLoading)
  render(<Course {...props} />)
  expect(screen.getByRole('status').textContent).toBe('Loading course')
  expect(screen.getByTestId('course-loading').dataset.visible).toBe('false')
  await act(() => Course.preload())
  expect(screen.getByText('Course ready')).toBeTruthy()
  expect(screen.queryByTestId('course-loading')).toBeNull()
})

it('appears at 160 ms with context, pauses and fades out smoothly over 180 ms when ready', async () => {
  let finish!: () => void
  const Course = lazyPage('Test lesson', async () => {
    await new Promise<void>(resolve => {
      finish = resolve
    })
    return () => <h1>Lesson ready</h1>
  }, CourseLoading)

  render(<Course {...props} lessonId="curves-1" />)
  expect(screen.getByRole('status').textContent).toBe('Loading lesson')
  expect(screen.getByText('Curves')).toBeTruthy()

  advance(COURSE_LOADING_SHOW_MS - 1)
  expect(screen.getByTestId('course-loading').dataset.visible).toBe('false')

  advance(1)
  expect(screen.getByTestId('course-loading').dataset.visible).toBe('true')
  expect(screen.getByTestId('course-loading-visual').dataset.paused).toBe('false')

  await act(async () => {
    finish()
    await Course.preload()
  })
  expect(screen.getByText('Lesson ready')).toBeTruthy()
  expect(screen.getByTestId('course-loading').dataset.fading).toBe('true')
  expect(screen.getByTestId('course-loading-visual').dataset.paused).toBe('true')

  advance(COURSE_LOADING_FADE_MS)
  expect(screen.queryByTestId('course-loading')).toBeNull()
})

it('shows a quiet Back action on noticeable waits and navigates cleanly', () => {
  const { rerender } = render(<CourseLoading key="course" {...props} pending />)
  advance(COURSE_LOADING_SHOW_MS)
  expect(screen.queryByTestId('course-loading-back')).toBeNull()

  advance(COURSE_LOADING_BACK_MS - COURSE_LOADING_SHOW_MS)
  const back = screen.getByRole('button', { name: 'Back' })
  fireEvent.click(back)
  expect(props.onNavigate).toHaveBeenCalledWith('/library')

  rerender(<CourseLoading key="lesson" {...props} lessonId="curves-1" openedLessonFromCourse pending />)
  advance(COURSE_LOADING_BACK_MS)
  fireEvent.click(screen.getByRole('button', { name: 'Back' }))
  expect(props.onNavigate).toHaveBeenCalledWith('/course/curves')

  rerender(<p>Other route</p>)
  expect(screen.queryByTestId('course-loading')).toBeNull()
})

it('skips the exit fade delay under prefers-reduced-motion', async () => {
  const originalMatchMedia = window.matchMedia
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query === '(prefers-reduced-motion: reduce)',
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }))

  try {
    let finish!: () => void
    const Course = lazyPage('Test course', async () => {
      await new Promise<void>(resolve => {
        finish = resolve
      })
      return () => <h1>Course ready</h1>
    }, CourseLoading)

    render(<Course {...props} />)
    advance(COURSE_LOADING_SHOW_MS)
    expect(screen.getByTestId('course-loading').dataset.visible).toBe('true')

    await act(async () => {
      finish()
      await Course.preload()
    })
    expect(screen.getByText('Course ready')).toBeTruthy()
    expect(screen.queryByTestId('course-loading')).toBeNull()
  } finally {
    window.matchMedia = originalMatchMedia
  }
})
