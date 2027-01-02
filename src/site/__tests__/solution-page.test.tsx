import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readCourse } from '../courses/courseFile'
import { siteCourseFromDoc } from '../courses/fromDoc'
import { siteLessonTypes } from '../course/lessonTypes'
import { onNote } from '../lesson/robot/told'
import { CourseRemakePage } from '../pages/CourseRemakePage'

// The ink is tldraw's, and jsdom has nothing to draw it on.
vi.mock('../lesson/parts/paper/Paper', () => ({ default: () => <div data-testid="paper-sheet" /> }))
vi.stubGlobal('CSS', { escape: (value: string) => value })

const begin = (working: 'paper' | 'typed' = 'paper', input = siteLessonTypes.get('solution')!.example) => {
  const pages = [{ id: 'p', kind: 'solution', input }]
  const parsed = readCourse({ schemaVersion: 1, kind: 'course', id: 'unit', name: 'Unit', lessons: [{ id: 'systems', name: 'Systems', pages }] })
  if (!parsed.ok) throw new Error(parsed.errors.join(' '))
  const course = siteCourseFromDoc(parsed.course.doc, { author: '', quietLine: '', addedAt: 1 })
  render(<CourseRemakePage course={course} courseId={course.id} lessonId="systems" fullPrefs={{ drawMode: false, working, showPlan: false, showHints: false, robot: 'talks', pace: '1' }} onFullPrefsChange={chosen} onNavigate={() => {}} onBack={() => {}} />)
}
const chosen = vi.fn()
const turn = () => act(async () => { fireEvent.click(screen.getByTestId('solution-switch')) })
/** The sheet that is typed line by line. */
const open = () => begin('typed')
const asked = () => screen.queryByTestId('make-digital-default')
const lines = () => screen.getAllByTestId('maths-line')
const now = () => document.activeElement as HTMLElement
/** Types where the keyboard is, as a learner does. */
const type = (text: string) => { for (const key of text) fireEvent.keyDown(now(), { key }) }
const press = (key: string, more: object = {}) => act(async () => { fireEvent.keyDown(now(), { key, ...more }) })
const write = async (...all: string[]) => { for (const line of all) { type(line); await press('Enter') } }
const phase = () => document.querySelector('.sx-lesson')!.getAttribute('data-phase')
const said = () => document.querySelector('.sx-sol-why')?.textContent ?? null
const ticked = () => [...document.querySelectorAll('.sx-sol-paper > ol > li')].map(line => !!line.querySelector('.sx-sol-tick'))
const wrong = () => [...document.querySelectorAll('.sx-sol-paper > ol > li')].findIndex(line => line.hasAttribute('data-wrong'))

afterEach(() => { cleanup(); localStorage.clear(); chosen.mockClear() })

