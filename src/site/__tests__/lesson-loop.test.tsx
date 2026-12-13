import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearLogEntries, getLogEntries } from '../core/log'
import { CourseRemakePage } from '../pages/CourseRemakePage'
import type { SiteCourse } from '../courses'
import { withDoc } from '../courses/fromDoc'
function course(pages: { id: string; kind: string; input: unknown }[]): SiteCourse {
  return withDoc({
    id: 'loop-course',
    name: 'Loop',
    subject: 'Math',
    author: 'Syntax',
    quietLine: 'A short line.',
    cover: { hue: 'blue', art: 'arc', description: 'An arc' },
    lessons: [
      { id: 'one', name: 'First try', pages },
      { id: 'two', name: 'Second try' },
    ],
    progress: { completedLessonIds: [], lastOpenedLessonId: null, lastOpenedAt: null, finishedAt: null },
    addedAt: 1,
    enabled: true,
    isSample: false,
  })
}

describe('lesson loop', () => {
  afterEach(() => {
    cleanup()
    localStorage.clear()
  })

  it('a page this version cannot draw is skipped, with a notice in the log', () => {
    clearLogEntries()
    render(
      <CourseRemakePage
        courseId="loop-course"
        lessonId="one"
        course={course([
          { id: 'gone', kind: 'no-such-page', input: {} },
          { id: 'kept', kind: 'text', input: { body: 'Still here.' } },
        ])}
        onNavigate={vi.fn()}
      />,
    )
    expect(screen.getByTestId('page-text').textContent).toContain('Still here.')
    expect(screen.queryByText(/no-such-page/)).toBeNull()
    expect(getLogEntries().some(entry => entry.event === 'lesson.page_skipped')).toBe(true)
  })

  it('remembers the page when the lesson is opened again', () => {
    const onNavigate = vi.fn()
    const pages = [
      { id: 'read', kind: 'text', input: { body: 'First.' } },
      { id: 'next', kind: 'text', input: { body: 'Second.' } },
    ]
    const { unmount } = render(
      <CourseRemakePage courseId="loop-course" lessonId="one" course={course(pages)} onNavigate={onNavigate} />,
    )
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect(screen.getByText('Second.')).toBeTruthy()
    unmount()
    render(<CourseRemakePage courseId="loop-course" lessonId="one" course={course(pages)} onNavigate={onNavigate} />)
    expect(screen.getByText('Second.')).toBeTruthy()
  })

  it('an inserted page keeps the existing hint and Try Again opens the answer', () => {
    const choose = (id: string) => ({
      id,
      kind: 'choose-one',
      input: { prompt: 'Pick', choices: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }, { id: 'c', label: 'C' }], answer: 'a' },
    })
    const { unmount } = render(
      <CourseRemakePage courseId="loop-course" lessonId="one" course={course([choose('q')])} onNavigate={vi.fn()} />,
    )
    fireEvent.click(screen.getByTestId('page-choice-b'))
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect(screen.getByTestId('lesson-action').getAttribute('data-label')).toBe('Try Again')
    unmount()
    const edited = [{ id: 'intro', kind: 'text', input: { body: 'New first page.' } }, choose('q')]
    render(<CourseRemakePage courseId="loop-course" lessonId="one" course={course(edited)} onNavigate={vi.fn()} />)
    expect(screen.getByText('New first page.')).toBeTruthy()
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect(screen.getByTestId('lesson-action').textContent).toBe('Try Again')
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect(screen.getByTestId('page-choice-a').getAttribute('aria-disabled')).toBeNull()
    expect(screen.getByTestId('page-choice-b').dataset.look).toBe('tried')
  })

  const twoPages = [
    { id: 'read', kind: 'text', input: { body: 'First.' } },
    { id: 'next', kind: 'text', input: { body: 'Second.' } },
  ]
  const open = () => render(
    <CourseRemakePage courseId="loop-course" lessonId="one" course={course(twoPages)} onNavigate={vi.fn()} />,
  )

  it('closing an older tab does not undo work done in a newer one', () => {
    const older = open()
    const newer = open()
    fireEvent.click(newer.getAllByTestId('lesson-action')[1]!)
    newer.unmount()
    older.unmount()
    open()
    expect(screen.getByText('Second.')).toBeTruthy()
  })

  it('closing a lesson does not bring back work that was just cleared from this device', () => {
    const view = open()
    fireEvent.click(screen.getByTestId('lesson-action'))
    localStorage.clear()
    view.unmount()
    expect(localStorage.getItem('syntax.lesson.loop.v1')).toBeNull()
  })

  it('a damaged list of places is put aside and the lesson saves again', () => {
    localStorage.setItem('syntax.lesson.loop.v1', '{broken')
    const view = open()
    fireEvent.click(screen.getByTestId('lesson-action'))
    view.unmount()
    open()
    expect(screen.getByText('Second.')).toBeTruthy()
    expect(localStorage.getItem('syntax.lesson.loop.v1.unreadable')).toBe('{broken')
  })
})
