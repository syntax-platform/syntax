import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readCourse } from '../courses/courseFile'
import { siteCourseFromDoc } from '../courses/fromDoc'
import { siteLessonTypes } from '../course/lessonTypes'
import { CourseRemakePage } from '../pages/CourseRemakePage'

vi.stubGlobal('CSS', { escape: (value: string) => value })

const open = () => {
  const pages = [{ id: 'p', kind: 'solution', input: siteLessonTypes.get('solution')!.example }]
  const parsed = readCourse({ schemaVersion: 1, kind: 'course', id: 'unit', name: 'Unit', lessons: [{ id: 'systems', name: 'Systems', pages }] })
  if (!parsed.ok) throw new Error(parsed.errors.join(' '))
  const course = siteCourseFromDoc(parsed.course.doc, { author: '', quietLine: '', addedAt: 1 })
  render(<CourseRemakePage course={course} courseId={course.id} lessonId="systems" onNavigate={() => {}} onBack={() => {}} />)
}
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

afterEach(() => { cleanup(); localStorage.clear() })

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
