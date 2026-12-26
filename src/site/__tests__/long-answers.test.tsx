import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { siteCourseFromDoc } from '../courses/fromDoc'
import { readCourse } from '../courses/courseFile'
import { CourseRemakePage } from '../pages/CourseRemakePage'

vi.stubGlobal('CSS', { escape: (value: string) => value })

const many = Array.from({ length: 40 }, (_, i) => `word${i}`).join(' ')

function show(page: Record<string, unknown>) {
  const parsed = readCourse({ schemaVersion: 1, kind: 'course', id: 'long', name: 'Long Answers', lessons: [{ id: 'one', name: 'One', pages: [{ id: 'q', ...page }] }] })
  if (!parsed.ok) throw new Error(parsed.errors.join(' '))
  const course = siteCourseFromDoc(parsed.course.doc, { addedAt: 1 })
  render(<CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="one" course={course} onNavigate={vi.fn()} />)
}

// The browser of these tests lays nothing out, so words are given places: four to a line.
beforeEach(() => {
  vi.spyOn(Element.prototype, 'getClientRects').mockImplementation(function (this: Element) {
    const at = [...(this.parentElement?.querySelectorAll('[data-unit]') ?? [])].indexOf(this)
    const [left, bottom] = [(at % 4) * 50, Math.floor(at / 4) * 20 + 20]
    return (at < 0 ? [] : [{ left, right: left + 48, bottom, top: bottom - 20, width: 48, height: 20 }]) as unknown as DOMRectList
  })
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
    return this.dataset.answer === undefined ? 0 : Math.ceil(this.textContent!.split(' ').length / 4) * 20
  })
  const style = window.getComputedStyle.bind(window)
  vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) => Object.assign(style(el, pseudo), { lineHeight: '20px' }))
})
afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks() })

it('cuts a long answer, opens it whole without picking it, and picks it only by its key', () => {
  show({ kind: 'choose-one', input: { prompt: 'Which one?', choices: [{ id: 'long', label: many }, { id: 'short', label: 'A few words' }], answer: 'long' } })
  const tile = screen.getByTestId('page-choice-long')
  expect(tile.querySelector('.sx-page-choice-words')!.textContent).toMatch(/^word0 .*\.\.\.$/)
  expect(screen.getAllByRole('button', { name: 'Open Full Answer' })).toHaveLength(1)

  const open = screen.getByTestId('open-full-answer')
  fireEvent.keyDown(open, { key: 'ArrowDown' })
  fireEvent.click(open)
  expect(tile.getAttribute('aria-checked')).toBe('false')
  expect(screen.getByTestId('page-choice-short').getAttribute('aria-checked')).toBe('false')
  expect(screen.getByTestId('full-answer').textContent).toContain('word39')

  fireEvent.click(screen.getByTestId('full-answer-choose'))
  expect(tile.getAttribute('aria-checked')).toBe('true')
})

it('opens a long side of a pair without choosing or joining it', () => {
  const side = many.slice(0, 158)
  show({ kind: 'match-pairs', input: { prompt: 'Match them.', pairs: [{ id: 'a', left: side, right: '1' }, { id: 'b', left: 'Two', right: '2' }, { id: 'c', left: 'Three', right: '3' }] } })
  fireEvent.click(screen.getByTestId('open-full-answer'))
  expect(screen.getByTestId('match-left-a').getAttribute('aria-pressed')).toBe('false')
  expect(screen.queryByTestId('full-answer-choose')).toBeNull()
})

it('measures no word where every answer is short', () => {
  show({ kind: 'choose-one', input: { prompt: 'Which one?', choices: [{ id: 'long', label: many.slice(0, 80) }, { id: 'short', label: 'A few words' }], answer: 'long' } })
  expect(screen.getByTestId('page-choice-long').textContent).toContain('word10')
  expect(vi.mocked(Element.prototype.getClientRects)).not.toHaveBeenCalled()
})
