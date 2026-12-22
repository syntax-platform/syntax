import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { builtInKinds } from '@syntax-platform/course'
import { taskFor } from '../course/pages'
import { validateExtensionPayload } from '../courses/extensionFile'
import { siteCourseFromDoc } from '../courses/fromDoc'
import { CourseRemakePage } from '../pages/CourseRemakePage'

const line = builtInKinds().get('plot')!.example as Record<string, unknown>

function lesson(pages: unknown[]) {
  const parsed = validateExtensionPayload({ schemaVersion: 1, kind: 'course', id: 'lines', name: 'Lines', lessons: [{ id: 'one', name: 'One', pages }] })
  if (!parsed.ok) throw new Error(parsed.errors.join(' '))
  return siteCourseFromDoc(parsed.draft.doc!, { addedAt: 1 })
}

const sliders = () => screen.getAllByRole('slider').filter(el => el.tagName === 'INPUT') as HTMLInputElement[]
const action = () => screen.getByTestId('lesson-action') as HTMLButtonElement

describe('the plot page', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => cleanup())

  it('draws the line and its sliders, and wakes Check only after a change', () => {
    const course = lesson([{ id: 'p', kind: 'plot', input: line }])
    render(<CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="one" course={course} onNavigate={vi.fn()} />)
    expect(screen.getByTestId('page-plot')).toBeTruthy()
    // The sliders show what to do, so no line says it.
    expect(screen.queryByTestId('lesson-task')).toBeNull()
    expect(document.querySelector('.sx-plot-curve')!.getAttribute('d')).toMatch(/^M/)
    expect(sliders()).toHaveLength(2)
    expect(action().getAttribute('aria-disabled')).toBe('true')
    fireEvent.change(sliders()[0]!, { target: { value: '1' } })
    expect(action().getAttribute('aria-disabled')).toBe(null)
  })

  it('says what each axis measures, beside the plot and to a screen reader', () => {
    const named = { ...line, x: { min: -5, max: 5, label: 'Time in seconds' }, y: { min: -5, max: 5, label: 'Height in metres' } }
    const course = lesson([{ id: 'p', kind: 'plot', input: named }])
    render(<CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="one" course={course} onNavigate={vi.fn()} />)
    expect([...document.querySelectorAll('.sx-plot-axis')].map(el => el.textContent)).toEqual(['Height in metres', 'Time in seconds'])
    expect(document.querySelector('.sx-plot-canvas')!.getAttribute('aria-label')).toContain('Across: Time in seconds. Up: Height in metres.')
  })

  it('a steep line stops at the edge of the plot', () => {
    const course = lesson([{ id: 'p', kind: 'plot', input: line }])
    render(<CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="one" course={course} onNavigate={vi.fn()} />)
    const group = document.querySelector('.sx-plot-curve')!.closest('g[clip-path]')
    const id = /^url\(#(.+)\)$/.exec(group?.getAttribute('clip-path') ?? '')?.[1]
    expect(document.getElementById(id!)?.querySelector('rect')).toBeTruthy()
  })

  it('a wrong setting gets a hint, and the right one is right', () => {
    const course = lesson([{ id: 'p', kind: 'plot', input: line }])
    render(<CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="one" course={course} onNavigate={vi.fn()} />)
    fireEvent.change(sliders()[0]!, { target: { value: '2' } })
    fireEvent.click(action())
    expect(action().getAttribute('data-label')).toBe('Try Again')
    expect(document.body.textContent).toContain('Which slider lifts the whole line?')
    fireEvent.click(action())
    fireEvent.change(sliders()[0]!, { target: { value: '1' } })
    fireEvent.change(sliders()[1]!, { target: { value: '1' } })
    fireEvent.click(action())
    expect(screen.getByTestId('page-plot').getAttribute('data-mark')).toBe('right')
    expect(action().getAttribute('data-label')).not.toBe('Try Again')
  })

  it('a plot with no goal is for exploring, not a question', () => {
    const page = { id: 'p', kind: 'plot', input: { ...line, goal: undefined } }
    const course = lesson([page])
    render(<CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="one" course={course} onNavigate={vi.fn()} />)
    expect(action().textContent).toBe('Continue')
    expect(taskFor(course.lessons[0]!.pages![0]! as never)).toBe('Move it until it fits')
  })
})
