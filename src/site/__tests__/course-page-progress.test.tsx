import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SiteCourse } from '../courses'
import { withDoc } from '../courses/fromDoc'
import { CourseRemakePage } from '../pages/CourseRemakePage'

function course(): SiteCourse {
  return withDoc({
    id: 'progress-course',
    name: 'Curves in Motion',
    subject: 'Math',
    author: 'Syntax',
    quietLine: 'Motion as curves.',
    cover: { hue: 'blue', art: 'arc', description: 'An arc' },
    lessons: [
      { id: 'l1', name: 'Distance over time' },
      { id: 'l2', name: 'Average speed' },
      { id: 'l3', name: 'Steeper curves' },
      { id: 'l4', name: 'Turning points' },
    ],
    progress: {
      completedLessonIds: ['l1'],
      lastOpenedLessonId: 'l1',
      lastOpenedAt: 1,
      finishedAt: null,
    },
    addedAt: 1,
    enabled: true,
    isSample: true,
  })
}

describe('course page progress', () => {
  afterEach(() => cleanup())

  it('has one button, no rings, no dock and no levels', () => {
    render(<CourseRemakePage courseId="progress-course" lessonId={null} course={course()} onNavigate={vi.fn()} />)
    expect(screen.getAllByTestId('course-primary-action')).toHaveLength(1)
    expect(screen.queryByTestId('course-progress-rings')).toBeNull()
    expect(screen.queryByTestId('course-dock')).toBeNull()
    expect(screen.queryByText(/Level \d/)).toBeNull()
    expect(screen.queryByText(/Lessons \d+ to/)).toBeNull()
    expect(screen.getByTestId('course-progress-line').textContent).toBe('1 of 4 lessons finished')
    expect(screen.getByTestId('course-next-name').textContent).toBe('Average speed')
    expect(screen.getByTestId('course-primary-action').textContent).toBe('Continue')
  })

  it('shows what the course lets you do, and opens a lesson on the first press', () => {
    const onNavigate = vi.fn()
    render(<CourseRemakePage courseId="progress-course" lessonId={null} course={course()} onNavigate={onNavigate} />)
    expect(screen.getByText('Motion as curves.')).toBeTruthy()
    expect(screen.queryByText('An arc')).toBeNull()
    expect(screen.getByRole('list', { name: 'Lessons' })).toBeTruthy()

    fireEvent.click(screen.getByTestId('course-lesson-l2'))
    expect(onNavigate).toHaveBeenCalledWith('/course/progress-course/lesson/l2')
  })

  it('moves between lessons with the arrow keys without opening one', () => {
    const onNavigate = vi.fn()
    render(<CourseRemakePage courseId="progress-course" lessonId={null} course={course()} onNavigate={onNavigate} />)
    const current = screen.getByTestId('course-lesson-l2')
    current.focus()
    fireEvent.keyDown(current, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(screen.getByTestId('course-lesson-l3'))
    expect(onNavigate).not.toHaveBeenCalled()
  })
})
