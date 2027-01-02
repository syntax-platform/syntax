import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readCourse } from '../courses/courseFile'
import { siteCourseFromDoc } from '../courses/fromDoc'
import { CourseRemakePage } from '../pages/CourseRemakePage'

const open = (draw: string[]) => {
  const parsed = readCourse({ schemaVersion: 1, kind: 'course', id: 'lines', name: 'Lines', lessons: [{ id: 'one', name: 'One', pages: [
    { id: 'p', kind: 'plot', input: { prompt: 'Graph both lines. Where do they meet?', x: { min: -3, max: 7 }, y: { min: -4, max: 6 }, draw } },
  ] }] })
  if (!parsed.ok) throw new Error(parsed.errors.join(' '))
  const course = siteCourseFromDoc(parsed.course.doc, { addedAt: 1 })
  render(<CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="one" course={course} onNavigate={vi.fn()} />)
}
const hand = (name: string) => screen.getByLabelText(new RegExp(`^Point ${name}, at`))
/** Moves a point with the arrow keys alone. */
const put = (name: string, x: number, y: number) => {
  const now = () => /at (\S+), (\S+)\. /.exec(hand(name).getAttribute('aria-label')!)!.slice(1).map(one => Number(one.replace('\u2212', '-')))
  const step = name === 'P' ? 0.5 : 1
  for (let i = 0; i < 60 && (now()[0] !== x || now()[1] !== y); i++) {
    const [ax, ay] = now() as [number, number]
    const sideways = Math.abs(ax - x) >= step && !(ay !== y && i % 2)
    fireEvent.keyDown(hand(name), { key: sideways ? (ax < x ? 'ArrowRight' : 'ArrowLeft') : ay < y ? 'ArrowUp' : 'ArrowDown' })
  }
  expect(now()).toEqual([x, y])
}
const check = () => fireEvent.click(screen.getByTestId('lesson-action'))
const now = () => document.querySelector('.sx-draw-line[aria-current]')?.textContent ?? ''

describe('a page of lines to draw', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => cleanup())

  it('goes from one line to the next and then to where they meet, with the keys alone', () => {
    open(['2x + 3y = 12', 'y = x - 1'])
    expect(now()).toContain('12')
    put('A', 0, 4)
    put('B', 3, 2)
    check()
    expect(now()).not.toContain('12')
    put('A', 1, 0)
    put('B', 4, 3)
    check()
    expect(now()).toBe('')
    put('P', 3, 2)
    check()
    expect(screen.getByTestId('lesson-note').textContent).toContain('Correct')
    expect(screen.queryByRole('group', { name: 'Where the lines meet' })).toBeNull()
  })

  it('puts a cross on the point that is wrong, and keeps the right one where it is', () => {
    open(['2x + 3y = 12', 'y = x - 1'])
    put('A', 0, 4)
    put('B', 3, 1)
    check()
    expect(document.querySelectorAll('.sx-plot-point[data-sign="right"]')).toHaveLength(1)
    expect(screen.queryByLabelText(/^Point A, at/)).toBeNull()
    expect(hand('B')).toBeTruthy()
    expect(screen.getByTestId('lesson-note').textContent!.replace(/\u00a0/g, ' ')).toContain('At (3, 1)')
  })

  it('never lets both points of a line stand in one place', () => {
    open(['y = x - 1'])
    put('A', 3, Number(/, (\S+)\. /.exec(hand('B').getAttribute('aria-label')!)![1]!.replace('\u2212', '-')))
    const before = hand('A').getAttribute('aria-label')
    fireEvent.keyDown(hand('A'), { key: 'ArrowRight' })
    expect(hand('A').getAttribute('aria-label')).toBe(before)
  })

  it('has an answer for lines that never meet', () => {
    open(['y = 2x + 1', 'y = 2x - 3'])
    put('A', 0, 1)
    put('B', 1, 3)
    check()
    put('A', 1, -1)
    put('B', 2, 1)
    check()
    fireEvent.click(within(screen.getByRole('group', { name: 'Where the lines meet' })).getByText('Nowhere'))
    expect(screen.queryByLabelText(/^Point P, at/)).toBeNull()
    check()
    expect(screen.getByTestId('lesson-note').textContent).toContain('Correct')
  })
})