describe('a written solution', () => {
  it('is worked from the first line to the answer with the keyboard alone', async () => {
    open()
    act(() => lines()[0]!.focus())
    await write('3x+2(2x-1)=12', '7x=14', 'x=2', 'y=3')
    expect(phase()).toBe('right')
    expect(screen.queryAllByTestId('maths-line')).toHaveLength(0)
  })

  it('says nothing while a line is typed, and shows the one that cannot be true when it is left', async () => {
    open()
    act(() => lines()[0]!.focus())
    await write('3x+2(2x-1)=12')
    type('3x+4x-1=12')
    expect(wrong()).toBe(-1)
    await press('Enter')
    expect(wrong()).toBe(1)
    expect(said()).toMatch(/multiplies everything/)
    expect(now()).toBe(lines()[1])
    type('0')
    expect(wrong()).toBe(-1)
  })

  it('has the robot say the reply to a wrong line, once', async () => {
    const heard: string[] = []
    const leaves = onNote(say => heard.push(say))
    open()
    act(() => lines()[0]!.focus())
    await write('3x+2(2x-1)=12', '3x+4x-1=12')
    leaves()
    expect(heard).toEqual([expect.stringMatching(/multiplies everything/)])
  })

  it('ticks a line that is true once it is left, and a bare value only with working over it', async () => {
    open()
    act(() => lines()[0]!.focus())
    type('3x+2(2x-1)=12')
    expect(ticked()).toEqual([false])
    await press('Enter')
    await write('m=5')
    expect(ticked()).toEqual([true, false, false])
    cleanup()
    localStorage.clear()
    open()
    act(() => lines()[0]!.focus())
    await write('x=2')
    expect(ticked()).toEqual([false, false])
  })

  it('keeps the line over an empty one while delete is held', async () => {
    open()
    act(() => lines()[0]!.focus())
    await write('7x=14')
    await press('Backspace', { repeat: true })
    expect(lines()).toHaveLength(2)
    await press('Backspace')
    expect(lines()).toHaveLength(1)
  })

  it('goes on past a wrong line when asked twice', async () => {
    open()
    act(() => lines()[0]!.focus())
    await write('3x=99')
    expect(lines()).toHaveLength(1)
    await press('Enter')
    expect(lines()).toHaveLength(2)
    expect(now()).toBe(lines()[1])
  })

  it('goes on in the wrong line when its reply is pressed, and keeps the keys', async () => {
    await open()
    await act(async () => { lines()[0]!.focus() })
    type('2+2=5')
    await press('Enter')
    await press('Enter')
    expect([wrong(), lines().indexOf(now())]).toEqual([0, 1])
    let moved = true
    await act(async () => { moved = fireEvent.mouseDown(document.querySelector('.sx-sol-why')!) })
    expect([moved, lines().indexOf(now())]).toEqual([false, 0])
  })

  it('brings a point to the graph with its tick, and draws the line that was checked', async () => {
    begin('typed', {
      prompt: 'A triangle has corners $A(-4, 1)$, $B(2, 5)$ and $C(4, -2)$. What is the equation of the median from $C$?', graph: ['ABC'], find: ['y'],
      solution: ['M = (-1, 3)', 'm = -1', 'y = -x + 2'], why: 'It goes from $C$ to the middle of $AB$.',
    })
    const graph = () => screen.getByTestId('solution-graph')
    const drawn = () => graph().querySelectorAll('.sx-plot-dot').length
    act(() => lines()[0]!.focus())
    const before = drawn()
    type('M=(-1,3)')
    expect(drawn()).toBe(before)
    await press('Enter')
    expect([ticked()[0], drawn()]).toEqual([true, before + 1])
    await write('y=-x+6')
    expect(phase()).toBe('hint')
    expect(graph().querySelectorAll('[data-dashed]')).toHaveLength(1)
  })

  it('leaves a line alone that it cannot judge', async () => {
    open()
    act(() => lines()[0]!.focus())
    await write('m=5')
    expect(wrong()).toBe(-1)
    expect(lines()).toHaveLength(2)
  })

  it('takes the answer alone, from somebody who worked on paper', async () => {
    open()
    act(() => lines()[0]!.focus())
    await write('x=2', 'y=3')
    expect(phase()).toBe('right')
  })

  it('takes back what was typed, and a line that was added', async () => {
    open()
    act(() => lines()[0]!.focus())
    await write('7x=14')
    expect(lines()).toHaveLength(2)
    await press('z', { ctrlKey: true })
    expect(lines()).toHaveLength(1)
    await press('y', { ctrlKey: true })
    expect(lines()).toHaveLength(2)
  })

  it('shows the answer beside what the learner wrote', async () => {
    open()
    act(() => lines()[0]!.focus())
    await write('x=5', 'y=9')
    expect(phase()).toBe('hint')
    await act(async () => { fireEvent.click(screen.getByTestId('lesson-action')) })
    act(() => lines()[1]!.focus())
    await press('Backspace')
    await write('8')
    expect(phase()).toBe('hint')
    await act(async () => { fireEvent.click(screen.getByTestId('lesson-show-answer')) })
    expect(screen.getAllByTestId('solution-still')).toHaveLength(5)
    fireEvent.click(screen.getByText('Your Lines'))
    expect(screen.getAllByTestId('solution-still').map(line => line.getAttribute('aria-label'))).toEqual(['x equals 5', 'y equals 8'])
  })
})

describe('on a phone', () => {
  const penAsked = () => screen.queryByTestId('pen-on-phone')
  /** The bar has no room for the key here, so it is a row of the menu. */
  const turn = async () => {
    await act(async () => { fireEvent.click(screen.getByTestId('lesson-menu')) })
    await act(async () => { fireEvent.click(screen.getByTestId('lesson-menu-solve')) })
  }
  beforeEach(() => { vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('max-width: 639px'), media: query, addEventListener: () => {}, removeEventListener: () => {} })) })
  afterEach(() => { vi.stubGlobal('matchMedia', undefined) })

  it('opens typed, and asks before it turns to the pen', async () => {
    begin()
    expect(screen.getByTestId('solution-sheet')).toBeTruthy()
    await turn()
    expect(penAsked()!.textContent).toContain('Not Recommended')
    expect(screen.queryByTestId('paper-sheet')).toBeNull()
    await act(async () => { fireEvent.click(screen.getByTestId('pen-on-phone-cancel')) })
    expect(screen.queryByTestId('paper-sheet')).toBeNull()
    await turn()
    await act(async () => { fireEvent.click(screen.getByTestId('pen-on-phone-confirm')) })
    await screen.findByTestId('paper-sheet')
    await turn()
    expect(screen.getByTestId('solution-sheet')).toBeTruthy()
    expect(asked()).toBeNull()
    expect(chosen).not.toHaveBeenCalled()
  })
})

