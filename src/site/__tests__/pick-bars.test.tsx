import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { withDoc } from '../courses/fromDoc'
import { CourseRemakePage } from '../pages/CourseRemakePage'

const bars = [{ label: 'Mon', value: 12 }, { label: 'Tue', value: 17 }, { label: 'Wed', value: 23 }]
const days = [{ id: 'wed', label: 'Wed' }, { id: 'mon', label: 'Mon', hint: 'Monday stops at 12.' }, { id: 'tue', label: 'Tue' }]
const open = (choices: object[]) => render(<CourseRemakePage onBack={() => {}} courseId="bars" lessonId="one" onNavigate={vi.fn()} course={withDoc({
  id: 'bars', name: 'Bars', subject: 'Maths', author: 'Syntax', quietLine: 'Bars.',
  cover: { hue: 'blue', art: 'parabola', description: 'An arc' },
  lessons: [{ id: 'one', name: 'One', pages: [{ id: 'cups', kind: 'choose-many', before: [{ figure: { type: 'bars' as const, title: 'Cups', bars } }], input: { prompt: 'Which days sold more than 15 cups?', choices, answers: ['wed', 'tue'], why: 'Both are over 15.' } }] }],
  progress: { completedLessonIds: [], lastOpenedLessonId: null, lastOpenedAt: null, finishedAt: null }, addedAt: 1, enabled: true, isSample: false,
})} />)
const on = (id: string) => screen.getByTestId(`many-${id}`).getAttribute('aria-checked')
const bar = (at: number) => document.querySelectorAll<HTMLElement>('.sx-figure-col')[at]!.querySelector('button')!
const marked = () => [...document.querySelectorAll('.sx-figure-col')].map(col => col.getAttribute('data-is') === 'picked')

describe('A bar chart whose bars are the answers', () => {
  afterEach(() => { cleanup(); localStorage.clear() })

  it('has no answers under it: a bar is pressed, and pressed again to take it back', () => {
    open(days)
    expect(screen.getAllByRole('checkbox').map(one => one.getAttribute('aria-label'))).toEqual(['Mon, 12', 'Tue, 17', 'Wed, 23'])
    fireEvent.click(bar(2))
    fireEvent.click(bar(0))
    expect(on('mon')).toBe('true')
    fireEvent.click(bar(0))
    expect(on('mon')).toBe('false')
    expect(marked()).toEqual([false, false, true])
  })

  it('is one stop for the keyboard, and the arrows go from bar to bar', () => {
    open(days)
    const stops = () => screen.getAllByRole('checkbox').map(one => one.tabIndex)
    expect(stops()).toEqual([0, -1, -1])
    bar(0).focus()
    fireEvent.keyDown(bar(0), { key: 'ArrowRight' })
    expect(document.activeElement).toBe(bar(1))
    expect(stops()).toEqual([-1, 0, -1])
    fireEvent.keyDown(document.body, { key: '3' })
    expect(on('wed')).toBe('true')
  })

  it('cannot be changed once it is right', () => {
    open(days)
    fireEvent.click(bar(1))
    fireEvent.click(bar(2))
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect(screen.getByTestId('lesson-note').textContent).toContain('Correct')
    fireEvent.click(bar(0))
    expect(on('mon')).toBe('false')
  })

  it('says the same as the answers once the answer is shown', () => {
    open(days)
    fireEvent.click(bar(0))
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect(document.querySelector('.sx-figure-col')!.getAttribute('data-is')).toBe('again')
    fireEvent.click(screen.getByTestId('lesson-action'))
    fireEvent.click(screen.getByTestId('lesson-action'))
    fireEvent.click(screen.getByTestId('lesson-show-answer'))
    expect([...document.querySelectorAll('.sx-figure-col')].map(col => col.getAttribute('data-is'))).toEqual(['tried', 'shown', 'shown'])
  })

  it('stays a picture where the answers are not the bars one for one', () => {
    open([...days, { id: 'none', label: 'None of them' }])
    expect(document.querySelector('.sx-figure-bars button')).toBeNull()
    fireEvent.click(screen.getByTestId('many-wed'))
    expect(marked()).toEqual([false, false, false])
  })
})
