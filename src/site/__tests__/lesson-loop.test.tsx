import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearLogEntries, getLogEntries } from '../core/log'
import { CourseRemakePage } from '../pages/CourseRemakePage'
import type { SiteCourse } from '../courses'
import { withDoc } from '../courses/fromDoc'
import {
  fillOf,
  reduceLoop,
  restoreLoop,
  startLoop,
  type LoopPage,
} from '../lesson/loop/reduce'
import { changedPages, clearPlace, pageSignature } from '../lesson/loop/persist'

const graded = (id: string): LoopPage => ({ id, graded: true, drawable: true })
const reading = (id: string): LoopPage => ({ id, graded: false, drawable: true })
const hidden = (id: string): LoopPage => ({ id, graded: true, drawable: false })

function course(pages: { id: string; kind: string; input: unknown }[]): SiteCourse {
  return withDoc({
    id: 'loop-course',
    name: 'Loop',
    subject: 'Math',
    author: 'Syntax',
    quietLine: 'A short line.',
    cover: { hue: 'blue', art: 'arc', description: 'An arc' },
    lessons: [
      { id: 'one', name: 'First try', pages },
      { id: 'two', name: 'Second try' },
    ],
    progress: { completedLessonIds: [], lastOpenedLessonId: null, lastOpenedAt: null, finishedAt: null },
    addedAt: 1,
    enabled: true,
    isSample: false,
  })
}

