import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { lazyPage } from '../lazyPage'
import { CourseLoading } from '../pages/CourseLoading'
import { SEMA_ON } from '../semaSwitch'

vi.mock('../sema/Sema', () => ({
  Sema: ({ animationPaused }: { animationPaused: boolean }) => (
    <div data-testid="loading-sema" data-paused={animationPaused} />
  ),
}))

const props = { courseId: 'curves', lessonId: null, course: null, onNavigate: vi.fn(), showSema: true }

function advance(ms: number) {
  act(() => { vi.advanceTimersByTime(ms) })
}

beforeEach(() => {
  vi.useFakeTimers()
  props.onNavigate.mockClear()
})
afterEach(() => vi.useRealTimers())

it('reserves the slot but never mounts Sema for a fast request', async () => {
  const Course = lazyPage('Test course', async () => () => <h1>Course ready</h1>, CourseLoading)
  render(<Course {...props} />)
  expect(screen.getByRole('status').textContent).toBe('Loading course')
  await act(() => Course.preload())
  advance(300)
  expect(screen.getByText('Course ready')).toBeTruthy()
  expect(screen.queryByTestId('loading-sema')).toBeNull()
})

it.skipIf(!SEMA_ON)('starts at 200 ms and freezes during the 200 ms exit as ready content appears', async () => {
  let finish!: () => void
  const Course = lazyPage('Test lesson', async () => {
    await new Promise<void>(resolve => { finish = resolve })
    return () => <h1>Lesson ready</h1>
  }, CourseLoading)
  render(<Course {...props} lessonId="curves-1" />)
  expect(screen.getByRole('status').textContent).toBe('Loading lesson')
  advance(199)
  expect(screen.queryByTestId('loading-sema')).toBeNull()
  advance(1)
  expect(screen.getByTestId('loading-sema').dataset.paused).toBe('false')
  await act(async () => { finish(); await Course.preload() })
  expect(screen.getByText('Lesson ready')).toBeTruthy()
  expect(screen.getByTestId('loading-sema').dataset.paused).toBe('true')
  advance(200)
  expect(screen.queryByTestId('loading-sema')).toBeNull()
})

it.skipIf(!SEMA_ON)('skips the visual, returns focus to Back, and cancels it for a replacement route', () => {
  const { rerender } = render(<CourseLoading key="course" {...props} pending />)
  advance(200)
  fireEvent.click(screen.getByRole('button', { name: 'Skip animation' }))
  const back = screen.getByRole('button', { name: 'Back' })
  expect(document.activeElement).toBe(back)
  expect(screen.queryByTestId('loading-sema')).toBeNull()
  fireEvent.click(back)
  expect(props.onNavigate).toHaveBeenCalledWith('/library')

  rerender(<CourseLoading key="lesson" {...props} lessonId="curves-1" openedLessonFromCourse pending />)
  advance(199)
  expect(screen.queryByTestId('loading-sema')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Back' }))
  expect(props.onNavigate).toHaveBeenCalledWith('/course/curves')
  advance(1)
  expect(screen.getByTestId('loading-sema')).toBeTruthy()
  rerender(<p>Other route</p>)
  expect(screen.queryByTestId('loading-sema')).toBeNull()
})

