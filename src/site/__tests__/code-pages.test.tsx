import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PlacedNote } from '@syntax-platform/course/parts/core/code'
import type { CodeRun, CodeTask } from '@syntax-platform/course/parts/code/run'
import { siteCourseKinds } from '../course/kinds'
import { siteCourseFromDoc } from '../courses/fromDoc'
import { validateExtensionPayload } from '../courses/extensionFile'
import { linesOf, marksShown, withChange } from '../lesson/parts/code/lines'
import { Tests } from '../lesson/parts/code/Tests'
import { CourseRemakePage } from '../pages/CourseRemakePage'

// The editor cannot be fetched here, so these pages also prove that a lesson goes on without it.
vi.mock('../lesson/parts/code/CodeEditor', () => { throw new Error('offline') })
const ran = vi.fn<(task: CodeTask, code: string) => CodeRun>()
vi.mock('../lesson/parts/code/runner', () => ({ warmUp: () => undefined, runCode: async (task: CodeTask, code: string) => ran(task, code) }))

const result = (code: string, right: boolean): CodeRun => ({
  code, right, note: right ? '' : 'double(4) gives 6, not 8.', printed: [right ? '8' : '6'], more: false, stopped: null,
  tests: [{ pass: right, gave: right ? '8' : '6' }, { pass: right, gave: '0' }],
} as unknown as CodeRun)

function open(kind: string) {
  const parsed = validateExtensionPayload({
    schemaVersion: 1, kind: 'course', id: 'code', name: 'Code',
    lessons: [{ id: 'l', name: 'L', pages: [{ id: 'q', kind, input: structuredClone(siteCourseKinds.get(kind)!.example) }] }],
  })
  if (!parsed.ok) throw new Error(parsed.errors.join(' '))
  const course = siteCourseFromDoc(parsed.draft.doc!, { author: '', quietLine: '', addedAt: 1 })
  return render(<CourseRemakePage onBack={() => {}} courseId="code" lessonId="l" course={course} onNavigate={vi.fn()} />)
}

describe('code in lines', () => {
  const code = 'let a = 1\n  a = a + 2'
  const at = (index: number, from: number, to: number, put?: string) => ({
    index, from, to, firstLine: 1, lastLine: 1, note: { on: 1, say: 'x', ...(put === undefined ? {} : { try: { put, see: 'y' } }) },
  }) as PlacedNote

  it('keeps every character, whatever is marked or coloured', () => {
    const lines = linesOf(code, [{ from: 0, to: 3, tone: 'word' }, { from: 8, to: 9, tone: 'number' }], [{ index: 0, from: 4, to: 9 }])
    const text = lines.map(line => ' '.repeat(line.indent) + line.runs.flatMap(run => run.bits.map(bit => bit.text)).join('')).join('\n')
    expect(text).toBe(code)
    expect(lines[0]!.runs.find(run => run.mark === 0)!.bits.map(bit => bit.text).join('')).toBe('a = 1')
  })

  it('draws the open note where two point at the same code', () => {
    const placed = [at(0, 4, 9), at(1, 8, 9)]
    expect(marksShown(placed, null).map(note => note.index)).toEqual([0])
    expect(marksShown(placed, 1).map(note => note.index)).toEqual([1])
  })

  it('makes a change and moves every later note with it', () => {
    const changed = withChange(code, [at(0, 8, 9, '100'), at(1, 12, 13)], 0)
    expect(changed.code).toBe('let a = 100\n  a = a + 2')
    const later = changed.placed.find(note => note.index === 1)!
    expect(changed.code.slice(later.from, later.to)).toBe('a')
    expect(later.firstLine).toBe(2)
  })
})

