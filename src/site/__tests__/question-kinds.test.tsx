import type { LessonReading } from '@syntax-platform/course'
import { noteFor } from '../lesson/screen/Note'
import { siteCourseFromDoc } from '../courses/fromDoc'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { taskOf } from '@syntax-platform/course'
import { siteCourseKinds } from '../course/kinds'
import type { SiteCourse } from '../courses'
import { readCourse } from '../courses/courseFile'
import { CourseRemakePage } from '../pages/CourseRemakePage'
import { DevPartsPage } from '../pages/DevPartsPage'

// Every browser has this; the one the tests run in does not.
vi.stubGlobal('CSS', { escape: (value: string) => value })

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
  const parsed = readCourse(raw)
  if (!parsed.ok) throw new Error(parsed.errors.join(' '))
  return siteCourseFromDoc(parsed.course.doc, { author: parsed.course.author, quietLine: parsed.course.quietLine, addedAt: 1 })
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
  afterEach(() => { cleanup(); localStorage.clear() })

  it('lets the checker accept them, and refuse a pair that repeats a side', () => {
    expect(siteCourseKinds.names()).toEqual(expect.arrayContaining(['choose-many', 'match-pairs', 'put-in-order']))
    const ok = readCourse({
      schemaVersion: 1,
      kind: 'course',
      id: 'slope',
      name: 'Slope',
      lessons: [{ id: 'rise', name: 'Rise', pages: [{ id: 'q', kind: 'choose-many', task: 'Tick the evens', input: many }] }],
    })
    expect(ok.ok).toBe(true)
    if (ok.ok) expect(ok.course.doc.lessons[0]!.pages![0]!.task).toBe('Tick the evens')

    const bad = readCourse({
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
    const first = render(<CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="rise" course={course} onNavigate={vi.fn()} />)
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect(screen.getByText('Choose all that apply')).toBeTruthy()
    const action = () => screen.getByTestId('lesson-action') as HTMLButtonElement
    expect(action().getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(screen.getByTestId('many-two'))
    fireEvent.click(screen.getByTestId('many-four'))
    expect(action().getAttribute('aria-disabled')).toBe(null)
    // Leaving and coming back keeps the ticks.
    first.unmount()
    render(<CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="rise" course={course} onNavigate={vi.fn()} />)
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
    render(<CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="rise" course={course} onNavigate={vi.fn()} />)
    const left = () => screen.getByTestId('match-left-half')
    fireEvent.click(left())
    expect(left().getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(screen.getByTestId('match-right-half'))
    expect(left().getAttribute('aria-label')).toMatch(/Rise 2, run 4, joined to 1\/2/)
    // Delete parts them, so nothing needs a pointer.
    left().focus()
    fireEvent.keyDown(left(), { key: 'Delete' })
    expect(left().getAttribute('aria-label')).not.toContain('joined')
  })

  it('checks with Enter once the last pair is joined, and does not take it apart', () => {
    const only = lesson([{ id: 'q', kind: 'match-pairs', input: pairs }])
    render(<CourseRemakePage onBack={() => {}} courseId={only.id} lessonId="rise" course={only} onNavigate={vi.fn()} />)
    for (const { id } of pairs.pairs) {
      for (const side of ['left', 'right']) {
        const tile = screen.getByTestId(`match-${side}-${id}`)
        tile.focus()
        fireEvent.click(tile)
      }
    }
    fireEvent.keyDown(document.activeElement!, { key: 'Enter' })
    expect(screen.getByTestId('page-lesson-remake').getAttribute('data-verdict')).toBe('right')
  })

  it('keeps the pairs that were right after a miss, and marks only the others', () => {
    const course = lesson([{ id: 'q', kind: 'match-pairs', input: pairs }])
    render(<CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="rise" course={course} onNavigate={vi.fn()} />)
    const join = (left: string, right: string) => {
      fireEvent.click(screen.getByTestId(`match-left-${left}`))
      fireEvent.click(screen.getByTestId(`match-right-${right}`))
    }
    join('half', 'half')
    join('one', 'two')
    join('two', 'one')
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect(screen.getByTestId('match-left-half').getAttribute('data-look')).toBe('right')
    expect(screen.getByTestId('match-left-one').getAttribute('data-look')).toBe('again')
    fireEvent.click(screen.getByTestId('lesson-action'))
    join('one', 'one')
    join('two', 'two')
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect(screen.getByTestId('page-lesson-remake').getAttribute('data-verdict')).toBe('right')
  })

  it('never starts put-in-order solved, keeps that shuffle, and moves a row', () => {
    const course = lesson([{ id: 'steps', kind: 'put-in-order', input: order }])
    const { unmount } = render(<CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="rise" course={course} onNavigate={vi.fn()} />)
    const first = document.querySelector('.sx-order-list')!.getAttribute('data-order')
    expect(first).not.toBe('warm rise cool fall')
    unmount()
    render(<CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="rise" course={course} onNavigate={vi.fn()} />)
    expect(document.querySelector('.sx-order-list')!.getAttribute('data-order')).toBe(first)
    const [top, next, last] = first!.split(' ') as [string, string, string]
    fireEvent.keyDown(screen.getByTestId(`order-${top}`), { key: 'ArrowDown' })
    expect(document.querySelector('.sx-order-list')!.getAttribute('data-order')).toBe([next, top, last].join(' '))
    // A press picks one up and a second press puts it down, so a drag is never the only way.
    fireEvent.click(screen.getByTestId(`order-${next}`))
    fireEvent.click(screen.getByTestId(`order-${last}`))
    expect(document.querySelector('.sx-order-list')!.getAttribute('data-order')).toBe([top, last, next].join(' '))
  })

  it('shows how far each line of a program is pushed in, in the pile, in place and in the answer', () => {
    const labels = { points: '`points = 50`', if: '`if points >= 50:`', gold: '`    print("Gold!")`', well: '    print("Well done")' }
    const course = lesson([{ id: 'q', kind: 'put-in-order', input: { prompt: 'Build it.', items: Object.entries(labels).map(([id, label]) => ({ id, label })) } }])
    render(<CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="rise" course={course} onNavigate={vi.fn()} />)
    const seen = () => Object.fromEntries([...document.querySelectorAll<HTMLElement>('.sx-order-item')].map(row => [row.dataset.id, row.querySelector<HTMLElement>('.sx-order-label')!.style.getPropertyValue('--pushed')]))
    const pushed = { points: '0', if: '0', gold: '4', well: '4' }
    expect(seen()).toEqual(pushed)
    expect(screen.getByTestId('order-gold').getAttribute('aria-label')).toContain('pushed in 4 spaces')
    const [first] = document.querySelectorAll<HTMLElement>('.sx-order-item')
    fireEvent.keyDown(first!, { key: 'ArrowDown' })
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect(seen()).toEqual(pushed)
    Object.keys(labels).forEach((id, to) => {
      const at = () => [...document.querySelectorAll<HTMLElement>('.sx-order-item')].findIndex(row => row.dataset.id === id)
      for (let tries = 0; at() > to && tries < 5; tries++) fireEvent.keyDown(screen.getByTestId(`order-${id}`), { key: 'ArrowUp' })
    })
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect(screen.getByTestId('page-lesson-remake').getAttribute('data-verdict')).toBe('right')
    expect(seen()).toEqual(pushed)
  })

  it('shows what follows from each change, says what is still wrong, and keeps the setting', () => {
    const lights = {
      prompt: 'Light only the kitchen.', controls: [{ name: 'main' }, { name: 'left' }, { name: 'right' }], circuit: true,
      results: [{ name: 'kitchen', formula: 'main and left' }, { name: 'hall', formula: 'main and right' }], goal: 'kitchen and not hall', why: 'Current needs a whole way round.',
    }
    const course = lesson([{ id: 'q', kind: 'change-and-see', input: lights }])
    render(<CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="rise" course={course} onNavigate={vi.fn()} />)
    const press = (name: string) => fireEvent.click(screen.getByRole('switch', { name: new RegExp(`^${name}`) }))
    const lit = () => [...document.querySelectorAll('[data-result]')].filter(lamp => lamp.querySelector('[data-lit]')).map(lamp => lamp.getAttribute('data-result'))
    press('Main')
    press('Right')
    expect(lit()).toEqual(['hall'])
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect(screen.getByTestId('page-lesson-remake').textContent).toContain('Kitchen should be lit, and it is dark.')
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect(lit()).toEqual(['hall'])
    press('Right')
    press('Left')
    expect(lit()).toEqual(['kitchen'])
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect(screen.getByTestId('page-lesson-remake').getAttribute('data-verdict')).toBe('right')
  })

  it('can be finished with Enter: it checks from a slider and flips a switch', () => {
    const slide = { prompt: 'Make the bill £46.', controls: [{ name: 'tip', min: 0, max: 30, step: 5, unit: '%' }], results: [{ name: 'bill', formula: '40 * (1 + tip / 100)', unit: '£' }], goal: 'bill = 46' }
    const first = lesson([{ id: 'q', kind: 'change-and-see', input: slide }])
    const { unmount } = render(<CourseRemakePage onBack={() => {}} courseId={first.id} lessonId="rise" course={first} onNavigate={vi.fn()} />)
    const slider = screen.getByRole('slider')
    fireEvent.change(slider, { target: { value: '3' } })
    fireEvent.keyDown(slider, { key: 'Enter' })
    expect(screen.getByTestId('page-lesson-remake').getAttribute('data-verdict')).toBeTruthy()
    unmount()
    localStorage.clear()
    const light = { prompt: 'Light it.', controls: [{ name: 'main' }], results: [{ name: 'lamp', formula: 'main' }], goal: 'lamp' }
    const second = lesson([{ id: 'q', kind: 'change-and-see', input: light }])
    render(<CourseRemakePage onBack={() => {}} courseId={second.id} lessonId="rise" course={second} onNavigate={vi.fn()} />)
    expect(fireEvent.keyDown(screen.getByRole('switch'), { key: 'Enter' })).toBe(true)
    expect(screen.getByTestId('page-lesson-remake').textContent).not.toContain('Change Something First')
  })

  it('presses a tile with Enter, and checks with Enter once a row was moved with the arrows', () => {
    const gaps = lesson([{ id: 'q', kind: 'fill-gaps', input: { prompt: 'Fill it.', language: 'python', text: 'a = ___ + ___', answers: ['1', '2'], extra: ['3'], why: 'It is.' } }])
    const { unmount } = render(<CourseRemakePage onBack={() => {}} courseId={gaps.id} lessonId="rise" course={gaps} onNavigate={vi.fn()} />)
    const tile = document.querySelector<HTMLElement>('[data-tile]')!
    tile.focus()
    expect(fireEvent.keyDown(tile, { key: 'Enter' })).toBe(true)
    fireEvent.click(tile)
    const second = document.querySelectorAll<HTMLElement>('[data-tile]')[1]!
    second.focus()
    fireEvent.click(second)
    // The tray keeps the keyboard's place, and the next Enter is Check.
    expect(document.activeElement).toBe(document.querySelector('.sx-tiles-tray'))
    expect(screen.getByTestId('page-lesson-remake').getAttribute('data-verdict')).toBeFalsy()
    fireEvent.keyDown(document.activeElement!, { key: 'Enter' })
    expect(screen.getByTestId('page-lesson-remake').getAttribute('data-verdict')).toBeTruthy()
    unmount()
    localStorage.clear()
    const steps = lesson([{ id: 'q', kind: 'put-in-order', input: order }])
    render(<CourseRemakePage onBack={() => {}} courseId={steps.id} lessonId="rise" course={steps} onNavigate={vi.fn()} />)
    const row = document.querySelectorAll<HTMLElement>('.sx-order-item')[1]!
    expect(fireEvent.keyDown(row, { key: 'Enter' })).toBe(true)
    fireEvent.keyDown(row, { key: 'ArrowUp' })
    fireEvent.keyDown(document.querySelectorAll('.sx-order-item')[0]!, { key: 'Enter' })
    expect(screen.getByTestId('page-lesson-remake').getAttribute('data-verdict')).toBeTruthy()
  })

  it('goes on with Enter from a row, whether the order was wrong or right', () => {
    const steps = lesson([{ id: 'q', kind: 'put-in-order', input: order }])
    render(<CourseRemakePage onBack={() => {}} courseId={steps.id} lessonId="rise" course={steps} onNavigate={vi.fn()} />)
    const enter = (id: string) => fireEvent.keyDown(screen.getByTestId(`order-${id}`), { key: 'Enter' })
    const verdict = () => screen.getByTestId('page-lesson-remake').getAttribute('data-verdict')
    const shown = () => [...document.querySelectorAll<HTMLElement>('.sx-order-item')].map(row => row.dataset.id!)
    const [first] = shown()
    fireEvent.keyDown(screen.getByTestId(`order-${first}`), { key: 'ArrowDown' })
    enter(first!)
    expect(verdict()).toBeTruthy()
    expect(enter(first!)).toBe(false)
    order.items.forEach((item, to) => {
      const id = item.id
      for (let at = shown().indexOf(id); at > to; at--) fireEvent.keyDown(screen.getByTestId(`order-${id}`), { key: 'ArrowUp' })
    })
    const last = document.querySelector<HTMLElement>('.sx-order-item[data-leaves-enter]')?.dataset.id ?? first!
    if (verdict() !== 'right') enter(last)
    expect(verdict()).toBe('right')
    expect(enter(shown().at(-1)!)).toBe(false)
  })

  it('makes the next page ready under the note, out of reach, and goes on to that same page', async () => {
    const high = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(600)
    const choice = (id: string) => ({ id, kind: 'choose-one', input: { prompt: `Question ${id}`, choices: [{ id: 'a', label: 'Yes' }, { id: 'b', label: 'No' }], answer: 'a', why: 'It is.' } })
    const two = lesson([choice('one'), choice('two')])
    render(<CourseRemakePage onBack={() => {}} courseId={two.id} lessonId="rise" course={two} onNavigate={vi.fn()} />)
    const press = () => fireEvent.click(screen.getByTestId('lesson-action'))
    const waiting = () => document.querySelector<HTMLElement>('[data-stand=ready]')
    fireEvent.keyDown(document.body, { key: '1' })
    expect(waiting()).toBeNull()
    press()
    await waitFor(() => expect(waiting()?.textContent).toContain('Question two'), { timeout: 3000 })
    const page = waiting()!
    expect(page.getAttribute('aria-hidden')).toBe('true')
    fireEvent.keyDown(document.body, { key: 'Tab' })
    expect(page.inert).toBe(true)
    fireEvent.click(page.querySelector('.sx-page-choice')!)
    press()
    expect(screen.getByTestId('lesson-page').closest('.sx-lesson-stage')).toBe(page)
    expect(page.inert).toBe(false)
    expect(page.querySelector('[aria-checked=true]')).toBeNull()
    expect(screen.getByTestId('lesson-action').textContent).toBe('Check')
    fireEvent.keyDown(document.body, { key: '1' })
    press()
    await waitFor(() => expect(waiting()?.querySelector('.sx-lesson-end')).toBeTruthy(), { timeout: 3000 })
    expect(screen.queryByTestId('lesson-end')).toBeNull()
    press()
    expect(screen.getByTestId('lesson-end')).toBeTruthy()
    high.mockRestore()
  })

  it('has the next page ready before the question is answered, for whoever presses Continue at once', async () => {
    const high = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(600)
    const choice = (id: string) => ({ id, kind: 'choose-one', input: { prompt: `Question ${id}`, choices: [{ id: 'a', label: 'Yes' }, { id: 'b', label: 'No' }], answer: 'a', why: 'It is.' } })
    const two = lesson([choice('one'), choice('two')])
    render(<CourseRemakePage onBack={() => {}} courseId={two.id} lessonId="rise" course={two} onNavigate={vi.fn()} />)
    const press = () => fireEvent.click(screen.getByTestId('lesson-action'))
    const waiting = () => document.querySelector<HTMLElement>('[data-stand=ready]')
    await waitFor(() => expect(waiting()?.textContent).toContain('Question two'), { timeout: 4000 })
    const page = waiting()!
    fireEvent.keyDown(document.body, { key: '1' })
    expect(page.querySelector('[aria-checked=true]')).toBeNull()
    press()
    press()
    expect(screen.getByTestId('lesson-page').closest('.sx-lesson-stage')).toBe(page)
    expect(screen.getByTestId('lesson-action').textContent).toBe('Check')
    high.mockRestore()
  })

  it('keeps covered results to itself until Check, and covers them again for the next try', () => {
    const input = { prompt: 'Make the bill £46.', cover: true, controls: [{ name: 'tip', min: 0, max: 30, step: 5, unit: '%' }], results: [{ name: 'bill', formula: '40 * (1 + tip / 100)', unit: '£' }], goal: 'bill = 46' }
    const course = lesson([{ id: 'q', kind: 'change-and-see', input }])
    render(<CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="rise" course={course} onNavigate={vi.fn()} />)
    const board = () => screen.getByTestId('page-change-and-see').textContent
    const slide = (stop: string) => fireEvent.change(screen.getByRole('slider'), { target: { value: stop } })
    const bill = () => document.querySelector('.sx-see-value')!.textContent
    slide('2')
    expect(bill()).toBe('?')
    expect(board()).not.toContain('£44')
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect(bill()).toBe('£44')
    fireEvent.click(screen.getByTestId('lesson-action'))
    slide('3')
    expect(bill()).toBe('?')
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect(bill()).toBe('£46')
  })

  it('tries a chance out for real, adds the goes up, and starts again when the chance changes', () => {
    const input = { prompt: 'Make red exactly 50% likely.', controls: [{ name: 'red', min: 1, max: 4, start: 3 }], results: [{ name: 'win', formula: '25 * red', unit: '%' }], play: 'win', goal: 'win = 50' }
    const course = lesson([{ id: 'q', kind: 'change-and-see', input }])
    render(<CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="rise" course={course} onNavigate={vi.fn()} />)
    const said = () => document.querySelector('.sx-see-came')!.textContent
    const luck = vi.spyOn(Math, 'random')
    const go = (number: number) => {
      luck.mockReturnValue(number)
      fireEvent.click(screen.getByRole('button', { name: 'Try It 20 Times' }))
    }
    expect(said()).toBe('')
    go(0.7)
    expect(said()).toBe('20 of 20')
    go(0.8)
    expect(said()).toBe('0 of 2020 of 40 in all, 50%')
    luck.mockRestore()
    fireEvent.change(screen.getByRole('slider'), { target: { value: '1' } })
    expect(said()).toBe('')
  })

  it('says only the way into a puzzle, since the board shows the rest', () => {
    const at = (phase: string, kind: string, rightWords: string, why: string) => noteFor({ phase, why, rightWords, note: '', page: { kind } } as unknown as LessonReading)
    const steps = '**Kit: 2nd.** A clue says so.\nThat leaves **Lee: 1st**.'
    expect(at('right', 'solve-clues', '1st Lee, 2nd Kit', steps)).toMatchObject({ title: 'Correct', body: 'Start with **Kit**. One clue gives the place away: **2nd**.' })
    const long = '**Jess: 2nd.** Not 3rd: “Jess is 1st or 2nd”. Not 1st: “Kofi is next to Jess” and “Ivo is 1st or 5th”.'
    expect(at('right', 'solve-clues', '1st Lee, 2nd Kit', long)?.body).toBe('Start with **Jess**. Only **2nd** fits every clue.')
    expect(at('reveal', 'solve-clues', '1st Lee, 2nd Kit', steps)?.body).toBe("Start with **Kit**. One clue gives the place away: **2nd**.\nYou'll see this one again at the end.")
    expect(at('right', 'fill-gaps', '`back`', 'Why.')?.title).toBe('Correct')
    expect(at('reveal', 'fill-gaps', '`back`', 'Why.')?.title).toBe('The Answer Is `back`')
    expect(at('reveal', 'match-pairs', 'A matches B', 'Why.')).toMatchObject({ body: "Why. You'll see this one again at the end.", heard: 'A matches B' })
  })

  it('marks the clue a full board breaks, and no other', () => {
    const input = { prompt: 'Most reactive first.', things: ['Magnesium', 'Zinc', 'Iron', 'Copper'], places: ['1st', '2nd', '3rd', '4th'], clues: ['Iron is 3rd or 4th', 'Iron is before Copper', 'Zinc is not 1st'] }
    const course = lesson([{ id: 'q', kind: 'solve-clues', input }])
    render(<CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="rise" course={course} onNavigate={vi.fn()} />)
    const tray = [...document.querySelectorAll('.sx-tiles-tray [data-tile]')].map(tile => tile.getAttribute('data-tile'))
    expect(tray).not.toEqual(input.things)
    for (const name of ['Zinc', 'Magnesium', 'Iron', 'Copper']) fireEvent.click(document.querySelector(`.sx-tiles-tray [data-tile="${name}"]`)!)
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect([...document.querySelectorAll('.sx-clues-list [data-look="again"]')].map(clue => clue.textContent)).toEqual(['Zinc is not 1st, not true yet'])
  })

  it('turns only the pieces a broken clue speaks of, and lets a clue be marked as used without touching the answer', () => {
    const input = { prompt: 'Who came in where?', things: ['Ana Maria', 'Ben', 'Ana', 'Benedict'], places: ['1st', '2nd', '3rd', '4th'], clues: ['Ana Maria is 1st or 2nd', 'Ben is just before Ana', 'Benedict is not next to Ben', 'Ana is not 4th'] }
    const course = lesson([{ id: 'q', kind: 'solve-clues', input }])
    render(<CourseRemakePage onBack={() => {}} courseId={course.id} lessonId="rise" course={course} onNavigate={vi.fn()} />)
    const clues = () => [...document.querySelectorAll<HTMLButtonElement>('.sx-clue')]
    expect([...clues()[0]!.querySelectorAll('b')].map(name => name.textContent)).toEqual(['Ana Maria'])
    expect([...clues()[2]!.querySelectorAll('b')].map(name => name.textContent)).toEqual(['Benedict', 'Ben'])
    fireEvent.click(clues()[1]!)
    expect(clues().map(clue => clue.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false', 'false'])
    clues()[0]!.focus()
    fireEvent.keyDown(clues()[0]!, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(clues()[1])
    expect(document.querySelectorAll('.sx-space[data-holds]')).toHaveLength(0)
    for (const name of ['Ben', 'Ana', 'Ana Maria', 'Benedict']) fireEvent.click(document.querySelector(`.sx-tiles-tray [data-tile="${name}"]`)!)
    fireEvent.click(screen.getByTestId('lesson-action'))
    expect([...document.querySelectorAll('.sx-space [data-live][data-look="again"]')].map(piece => piece.textContent)).toEqual(['Ana Maria'])
  })

  it('draws every question in every state, beside the graph', () => {
    render(<DevPartsPage />)
    expect(screen.getByTestId('page-dev-parts')).toBeTruthy()
    for (const type of ['graph', 'one', 'many', 'match', 'order', 'tiles', 'keypad', 'write', 'see', 'circuit', 'chance', 'clues']) {
      for (const state of ['live', 'rest', 'chosen', 'right', 'wrong']) expect(screen.getByTestId(`parts-${type}-${state}`)).toBeTruthy()
    }
    expect(screen.getByTestId('parts-many-wrong').textContent).toContain('not this one')
    expect(screen.getByTestId('parts-one-right').querySelector('[data-look="right"]')).toBeTruthy()
    expect(screen.getByTestId('parts-order-right').querySelector('.sx-order-list')!.getAttribute('data-order')).toBe('warm rise cool fall')
    // The played frame runs the lesson's own rules.
    const live = screen.getByTestId('parts-many-live')
    fireEvent.click(live.querySelector('[data-testid="many-two"]')!)
    fireEvent.click(live.querySelector('[data-testid="many-four"]')!)
    fireEvent.click(live.querySelector('.sx-key')!)
    expect(live.textContent).toContain('Correct')
    expect(taskOf({ kind: 'choose-many' }, siteCourseKinds)).toBe('Choose all that apply')
  }, 20_000)
})
