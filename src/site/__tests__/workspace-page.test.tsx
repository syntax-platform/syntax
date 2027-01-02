import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { CompletionContext } from '@codemirror/autocomplete'
import { pythonLanguage } from '@codemirror/lang-python'
import { EditorState } from '@codemirror/state'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { RawRun } from '@syntax-platform/course/parts/code/run'
import { readWork, type WorkFiles, type WorkTask } from '@syntax-platform/course/parts/workspace/run'
import type { WorkspaceInput } from '@syntax-platform/course/parts/workspace/declaration'
import { siteLessonTypes } from '../course/lessonTypes'
import { readCourse } from '../courses/courseFile'
import { siteCourseFromDoc } from '../courses/fromDoc'
import { complete } from '../lesson/parts/code/workspace/completion'
import { KEPT_KEY, readKept } from '../lesson/parts/code/workspace/kept'
import { Words } from '../lesson/parts/code/workspace/Teach'
import { CourseRemakePage } from '../pages/CourseRemakePage'

// The editor cannot be fetched here, so this also proves that a lesson goes on without it. Python cannot start here either:
// what it answers for each of these programs is written down, and packages/course runs the real one.
vi.mock('../lesson/parts/code/workspace/WorkEditor', () => { throw new Error('offline') })
const OAR = { name: 'NameError', message: "name 'oar' is not defined", line: 5 }
const raw = (code: string, typed: readonly string[] = []): RawRun => {
  if (code.includes('input(')) return typed.length
    ? { printed: ['Name? Ada', 'Hi Ada'], more: false, stopped: null, tests: [] }
    : { printed: ['Name? '], more: false, stopped: { name: 'EOFError', message: '', line: 1 }, tests: [] }
  if (code.includes('# breaks')) return { printed: [], more: false, stopped: { name: 'NoRunner', message: 'It broke.', line: null }, tests: [] }
  if (code.includes('[oar]')) return { printed: [], more: false, stopped: OAR, tests: [] }
  const third = code.includes('>= 10') ? '95' : '90'
  return { printed: ['12'], more: false, stopped: null, tests: [['12', '12'], ['9', '9'], [third, '95'], [code.includes('+ 6') ? '106' : '105', '105']].map(([got, wanted]) => (
    { ok: got === wanted, got: got!, wanted: wanted!, type: 'number', printed: null, stopped: null })) }
}
vi.mock('../lesson/parts/code/runner', () => ({
  warmUp: () => undefined,
  warmUpWork: () => undefined,
  runWork: async (task: WorkTask, files: WorkFiles) => readWork(task, files, raw(files['main.py']!)),
  runProgram: async (_: WorkTask, files: WorkFiles, typed: readonly string[]) => raw(files['main.py']!, typed),
}))

const example = () => structuredClone(siteLessonTypes.get('workspace')!.example) as WorkspaceInput
function open(input = example()) {
  const parsed = readCourse({ schemaVersion: 1, kind: 'course', id: 'work', name: 'Work', lessons: [{ id: 'l', name: 'L', pages: [{ id: 'q', kind: 'workspace', input }] }] })
  if (!parsed.ok) throw new Error(parsed.errors.join(' '))
  const course = siteCourseFromDoc(parsed.course.doc, { author: '', quietLine: '', addedAt: 1 })
  return render(<CourseRemakePage onBack={() => {}} courseId="work" lessonId="l" course={course} onNavigate={vi.fn()} />)
}
const box = async () => await screen.findByTestId('work-input') as HTMLTextAreaElement
const write = async (code: string) => fireEvent.change(await box(), { target: { value: code } })
const press = (id: string) => fireEvent.click(screen.getByTestId(id))
const solution = example().files[0]!.solution!
const slip = solution.replace('>= 10', '> 10')
const phase = () => screen.getByTestId('page-lesson-remake').dataset.phase

beforeEach(() => localStorage.clear())
afterEach(() => cleanup())

it('opens the first test that fails, and is right once it passes', async () => {
  open()
  await write(slip)
  press('lesson-action')
  await waitFor(() => expect(phase()).toBe('hint'))
  const third = screen.getByTestId('work-test-3')
  expect(third.textContent).toContain('Expected95')
  expect(third.textContent).toContain('Got90')
  expect(screen.getByTestId('work-test-1').dataset.open).toBeUndefined()
  expect(screen.getByTestId('work-results').textContent).toContain('3/4')
  await write(solution)
  press('lesson-action')
  await waitFor(() => expect(phase()).toBe('right'))
})

it('keeps the values of a hidden test to itself', async () => {
  open()
  await box()
  const hidden = screen.getByTestId('work-test-4')
  fireEvent.click(within(hidden).getByRole('button'))
  expect(hidden.textContent).toContain('keeps its values to itself')
  expect(hidden.textContent).not.toMatch(/105|25/)
})

it('runs the program as it was given without judging it', async () => {
  open()
  await box()
  expect(screen.queryByTestId('lesson-side')).toBeNull()
  expect(screen.getByTestId('lesson-action').textContent).toContain('Run')
  press('lesson-action')
  await screen.findByTestId('work-output')
  expect(phase()).toBe('ask')
})

it('shows where Run stopped, beside the code', async () => {
  open()
  await write(slip.replace('ores.WORTH[ore]', 'ores.WORTH[oar]'))
  press('lesson-action')
  const mistake = await screen.findByTestId('work-mistake')
  expect(mistake.textContent).toContain('oar')
})