describe('a question worked out by hand', () => {
  const paper = async () => { begin(); await screen.findByTestId('paper-sheet') }

  it('opens on paper, and only its final answer is typed and checked', async () => {
    await paper()
    expect(lines()).toHaveLength(2)
    act(() => lines()[0]!.focus())
    await write('2')
    expect(now()).toBe(lines()[1])
    await write('3')
    expect(phase()).toBe('right')
  })

  it('takes a value and never a letter', async () => {
    await paper()
    act(() => lines()[0]!.focus())
    type('2y')
    expect(lines()[0]!.getAttribute('aria-label')).toBe('Maths: 2')
    // "y =" stands before its place already.
    act(() => lines()[1]!.focus())
    type('y=3')
    expect(lines()[1]!.getAttribute('aria-label')).toBe('Maths: 3')
  })

  it('keeps the lines that were typed when the way is turned, and the answer goes with it', async () => {
    await paper()
    await turn()
    act(() => lines()[0]!.focus())
    await write('7x=14')
    type('x=2')
    await turn()
    await screen.findByTestId('paper-sheet')
    expect(lines()[0]!.getAttribute('aria-label')).toBe('Maths: 2')
    act(() => lines()[1]!.focus())
    type('3')
    await turn()
    expect(lines().map(line => line.getAttribute('aria-label'))).toEqual(['Maths: 7 x equals 14', 'Maths: x equals 2', 'Maths: y equals 3'])
  })

  it('asks the second time it is turned to typing, and not again', async () => {
    await paper()
    await turn()
    expect(asked()).toBeNull()
    await turn()
    await turn()
    expect(screen.getByTestId<HTMLInputElement>('make-digital-default-tick').checked).toBe(true)
    await act(async () => { fireEvent.click(screen.getByTestId('make-digital-default-cancel')) })
    expect(chosen).not.toHaveBeenCalled()
    await turn()
    await turn()
    expect(localStorage.getItem('syntax.solve-digitally.v1')).toBe('{"times":3,"settled":true}')
  })

  it('opens typed from then on when the answer is yes', async () => {
    await paper()
    await turn(); await turn(); await turn()
    await act(async () => { fireEvent.click(screen.getByTestId('make-digital-default-confirm')) })
    expect(chosen).toHaveBeenCalledWith({ working: 'typed' })
  })
  it('makes the way that is open the default from the menu, and leaves the page as it is', async () => {
    await paper()
    const item = async () => { await act(async () => { fireEvent.click(screen.getByTestId('lesson-menu')) }); return screen.getByTestId('lesson-menu-working') }
    const always = await item()
    expect([always.textContent, always.getAttribute('aria-checked')]).toEqual(['Always Open on Paper', 'true'])
    await act(async () => { fireEvent.click(always) })
    expect(chosen).toHaveBeenLastCalledWith({ working: 'typed' })
    expect(screen.getByTestId('paper-sheet')).toBeTruthy()
    await turn()
    const typed = await item()
    expect([typed.textContent, typed.getAttribute('aria-checked')]).toEqual(['Always Open Digitally', 'false'])
    await act(async () => { fireEvent.click(typed) })
    expect(chosen).toHaveBeenLastCalledWith({ working: 'typed' })
    expect(screen.getByTestId('solution-sheet')).toBeTruthy()
  })

  it('keeps the place of the keys under the answer before and after one is written in', async () => {
    await paper()
    const keys = () => document.querySelector('.sx-sol-finals > .sx-sol-keys')!
    expect(keys().hasAttribute('data-gone')).toBe(true)
    act(() => lines()[0]!.focus())
    expect(keys().hasAttribute('data-gone')).toBe(false)
    act(() => lines()[0]!.blur())
    expect(keys()).toBeTruthy()
  })
})
