import { siteCourseFromDoc } from '../courses/fromDoc'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { taskFor } from '../course/pages'
import { siteCourseKinds } from '../course/kinds'
import { validateExtensionPayload, type SiteCourse } from '../courses'
import { CourseRemakePage } from '../pages/CourseRemakePage'
import { DevPartsPage } from '../pages/DevPartsPage'

const many = {
  prompt: 'Which of these numbers are even?',
  choices: [
    { id: 'two', label: '2' },
    { id: 'three', label: '3' },
    { id: 'four', label: '4' },
  ],
  answers: ['two', 'four'],
  why: '2 and 4 can be split into twos. 3 cannot.',
}

const pairs = {
  prompt: 'Match each rise and run with its slope.',
  pairs: [
    { id: 'half', left: 'Rise 2, run 4', right: '1/2' },
    { id: 'one', left: 'Rise 3, run 3', right: '1' },
    { id: 'two', left: 'Rise 6, run 3', right: '2' },
  ],
  why: 'Slope is rise over run, in lowest terms.',
}

const order = {
  prompt: 'Put these steps in order.',
  items: [
    { id: 'rise', label: 'Read the rise' },
    { id: 'run', label: 'Read the run' },
    { id: 'divide', label: 'Divide rise by run' },
  ],
  why: 'Slope is rise over run, so you read both before you divide.',
}

function courseFrom(raw: unknown): SiteCourse {
  const parsed = validateExtensionPayload(raw)
  if (!parsed.ok) throw new Error(parsed.errors.join(' '))
  return siteCourseFromDoc(parsed.draft.doc!, { author: parsed.draft.author, quietLine: parsed.draft.quietLine, addedAt: 1 })
}

function lesson(pages: unknown[]) {
  return courseFrom({
    schemaVersion: 1,
    kind: 'course',
    id: 'slope',
    name: 'Slope of a Line',
    lessons: [{ id: 'rise', name: 'Rise over run', pages }],
  })
}

