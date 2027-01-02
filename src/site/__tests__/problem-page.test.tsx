import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setLabEnabled } from '../core/labs'
import { readCourse } from '../courses/courseFile'
import { siteCourseFromDoc } from '../courses/fromDoc'
import { siteLessonTypes } from '../course/lessonTypes'
import { CourseRemakePage } from '../pages/CourseRemakePage'

vi.stubGlobal('CSS', { escape: (value: string) => value })

const median = siteLessonTypes.get('problem')!.example as object
const open = (stage: string, input: object = median) => show([{ id: 'p', kind: 'problem', input: { ...input, stage } }])
const show = (pages: object[], others: object[] = []) => {
  const parsed = readCourse({ schemaVersion: 1, kind: 'course', id: 'unit', name: 'Unit', lessons: [{ id: 'medians', name: 'Medians', pages }, ...others] })
  if (!parsed.ok) throw new Error(parsed.errors.join(' '))
  const course = siteCourseFromDoc(parsed.course.doc, { author: '', quietLine: '', addedAt: 1 })
  render(<CourseRemakePage course={course} courseId={course.id} lessonId="medians" fullPrefs={{ drawMode: false, working: 'paper', showPlan: false, showHints: true, robot: 'talks', pace: '1' }} onNavigate={() => {}} onBack={() => {}} />)
}
const button = () => screen.getByTestId('lesson-action')
const boxes = () => within(screen.getByTestId('page-problem')).getAllByRole('textbox')
const type = (at: number, text: string) => { for (const key of text) fireEvent.keyDown(boxes()[at]!, { key }) }

beforeEach(() => { setLabEnabled('planProblems', true) })
afterEach(() => { cleanup(); localStorage.clear() })

it('is left out of its lesson until its Lab is on', () => {
  setLabEnabled('planProblems', false)
  open('guided')
  expect(screen.queryByTestId('page-problem')).toBeNull()
  expect(screen.getByTestId('lesson-empty')).toBeTruthy()
})

it('solves a problem a line at a time, and any line can be looked at again', () => {
  open('worked')
  expect(button().textContent).toBe('Next Step')
  expect(screen.getAllByText('Find the slope of CM').length).toBeGreaterThan(0)
  for (let i = 0; i < 3; i++) fireEvent.click(button())
  expect(button().textContent).toBe('Continue')
  fireEvent.click(screen.getByRole('button', { name: /Find the midpoint M of AB/ }))
  expect(document.querySelector('.sx-plan-real [data-look=now]')?.textContent).toContain('Find the midpoint M of AB')
})

it('goes to the next line when one is right, with the keyboard in its box', async () => {
  open('guided')
  type(0, '-1')
  // Check goes to the number that is missing, and judges nothing.
  await act(async () => { fireEvent.click(button()) })
  expect(document.activeElement).toBe(boxes()[1])
  expect(screen.getByTestId('lesson-note').textContent).toBe('')
  type(1, '3')
  fireEvent.click(button())
  expect(boxes()).toHaveLength(1)
  expect(boxes()[0]!.getAttribute('aria-label')).toBe('Find the slope of CM: empty.')
  expect(document.activeElement).toBe(boxes()[0])
  type(0, '1')
  fireEvent.click(button())
  expect(screen.getByTestId('lesson-note').textContent).toContain('this line falls')
})

it('opens the formulas with F, closes them with F, and leaves what was typed', () => {
  open('guided')
  type(0, '-1')
  expect(screen.getByTestId('lesson-formulas')).toBeTruthy()
  fireEvent.keyDown(boxes()[0]!, { key: 'f' })
  const sheet = screen.getByTestId('lesson-formulas-sheet')
  expect(within(sheet).getByText('Midpoint')).toBeTruthy()
  expect(within(sheet).queryByText('Length')).toBeNull()
  fireEvent.click(within(sheet).getByText('Plans'))
  expect(within(sheet).getByText('Find the slope of CM')).toBeTruthy()
  fireEvent.keyDown(sheet, { key: 'F' })
  expect(screen.getByTestId('lesson-formulas').getAttribute('aria-expanded')).toBe('false')
  expect(boxes()[0]!.getAttribute('aria-label')).toContain('minus 1')
})

it('has no formulas in a lesson without problems, and F does nothing there', () => {
  show([{ id: 'look', kind: 'text', input: { body: 'Read.' } }])
  expect(screen.queryByTestId('lesson-formulas')).toBeNull()
  fireEvent.keyDown(document.body, { key: 'f' })
  expect(screen.queryByTestId('lesson-formulas-sheet')).toBeNull()
})

