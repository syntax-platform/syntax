import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { NumberLine } from '@syntax-platform/course'
import { withDoc } from '../courses/fromDoc'
import { CourseRemakePage } from '../pages/CourseRemakePage'

const line: NumberLine = { type: 'number-line', low: -5, high: 6, step: 1, marks: [{ at: -3, name: 'Dawn' }, { at: 4, name: 'Noon' }], hop: { from: -3, to: 4 } }
const choices = [['a', '1 degree'], ['b', '4 degrees'], ['c', '7 degrees']].map(([id, label]) => ({ id, label, hint: 'Start at dawn.' }))
const page = { id: 'warmer', kind: 'choose-one', before: [{ figure: line }], input: { prompt: 'How much warmer did it get?', choices, answer: 'c', why: 'Three to zero, then four.' } }

const open = (shown = page) => render(<CourseRemakePage onBack={() => {}} courseId="line" lessonId="one" onNavigate={vi.fn()} course={withDoc({
  id: 'line', name: 'Line', subject: 'Maths', author: 'Syntax', quietLine: 'A line.',
  cover: { hue: 'blue', art: 'arc', description: 'An arc' }, lessons: [{ id: 'one', name: 'One', pages: [shown] }],
  progress: { completedLessonIds: [], lastOpenedLessonId: null, lastOpenedAt: null, finishedAt: null }, addedAt: 1, enabled: true, isSample: false,
})} />)
const picture = () => screen.getByTestId('number-line')
const heard = () => picture().querySelector('[role="status"]')!.textContent
const piece = () => picture().querySelector<HTMLElement>('.sx-line-laid:not([data-gone])')
const pick = (id: string) => fireEvent.click(screen.getByTestId(`page-choice-${id}`))
const press = () => fireEvent.click(screen.getByTestId('lesson-action'))

describe('A picture above a question', () => {
  afterEach(() => { cleanup(); localStorage.clear() })

  it('draws an answer once it is checked, and never before', () => {
    open()
    pick('a')
    expect(piece()).toBeNull()
    expect(heard()).toBe('')
    press()
    expect(piece()!.textContent).toBe('1')
    expect(picture().dataset.look).toBe('again')
    expect(heard()).toBe('A hop of 1 from Dawn lands on −2, 6 short of Noon.')
    press()
    expect(piece()).toBeNull()
    pick('c')
    press()
    expect(picture().dataset.look).toBe('right')
    expect(piece()!.textContent).toBe('7')
    expect(heard()).toBe('A hop of 7 from Dawn lands on Noon.')
  })
  it('keeps the end of the goal in sight of an answer that goes past it', () => {
    const longer = choices.map(choice => choice.id === 'b' ? { ...choice, label: '9 degrees' } : choice)
    open({ ...page, input: { ...page.input, choices: longer } })
    const ends = () => [...picture().querySelectorAll('.sx-rail-mark')].map(mark => mark.textContent)
    expect(ends()).toEqual(['−3Dawn', '4Noon'])
    pick('b')
    press()
    expect(ends()).toEqual(['−3Dawn', '4Noon'])
  })

  it('fills in the name an answer says', () => {
    const cities = [['a', 'Dawn'], ['b', 'Noon'], ['c', 'Dusk']].map(([id, label]) => ({ id, label, hint: 'Further left is colder.' }))
    open({ ...page, before: [{ figure: { ...line, marks: [...line.marks, { at: 6, name: 'Dusk' }], hop: undefined } }], input: { prompt: 'Which was colder?', choices: cities, answer: 'a', why: 'It is further left.' } })
    const lit = () => [...picture().querySelectorAll<HTMLElement>('.sx-rail-mark[data-look]')].map(name => [name.textContent, name.dataset.look])
    pick('b')
    expect(lit()).toEqual([])
    press()
    expect(lit()).toEqual([['4Noon', 'again']])
    press()
    pick('a')
    press()
    expect(lit()).toEqual([['−3Dawn', 'right']])
  })
  it('is itself the answers where each has its place, and says which are wrong', () => {
    open({ ...page, kind: 'choose-many', before: [{ figure: { ...line, hop: undefined } }], input: { prompt: 'When was it below zero?', choices: [{ id: 'c', label: '6', hint: 'Six is above.' }, { id: 'a', label: 'Dawn' }, { id: 'b', label: 'Noon', hint: 'Noon is above.' }], answers: ['a'], why: 'Only dawn is left of zero.' } } as unknown as typeof page)
    const block = (id: string) => screen.getByTestId(`many-${id}`)
    expect(picture().contains(block('a'))).toBe(true)
    // The keys go along the line, whatever order the answers were written in.
    expect(screen.getAllByRole('checkbox').map(one => one.textContent)).toEqual(['Dawn', 'Noon', '6'])
    for (const id of ['a', 'b']) fireEvent.click(block(id))
    press()
    expect(['a', 'b', 'c'].map(id => block(id).dataset.look)).toEqual(['picked', 'again', undefined])
    expect(block('b').getAttribute('aria-label')).toMatch(/^Noon, /)
  })

  it('walks an order along the line', () => {
    open({ ...page, kind: 'put-in-order', before: [{ figure: { ...line, marks: [...line.marks, { at: 6, name: 'Dusk' }], hop: undefined } }], input: { prompt: 'Order them from cold to warm.', items: [{ id: 'a', label: 'Dawn' }, { id: 'b', label: 'Noon' }, { id: 'c', label: 'Dusk' }], why: 'Left is colder.' } } as unknown as typeof page)
    const first = screen.getByTestId(`order-${document.querySelector('.sx-order-list')!.getAttribute('data-order')!.split(' ')[0]}`)
    fireEvent.keyDown(first, { key: 'ArrowDown' })
    press()
    expect(picture().querySelectorAll('.sx-line-turns i')).toHaveLength(2)
    expect(heard()).toMatch(/^On the line you go from /)
  })
})
