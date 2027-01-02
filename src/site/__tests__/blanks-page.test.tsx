import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { withDoc } from '../courses/fromDoc'
import { CourseRemakePage } from '../pages/CourseRemakePage'

const input = { prompt: 'Finish the sentence.', text: 'Most were sold on ___, and then sales ___.', answers: ['Wed', 'fell'], extra: [], instead: [['Mon'], ['rose']], why: '23, then 9.' }
const page = { id: 'say', kind: 'fill-gaps', before: [{ figure: { type: 'bars' as const, title: 'Cups', bars: [{ label: 'Mon', value: 12 }, { label: 'Wed', value: 23 }, { label: 'Thu', value: 9 }] } }], input }

const open = (one: object = page) => render(<CourseRemakePage onBack={() => {}} courseId="blanks" lessonId="one" onNavigate={vi.fn()} course={withDoc({
  id: 'blanks', name: 'Blanks', subject: 'Maths', author: 'Syntax', quietLine: 'Blanks.',
  cover: { hue: 'blue', art: 'parabola', description: 'An arc' }, lessons: [{ id: 'one', name: 'One', pages: [one as typeof page] }],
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

  it('draws maths on a tile, in the tray and in its gap, and reads it out in words', () => {
    open({ id: 'say', kind: 'fill-gaps', input: { prompt: 'Finish it.', text: 'I ate ___ of it.', answers: ['$\\frac{1}{4}$'], extra: ['half'] } })
    const tile = document.querySelector<HTMLElement>('[data-tile="t1"]')!
    expect(tile.querySelector('.mfrac')).not.toBeNull()
    expect(tile.getAttribute('aria-label')).not.toMatch(/[$\\]/)
    fireEvent.click(tile)
    expect(document.querySelector('[data-space="1"] > [data-live] .mfrac')).not.toBeNull()
  })

  it('leaves a $ on a tile of code as it is', () => {
    open({ id: 'say', kind: 'fill-gaps', input: { prompt: 'Finish it.', language: 'text', text: 'echo ___', answers: ['$a$'], extra: ['b'] } })
    expect(document.querySelector('[data-tile="t1"]')!.textContent).toBe('$a$')
  })

  it('is gone through with the arrows, and Backspace takes out the last word put in', () => {
    open({ id: 'say', kind: 'fill-gaps', input: { prompt: 'Finish it.', text: '___ and ___.', answers: ['b', 'c'], extra: ['a'] } })
    const tile = (id: string) => document.querySelector<HTMLElement>(`[data-tile="${id}"]`)!
    const key = (name: string) => fireEvent.keyDown(document.activeElement!, { key: name })
    tile('t1').focus()
    key('ArrowRight')
    expect(document.activeElement).toBe(tile('t2'))
    fireEvent.click(tile('t2'))
    expect(document.querySelector('[data-space="1"]')!.hasAttribute('data-holds')).toBe(true)
    key('Backspace')
    expect(document.querySelector('[data-space="1"]')!.hasAttribute('data-holds')).toBe(false)
  })
})
