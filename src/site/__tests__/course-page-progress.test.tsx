import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SiteCourse } from '../courses'
import { withDoc } from '../courses/fromDoc'
import { readCourse } from '../course/courseReading'
import { CourseRemakePage } from '../pages/CourseRemakePage'
import { buildInstalledLessons } from '../search/searchData'
import { buildSearchGroups } from '../search/searchModel'
import { writeLessonDraftInState } from '../courses/courseStateStore'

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

  it('marks a return from a finished lesson once and keeps the next lesson a real link', () => {
    const props = { courseId: 'progress-course', course: course(), onNavigate: vi.fn() }
    const { rerender, unmount } = render(<CourseRemakePage onBack={() => {}} {...props} lessonId="l1" />)
    rerender(<CourseRemakePage onBack={() => {}} {...props} lessonId={null} />)
    expect(screen.getByTestId('page-course').hasAttribute('data-arriving')).toBe(true)
    expect(screen.getByTestId('course-primary-action').getAttribute('href')).toBe('/course/progress-course/lesson/l2')
    unmount()
    render(<CourseRemakePage onBack={() => {}} {...props} lessonId={null} />)
    expect(screen.getByTestId('page-course').hasAttribute('data-arriving')).toBe(false)
  })

  it('has one button, no rings and no levels', () => {
    render(<CourseRemakePage onBack={() => {}} courseId="progress-course" lessonId={null} course={course()} onNavigate={vi.fn()} />)
    expect(screen.getAllByTestId('course-primary-action')).toHaveLength(1)
    expect(screen.queryByTestId('course-progress-rings')).toBeNull()
    expect(screen.queryByText(/Level \d/)).toBeNull()
    expect(screen.queryByText(/Lessons \d+ to/)).toBeNull()
    expect(screen.getByTestId('course-progress-line').textContent).toBe('1 of 4 lessons finished')
    expect(screen.getByTestId('course-next-name').textContent).toBe('Average speed')
    expect(screen.getByTestId('course-primary-action').textContent).toBe('Continue')
  })

  it('shows what the course lets you do, and opens a lesson on the first press', () => {
    const onNavigate = vi.fn()
    render(<CourseRemakePage onBack={() => {}} courseId="progress-course" lessonId={null} course={course()} onNavigate={onNavigate} />)
    expect(screen.getByText('Motion as curves.')).toBeTruthy()
    expect(screen.queryByText('An arc')).toBeNull()
    expect(screen.getByRole('region', { name: 'Lessons' })).toBeTruthy()

    fireEvent.click(screen.getByTestId('course-lesson-l2'))
    expect(onNavigate).toHaveBeenCalledWith('/course/progress-course/lesson/l2')
  })

  it('moves between lessons with the arrow keys without opening one', () => {
    const onNavigate = vi.fn()
    render(<CourseRemakePage onBack={() => {}} courseId="progress-course" lessonId={null} course={course()} onNavigate={onNavigate} />)
    const current = screen.getByTestId('course-lesson-l2')
    current.focus()
    fireEvent.keyDown(current, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(screen.getByTestId('course-lesson-l3'))
    fireEvent.keyDown(screen.getByTestId('course-lesson-l3'), { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(screen.getByTestId('course-lesson-l2'))
    fireEvent.keyDown(screen.getByTestId('course-lesson-l2'), { key: 'ArrowRight' })
    expect(document.activeElement).toBe(screen.getByTestId('course-lesson-l3'))
    expect(onNavigate).not.toHaveBeenCalled()
  })

  describe('lessons locked until the one before is finished (N76)', () => {
    const withPages = (progress: Partial<SiteCourse['progress']> = {}): SiteCourse => {
      const base = course()
      return {
        ...base,
        lessons: base.lessons.map(lesson => ({ ...lesson, pages: [{ id: 'p1', kind: 'text', input: {} }, { id: 'p2', kind: 'text', input: {} }] })),
        progress: { ...base.progress, completedLessonIds: ['l1'], lastOpenedLessonId: 'l2', ...progress },
      } as SiteCourse
    }
    const standings = (value: SiteCourse) => readCourse(value, { owned: true }).lessons.map(lesson => lesson.standing)

    it('locks from finished lessons, and opens the next one when the one before is finished', () => {
      expect(standings(withPages())).toEqual(['finished', 'current', 'locked', 'locked'])
      expect(standings(withPages({ completedLessonIds: ['l1', 'l2'] }))).toEqual(['finished', 'finished', 'current', 'locked'])
      expect(standings(withPages({ completedLessonIds: [], lastOpenedLessonId: null }))).toEqual(['current', 'locked', 'locked', 'locked'])
    })

    it('never shuts a lesson that was finished, opened last or saved part way', () => {
      expect(standings(withPages({ completedLessonIds: ['l4'], lastOpenedLessonId: null }))[3]).toBe('finished')
      expect(standings(withPages({ completedLessonIds: [], lastOpenedLessonId: 'l3' }))[2]).toBe('current')
      writeLessonDraftInState('progress-course', 'l4', { version: 2, visits: { p1: { phase: 'passed', repeat: 0 }, p2: { phase: 'read', repeat: 0 } } })
      expect(standings(withPages())[3]).toBe('opened')
      localStorage.clear()
    })

    it('a lesson with no pages cannot be finished, so it holds nothing back', () => {
      const base = withPages()
      const value = { ...base, lessons: base.lessons.map(lesson => (lesson.id === 'l2' ? { ...lesson, pages: [] } : lesson)) }
      expect(standings(value)).toEqual(['finished', 'current', 'new', 'locked'])
    })

    it('says what opens a locked lesson when it is pressed, and opens nothing', () => {
      const onNavigate = vi.fn()
      const onNotice = vi.fn()
      render(<CourseRemakePage onBack={() => {}} courseId="progress-course" lessonId={null} course={withPages()} onNavigate={onNavigate} onNotice={onNotice} />)
      const locked = screen.getByTestId('course-lesson-l3')
      expect(locked.tagName).toBe('BUTTON')
      expect(locked.getAttribute('href')).toBeNull()
      expect(locked.getAttribute('aria-disabled')).toBe('true')

      // Cmd+Click, Ctrl+Click, and middle-click cannot bypass the lock.
      fireEvent.click(locked, { metaKey: true })
      fireEvent.click(locked, { ctrlKey: true })
      fireEvent.mouseDown(locked, { button: 1 })
      expect(onNavigate).not.toHaveBeenCalled()

      fireEvent.click(locked)
      expect(onNotice).toHaveBeenCalledWith('Finish Lesson 2 and this one opens')
      expect(onNavigate).not.toHaveBeenCalled()
    })

    it('refuses the address of a locked lesson with a way back', () => {
      const onNavigate = vi.fn()
      render(<CourseRemakePage onBack={() => {}} courseId="progress-course" lessonId="l4" course={withPages()} onNavigate={onNavigate} />)
      expect(screen.getByTestId('page-lesson-locked').textContent).toContain('Finish Lesson 3')
      fireEvent.click(screen.getByTestId('lesson-locked-back'))
      expect(onNavigate).toHaveBeenCalledWith('/course/progress-course')
    })

    it('guards direct lesson URLs when the course is turned off', () => {
      const onNavigate = vi.fn()
      const disabledCourse = { ...withPages(), enabled: false }
      render(<CourseRemakePage onBack={() => {}} courseId="progress-course" lessonId="l1" course={disabledCourse} onNavigate={onNavigate} />)
      expect(screen.getByTestId('page-lesson-course-disabled').textContent).toContain('This course is turned off.')
      fireEvent.click(screen.getByTestId('lesson-disabled-back'))
      expect(onNavigate).toHaveBeenCalledWith('/course/progress-course')
    })

    it('marks locked lessons in search results and routes them to the course overview', () => {
      const lessons = buildInstalledLessons([withPages()])
      const l2 = lessons.find(item => item.id === 'l2')!
      const l3 = lessons.find(item => item.id === 'l3')!
      expect(l2.status).toBe('in-progress')
      expect(l2.path).toBe('/course/progress-course/lesson/l2')
      expect(l3.status).toBe('locked')
      expect(l3.lockedBy).toEqual({ number: 2, name: 'Average speed' })
      expect(l3.path).toBe('/course/progress-course')

      const { groups } = buildSearchGroups({
        query: 'Steeper curves',
        installedCourses: [],
        lessons,
        catalogCourses: [],
        settings: [],
        isOffline: false,
        catalogStatus: 'ready',
      })
      const lessonRow = groups[0]?.rows[0]
      expect(lessonRow?.kind).toBe('lesson')
      if (lessonRow?.kind === 'lesson') {
        expect(lessonRow.meta).toContain('Locked, finish Lesson 2 first')
        expect(lessonRow.path).toBe('/course/progress-course')
      }
    })
  })
})
