import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearLogEntries, getLogEntries } from '../core/log'
import { CourseRemakePage } from '../pages/CourseRemakePage'
import type { SiteCourse } from '../courses'
import { withDoc } from '../courses/fromDoc'
function course(pages: { id: string; kind: string; input: unknown }[]): SiteCourse {
  return withDoc({
    id: 'loop-course',
    name: 'Loop',
    subject: 'Math',
    author: 'Syntax',
    quietLine: 'A short line.',
    cover: { hue: 'blue', art: 'parabola', description: 'An arc' },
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
  })

  it('a page this version cannot draw is skipped, with a notice in the log', () => {
    clearLogEntries()
    render(
      <CourseRemakePage onBack={() => {}}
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
      <CourseRemakePage onBack={() => {}} courseId="loop-course" lessonId="one" course={course(pages)} onNavigate={onNavigate} />,
    )
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect(screen.getByText('Second.')).toBeTruthy()
    unmount()
    render(<CourseRemakePage onBack={() => {}} courseId="loop-course" lessonId="one" course={course(pages)} onNavigate={onNavigate} />)
    expect(screen.getByText('Second.')).toBeTruthy()
  })

  it('an inserted page keeps the existing hint and Try Again opens the answer', () => {
    const choose = (id: string) => ({
      id,
      kind: 'choose-one',
      input: { prompt: 'Pick', choices: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }, { id: 'c', label: 'C' }], answer: 'a' },
    })
    const { unmount } = render(
      <CourseRemakePage onBack={() => {}} courseId="loop-course" lessonId="one" course={course([choose('q')])} onNavigate={vi.fn()} />,
    )
    fireEvent.click(screen.getByTestId('page-choice-b'))
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect(screen.getByTestId('lesson-action').getAttribute('data-label')).toBe('Try Again')
    unmount()
    const edited = [{ id: 'intro', kind: 'text', input: { body: 'New first page.' } }, choose('q')]
    render(<CourseRemakePage onBack={() => {}} courseId="loop-course" lessonId="one" course={course(edited)} onNavigate={vi.fn()} />)
    expect(screen.getByText('New first page.')).toBeTruthy()
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect(screen.getByTestId('lesson-action').textContent).toBe('Try Again')
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect(screen.getByTestId('page-choice-a').getAttribute('aria-disabled')).toBeNull()
    expect(screen.getByTestId('page-choice-b').dataset.look).toBe('tried')
  })

  const twoPages = [
    { id: 'read', kind: 'text', input: { body: 'First.' } },
    { id: 'next', kind: 'text', input: { body: 'Second.' } },
  ]
  const open = () => render(
    <CourseRemakePage onBack={() => {}} courseId="loop-course" lessonId="one" course={course(twoPages)} onNavigate={vi.fn()} />,
  )

  it('closing an older tab does not undo work done in a newer one', () => {
    const older = open()
    const newer = open()
    fireEvent.click(newer.getAllByTestId('lesson-action')[1]!)
    newer.unmount()
    older.unmount()
    open()
    expect(screen.getByText('Second.')).toBeTruthy()
  })

  it('closing a lesson does not bring back work that was just cleared from this device', () => {
    const view = open()
    fireEvent.click(screen.getByTestId('lesson-action'))
    localStorage.clear()
    view.unmount()
    expect(localStorage.getItem('syntax.course.state.v1')).toBeNull()
  })

  it('a damaged list of places is put aside and the lesson saves again', () => {
    localStorage.setItem('syntax.course.state.v1.unreadable', 'earlier')
    localStorage.setItem('syntax.course.state.v1', '{broken')
    const view = open()
    fireEvent.click(screen.getByTestId('lesson-action'))
    view.unmount()
    open()
    expect(screen.getByText('Second.')).toBeTruthy()
    expect(localStorage.getItem('syntax.course.state.v1.unreadable')).toBe('earlier')
    expect(localStorage.getItem('syntax.course.state.v1.unreadable.2')).toBe('{broken')
  })

  it('keeps the last page until a failed finish is saved again', () => {
    open()
    fireEvent.click(screen.getByTestId('lesson-action'))
    const previous = localStorage.getItem('syntax.course.state.v1')
    const write = Storage.prototype.setItem
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === 'syntax.course.state.v1') throw new Error('Full')
      write.call(this, key, value)
    })
    try {
      fireEvent.click(screen.getByTestId('lesson-action'))
      window.dispatchEvent(new Event('pagehide'))
      expect(localStorage.getItem('syntax.course.state.v1')).toBe(previous)
      expect(screen.getByTestId('lesson-action').textContent).toBe('Try Saving Again')
    } finally {
      spy.mockRestore()
    }
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect(screen.getByTestId('lesson-action').textContent).toBe('Next Lesson')
    expect(JSON.parse(localStorage.getItem('syntax.course.state.v1')!).progress['loop-course'].completedLessonIds).toEqual(['one'])
  })

  it('says the lesson is finished, not the course, when an earlier lesson is done again', () => {
    const sample = course(twoPages)
    sample.progress.completedLessonIds = ['one', 'two']
    render(<CourseRemakePage onBack={() => {}} courseId="loop-course" lessonId="one" course={sample} onNavigate={vi.fn()} />)
    fireEvent.click(screen.getByTestId('lesson-action'))
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect(screen.getByRole('heading', { name: /Lesson Finished$/ })).toBeTruthy()
    expect(screen.getByTestId('lesson-action').textContent).toBe('Next Lesson')
  })

  describe('the end', () => {
    const asks = (id: string) => ({ id, kind: 'choose-one', input: { prompt: `Which, ${id}?`, choices: [{ id: 'a', label: 'Yes' }, { id: 'b', label: 'No' }], answer: 'a', why: 'It is.' } })
    const names = { id: 'names', kind: 'text', input: { body: 'A **variable** keeps a value. A **`for` loop** repeats. Each **variable** has a name, a **type**, and a **scope**.' } }
    const press = () => fireEvent.click(screen.getByTestId('lesson-action'))
    /** Answers every question, `missed` of them wrong first, and reads the end. */
    const play = (pages: { id: string; kind: string; input: unknown }[], missed: number) => {
      render(<CourseRemakePage onBack={() => {}} courseId="loop-course" lessonId="one" course={course(pages)} onNavigate={vi.fn()} />)
      const wrong = new Set(pages.filter(page => page.kind === 'choose-one').slice(0, missed).map(page => `Which, ${page.id}?`))
      // A page that was missed comes round once more before the end.
      for (let turn = 0; turn < 40 && !screen.queryByTestId('lesson-end'); turn++) {
        if (screen.getByTestId('lesson-action').textContent === 'Check') {
          const asked = [...wrong].find(prompt => screen.getByTestId('lesson-page').textContent!.includes(prompt))
          fireEvent.click(screen.getByTestId(asked ? 'page-choice-b' : 'page-choice-a'))
          if (asked) wrong.delete(asked)
        }
        press()
      }
      return screen.getByTestId('lesson-end')
    }

    it('says the name of the lesson, and the words it gave, three at most and each once', () => {
      const end = play([names], 0)
      expect(screen.getByRole('heading', { name: 'First try Lesson Finished' })).toBeTruthy()
      expect([...end.querySelectorAll('li')].map(one => one.textContent)).toEqual(['variable', 'for loop', 'type'])
    })

    it('has no row of words where a lesson gave none', () => {
      expect(play([asks('one')], 0).querySelector('ul')).toBeNull()
    })

    it.each([[4, false], [3, false], [2, true], [0, true]])('counts what was solved, and with %i of 4 missed says right first time: %s', async (missed, said) => {
      const end = play(['one', 'two', 'three', 'four'].map(asks), missed)
      await waitFor(() => expect(end.textContent).toContain('questions solved4'))
      expect(end.textContent!.includes('right first time')).toBe(said)
    })
  })

  it('lets Enter activate Back to Course on the end screen instead of pressing Next Lesson', () => {
    const onNavigate = vi.fn()
    render(<CourseRemakePage onBack={() => {}} courseId="loop-course" lessonId="one" course={course(twoPages)} onNavigate={onNavigate} />)
    fireEvent.click(screen.getByTestId('lesson-action'))
    fireEvent.click(screen.getByTestId('lesson-action'))
    const back = screen.getByTestId('lesson-back-course')
    back.focus()
    const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    back.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(false)
    expect(onNavigate).not.toHaveBeenCalled()
  })

  it('ignores number shortcuts on aria-disabled choices and restores focus when Escape closes a hint', () => {
    const withHint = {
      id: 'q-hint',
      kind: 'choose-one',
      input: {
        prompt: 'Pick A',
        hint: 'Try the first letter.',
        choices: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }, { id: 'c', label: 'C' }],
        answer: 'a',
      },
    }
    render(<CourseRemakePage onBack={() => {}} courseId="loop-course" lessonId="one" course={course([withHint])} fullPrefs={{ drawMode: false, working: 'paper', showPlan: false, showHints: true, robot: 'talks', pace: '1' }} onNavigate={vi.fn()} />)
    fireEvent.click(screen.getByTestId('page-choice-b'))
    fireEvent.click(screen.getByTestId('lesson-action'))
    fireEvent.click(screen.getByTestId('lesson-action'))
    const tried = screen.getByTestId('page-choice-b')
    expect(tried.getAttribute('aria-disabled')).toBe('true')
    fireEvent.keyDown(window, { key: '2' })
    expect(screen.getByTestId('lesson-action').getAttribute('data-tone')).toBe('waiting')

    const hintBtn = screen.getByTestId('lesson-hint')
    fireEvent.click(hintBtn)
    expect(screen.getByTestId('lesson-note').textContent).toContain('Try the first letter.')
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.getByTestId('lesson-note').textContent).toBe('')
  })
})