describe('code pages in a lesson', () => {
  beforeEach(() => {
    localStorage.clear()
    ran.mockReset()
  })
  afterEach(() => cleanup())

  it('steps through the notes by button and by key', () => {
    open('read-code')
    const { notes } = siteCourseKinds.get('read-code')!.example as { notes: unknown[] }
    expect(document.body.textContent).toContain(`1 of ${notes.length}`)
    fireEvent.click(screen.getByRole('button', { name: /next/i }))
    expect(document.body.textContent).toContain(`2 of ${notes.length}`)
    fireEvent.keyDown(document.body, { key: 'ArrowLeft' })
    expect(document.body.textContent).toContain(`1 of ${notes.length}`)
  })

  it('runs for free, judges only on Check, and says why', async () => {
    ran.mockImplementation((_, code) => result(code, code.includes('n * 2')))
    open('write-code')
    const box = await screen.findByTestId<HTMLTextAreaElement>('code-input')
    const verdict = () => screen.getByTestId('page-lesson-remake').getAttribute('data-verdict')
    fireEvent.change(box, { target: { value: 'function double(n) {\n  return n + 2\n}' } })
    await act(async () => { fireEvent.click(screen.getByTestId('code-run')) })
    expect(screen.getByTestId('code-output').textContent).toContain('6')
    expect(verdict()).toBeFalsy()
    await act(async () => { fireEvent.click(screen.getByTestId('lesson-action')) })
    expect(verdict()).toBe('wrong')
    await act(async () => { fireEvent.click(screen.getByTestId('lesson-action')) })
    fireEvent.change(box, { target: { value: 'function double(n) {\n  return n * 2\n}' } })
    await act(async () => { fireEvent.click(screen.getByTestId('lesson-action')) })
    expect(verdict()).toBe('right')
  })

  it('says which values a test puts in', () => {
    render(<Tests tests={[{ prints: 'Child' }, { when: { age: 30, name: 'Ana' }, prints: 'Adult' }]} results={[]} allPass={false} stale={false} />)
    expect(screen.getByTestId('code-test-1').textContent).toBe('The program prints Child')
    expect(screen.getByTestId('code-test-2').textContent).toBe('When age is 30 and name is "Ana", the program prints Adult')
  })

  it('says what a player types, in Python as in the page', () => {
    render(<Tests language="python" tests={[{ types: ['Ana', '7'], prints: 'Hi' }, { when: { ok: true }, types: [''], prints: 'Hi' }, { run: 'big(7)', gives: false }]} results={[]} allPass={false} stale={false} />)
    expect(screen.getByTestId('code-test-1').textContent).toBe('When Ana, then 7 is typed, the program prints Hi')
    expect(screen.getByTestId('code-test-2').textContent).toBe('When ok is True and nothing is typed, the program prints Hi')
    expect(screen.getByTestId('code-test-3').textContent).toBe('big(7) gives False')
  })

  it('puts the start back, and gives the work back again', async () => {
    open('write-code')
    const box = await screen.findByTestId<HTMLTextAreaElement>('code-input')
    const start = box.value
    fireEvent.change(box, { target: { value: 'let mine = 1' } })
    fireEvent.click(screen.getByTestId('code-reset'))
    expect(box.value).toBe(start)
    fireEvent.click(screen.getByTestId('code-reset'))
    expect(box.value).toBe('let mine = 1')
  })

  it('gives its hints one at a time', async () => {
    open('write-code')
    await screen.findByTestId('code-input')
    fireEvent.click(screen.getByRole('button', { name: /hint/i }))
    expect(document.body.textContent).toMatch(/Hint 1 of\s2/)
    fireEvent.click(screen.getByRole('button', { name: 'Next Hint' }))
    expect(document.body.textContent).toMatch(/Hint 2 of\s2/)
  })

  it('offers the names already in the code to a thumb', async () => {
    open('write-code')
    await screen.findByTestId('code-input')
    const pieces = [...document.querySelectorAll('.sx-code-pieces button')].map(button => button.textContent)
    expect(pieces.slice(0, 3)).toEqual(['double', 'n', 'return'])
  })
})
