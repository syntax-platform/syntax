import { siteCourseFromDoc } from '../courses/fromDoc'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readCourseProgress, resetSiteExtensionsForTest, type SiteCourse } from '../courses'
import { readCourse } from '../courses/courseFile'
import { CourseRemakePage } from '../pages/CourseRemakePage'
import { siteLessonTypes } from '../course/lessonTypes'
import { workedKeypad } from './workedKeypad'

const file = {
  schemaVersion: 1,
  kind: 'course',
  id: 'slope',
  name: 'Slope of a Line',
  lessons: [
    {
      id: 'rise',
      name: 'Rise over run',
      pages: [
        { id: 'read', kind: 'text', input: { title: 'Rise over run', body: 'Slope is rise over run.' } },
        {
          id: 'try',
          kind: 'choose-one',
          input: {
            prompt: 'Rise 2, run 4. The slope is',
            choices: [{ id: 'half', label: '1/2' }, { id: 'two', label: '2' }],
            answer: 'half',
            why: '2 over 4 is 1/2.',
          },
        },
      ],
    },
  ],
}

function courseFrom(raw: unknown): SiteCourse {
  const parsed = readCourse(raw)
  if (!parsed.ok) throw new Error(parsed.errors.join(' '))
  return siteCourseFromDoc(parsed.course.doc, { author: parsed.course.author, quietLine: parsed.course.quietLine, addedAt: 1 })
}

