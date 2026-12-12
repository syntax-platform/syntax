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

  it('opens the progress breakdown on the course card and leaves the path alone', () => {
    const onNavigate = vi.fn()
    render(<CourseRemakePage courseId="progress-course" lessonId={null} course={course()} onNavigate={onNavigate} />)

    const path = screen.getByTestId('course-lesson-list')
    expect(path.querySelector('.sx-outline-fitness-dock')).toBeNull()

    const rings = screen.getByTestId('course-progress-rings')
    expect(rings.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(rings)
    expect(rings.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('region', { name: 'Progress' }).textContent).toContain('This lesson')
    expect(onNavigate).not.toHaveBeenCalled()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(rings.getAttribute('aria-expanded')).toBe('false')
  })

  it('shows what the course lets you do, and opens a lesson on the first press', () => {
    const onNavigate = vi.fn()
    render(<CourseRemakePage courseId="progress-course" lessonId={null} course={course()} onNavigate={onNavigate} />)
    expect(screen.getByText('Motion as curves.')).toBeTruthy()
    expect(screen.queryByText('An arc')).toBeNull()
    expect(screen.getByRole('heading', { level: 2, name: 'Level 1, Lessons 1 to 4' })).toBeTruthy()

    fireEvent.click(screen.getByTestId('course-lesson-l2'))
    expect(onNavigate).toHaveBeenCalledWith('/course/progress-course/lesson/l2')
  })

  it('moves between lessons with the arrow keys without opening one', () => {
    const onNavigate = vi.fn()
    render(<CourseRemakePage courseId="progress-course" lessonId={null} course={course()} onNavigate={onNavigate} />)
    const current = screen.getByTestId('course-lesson-l2')
    fireEvent.keyDown(current, { key: 'ArrowDown' })
    expect(screen.getByTestId('course-dock').textContent).toContain('Steeper curves')
    expect(onNavigate).not.toHaveBeenCalled()
  })
})
