import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PageDoc } from '@syntax-platform/course'
import { renderPage } from '../course/pages'
import { siteCourseKinds } from '../course/kinds'
import { siteCourseFromDoc } from '../courses/fromDoc'
import { readCourse } from '../courses/courseFile'
import type { Told } from '../lesson/parts/code/steps'
import { roomFor } from '../lesson/parts/code/RunCode'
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

function open(kind = 'run-code') {
  const parsed = readCourse({
    schemaVersion: 1, kind: 'course', id: 'run', name: 'Run',
    lessons: [{ id: 'l', name: 'L', pages: [{ id: 'q', kind, input: structuredClone(siteCourseKinds.get(kind)!.example) }] }],
  })
  if (!parsed.ok) throw new Error(parsed.errors.join(' '))
  render(<CourseRemakePage onBack={() => {}} courseId="run" lessonId="l" course={siteCourseFromDoc(parsed.course.doc, { author: '', quietLine: '', addedAt: 1 })} onNavigate={vi.fn()} />)
}
const action = () => screen.getByTestId('lesson-action')
const answer = (says: string) => fireEvent.click(screen.getByRole('radio', { name: says }))
const onScreen = () => [...document.querySelectorAll('.sx-run-screen li:not([data-never])')].map(one => one.textContent)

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
    expect(stepsOf).not.toHaveBeenCalledWith(expect.stringContaining('range(9)'))
    fireEvent.click(action())
    await waitFor(() => expect(screen.getByTestId('lesson-note').textContent).toMatch(/Run\s10 never came/))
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
    fireEvent.click(screen.getByRole('button', { name: 'Run It' }))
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
    answer('9')
    expect(onScreen()).toEqual([])
  })

  it('lights what each part of the words speaks of, and nothing for a last part that names nothing', async () => {
    const said: PageDoc = { id: 'said', kind: 'text', before: [{ figure: { type: 'program', language: 'python', code: 'height = 0\nfor turn in range(10):\n    height = height + 5\n    print(height)' } }], input: { parts: [
      { say: 'It runs ten times.', on: 'range(10)' }, { say: 'Each run adds to height.', on: 'height' }, { say: 'That is a loop.' },
    ] } }
    render(<>{renderPage(said, { answer: { evaluation: 'unsubmitted' }, setAnswer() {} })}</>)
    const lit = () => [...document.querySelectorAll('.sx-run-line[data-lit]')].map(line => line.textContent?.slice(0, 3).trim())
    await waitFor(() => expect(onScreen()).toHaveLength(10))
    expect(lit()).toEqual(['2fo'])
    expect(screen.getByRole('button', { name: /^Line 2: range\(10\)\. ?It runs ten times/ })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Each run adds/ }))
    expect(lit()).toHaveLength(3)
    fireEvent.keyDown(screen.getByRole('button', { name: /Each run adds/ }), { key: 'ArrowDown' })
    expect(lit()).toEqual([])
    expect(screen.getByRole('button', { name: 'That is a loop.' }).getAttribute('aria-pressed')).toBe('true')
  })
})

it('keeps as much room on the screen as the program can fill', () => {
  expect(roomFor('if a > 1:\n    print("x")\nprint("y")')).toBe(2)
  expect(roomFor('if a > 1:\n    print("x")\nelse:\n    print("y")')).toBe(1)
  expect(roomFor('if a > 1:\n    print("x")\nelif a:\n    print("y")\n    print("z")\nelse:\n    b = 1\nprint(b)')).toBe(3)
  expect(roomFor('for i in range(3):\n    print(i)')).toBe(5)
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

  it('gives nothing away before Check, runs when it is checked, and is empty again for another try', async () => {
    ask()
    answer('Two lines')
    await waitFor(() => expect(stepsOf).toHaveBeenCalled())
    expect(onScreen()).toEqual([])
    expect(document.querySelector('.sx-run-held')).toBeNull()
    fireEvent.click(action())
    await waitFor(() => expect(action().textContent).toContain('Try Again'))
    expect(onScreen()).toEqual(['Thank you'])
    expect(document.querySelector('.sx-run-held')?.textContent).toBe('total12')
    fireEvent.click(action())
    await waitFor(() => expect(onScreen()).toEqual([]))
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
