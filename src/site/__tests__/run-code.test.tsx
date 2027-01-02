import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { programMark, type PageDoc } from '@syntax-platform/course'
import { renderPage } from '../course/pages'
import { siteCourseFromDoc } from '../courses/fromDoc'
import { readCourse } from '../courses/courseFile'
import type { Told } from '../lesson/parts/code/steps'
import { CourseRemakePage } from '../pages/CourseRemakePage'

const stepsOf = vi.hoisted(() => vi.fn())
vi.mock('../lesson/parts/code/steps', () => ({ stepsOf }))
vi.mock('../lesson/parts/code/replay', async load => ({ ...await load<object>(), beatsOf: ({ frames }: { frames: unknown[] }) => [...frames, 0].map(() => 0) }))

/** What the example does with this many turns. */
function told(code: string): Told {
  const turns = Number(/range\((\d+)\)/.exec(code)![1])
  const printed = (count: number) => Array.from({ length: count }, (_, i) => `${(i + 1) * 5}\n`).join('')
  const steps = [{ line: 1, values: {}, printed: '' }]
  for (let i = 0; i < turns; i++) for (const line of [2, 3, 4]) steps.push({ line, values: { height: `${(line === 4 ? i + 1 : i) * 5}` }, printed: printed(i) })
  steps.push({ line: 2, values: { height: `${turns * 5}` }, printed: printed(turns) })
  return { steps, last: { height: `${turns * 5}` }, printed: printed(turns), stopped: null } as Told
}

const HOLED = {
  prompt: 'How many times must it run to reach 50?', language: 'python', code: 'height = 0\nfor turn in range(___):\n    height = height + 5\n    print(height)',
  holes: [{ answer: '10', others: [{ put: '9', say: 'It ran 9 times and stopped at 45, one run of 5 short of 50.' }, { put: '11', say: 'It ran 11 times and went on to 55.' }] }],
  why: 'Each run adds 5, and ten fives are 50.',
}
const LOOP = { prompt: 'What does this print?', language: 'python', code: 'savings = 50\nfor week in range(2):\n    savings = savings + 15\nprint(savings)', mistakes: [{ entry: '65', say: 'That is after one week.' }], why: 'Two weeks add 30.' }
const LOOP_TOLD = {
  steps: [[1, {}], [2, { savings: '50' }], [3, { savings: '50', week: '0' }], [2, { savings: '65', week: '0' }], [3, { savings: '65', week: '1' }], [2, { savings: '80', week: '1' }], [4, { savings: '80', week: '1' }]].map(([line, values]) => ({ line, values, printed: '' })),
  last: { savings: '80', week: '1' }, printed: '80\n', stopped: null,
} as unknown as Told

function open(input: object = HOLED) {
  const parsed = readCourse({
    schemaVersion: 1, kind: 'course', id: 'run', name: 'Run',
    lessons: [{ id: 'l', name: 'L', pages: [{ id: 'q', kind: 'run-code', input }] }],
  })
  if (!parsed.ok) throw new Error(parsed.errors.join(' '))
  render(<CourseRemakePage onBack={() => {}} courseId="run" lessonId="l" course={siteCourseFromDoc(parsed.course.doc, { author: '', quietLine: '', addedAt: 1 })} onNavigate={vi.fn()} />)
}
const action = () => screen.getByTestId('lesson-action')
const answer = (says: string) => fireEvent.click(screen.getByRole('radio', { name: says }))
const onScreen = () => [...document.querySelectorAll('.sx-output-screen li:not([data-never], .sx-output-said)')].map(one => one.textContent)