describe('the three new questions', () => {
  afterEach(() => cleanup())

  it('lets the checker accept them, and refuse a pair that repeats a side', () => {
    expect(siteCourseKinds.names()).toEqual(expect.arrayContaining(['choose-many', 'match-pairs', 'put-in-order']))
    const ok = validateExtensionPayload({
      schemaVersion: 1,
      kind: 'course',
      id: 'slope',
      name: 'Slope',
      lessons: [{ id: 'rise', name: 'Rise', pages: [{ id: 'q', kind: 'choose-many', task: 'Tick the evens', input: many }] }],
    })
    expect(ok.ok).toBe(true)
    if (ok.ok) expect(ok.draft.lessons![0]!.pages![0]!.task).toBe('Tick the evens')

    const bad = validateExtensionPayload({
      schemaVersion: 1,
      kind: 'course',
      id: 'slope',
      name: 'Slope',
      lessons: [{
        id: 'rise',
        name: 'Rise',
        pages: [{
          id: 'q',
          kind: 'match-pairs',
          input: {
            ...pairs,
            pairs: [
              { id: 'a', left: 'Same', right: '1' },
              { id: 'b', left: 'Same', right: '2' },
              { id: 'c', left: 'Other', right: '3' },
            ],
          },
        }],
      }],
    })
    expect(bad.ok).toBe(false)
    if (!bad.ok) expect(bad.errors.join(' ')).toMatch(/same words on the left/)
  })

  it('ticks choose-many, marks only the wrong pick on a miss, and says right and missed once settled', () => {
    const course = lesson([
      { id: 'read', kind: 'text', input: { body: 'Even numbers split into twos.' } },
      { id: 'q', kind: 'choose-many', input: many },
    ])
    const first = render(<CourseRemakePage courseId={course.id} lessonId="rise" course={course} onNavigate={vi.fn()} />)
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect(screen.getByTestId('lesson-task').textContent).toBe('Choose all that apply')
    const action = () => screen.getByTestId('lesson-action') as HTMLButtonElement
    expect(action().getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(screen.getByTestId('many-two'))
    fireEvent.click(screen.getByTestId('many-four'))
    expect(action().getAttribute('aria-disabled')).toBe(null)
    // Leaving and coming back keeps the ticks.
    first.unmount()
    render(<CourseRemakePage courseId={course.id} lessonId="rise" course={course} onNavigate={vi.fn()} />)
    expect(screen.getByTestId('many-two').getAttribute('aria-checked')).toBe('true')
    expect(screen.getByTestId('many-four').getAttribute('aria-checked')).toBe('true')

    fireEvent.click(screen.getByTestId('many-four'))
    fireEvent.click(screen.getByTestId('many-three'))
    fireEvent.click(action())
    // A miss gives nothing away: the wrong pick says so, the right one stays chosen, the missed one is quiet.
    expect(screen.getByTestId('many-three').textContent).toContain('not this one')
    expect(screen.getByTestId('many-two').getAttribute('data-look')).toBe('picked')
    expect(screen.getByTestId('many-four').textContent).not.toContain('right answer')
    expect(action().getAttribute('data-label')).toBe('Try Again')
    // Still forgiving: a press after a miss is the next try.
    fireEvent.click(screen.getByTestId('many-three'))
    fireEvent.click(screen.getByTestId('many-four'))
    fireEvent.click(action())
    expect(screen.getByTestId('many-two').textContent).toContain('right answer')
    expect(screen.getByTestId('many-four').getAttribute('data-look')).toBe('right')
  })

  it('matches a pair by pressing both sides, and separates it again', () => {
    const course = lesson([{ id: 'q', kind: 'match-pairs', input: pairs }])
    render(<CourseRemakePage courseId={course.id} lessonId="rise" course={course} onNavigate={vi.fn()} />)
    expect(screen.getByTestId('lesson-task').textContent).toBe('Match the pairs')
    fireEvent.click(screen.getByTestId('match-left-half'))
    fireEvent.click(screen.getByTestId('match-right-half'))
    expect(screen.getByTestId('match-pair-half').textContent).toContain('Rise 2, run 4')
    expect(screen.getByTestId('match-pair-half').textContent).toContain('1/2')
    fireEvent.click(screen.getByTestId('match-pair-half'))
    expect(screen.queryByTestId('match-pair-half')).toBeNull()
    expect(screen.getByTestId('match-left-half')).toBeTruthy()
  })

  it('never starts put-in-order solved, keeps that shuffle, and moves a row', () => {
    const course = lesson([{ id: 'steps', kind: 'put-in-order', input: order }])
    const { unmount } = render(<CourseRemakePage courseId={course.id} lessonId="rise" course={course} onNavigate={vi.fn()} />)
    expect(screen.getByTestId('lesson-task').textContent).toBe('Put these in order')
    const first = document.querySelector('.sx-order-list')!.getAttribute('data-order')
    expect(first).not.toBe('rise run divide')
    unmount()
    render(<CourseRemakePage courseId={course.id} lessonId="rise" course={course} onNavigate={vi.fn()} />)
    expect(document.querySelector('.sx-order-list')!.getAttribute('data-order')).toBe(first)
    fireEvent.click(screen.getAllByRole('button', { name: / down$/ })[0]!)
    expect(document.querySelector('.sx-order-list')!.getAttribute('data-order')).not.toBe(first)
  })

  it('draws every question in every state, beside the graph', () => {
    render(<DevPartsPage />)
    expect(screen.getByTestId('page-dev-parts')).toBeTruthy()
    for (const type of ['graph', 'one', 'many', 'match', 'order', 'tiles', 'keypad']) {
      for (const state of ['live', 'rest', 'chosen', 'right', 'wrong']) expect(screen.getByTestId(`parts-${type}-${state}`)).toBeTruthy()
    }
    expect(screen.getByTestId('parts-many-wrong').textContent).toContain('not this one')
    expect(screen.getByTestId('parts-one-right').querySelector('[data-look="right"]')).toBeTruthy()
    expect(screen.getByTestId('parts-order-right').querySelector('.sx-order-list')!.getAttribute('data-order')).toBe('rise run divide')
    // The played frame runs the lesson's own rules.
    const live = screen.getByTestId('parts-many-live')
    fireEvent.click(live.querySelector('[data-testid="many-two"]')!)
    fireEvent.click(live.querySelector('[data-testid="many-four"]')!)
    fireEvent.click(live.querySelector('.sx-key')!)
    expect(live.textContent).toContain('Yes')
    expect(taskFor({ id: 'q', kind: 'choose-many', input: many })).toBe('Choose all that apply')
  })
})
