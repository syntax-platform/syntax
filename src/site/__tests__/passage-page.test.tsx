import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LessonPlayer } from '../create/aiWindow/LessonPlayer'
import { withDoc } from '../courses/fromDoc'
import { CourseRemakePage } from '../pages/CourseRemakePage'

const sentences = Array.from({ length: 6 }, (_, i) => `Sentence ${i + 1} is here for the reader to read slowly.`)
const passage = { id: 'read', kind: 'passage', input: { title: 'Six', author: 'Nobody', text: sentences.join(' ') } }
const ask = (id: string, mark?: string) => ({
  id, kind: 'choose-one', ...(mark ? { mark } : {}),
  input: { prompt: `Question ${id}?`, choices: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B', hint: 'No.' }], answer: 'a', why: 'Because.' },
})
const pages = [passage, ask('one', 'Sentence 4 is here'), ask('two')]

function open(lesson = pages) {
  const course = withDoc({
    id: 'reading', name: 'Reading', subject: 'English', author: 'Syntax', quietLine: 'A line.',
    cover: { hue: 'blue', art: 'arc', description: 'An arc' }, lessons: [{ id: 'one', name: 'One', pages: lesson }],
    progress: { completedLessonIds: [], lastOpenedLessonId: null, lastOpenedAt: null, finishedAt: null }, addedAt: 1, enabled: true, isSample: false,
  })
  return render(<CourseRemakePage onBack={() => {}} courseId="reading" lessonId="one" course={course} onNavigate={vi.fn()} />)
}
const count = () => screen.getByTestId('passage-count').textContent
const shown = (where = '.sx-passage') => [...document.querySelectorAll<HTMLElement>(`${where} .sx-leaf[data-open] [data-piece]`)].map(piece => piece.textContent!.trim())
const next = () => fireEvent.click(screen.getByTestId('lesson-action'))

describe('A passage in a lesson', () => {
  beforeEach(() => {
    // Nothing has a height here, so each sentence that shows is given one: two of them fill a page.
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
      return this.matches('.sx-passage-text') ? [...this.querySelectorAll<HTMLElement>('[data-piece]')].filter(piece => !piece.hidden).length * 80 : 0
    })
  })
  afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); localStorage.clear() })

  it('is read in pages, on with the button and the keys and back with Back and the keys', () => {
    open()
    expect(count()).toBe('Page 1 of 3')
    expect(shown()).toEqual(sentences.slice(0, 2))
    expect(screen.getByTestId('lesson-action').textContent).toBe('Next Page')
    next()
    expect(shown()).toEqual(sentences.slice(2, 4))
    fireEvent.click(screen.getByTestId('passage-back'))
    expect(count()).toBe('Page 1 of 3')
    expect(screen.queryByTestId('passage-back')).toBeNull()
    fireEvent.keyDown(document.body, { key: 'ArrowRight' })
    fireEvent.keyDown(document.body, { key: 'PageDown' })
    expect(count()).toBe('Page 3 of 3')
    fireEvent.keyDown(document.body, { key: 'ArrowRight' })
    expect(screen.getByTestId('lesson-action').textContent).toBe('Continue')
    fireEvent.keyDown(document.body, { key: 'ArrowLeft' })
    expect(count()).toBe('Page 2 of 3')
  })

  it('is an open book on a computer, and its page stays beside the question with the words marked', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: /min-width: (80em|1000px)/.test(query), media: query, addEventListener: () => {}, removeEventListener: () => {} }))
    open()
    expect(count()).toBe('Page 1 and 2 of 3')
    expect(shown()).toEqual(sentences.slice(0, 4))
    next()
    expect(count()).toBe('Page 3 of 3')
    next()
    const beside = '.sx-passage-beside'
    expect(shown(beside)).toEqual(sentences.slice(2, 4))
    expect(document.querySelector(`${beside} [data-open] mark`)!.textContent).toBe('Sentence 4 is here')
    fireEvent.click(screen.getByTestId('beside-next'))
    fireEvent.click(screen.getByTestId('beside-next'))
    expect(shown(beside)).toEqual(sentences.slice(4))
    fireEvent.click(screen.getByTestId('passage-close'))
    expect(document.querySelector(beside)).toBeNull()
    fireEvent.click(screen.getByTestId('passage-open'))
    expect(shown(beside)).toEqual(sentences.slice(4))
  })

  it('opens at the place it was left', () => {
    const { unmount } = open()
    next()
    unmount()
    open()
    expect(count()).toBe('Page 2 of 3')
    expect(shown()).toEqual(sentences.slice(2, 4))
  })

  it('is one press away from every question after it, with the words it points at marked', async () => {
    open()
    for (let i = 0; i < 3; i++) next()
    expect(screen.getByTestId('passage-open').textContent).toContain(sentences[3])
    fireEvent.click(screen.getByTestId('passage-open'))
    const sheet = await screen.findByTestId('passage-sheet')
    expect(sheet.querySelector('mark')?.textContent).toBe('Sentence 4 is here')
    expect(sheet.querySelectorAll('[data-piece]')).toHaveLength(6)
    fireEvent.keyDown(document.activeElement ?? sheet, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByTestId('passage-sheet')?.getAttribute('data-state') ?? 'closed').toBe('closed'))
    fireEvent.click(screen.getByTestId('page-choice-a'))
    next()
    next()
    expect(screen.getByText('Question two?')).toBeTruthy()
    expect(screen.getByTestId('passage-open').textContent).toBe('SixOpen')
  })

  it('is turned with the same button in the chat card, where its card goes back to the passage', () => {
    render(<LessonPlayer lessonId="one" lessonName="One" pages={pages} lessonNumber={1} lessons={1} />)
    expect(screen.getByTestId('lesson-action').textContent).toBe('Next Page')
    fireEvent.keyDown(document.body, { key: 'ArrowRight' })
    expect(count()).toBe('Page 1 of 2')
    fireEvent.keyDown(screen.getByTestId('page-passage'), { key: 'ArrowRight' })
    expect(count()).toBe('Page 2 of 2')
    next()
    fireEvent.click(screen.getByTestId('passage-open'))
    expect(screen.getByTestId('page-passage')).toBeTruthy()
  })

  it('has the question after it ready once its last page is read, with its card, and goes on to that same page', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (this: HTMLElement) { return this.matches('.sx-lesson-stage') ? 600 : 0 })
    open()
    const waiting = () => document.querySelector<HTMLElement>('[data-stand=ready]')
    next()
    await new Promise(resolve => setTimeout(resolve, 600))
    expect(waiting()).toBeNull()
    next()
    await waitFor(() => expect(waiting()?.textContent).toContain('Question one?'), { timeout: 3000 })
    const page = waiting()!
    expect(page.querySelector('.sx-passage-link')?.textContent).toContain(sentences[3])
    next()
    expect(screen.getByTestId('passage-open').closest('.sx-lesson-stage')).toBe(page)
    fireEvent.click(screen.getByTestId('passage-open'))
    expect(await screen.findByTestId('passage-sheet')).toBeTruthy()
  })

  it('is itself ready under the question before it, at its first page, and is then turned as ever', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (this: HTMLElement) { return this.matches('.sx-lesson-stage') ? 600 : 0 })
    open([ask('zero') as never, ...pages])
    fireEvent.click(screen.getByTestId('page-choice-a'))
    next()
    const waiting = () => document.querySelector<HTMLElement>('[data-stand=ready]')
    await waitFor(() => expect(waiting()?.querySelector('.sx-passage')).toBeTruthy(), { timeout: 3000 })
    const page = waiting()!
    expect(screen.getByTestId('lesson-action').textContent).toBe('Continue')
    next()
    expect(screen.getByTestId('page-passage').closest('.sx-lesson-stage')).toBe(page)
    expect(count()).toBe('Page 1 of 3')
    next()
    expect(count()).toBe('Page 2 of 3')
  })

  it('leaves a lesson with no passage as it was', () => {
    open([{ id: 'read', kind: 'text', input: { body: sentences.join(' ') } } as never, ask('one', 'Sentence 4 is here')])
    expect(screen.getByTestId('page-text')).toBeTruthy()
    next()
    expect(screen.queryByTestId('passage-open')).toBeNull()
  })
})