describe('a program that runs', () => {
  /** The sealed place holds one program: a second cuts the first off. */
  let running = false
  beforeEach(() => { running = false; localStorage.clear(); stepsOf.mockReset(); stepsOf.mockImplementation(async (code: string) => {
    expect(running).toBe(false)
    running = true
    await Promise.resolve()
    running = false
    return told(code)
  }) })
  afterEach(() => cleanup())

  it('shows nothing before Check, then runs what the learner made and leaves the turn that never came empty', async () => {
    open()
    answer('9')
    expect(onScreen()).toEqual([])
    expect(document.querySelector('.sx-output')).toBeNull()
    expect(stepsOf).not.toHaveBeenCalledWith(expect.stringContaining('range(9)'))
    fireEvent.click(action())
    await waitFor(() => expect(screen.getByTestId('lesson-note').textContent).toMatch(/short\sof\s50/))
    expect(onScreen()).toHaveLength(9)
    expect(document.querySelectorAll('[data-never]')).toHaveLength(1)
  })

  it('goes back and on a line at a time, by key and by button', async () => {
    open()
    answer('10')
    fireEvent.click(action())
    await screen.findByText('Ran 10 times')
    await waitFor(() => expect(action().textContent).toContain('Continue'))
    expect(onScreen()).toHaveLength(10)
    fireEvent.keyDown(document.body, { key: 'ArrowLeft' })
    fireEvent.keyDown(document.body, { key: 'ArrowLeft' })
    expect(document.querySelector('.sx-run-line[data-lit]')?.textContent).toContain('print(height)')
    fireEvent.click(screen.getByTestId('run-back'))
    expect(onScreen()).toHaveLength(9)
    expect(screen.getByText('Run 10 of 10')).toBeTruthy()
    fireEvent.click(screen.getByTestId('run-on'))
    expect(onScreen()).toHaveLength(10)
  })

  it('is still judged where no program can run, says so, and can be run again', async () => {
    stepsOf.mockResolvedValue({ steps: [], last: null, printed: '', stopped: { name: 'NoRunner', message: '' } })
    open()
    answer('10')
    fireEvent.click(action())
    await waitFor(() => expect(action().textContent).toContain('Continue'))
    expect(screen.getByText(/could not run/)).toBeTruthy()
    stepsOf.mockImplementation(async (code: string) => told(code))
    fireEvent.click(screen.getByRole('button', { name: 'Run Again' }))
    await screen.findByText('Ran 10 times')
    await waitFor(() => expect(action().textContent).toContain('Continue'))
    expect(onScreen()).toHaveLength(10)
  })

  it('goes to the run that printed a line when the line is pressed', async () => {
    open()
    answer('10')
    fireEvent.click(action())
    await screen.findByText('Ran 10 times')
    await waitFor(() => expect(action().textContent).toContain('Continue'))
    fireEvent.click(screen.getByRole('button', { name: '15. Go to where it was printed' }))
    expect(screen.getByText('Run 3 of 10')).toBeTruthy()
    expect(onScreen()).toEqual(['5', '10', '15'])
  })

  const loop = (id: string, parts: unknown[]) => ({ id, kind: 'text', before: [{ figure: { type: 'program', language: 'python', code: 'height = 0\nfor turn in range(3):\n    height = height + 5\n    print(height)' } }], input: { parts } })
  const litLines = () => [...document.querySelectorAll('[data-stand=here] .sx-run-line[data-lit]')].map(line => line.textContent?.slice(0, 1))
  const hidden = () => [...document.querySelectorAll('[data-stand=here] .sx-said-part')].filter(part => part.hasAttribute('data-coming')).length
  function openPages(id: string, pages: unknown[]) {
    const parsed = readCourse({ schemaVersion: 1, kind: 'course', id, name: 'Said', lessons: [{ id: 'l', name: 'L', pages }] })
    if (!parsed.ok) throw new Error(parsed.errors.join(' '))
    const lesson = <CourseRemakePage onBack={() => {}} courseId={id} lessonId="l" course={siteCourseFromDoc(parsed.course.doc, { author: '', quietLine: '', addedAt: 1 })} onNavigate={vi.fn()} />
    return { lesson, ...render(lesson) }
  }

  it('brings the moves of a worked example one after another, and only then goes on', async () => {
    openPages('worked', [{ id: 'a', kind: 'text', input: { title: 'Substitution', body: 'Both are $y$.\n\n$2x + 1 = x + 4$\n$x + 1 = 4$ (take $x$ from both sides)\n$x = 3$ (take 1 from both sides)\n\nThey cross at 3.' } }, { id: 'b', kind: 'text', input: { body: 'The page after.' } }])
    const stage = () => document.querySelector('[data-stand=here]')!
    const later = () => stage().querySelectorAll('[data-move=later]').length
    await waitFor(() => expect(later()).toBe(3))
    fireEvent.click(action())
    await waitFor(() => expect(later()).toBe(2))
    expect(stage().querySelector('[role=status]')?.textContent).toContain('from both sides')
    fireEvent.click(action())
    await waitFor(() => expect(later()).toBe(0))
    expect(stage().textContent).toMatch(/They cross at\s3\./)
    fireEvent.click(action())
    await waitFor(() => expect(stage().textContent).toContain('The page after.'))
  })

  it('brings the sentences one after another, with the light, and only then goes on', async () => {
    const { lesson, unmount } = openPages('said-turns', [loop('a', [{ say: 'First one.', on: 'print' }, { say: 'Second one.', on: 'range' }, { say: 'The name.' }]), { id: 'b', kind: 'text', input: { body: 'The page after.' } }])
    await waitFor(() => expect(litLines()).toEqual(['4']))
    expect(hidden()).toBe(2)
    expect(action().textContent).toContain('Continue')
    fireEvent.keyDown(document.body, { key: ' ' })
    await waitFor(() => expect(litLines()).toEqual(['2']))
    expect(hidden()).toBe(0)
    expect(document.querySelector('[data-stand=here] [role=status]')?.textContent).toMatch(/Second one\..*The name\./)
    // Opened again, a page that was read has all its words at once.
    unmount()
    render(lesson)
    await waitFor(() => expect(litLines()).toEqual(['4']))
    expect(hidden()).toBe(0)
    fireEvent.keyDown(document.body, { key: 'Enter' })
    await waitFor(() => expect(document.querySelector('[data-stand=here]')?.textContent).toContain('The page after.'))
  })

  it('needs a press for each sentence that names a part, and none for a last one that does not', async () => {
    openPages('said-three', [loop('a', [{ say: 'One.', on: 'print' }, { say: 'Two.', on: 'range' }, { say: 'Three.', on: 'height = 0' }])])
    await waitFor(() => expect(litLines()).toEqual(['4']))
    fireEvent.click(action())
    await waitFor(() => expect(litLines()).toEqual(['2']))
    expect(hidden()).toBe(1)
    fireEvent.keyDown(document.querySelector('[data-stand=here] .sx-said-part')!, { key: 'Enter' })
    await waitFor(() => expect(litLines()).toEqual(['1']))
    expect(hidden()).toBe(0)
    cleanup()
    openPages('said-two', [loop('a', [{ say: 'Only one.', on: 'print' }, { say: 'The name of it.' }])])
    await waitFor(() => expect(litLines()).toEqual(['4']))
    expect(hidden()).toBe(0)
  })

  it('prints nothing for a wrong answer that is given again until Check', async () => {
    open()
    answer('9')
    fireEvent.click(action())
    await waitFor(() => expect(action().textContent).toContain('Try Again'))
    expect(onScreen().length).toBeGreaterThan(8)
    fireEvent.click(action())
    answer('10')
    // The last hole stays open, with what was chosen lit, so that it can be changed.
    expect(screen.getByRole('radio', { name: '10' }).getAttribute('aria-checked')).toBe('true')
    answer('9')
    expect(onScreen()).toEqual([])
  })

  it('lights what each part of the words speaks of, and nothing for a last part that names nothing', async () => {
    const said: PageDoc = { id: 'said', kind: 'text', before: [{ figure: { type: 'program', language: 'python', code: 'height = 0\nfor turn in range(10):\n    height = height + 5\n    print(height)' } }], input: { parts: [
      { say: 'It runs ten times.', on: 'range(10)' }, { say: 'Each run adds to height.', on: 'height' }, { say: 'That is a loop.' },
    ] } }
    render(<>{renderPage(said, { answer: { evaluation: 'unsubmitted' }, setAnswer() {} })}</>)
    const lit = () => [...document.querySelectorAll('.sx-run-line[data-lit]')].map(line => line.textContent?.slice(0, 3).trim())
    expect(lit()).toEqual(['2fo'])
    expect(screen.getByRole('button', { name: /^Line 2: range\(10\)\. ?It runs ten times/ })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Each run adds/ }))
    expect(lit()).toHaveLength(3)
    fireEvent.keyDown(screen.getByRole('button', { name: /Each run adds/ }), { key: 'ArrowDown' })
    expect(lit()).toEqual([])
    expect(screen.getByRole('button', { name: 'That is a loop.' }).getAttribute('aria-pressed')).toBe('true')
  })
})