it('keeps the plan closed when it is tried alone, and fills it in at the end', () => {
  open('try')
  const plan = screen.getByTestId('plan-open')
  expect(plan.getAttribute('aria-expanded')).toBe('false')
  expect(screen.queryByText('Find the slope of CM')).toBeNull()
  fireEvent.click(plan)
  expect(screen.getByText('Find the slope of CM')).toBeTruthy()
  fireEvent.click(plan)
  type(0, '-x+2')
  fireEvent.click(button())
  expect(screen.getByTestId('lesson-note').textContent).toContain('Correct')
  expect(document.querySelectorAll('.sx-plan-row[data-look=done]')).toHaveLength(3)
})

it('asks what is true, and more than one thing can be', () => {
  open('try', {
    prompt: 'What do the diagonals of A(5, 3), B(0, 3), C(-3, -1), D(2, -1) do?', points: { A: [5, 3], B: [0, 3], C: [-3, -1], D: [2, -1] },
    plan: [{ do: 'Say what is true', choose: [{ say: 'They cross at 90°', if: 'AC perpendicular BD' }, { say: 'They are the same length', if: 'AC equals BD' }] }],
  })
  fireEvent.click(screen.getByRole('checkbox', { name: /same length/ }))
  fireEvent.click(button())
  expect(screen.getByTestId('lesson-note').textContent).toContain('not the same length')
  fireEvent.click(button())
  fireEvent.click(screen.getByRole('checkbox', { name: /same length/ }))
  fireEvent.click(screen.getByRole('checkbox', { name: /90/ }))
  fireEvent.click(button())
  expect(screen.getByTestId('lesson-note').textContent).toContain('Correct')
})

it('takes what is typed wherever the keyboard stands, as Safari leaves it after a click', () => {
  open('guided')
  const behind = screen.getByTestId('page-lesson-remake')
  for (const key of ['-', '1']) fireEvent.keyDown(behind, { key })
  expect(boxes()[0]!.getAttribute('aria-label')).toContain('minus 1')
})

it('names the stage in the bar, in place of the page number', () => {
  const read = { id: 'look', kind: 'text', input: { body: 'A corner and the middle across from it.' } }
  show([read, { id: 'a', kind: 'problem', input: { ...median, stage: 'worked' } }, { id: 'b', kind: 'problem', input: { ...median, stage: 'try' } }])
  const bar = screen.getByTestId('lesson-page-bar')
  expect(bar.textContent).toBe('See It')
  expect(bar.getAttribute('aria-valuetext')).toBe('See It, page 1 of 3')
  fireEvent.click(button())
  expect(bar.textContent).toBe('Worked Example')
  for (let i = 0; i < 4; i++) fireEvent.click(button())
  type(0, '-x+2')
  fireEvent.click(button())
  // The name stays while the page says Correct.
  expect(bar.textContent).toBe('Try It Yourself')
  expect(bar.querySelector('[data-named]')?.getAttribute('data-look')).toBe('first')
})

