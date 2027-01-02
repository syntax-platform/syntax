import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { withDoc } from '../courses/fromDoc'
import { CourseRemakePage } from '../pages/CourseRemakePage'

const bars = [{ label: 'Mon', value: 12 }, { label: 'Wed', value: 23 }, { label: 'Thu', value: 9 }]
const page = (choices: object[]) => ({ id: 'cups', kind: 'choose-one', before: [{ figure: { type: 'bars' as const, title: 'Cups', bars } }], input: { prompt: 'Did Wednesday sell more than Monday and Thursday together?', choices, answer: 'y', why: 'It did.' } })
const yes = { id: 'y', label: 'Yes', shows: 'Wed > Mon + Thu' }
const no = { id: 'n', label: 'No', shows: 'Wed < Mon + Thu' }

const open = (choices: object[]) => render(<CourseRemakePage onBack={() => {}} courseId="bars" lessonId="one" onNavigate={vi.fn()} course={withDoc({
  id: 'bars', name: 'Bars', subject: 'Maths', author: 'Syntax', quietLine: 'Bars.',
  cover: { hue: 'blue', art: 'parabola', description: 'An arc' }, lessons: [{ id: 'one', name: 'One', pages: [page(choices)] }],
  progress: { completedLessonIds: [], lastOpenedLessonId: null, lastOpenedAt: null, finishedAt: null }, addedAt: 1, enabled: true, isSample: false,
})} />)
const look = () => screen.getByTestId('bars').dataset.look
const tile = (id: string) => screen.getByTestId(`page-choice-${id}`)
const note = () => screen.getByTestId('lesson-note').textContent!.replace(/\s/g, ' ')
const press = () => fireEvent.click(screen.getByTestId('lesson-action'))

describe('A bar chart above a question', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { cleanup(); localStorage.clear(); vi.useRealTimers() })

  it('shows what a learner said before the truth, where one miss ends the question', () => {
    open([yes, no])
    fireEvent.click(tile('n'))
    press()
    expect(look()).toBe('again')
    expect(tile('n').dataset.look).toBe('again')
    expect(tile('y').dataset.look).toBe('quiet')
    expect(note()).toContain('Wednesday is 23.')
    expect(note()).not.toContain('The Answer Is')
    act(() => { vi.advanceTimersByTime(3000) })
    expect(look()).toBe('shown')
    expect(note()).toContain('The Answer Is Yes')
    expect(tile('n').dataset.look).toBe('tried')
  })

  it('answers in words, and keeps a pale trace while the learner tries again', () => {
    open([yes, no, { id: 'm', label: 'They are the same', shows: 'Wed = Mon + Thu' }])
    expect(look()).toBe('asking')
    fireEvent.click(tile('m'))
    press()
    expect(look()).toBe('again')
    expect(screen.getByTestId('page-hint').textContent!.replace(/\s/g, ' ')).toBe('Wednesday is 23. Monday and Thursday come to 21, 2 less.')
    press()
    expect(look()).toBe('past')
    fireEvent.click(tile('y'))
    expect(look()).toBe('past')
    press()
    expect(look()).toBe('right')
  })
})
