import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { siteCourseKinds } from '../course/kinds'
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

  it('lights the line that the words after a program speak of', async () => {
    open('explain-program')
    await waitFor(() => expect(onScreen()).toHaveLength(10))
    expect(document.querySelector('.sx-run-line[data-lit]')?.textContent).toContain('range(10)')
    fireEvent.click(screen.getByRole('button', { name: /Each run starts/ }))
    expect(document.querySelector('.sx-run-line[data-lit]')?.textContent).toContain('height + 5')
  })
})