describe('course files read through the course core', () => {
  beforeEach(() => {
    localStorage.clear()
    resetSiteExtensionsForTest()
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('keeps the pages of a checked course file', () => {
    const course = courseFrom(file)
    expect(course.lessons[0]!.pages!.map(page => page.kind)).toEqual(['text', 'choose-one'])
  })

  it('draws a graph page with the designed graph', () => {
    const withGraph = structuredClone(file) as any
    withGraph.lessons[0].pages.unshift({ id: 'peak', kind: 'graph', input: { graph: 'cm-4' } })
    const course = courseFrom(withGraph)
    render(<CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="rise" course={course} onNavigate={vi.fn()} />)
    expect(screen.getByTestId('page-graph').textContent).toContain('The peak is at 4')
  })

  it('offers the keypad and tiles parts as lesson types, from their own declarations', () => {
    expect(siteLessonTypes.names()).toEqual(expect.arrayContaining(['keypad', 'build-from-tiles', 'text', 'choose-one', 'plot']))
    expect(siteLessonTypes.get('keypad')!.advice.length).toBeGreaterThan(0)
  })

  it('plays a keypad page with the lesson’s one Check button', () => {
    const pencils = workedKeypad.find(entry => entry.id === 'pencils')!.input
    const course = courseFrom({
      schemaVersion: 1,
      kind: 'course',
      id: 'pencils',
      name: 'Pencils',
      lessons: [{ id: 'count', name: 'Count', pages: [{ id: 'q1', kind: 'keypad', input: pencils }] }],
    })
    render(<CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="count" course={course} onNavigate={vi.fn()} />)
    expect(screen.getByTestId('page-keypad')).toBeTruthy()
    // One main button: the part's own bar is hidden.
    expect(document.querySelector('.sx-bar')).toBeNull()
    const action = screen.getByTestId('lesson-action')
    expect(action.getAttribute('data-label')).toBe('Check')
    expect(action.getAttribute('aria-disabled')).toBe('true')

    for (const key of ['3', '0']) fireEvent.click(screen.getByRole('button', { name: key }))
    expect(action.getAttribute('aria-disabled')).toBe(null)
    fireEvent.click(action)
    expect(screen.getByTestId('lesson-action').getAttribute('data-label')).toBe('Try Again')
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect(screen.getByTestId('lesson-action').getAttribute('data-label')).toBe('Check')

    // The wrong entry stays after Try again, so the learner can mend it.
    // Typed on the lesson's button, the first digit takes its place.
    const slot = document.querySelector('.sx-keypad-slot')!
    fireEvent.keyDown(screen.getByTestId('lesson-action'), { key: '7' })
    expect(slot.getAttribute('aria-label') ?? slot.textContent).toContain('7')
    expect(slot.getAttribute('aria-label') ?? slot.textContent).not.toContain('30')
    // A press anywhere on an answer that was tried goes to its end, so delete takes it away.
    fireEvent.keyDown(slot, { key: 'Backspace' })
    for (const key of ['3', '0']) fireEvent.keyDown(slot, { key })
    fireEvent.pointerDown(slot)
    for (let i = 0; i < 2; i += 1) fireEvent.click(screen.getByRole('button', { name: 'delete' }))
    for (const key of ['2', '1', '6']) fireEvent.click(screen.getByRole('button', { name: key }))
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect(screen.getByTestId('lesson-action').getAttribute('data-label')).toBe('Continue')
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect(screen.getByTestId('lesson-finish').getAttribute('data-label')).toBe('See Your Card')
  })

  it('is played by the keyboard alone, with no click, also after Try Again', () => {
    const pencils = workedKeypad.find(entry => entry.id === 'pencils')!.input
    const course = courseFrom({ schemaVersion: 1, kind: 'course', id: 'keys', name: 'Keys', lessons: [{ id: 'count', name: 'Count', pages: [{ id: 'q1', kind: 'keypad', input: pencils }] }] })
    render(<CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="count" course={course} onNavigate={vi.fn()} />)
    const action = () => screen.getByTestId('lesson-action')
    const slot = () => screen.getByRole('textbox')
    const type = (...keys: string[]) => { for (const key of keys) fireEvent.keyDown(document.activeElement ?? document.body, { key }) }
    type('3', '0', 'Enter')
    expect(action().dataset.label).toBe('Try Again')
    action().focus()
    type('Enter')
    expect(action().dataset.label).toBe('Check')
    // The old answer, unchanged, is not checked twice.
    expect(action().getAttribute('aria-disabled')).toBe('true')
    type('Enter')
    expect(action().dataset.label).toBe('Check')
    type('Backspace')
    expect(slot().getAttribute('aria-label')).toContain('empty')
    type('2', '1', '6', 'Enter')
    expect(action().dataset.label).toBe('Continue')
  })

  it('refuses a keypad page that was never worked out, saying what to do', () => {
    const raw = { ...workedKeypad[0]!.input } as Record<string, unknown>
    delete raw.worked
    const parsed = readCourse({
      schemaVersion: 1,
      kind: 'course',
      id: 'raw',
      name: 'Raw',
      lessons: [{ id: 'a', name: 'A', pages: [{ id: 'q', kind: 'keypad', input: raw }] }],
    })
    expect(parsed.ok).toBe(false)
    if (!parsed.ok) expect(parsed.errors.join(' ')).toContain('has not been worked out')
  })

  it('opens Syntax’s first export, with its lesson body as a text page', () => {
    const course = courseFrom({ schemaVersion: 1, kind: 'course', id: 'old', name: 'Old', lessons: [{ id: 'a', name: 'A', body: 'Hello.' }] })
    expect(course.lessons[0]!.pages).toEqual([{ id: 'text-1', kind: 'text', input: { body: 'Hello.' } }])
  })

  it('refuses a broken course file with where and what to write', () => {
    const broken = structuredClone(file) as any
    broken.lessons[0].pages[1].input.answer = 'three'
    const parsed = readCourse(broken)
    expect(parsed.ok).toBe(false)
    expect(!parsed.ok && parsed.errors).toEqual([
      'lessons[0].pages[1].input.answer: "answer" is "three", which is not a choice. Use one of: half, two.',
    ])
  })

  it('plays the pages: Continue, Check, the answer after the only wrong choice, the page again, then Finish', () => {
    vi.useFakeTimers()
    const course = courseFrom(file)
    const onBack = vi.fn()
    render(<CourseRemakePage onBack={onBack} courseId={course.id} lessonId="rise" course={course} onNavigate={vi.fn()} />)

    expect(screen.getByTestId('page-text').textContent).toContain('Slope is rise over run.')
    expect(screen.getByTestId('lesson-page-bar').getAttribute('aria-valuetext')).toBe('Page 1 of 2')
    fireEvent.click(screen.getByTestId('lesson-action'))

    const action = () => screen.getByTestId(/^lesson-(action|finish)$/)
    expect(action().getAttribute('data-label')).toBe('Check')
    expect(action().getAttribute('aria-disabled')).toBe('true')

    fireEvent.click(screen.getByTestId('page-choice-two'))
    fireEvent.click(action())
    // One choice is left, so nobody is asked to press it. The page comes back at the end.
    expect(action().getAttribute('data-label')).toBe('Continue')
    expect(screen.getByTestId('page-choice-half').dataset.look).toBe('shown')
    fireEvent.click(action())
    expect(screen.getByTestId('lesson-task').textContent).toBe('One more go at this')

    fireEvent.click(screen.getByTestId('page-choice-half'))
    fireEvent.click(action())
    expect(screen.getByTestId('page-why').textContent).toMatch(/^2 over\s4 is\s1\/2\.$/)
    expect(action().getAttribute('data-label')).toBe('Continue')
    fireEvent.click(action())
    fireEvent.click(screen.getByTestId('lesson-finish'))
    expect(readCourseProgress('slope').completedLessonIds).toEqual(['rise'])
    // It was the last lesson, so the course's card comes first.
    fireEvent.click(screen.getByTestId('medal-dismiss'))
    expect(onBack).toHaveBeenCalled()
  })

  it('the lesson menu asks, then starts the lesson over', () => {
    const course = courseFrom(file)
    const onBack = vi.fn()
    render(<CourseRemakePage onBack={onBack} courseId={course.id} lessonId="rise" course={course} onNavigate={vi.fn()} />)
    fireEvent.click(screen.getByTestId('lesson-action'))
    fireEvent.click(screen.getByTestId('page-choice-two'))
    expect(screen.queryByTestId('page-text')).toBeNull()

    fireEvent.click(screen.getByTestId('lesson-menu'))
    fireEvent.click(screen.getByTestId('lesson-menu-restart'))
    fireEvent.click(screen.getByRole('button', { name: 'Keep Going' }))
    expect(screen.queryByTestId('page-text')).toBeNull()
    fireEvent.click(screen.getByTestId('lesson-menu'))
    fireEvent.click(screen.getByTestId('lesson-menu-restart'))
    fireEvent.click(screen.getByRole('button', { name: 'Start Over' }))
    expect(screen.getByTestId('page-text')).toBeTruthy()
    expect(screen.getByTestId('lesson-page-bar').getAttribute('aria-valuetext')).toBe('Page 1 of 2')

    fireEvent.click(screen.getByTestId('remake-back-course'))
    expect(onBack).toHaveBeenCalled()
  })
})