describe('lesson loop', () => {
  afterEach(() => {
    cleanup()
    localStorage.clear()
    clearPlace('loop-course', 'one')
  })

  it('a first miss can be tried again, and the bar does not grow', () => {
    let state = startLoop([graded('a')], 0)
    state = reduceLoop(state, { type: 'can-check', value: true })
    state = reduceLoop(state, { type: 'check', outcome: 'wrong', now: 1 })
    expect(state.phase).toBe('hint')
    expect(state.mastered).toEqual([])
    expect(fillOf(state)).toBeCloseTo(0.1)
    state = reduceLoop(state, { type: 'try-again' })
    expect(state.phase).toBe('ask')
    state = reduceLoop(state, { type: 'can-check', value: true })
    state = reduceLoop(state, { type: 'check', outcome: 'right', now: 2 })
    expect(state.phase).toBe('right')
    expect(state.firstRight).toEqual([])
    expect(state.mastered).toEqual(['a'])
    expect(fillOf(state)).toBeCloseTo(1)
  })

  it('a second miss shows the answer and the page comes back until it is right', () => {
    let state = startLoop([graded('a'), graded('b')], 0)
    state = reduceLoop(state, { type: 'can-check', value: true })
    state = reduceLoop(state, { type: 'check', outcome: 'wrong', now: 1 })
    state = reduceLoop(state, { type: 'try-again' })
    state = reduceLoop(state, { type: 'can-check', value: true })
    state = reduceLoop(state, { type: 'check', outcome: 'wrong', now: 2 })
    expect(state.phase).toBe('reveal')
    state = reduceLoop(state, { type: 'continue', now: 3 })
    expect(state.order[state.index]).toBe('b')
    state = reduceLoop(state, { type: 'can-check', value: true })
    state = reduceLoop(state, { type: 'check', outcome: 'right', now: 4 })
    state = reduceLoop(state, { type: 'continue', now: 5 })
    expect(state.order[state.index]).toBe('a')
    expect(state.phase).toBe('ask')
    const grown = fillOf(state)
    state = reduceLoop(state, { type: 'can-check', value: true })
    state = reduceLoop(state, { type: 'check', outcome: 'right', now: 6 })
    expect(state.mastered).toEqual(['b', 'a'])
    expect(fillOf(state)).toBeGreaterThan(grown)
    state = reduceLoop(state, { type: 'continue', now: 7 })
    expect(state.phase).toBe('done')
    expect(state.firstRight).toEqual(['b'])
    expect(fillOf(state)).toBe(1)
  })

  it('a reading lesson and a one-page lesson both finish, and a page that cannot be drawn is skipped', () => {
    const onlyRead = startLoop([reading('r1'), reading('r2')], 0)
    expect(onlyRead.phase).toBe('read')
    expect(onlyRead.graded).toEqual([])
    const done = reduceLoop(reduceLoop(onlyRead, { type: 'continue', now: 2 }), { type: 'continue', now: 3 })
    expect(done.phase).toBe('done')
    expect(done.firstRight).toEqual([])

    let one = startLoop([graded('only')], 0)
    one = reduceLoop(one, { type: 'can-check', value: true })
    one = reduceLoop(one, { type: 'check', outcome: 'right', now: 1 })
    one = reduceLoop(one, { type: 'continue', now: 2 })
    expect(one.phase).toBe('done')
    expect(one.firstRight).toEqual(['only'])

    const skipped = startLoop([hidden('nope'), reading('ok')], 0)
    expect(skipped.skipped).toEqual(['nope'])
    expect(skipped.order).toEqual(['ok'])
    expect(skipped.phase).toBe('read')
  })

  it('leaving and a reload continue at the same page, and a changed lesson starts over', () => {
    let state = startLoop([reading('r'), graded('q')], 10)
    state = reduceLoop(state, { type: 'continue', now: 20 })
    expect(state.order[state.index]).toBe('q')
    const restored = restoreLoop([reading('r'), graded('q')], state, 30)
    expect(restored.order[restored.index]).toBe('q')
    expect(restored.phase).toBe('ask')
    expect(restored.startedAt).toBe(10)
    const fresh = restoreLoop([graded('other')], state, 40)
    expect(fresh.order).toEqual(['other'])
    expect(fresh.phase).toBe('ask')
  })

  it('an edited lesson keeps the pages got right and goes on from what is still to do', () => {
    let state = startLoop([graded('a'), graded('b'), graded('c')], 10)
    for (const _ of [0, 1]) {
      state = reduceLoop(state, { type: 'can-check', value: true })
      state = reduceLoop(state, { type: 'check', outcome: 'right', now: 11 })
      state = reduceLoop(state, { type: 'continue', now: 12 })
    }
    expect(state.mastered).toEqual(['a', 'b'])

    // A page added before the ones got right is asked first, then the lesson goes on past them.
    let carried = restoreLoop([graded('new'), graded('a'), graded('b'), graded('c')], state, 50)
    expect(carried.startedAt).toBe(10)
    expect(carried.mastered).toEqual(['a', 'b'])
    expect(carried.order[carried.index]).toBe('new')
    carried = reduceLoop(carried, { type: 'can-check', value: true })
    carried = reduceLoop(carried, { type: 'check', outcome: 'right', now: 51 })
    carried = reduceLoop(carried, { type: 'continue', now: 52 })
    expect(carried.order[carried.index]).toBe('c')

    // A page whose content changed is asked again; the rest is kept.
    const edited = restoreLoop([graded('a'), graded('b'), graded('c')], state, 60, new Set(['a']))
    expect(edited.mastered).toEqual(['b'])
    expect(edited.order[edited.index]).toBe('a')

    // Nothing kept is a fresh start.
    const removed = restoreLoop([graded('x')], state, 70)
    expect(removed.startedAt).toBe(70)
  })

  it('a page fingerprint changes with its content, and only saved pages can count as changed', () => {
    const before = { kind: 'choose-one', input: { prompt: 'Two plus two?', answer: 'four' } }
    const after = { kind: 'choose-one', input: { prompt: 'Two plus three?', answer: 'five' } }
    expect(pageSignature(before)).toBe(pageSignature({ ...before }))
    expect(pageSignature(before)).not.toBe(pageSignature(after))
    const saved = { a: pageSignature(before), b: pageSignature(before) }
    const now = { a: pageSignature(after), b: pageSignature(before), c: pageSignature(after) }
    expect([...changedPages(saved, now)]).toEqual(['a'])
    expect(changedPages(undefined, now).size).toBe(0)
  })

  it('Check does nothing until an answer is ready, and the fill never shrinks', () => {
    let state = startLoop([graded('a'), graded('b')], 0)
    const stuck = reduceLoop(state, { type: 'check', outcome: 'right', now: 1 })
    expect(stuck).toBe(state)
    state = reduceLoop(state, { type: 'can-check', value: true })
    state = reduceLoop(state, { type: 'check', outcome: 'right', now: 1 })
    const grown = fillOf(state)
    expect(grown).toBeGreaterThan(0.1)
    expect(grown).toBeLessThan(1)
    state = reduceLoop(state, { type: 'continue', now: 2 })
    expect(fillOf(state)).toBe(grown)
    expect(fillOf(startLoop([graded('a')], 0))).toBeCloseTo(0.1)
  })

  it('a page this version cannot draw is skipped, with a notice in the log', () => {
    clearLogEntries()
    render(
      <CourseRemakePage
        courseId="loop-course"
        lessonId="one"
        course={course([
          { id: 'gone', kind: 'no-such-page', input: {} },
          { id: 'kept', kind: 'text', input: { body: 'Still here.' } },
        ])}
        onNavigate={vi.fn()}
      />,
    )
    expect(screen.getByTestId('page-text').textContent).toContain('Still here.')
    expect(screen.queryByText(/no-such-page/)).toBeNull()
    expect(getLogEntries().some(entry => entry.event === 'lesson.page_skipped')).toBe(true)
  })

  it('remembers the page when the lesson is opened again', () => {
    const onNavigate = vi.fn()
    const pages = [
      { id: 'read', kind: 'text', input: { body: 'First.' } },
      { id: 'next', kind: 'text', input: { body: 'Second.' } },
    ]
    const { unmount } = render(
      <CourseRemakePage courseId="loop-course" lessonId="one" course={course(pages)} onNavigate={onNavigate} />,
    )
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect(screen.getByText('Second.')).toBeTruthy()
    unmount()
    render(<CourseRemakePage courseId="loop-course" lessonId="one" course={course(pages)} onNavigate={onNavigate} />)
    expect(screen.getByText('Second.')).toBeTruthy()
  })

  it('an edited lesson starts over without the old answers, so no page opens locked', () => {
    const choose = (id: string) => ({
      id,
      kind: 'choose-one',
      input: { prompt: 'Pick', choices: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], answer: 'a' },
    })
    const { unmount } = render(
      <CourseRemakePage courseId="loop-course" lessonId="one" course={course([choose('q')])} onNavigate={vi.fn()} />,
    )
    fireEvent.click(screen.getByTestId('page-choice-b'))
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect(screen.getByTestId('lesson-action').getAttribute('data-label')).toBe('Try Again')
    unmount()
    const edited = [{ id: 'intro', kind: 'text', input: { body: 'New first page.' } }, choose('q')]
    render(<CourseRemakePage courseId="loop-course" lessonId="one" course={course(edited)} onNavigate={vi.fn()} />)
    expect(screen.getByText('New first page.')).toBeTruthy()
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect((screen.getByTestId('page-choice-a') as HTMLButtonElement).disabled).toBe(false)
    expect(screen.getByTestId('page-choice-b').getAttribute('data-state')).toBeNull()
  })
})
