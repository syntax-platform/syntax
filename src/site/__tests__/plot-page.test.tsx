import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { builtInLessonTypes, taskOf } from '@syntax-platform/course'
import { siteLessonTypes } from '../course/lessonTypes'
import { readCourse } from '../courses/courseFile'
import { siteCourseFromDoc } from '../courses/fromDoc'
import { CourseRemakePage } from '../pages/CourseRemakePage'

const line = builtInLessonTypes().get('plot')!.example as Record<string, unknown>

function lesson(pages: unknown[]) {
  const parsed = readCourse({ schemaVersion: 1, kind: 'course', id: 'lines', name: 'Lines', lessons: [{ id: 'one', name: 'One', pages }] })
  if (!parsed.ok) throw new Error(parsed.errors.join(' '))
  return siteCourseFromDoc(parsed.course.doc, { addedAt: 1 })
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

  it('checks with Enter once a point is chosen, and does not let go of the point', () => {
    const course = lesson([{ id: 'p', kind: 'choose-points', input: builtInLessonTypes().get('choose-points')!.example }])
    render(<CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="one" course={course} onNavigate={vi.fn()} />)
    const point = document.querySelector<HTMLButtonElement>('.sx-plot-pick')!
    fireEvent.click(point)
    point.focus()
    expect(fireEvent.keyDown(point, { key: 'Enter' })).toBe(false)
    expect(point.getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByTestId('lesson-note').textContent).toBeTruthy()
  })

  it('names the points the page speaks of, on a phone and on a computer', () => {
    const real = window.matchMedia
    const names = () => {
      const course = lesson([{ id: 'p', kind: 'plot', input: {
        prompt: 'Drag Q until PQ is as short as it can be.', x: { min: -5, max: 7 }, y: { min: -2, max: 8 }, curves: [{ name: 'f', formula: '2*x - 3' }],
        points: [{ name: 'Q', x: 1, y: -1, on: 'f', drag: 'x', step: 1 }, { name: 'P', x: -3, y: 6, drag: 'none' }, { name: 'Z', x: 4, y: 0, drag: 'none' }],
      } }])
      const { unmount } = render(<CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="one" course={course} onNavigate={vi.fn()} />)
      const said = [...document.querySelectorAll('.sx-plot-labels text')].map(el => el.textContent)
      unmount()
      return said
    }
    expect(names()).toEqual(['Q', 'P'])
    try {
      window.matchMedia = ((query: string) => ({ media: query, matches: /max-width: 639px\)$/.test(query), addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia
      expect(names()).toEqual(['Q', 'P'])
    } finally { window.matchMedia = real }
  })

  it('says what each axis measures, beside the plot and to a screen reader', () => {
    const named = { ...line, x: { min: -5, max: 5, label: 'Time in seconds' }, y: { min: -5, max: 5, label: 'Height in metres' } }
    const course = lesson([{ id: 'p', kind: 'plot', input: named }])
    render(<CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="one" course={course} onNavigate={vi.fn()} />)
    expect([...document.querySelectorAll('.sx-plot-axis')].map(el => el.textContent)).toEqual(['Height in metres', 'Time in seconds'])
    expect(document.querySelector('.sx-plot-canvas')!.getAttribute('aria-label')).toContain('Across: Time in seconds. Up: Height in metres.')
  })

  it('gives one line no name, and writes the names of several on the lines themselves', () => {
    const shown = (curves: unknown[]) => {
      const course = lesson([{ id: 'p', kind: 'plot', input: { ...line, curves } }])
      render(<CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="one" course={course} onNavigate={vi.fn()} />)
      const figure = document.querySelector('.sx-plot-figure')!
      const said = { plane: figure.querySelector('.sx-plot-labels')!.textContent, under: figure.querySelector('.sx-plot-foot')?.textContent ?? '' }
      cleanup()
      return said
    }
    const mine = { name: 'f', formula: 'm*x + b', label: 'Your line' }
    const alone = shown([mine])
    expect(alone.plane).not.toContain('Your line')
    expect(alone.under).not.toContain('Your line')
    const both = shown([mine, { name: 'g', formula: '3 - x', label: 'Ben' }])
    expect(both.plane).toMatch(/Your line/)
    expect(both.plane).toMatch(/Ben/)
    expect(both.under).not.toMatch(/Your line|Ben/)
  })

  it('a steep line stops at the edge of the plot', () => {
    const course = lesson([{ id: 'p', kind: 'plot', input: line }])
    render(<CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="one" course={course} onNavigate={vi.fn()} />)
    const group = document.querySelector('.sx-plot-curve')!.closest('g[clip-path]')
    const id = /^url\(#(.+)\)$/.exec(group?.getAttribute('clip-path') ?? '')?.[1]
    expect(document.getElementById(id!)?.querySelector('rect')).toBeTruthy()
  })

  it('draws half a circle all the way down to where it ends', () => {
    const half = { ...line, x: { min: -5, max: 5 }, y: { min: -5, max: 5 }, points: [], goal: undefined, curves: [{ name: 'top', formula: 'm*sqrt(1 - x^2/9.7)' }, { name: 'under', formula: '-top(x)' }], sliders: [{ name: 'm', label: 'Height', min: 1, max: 4, step: 1, start: 3 }] }
    const course = lesson([{ id: 'p', kind: 'plot', input: half }])
    render(<CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="one" course={course} onNavigate={vi.fn()} />)
    const ends = [...document.querySelectorAll('.sx-plot-curve')].map(el => (el.getAttribute('d')!.match(/-?[\d.]+/g) ?? []).map(Number)).map(at => [at.slice(0, 2), at.slice(-2)])
    expect(ends).toHaveLength(2)
    for (const end of [0, 1]) for (const way of [0, 1]) expect(ends[0]![end]![way]).toBeCloseTo(ends[1]![end]![way]!, 0)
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

  it('is worked from the curve itself, by keys too, when its words name no slider', () => {
    const course = lesson([{ id: 'p', kind: 'plot', input: { ...line, hint: 'Find the height of the line at x = 2.' } }])
    render(<CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="one" course={course} onNavigate={vi.fn()} />)
    expect(document.querySelectorAll('input[type=range]')).toHaveLength(0)
    const press = (name: string, key: string) => fireEvent.keyDown(screen.getByRole('slider', { name }), { key })
    press('Slope m', 'ArrowRight')
    press('Slope m', 'ArrowUp')
    press('Start b', 'End')
    expect(screen.getByRole('slider', { name: 'Start b' }).getAttribute('aria-valuetext')).toBe('4')
    for (let i = 0; i < 3; i++) press('Start b', 'ArrowDown')
    fireEvent.click(action())
    expect(screen.getByTestId('page-plot').getAttribute('data-mark')).toBe('right')
  })

  it('a plot with no goal is for exploring, not a question', () => {
    const page = { id: 'p', kind: 'plot', input: { ...line, goal: undefined } }
    const course = lesson([page])
    render(<CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="one" course={course} onNavigate={vi.fn()} />)
    expect(action().textContent).toBe('Continue')
    expect(taskOf(course.lessons[0]!.pages![0]! as never, siteLessonTypes)).toBe('Move it until it fits')
  })
})