describe('a program whose output is typed', () => {
  const asked = (input: object, prints: string) => ({ ...input, worked: { prints, ran: programMark((input as { code: string }).code) } })
  const press = (keys: string) => { for (const key of keys) fireEvent.click(document.querySelector(`[data-stand=here] .sx-pad-key[data-press="${key}"]`)!) }
  const beside = () => [...document.querySelectorAll('.sx-program-held')].map(one => one.textContent)
  beforeEach(() => { localStorage.clear(); stepsOf.mockReset(); stepsOf.mockResolvedValue(LOOP_TOLD) })
  afterEach(() => cleanup())

  it('runs nothing for a wrong answer, and lets the next one take its place', async () => {
    open(asked(LOOP, '80'))
    press('65')
    fireEvent.click(action())
    await waitFor(() => expect(screen.getByTestId('lesson-note').textContent).toMatch(/after one week/))
    expect(document.querySelector('.sx-output')).toBeNull()
    fireEvent.click(action())
    press('80')
    fireEvent.click(action())
    await waitFor(() => expect(action().textContent).toContain('Continue'))
    expect(onScreen()).toEqual(['80'])
  })

  it('shows each value beside its line and after each run, and goes to a run that is pressed', async () => {
    open(asked(LOOP, '80'))
    for (const key of '80') fireEvent.keyDown(document.body, { key })
    fireEvent.click(action())
    await waitFor(() => expect(action().textContent).toContain('Continue'))
    expect(beside()).toEqual(['week = 1', 'savings = 80'])
    expect([...document.querySelectorAll('.sx-turns tbody tr')].map(row => row.textContent)).toEqual(['savings6580', 'week01'])
    fireEvent.click(screen.getByRole('button', { name: 'Go to the end of run 1' }))
    expect(beside()).toEqual(['week = 0', 'savings = 65'])
    expect(onScreen()).toEqual([])
  })

  it('takes words on a line, and says a quote is not shown without counting it', async () => {
    stepsOf.mockResolvedValue({ steps: [{ line: 1, values: {}, printed: '' }], last: {}, printed: 'Not yet\n', stopped: null })
    open(asked({ prompt: 'What does this print?', language: 'python', code: 'print("Not yet")', why: 'The quotes stay off.' }, 'Not yet'))
    const line = screen.getByRole('textbox', { name: 'What it prints' })
    fireEvent.change(line, { target: { value: '"Not yet"' } })
    fireEvent.click(action())
    await waitFor(() => expect(screen.getByTestId('lesson-note').textContent).toMatch(/quotes off/))
    expect(action().textContent).toContain('Check')
    fireEvent.change(line, { target: { value: 'not yet' } })
    fireEvent.click(action())
    await waitFor(() => expect(action().textContent).toContain('Continue'))
    expect(onScreen()).toEqual(['Not yet'])
  })
})

