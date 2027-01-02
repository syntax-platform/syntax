import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SiteCourse } from '../courses'
import { withDoc } from '../courses/fromDoc'
import { readCourse } from '../course/courseReading'
import { CourseRemakePage } from '../pages/CourseRemakePage'
import { writeLessonDraftInState } from '../courses/courseStateStore'

function course(): SiteCourse {
  return withDoc({
    id: 'progress-course',
    name: 'Curves in Motion',
    subject: 'Math',
    author: 'Syntax',
    quietLine: 'Motion as curves.',
    cover: { hue: 'blue', art: 'parabola', description: 'An arc' },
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

    it('refuses the address of a locked lesson with a way back', () => {
      const onNavigate = vi.fn()
      render(<CourseRemakePage onBack={() => {}} courseId="progress-course" lessonId="l4" course={withPages()} onNavigate={onNavigate} />)
      expect(screen.getByTestId('page-lesson-locked').textContent).toContain('Finish Lesson 3')
      fireEvent.click(screen.getByTestId('lesson-locked-back'))
      expect(onNavigate).toHaveBeenCalledWith('/library?course=progress-course')
    })

    it('guards direct lesson URLs when the course is turned off', () => {
      const onNavigate = vi.fn()
      const disabledCourse = { ...withPages(), enabled: false }
      render(<CourseRemakePage onBack={() => {}} courseId="progress-course" lessonId="l1" course={disabledCourse} onNavigate={onNavigate} />)
      expect(screen.getByTestId('page-lesson-course-disabled').textContent).toContain('This course is turned off.')
      fireEvent.click(screen.getByTestId('lesson-disabled-back'))
      expect(onNavigate).toHaveBeenCalledWith('/course/progress-course')
    })

  })
})