it('never marks an answer when the browser could not run it', async () => {
  open()
  const before = phase()
  await write(solution + '\n# breaks')
  press('lesson-action')
  expect(await screen.findByText(/could not be run|could not run the code/)).toBeTruthy()
  expect(phase()).toBe(before)
  await write(solution)
  press('lesson-action')
  await waitFor(() => expect(phase()).toBe('right'))
})

it('explains a mistake once, beside the code, when a check stops on it', async () => {
  open()
  await write(slip.replace('ores.WORTH[ore]', 'ores.WORTH[oar]'))
  press('lesson-action')
  await screen.findByText(/Python stopped on line 5 of/)
  expect(screen.getAllByText(/Python does not know/)).toHaveLength(1)
})

it('says what came of a check in the bar, and goes back to its buttons with the next key', async () => {
  open()
  const bar = () => screen.getByTestId('lesson-action').closest<HTMLElement>('.sx-foot-bar')!
  await write(slip)
  expect(bar().dataset.open).toBeUndefined()
  press('lesson-action')
  await waitFor(() => expect(phase()).toBe('hint'))
  expect(bar().dataset.open).toBe('true')
  expect(within(bar()).getByRole('status').textContent).toMatch(/3 of\s4 tests pass/)
  expect([...bar().querySelectorAll<HTMLElement>('[data-mark]')].map(mark => mark.dataset.mark)).toEqual(['pass', 'pass', 'not-yet', 'pass'])
  expect(screen.getByTestId('lesson-action').textContent).toContain('Run')
  await write(solution)
  expect(phase()).toBe('ask')
  expect(bar().dataset.open).toBeUndefined()
  expect(screen.getByTestId('lesson-action').textContent).toContain('Run')
})

it('takes the verdict away when the code changes, and keeps the code', async () => {
  open()
  await write(slip)
  press('lesson-action')
  await waitFor(() => expect(phase()).toBe('hint'))
  const changed = slip.replace('+ 5', '+ 6')
  await write(changed)
  expect(phase()).toBe('ask')
  expect((await box()).value).toBe(changed)
})

it('has the file and the results again when the page is opened again', async () => {
  const page = open()
  await write(slip)
  press('lesson-action')
  await waitFor(() => expect(phase()).toBe('hint'))
  fireEvent.click(within(screen.getByTestId('work-files')).getByText('ores.py'))
  page.unmount()
  expect(readKept(JSON.parse(localStorage.getItem(KEPT_KEY) ?? '[]')[0]?.[0])?.checked?.run.passed).toBe(3)
})

it('waits for an answer where the program asks', async () => {
  open()
  await write('name = input("Name? ")\nprint("Hi " + name)\n')
  press('lesson-action')
  const field = await screen.findByTestId('code-ask')
  expect(screen.getByTestId('lesson-action').textContent).toContain('Check')
  expect(phase()).toBe('ask')
  fireEvent.change(field, { target: { value: 'Ada' } })
  fireEvent.submit(field.closest('form')!)
  await waitFor(() => expect(screen.getByTestId('work-output').textContent).toContain('Hi Ada'))
})

it('takes a reset back, and keeps what was typed when the page is left', async () => {
  const page = open()
  await write(slip)
  press('work-reset')
  expect((await box()).value).toBe(example().files[0]!.code)
  press('work-reset')
  expect((await box()).value).toBe(slip)
  page.unmount()
  open()
  expect((await box()).value).toBe(slip)
})

it('shows the answer after two tries, with the learner\'s own code beside it', async () => {
  open()
  for (const code of [slip, slip.replace('+ 5', '+ 6')]) {
    await write(code)
    press('lesson-action')
    await waitFor(() => expect(phase()).toBe('hint'))
  }
  press('lesson-show-answer')
  await waitFor(async () => expect((await box()).value).toBe(solution))
  fireEvent.click(within(screen.getByTestId('work-whose')).getByText('Your Code'))
  expect((await box()).value).toContain('+ 6')
})

it('offers names that are already there, and never one from the solution', () => {
  const names = (code: string) => complete(new CompletionContext(EditorState.create({ doc: code, extensions: pythonLanguage }), code.length, false), () => ({ ores: 'WORTH = {}\ndef pick():\n    inner = 1\n' }))?.options.map(option => option.label) ?? []

  expect(names('def haul(count):\n    co')).toContain('count')
  expect(names('def haul(count):\n    wo')).not.toContain('worth')
  expect(names('x = "co')).toEqual([])
  expect(names('def ha')).toEqual([])
})

it('opens a question-first page on its question again until the learner has run or checked it', async () => {
  const first = open({ ...example(), questionFirst: true })
  expect(await screen.findByTestId('work-open')).toBeTruthy()
  expect(screen.queryByTestId('work-input')).toBeNull()
  await new Promise(done => setTimeout(done, 400))
  first.unmount()
  open({ ...example(), questionFirst: true })
  press('work-open')
  await write(slip)
  press('lesson-action')
  await waitFor(() => expect(phase()).toBe('hint'))
  cleanup()
  open({ ...example(), questionFirst: true })
  expect(await box()).toBeTruthy()
  expect(screen.queryByTestId('work-open')).toBeNull()
})

it('shows output in the explaining as plain text, never coloured as code', () => {
  const { container } = render(<Words title="Print" language="python" teach={'It prints this:\n\n```text\nTickets on sale\n```\n\nAnd this code:\n\n```python\nprint("Tickets on sale")\n```'} />)
  expect(container.querySelector('pre.sx-lesson-output')?.textContent).toBe('Tickets on sale')
  expect(container.querySelectorAll('.sx-code-panel')).toHaveLength(1)
})