describe('on a phone', () => {
  const real = window.matchMedia
  beforeEach(() => { window.matchMedia = ((query: string) => ({ media: query, matches: /max-width: 639px\)$/.test(query), addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia })
  afterEach(() => { window.matchMedia = real })

  it('shows one step, what it uses and where it is, and the plan when that is pressed', () => {
    open('guided')
    expect(screen.getByTestId('plan-open').textContent).toBe('1 of 3')
    expect(screen.getByText('Midpoint M of AB')).toBeTruthy()
    // The points that this step uses show their numbers, and any other does while it is pressed.
    const names = () => [...document.querySelectorAll('.sx-plot-labels text[data-point]')].map(text => text.textContent)
    expect(names()).toEqual(['A(1,\u00a05)', 'B(\u22123,\u00a01)', 'C'])
    fireEvent.click(screen.getByRole('button', { name: 'C, 3, -1' }))
    expect(names()).toContain('C(3,\u00a0\u22121)')
    fireEvent.click(screen.getByRole('button', { name: 'C, 3, -1' }))
    expect(names()).toContain('C')
    expect(document.querySelector('.sx-plan-row')).toBeNull()
    fireEvent.click(screen.getByTestId('plan-open'))
    expect(document.querySelectorAll('.sx-plan-row')).toHaveLength(3)
    fireEvent.click(screen.getByTestId('plan-open'))
    expect(document.activeElement).toBe(boxes()[0])
  })

  it('keeps the number keys away until a box is pressed, and puts them away again', () => {
    open('guided')
    const keys = () => document.querySelector('.sx-pad')
    const pressNothing = () => { const nothing = document.querySelector('.sx-question')!; fireEvent.pointerDown(nothing); fireEvent.click(nothing) }
    expect(keys()).toBeNull()
    fireEvent.click(boxes()[1]!)
    expect(keys()).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'C, 3, -1' }))
    expect(keys()).toBeTruthy()
    pressNothing()
    expect(keys()).toBeNull()
    // What is typed brings them back, and they stay for the next line.
    type(0, '-1')
    type(1, '3')
    expect(keys()).toBeTruthy()
    fireEvent.click(button())
    expect(boxes()).toHaveLength(1)
    expect(keys()).toBeTruthy()
  })

  it('puts the number keys away for a hint, which lies where they are, and gives them back', () => {
    open('guided')
    const keys = () => document.querySelector('.sx-pad'), fits = vi.fn()
    fireEvent.click(boxes()[0]!)
    expect(keys()).toBeTruthy()
    document.querySelector('.sx-lesson-stage')!.addEventListener('sx-refit', fits)
    fireEvent.click(screen.getByTestId('lesson-hint'))
    expect(keys()).toBeNull()
    // The graph makes room, so that the question is not pushed away.
    expect(fits).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByTestId('lesson-hint'))
    expect(keys()).toBeTruthy()
    // What is typed closes the hint, and the keys come for it.
    fireEvent.click(screen.getByTestId('lesson-hint'))
    type(0, '1')
    expect(screen.getByTestId('lesson-note').textContent).toBe('')
    expect(keys()).toBeTruthy()
  })

  it('shows a shape as large as it can where it is said what is true: no axes, no numbers of its corners, and under Not Yet no heading', () => {
    open('try', {
      prompt: 'What do the diagonals of A(5, 3), B(0, 3), C(-3, -1), D(2, -1) do?', points: { A: [5, 3], B: [0, 3], C: [-3, -1], D: [2, -1] },
      plan: [{ do: 'Say what is true', choose: [{ say: 'They cross at 90°', if: 'AC perpendicular BD' }, { say: 'They are the same length', if: 'AC equals BD' }] }],
    })
    expect(document.querySelector('.sx-question')!.textContent).toContain('What do the diagonals of A, B, C, D do?')
    expect(document.querySelector('.sx-plot-numbers text')).toBeNull()
    expect(screen.getByText('Say what is true')).toBeTruthy()
    fireEvent.click(screen.getByRole('checkbox', { name: /same length/ }))
    fireEvent.click(button())
    expect(screen.queryByText('Say what is true')).toBeNull()
    fireEvent.click(button())
    expect(screen.getByText('Say what is true')).toBeTruthy()
  })

  it('shows only what was picked under Not Yet, and every choice again after Try Again', () => {
    open('try', {
      prompt: 'What do the diagonals of A(5, 3), B(0, 3), C(-3, -1), D(2, -1) do?', points: { A: [5, 3], B: [0, 3], C: [-3, -1], D: [2, -1] },
      plan: [{ do: 'Say what is true', choose: [{ say: 'They cross at 90°', if: 'AC perpendicular BD' }, { say: 'They are the same length', if: 'AC equals BD' }] }],
    })
    fireEvent.click(screen.getByRole('checkbox', { name: /same length/ }))
    fireEvent.click(button())
    expect(screen.getAllByRole('checkbox').map(one => one.textContent)).toEqual([expect.stringContaining('same length')])
    fireEvent.click(button())
    expect(screen.getAllByRole('checkbox')).toHaveLength(2)
  })

  it('leaves the graph and the answer when it is right, with the plan one press away', () => {
    open('try')
    expect(document.querySelector('.sx-pad')).toBeNull()
    type(0, '-x+2')
    fireEvent.click(button())
    expect(document.querySelector('.sx-pad')).toBeNull()
    expect(document.querySelector('.sx-plan-row')).toBeNull()
    fireEvent.click(screen.getByTestId('plan-open'))
    expect(document.querySelectorAll('.sx-plan-row[data-look=done]')).toHaveLength(3)
  })
})
