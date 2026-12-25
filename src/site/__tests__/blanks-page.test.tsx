import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { withDoc } from '../courses/fromDoc'
import { CourseRemakePage } from '../pages/CourseRemakePage'

const input = { prompt: 'Finish the sentence.', text: 'Most were sold on ___, and then sales ___.', answers: ['Wed', 'fell'], extra: [], instead: [['Mon'], ['rose']], why: '23, then 9.' }
const page = { id: 'say', kind: 'fill-gaps', before: [{ figure: { type: 'bars' as const, title: 'Cups', bars: [{ label: 'Mon', value: 12 }, { label: 'Wed', value: 23 }, { label: 'Thu', value: 9 }] } }], input }

const open = () => render(<CourseRemakePage onBack={() => {}} courseId="blanks" lessonId="one" onNavigate={vi.fn()} course={withDoc({
  id: 'blanks', name: 'Blanks', subject: 'Maths', author: 'Syntax', quietLine: 'Blanks.',
  cover: { hue: 'blue', art: 'arc', description: 'An arc' }, lessons: [{ id: 'one', name: 'One', pages: [page] }],
  progress: { completedLessonIds: [], lastOpenedLessonId: null, lastOpenedAt: null, finishedAt: null }, addedAt: 1, enabled: true, isSample: false,
})} />)
const words = () => [...document.querySelectorAll<HTMLElement>('.sx-tiles-own[data-open] .sx-tile')]
const put = (word: string) => fireEvent.click(words().find(tile => tile.textContent === word)!)
const press = () => fireEvent.click(screen.getByTestId('lesson-action'))
const lit = () => [...document.querySelectorAll('.sx-figure-col')].map(bar => bar.getAttribute('data-lit'))

describe('A sentence whose gaps have words of their own', () => {
  afterEach(() => { cleanup(); localStorage.clear() })

  it('opens one gap at a time with its words, and says a wrong part back', () => {
    open()
    expect(words().map(tile => tile.textContent)).toEqual(['Mon', 'Wed'])
    put('Mon')
    expect(words().map(tile => tile.textContent)).toEqual(['fell', 'rose'])
    put('fell')
    expect(lit()).toEqual([null, null, null])
    press()
    expect(lit()).toEqual(['', null, null])
    expect(screen.getByTestId('page-hint').textContent).toBe('"Most were sold on Mon"? That is not so.')
    press()
    expect(words().map(tile => tile.textContent)).toEqual(['Mon', 'Wed'])
    put('Wed')
    press()
    expect(lit()).toEqual([null, '', null])
    expect(screen.getByTestId('lesson-action').dataset.label).toBe('Continue')
  })
})