describe('a program above a question', () => {
  const CODE = 'total = 12\nif total > 20:\n    print("Free delivery")\nprint("Thank you")'
  const ran = { steps: [{ line: 1, values: {}, printed: '' }, { line: 2, values: { total: '12' }, printed: '' }, { line: 4, values: { total: '12' }, printed: '' }], last: { total: '12' }, printed: 'Thank you\n', stopped: null } as Told
  const ask = () => {
    const parsed = readCourse({
      schemaVersion: 1, kind: 'course', id: 'ask', name: 'Ask',
      lessons: [{ id: 'l', name: 'L', pages: [{ id: 'q', kind: 'choose-one', before: [{ figure: { type: 'program', language: 'python', code: CODE } }], input: {
        prompt: 'What does the screen show?', answer: 'one', why: 'The last line always runs.',
        choices: [{ id: 'one', label: 'One line' }, { id: 'two', label: 'Two lines', hint: 'Is 12 more than 20?' }, { id: 'none', label: 'Nothing', hint: 'The last line is not pushed in.' }],
      } }] }],
    })
    if (!parsed.ok) throw new Error(parsed.errors.join(' '))
    render(<CourseRemakePage onBack={() => {}} courseId="ask" lessonId="l" course={siteCourseFromDoc(parsed.course.doc, { author: '', quietLine: '', addedAt: 1 })} onNavigate={vi.fn()} />)
  }
  beforeEach(() => { localStorage.clear(); stepsOf.mockReset(); stepsOf.mockResolvedValue(ran) })
  afterEach(() => cleanup())

  it('runs for a right answer, and after a wrong one prints nothing, because that would say the right one', async () => {
    ask()
    answer('Two lines')
    await waitFor(() => expect(stepsOf).toHaveBeenCalled())
    expect(onScreen()).toEqual([])
    fireEvent.click(action())
    await waitFor(() => expect(action().textContent).toContain('Try Again'))
    expect(onScreen()).toEqual([])
    fireEvent.click(action())
    answer('One line')
    fireEvent.click(action())
    await waitFor(() => expect(action().textContent).toContain('Continue'))
    expect(onScreen()).toEqual(['Thank you'])
  })

  it('is judged all the same where no program can run, and says so', async () => {
    stepsOf.mockRejectedValue(new Error('no runner'))
    ask()
    answer('One line')
    fireEvent.click(action())
    await waitFor(() => expect(action().textContent).toContain('Continue'))
    expect(await screen.findByText(/could not run/)).toBeTruthy()
  })
})
