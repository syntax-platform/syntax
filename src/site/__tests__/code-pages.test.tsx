import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PlacedNote } from '@syntax-platform/course/parts/core/code'
import type { CodeRun, CodeTask, RawTest } from '@syntax-platform/course/parts/code/run'
import { checkCode } from '@syntax-platform/course/work'
import { siteLessonTypes } from '../course/lessonTypes'
import { siteCourseFromDoc } from '../courses/fromDoc'
import { readCourse } from '../courses/courseFile'
import { linesOf, marksShown, withChange } from '../lesson/parts/code/lines'
import { difference, Output } from '../lesson/parts/code/Output'
import type { PageContext } from '../course/pageTypes'
import type { PageDoc } from '@syntax-platform/course'
import { WriteCodePage } from '../lesson/parts/code/WriteCode'
import { setLabEnabled } from '../core/labs'
import { CourseRemakePage } from '../pages/CourseRemakePage'

// The editor cannot be fetched here, so these pages also prove that a lesson goes on without it.
vi.mock('../lesson/parts/code/CodeEditor', () => { throw new Error('offline') })
const saved = vi.hoisted(() => vi.fn())
vi.mock('../core/storage/saveFile', () => ({ saveFile: saved }))
const ran = vi.fn<(task: CodeTask, code: string) => CodeRun>()
vi.mock('../lesson/parts/code/runner', () => ({ warmUp: () => undefined, runCode: async (task: CodeTask, code: string) => ran(task, code) }))

const SITE = { prompt: 'Make a heading that says `Our menu`.', language: 'html', code: '<!-- Here -->', solution: '<h1>Our menu</h1>', tests: [{ find: 'h1', text: 'Our menu' }], why: 'A heading is an h1.' }

const result = (code: string, right: boolean): CodeRun => ({
  code, right, note: right ? '' : 'double(4) gives 6, not 8.', printed: [right ? '8' : '6'], more: false, stopped: null,
  tests: [{ pass: right, gave: right ? '8' : '6' }, { pass: right, gave: '0' }],
} as unknown as CodeRun)

function open(kind: string, input: unknown = siteLessonTypes.get(kind)!.example) {
  const parsed = readCourse({
    schemaVersion: 1, kind: 'course', id: 'code', name: 'Code',
    lessons: [{ id: 'l', name: 'L', pages: [{ id: 'q', kind, input: structuredClone(input) }] }],
  })
  if (!parsed.ok) throw new Error(parsed.errors.join(' '))
  const course = siteCourseFromDoc(parsed.course.doc, { author: '', quietLine: '', addedAt: 1 })
  return render(<CourseRemakePage onBack={() => {}} courseId="code" lessonId="l" course={course} fullPrefs={{ drawMode: false, working: 'paper', showPlan: false, showHints: true, robot: 'talks', pace: '1' }} onNavigate={vi.fn()} />)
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
    const { notes } = siteLessonTypes.get('read-code')!.example as { notes: unknown[] }
    expect(document.body.textContent).toContain(`1 of ${notes.length}`)
    fireEvent.click(screen.getByRole('button', { name: /next/i }))
    expect(document.body.textContent).toContain(`2 of ${notes.length}`)
    fireEvent.keyDown(document.body, { key: 'ArrowLeft' })
    expect(document.body.textContent).toContain(`1 of ${notes.length}`)
  })

  it('keeps the worked explanation on screen while the learner edits', async () => {
    const input = { teach: 'Adding `2 + 3` gives 5.', prompt: 'Print the sum of 3 and 4.', language: 'python', code: 'print(2 + 3)', solution: 'print(3 + 4)', tests: [{ prints: '7' }] }
    const context = { answer: { value: undefined, evaluation: 'unsubmitted' }, setAnswer: vi.fn() } as unknown as PageContext
    render(<WriteCodePage page={{ id: 'q', kind: 'write-code', input }} context={context} />)
    fireEvent.change(await screen.findByTestId('code-input'), { target: { value: 'print(3 + 4)' } })
    const task = screen.getByTestId('page-write-code')
    expect(task.textContent).toContain('Adding 2 + 3 gives 5.')
    expect(task.textContent?.replaceAll('\u00a0', ' ')).toContain(input.prompt)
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

  const came = (tests: CodeTask['tests'], got: readonly (Partial<RawTest> & { ok: boolean })[], printed: string[] = []) => {
    const results = got.map(one => ({ got: null, wanted: null, type: null, printed: null, stopped: null, ...one }))
    render(<Output language="python" tests={tests} run={{ code: '', right: false, note: '', passed: 0, printed, more: false, stopped: null, tests: results }} live={null} over={false} stale={false} failed={false} line={null} why="" />)
    return screen.getByTestId('code-output').textContent
  }

  it('says what it was tried with, and what came of each', () => {
    expect(came([{ prints: 'Child' }, { when: { age: 30, ok: true }, prints: 'Adult' }, { types: ['Ana', ''], prints: 'Hi' }, { run: 'big(7)', gives: false }],
      [{ ok: true, printed: 'Child' }, { ok: false, printed: 'Child' }, { ok: true, printed: 'Hi' }, { ok: true, got: 'False' }], ['Child']))
      .toBe('OutputChild' + 'When age is 30 and ok is TrueChildshould be AdultNot right yet.' + 'When Ana, then nothing is typedHiRight.' + 'big(7)FalseRight.')
  })

  it('says what the answer prints once it is shown, and not what the learner had', () => {
    const run: CodeRun = { code: '', right: false, note: '', passed: 0, printed: ['54.0'], more: false, stopped: null, tests: [{ ok: false, got: null, wanted: null, type: null, printed: '54.0', stopped: null }] }
    render(<Output language="python" tests={[{ prints: '72.0' }]} run={run} live={null} over stale={false} failed={false} line={null} why="" />)
    expect(screen.getByTestId('code-output').textContent).toBe('Output72.0')
  })

  it('puts what the program printed over what it should have, and says it once', () => {
    expect(came([{ prints: '72.0' }], [{ ok: false, printed: '54.0' }], ['54.0'])).toBe('OutputYou got54.0It should be72.0')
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

describe('code with one button', () => {
  beforeEach(() => { localStorage.clear(); setLabEnabled('oneRunButton', true) })
  afterEach(() => { setLabEnabled('oneRunButton', false) })
  const tried = (code: string, got: string): CodeRun => ({
    code, right: got === '8', note: got === '8' ? '' : 'Multiply.', passed: 0, printed: [], more: false, stopped: null,
    tests: [{ ok: got === '8', got, wanted: '8', type: 'number', printed: null, stopped: null }, { ok: true, got: '0', wanted: '0', type: 'number', printed: null, stopped: null }],
  })
  const verdict = () => screen.getByTestId('page-lesson-remake').getAttribute('data-verdict')
  const output = () => screen.getByTestId('code-output').textContent
  const run = () => act(async () => { fireEvent.click(screen.getByTestId('lesson-action')) })
  const write = async (value: string) => { fireEvent.change(await screen.findByTestId('code-input'), { target: { value } }) }

  it('runs the start without judging it, then shows what is different, then goes on', async () => {
    ran.mockImplementation((_, code) => tried(code, code.includes('n * 2') ? '8' : code.includes('n + 2') ? '6' : 'undefined'))
    open('write-code')
    await screen.findByTestId('code-input')
    expect(screen.queryByTestId('code-run')).toBeNull()
    expect(screen.getByTestId('lesson-action').textContent).toBe('Run')
    expect(screen.queryByTestId('code-output')).toBeNull()
    await run()
    expect(output()).toContain('double(4)Nothingshould be 8')
    expect(verdict()).toBeFalsy()
    await write('function double(n) {\n  return n + 2\n}')
    await run()
    expect(output()).toContain('double(4)6should be 8')
    expect(verdict()).toBe('wrong')
    expect(screen.getByTestId('lesson-action').textContent).toBe('Run')
    await write('function double(n) {\n  return n * 2\n}')
    await run()
    expect(verdict()).toBe('right')
    expect(screen.getByTestId('lesson-action').textContent).toBe('Continue')
  })

  it('stays where it is while a finger is on the Run over the keyboard', async () => {
    open('write-code')
    const field = await screen.findByTestId('code-input')
    act(() => field.focus())
    fireEvent.pointerDown(screen.getByTestId('code-run-typing'))
    expect(fireEvent.mouseDown(screen.getByTestId('code-run-typing')), 'Safari takes the focus away, and the row with it').toBe(false)
  })

  it('says where the program stopped, and no more', async () => {
    ran.mockImplementation((_, code) => ({ ...tried(code, ''), stopped: { name: 'SyntaxError', message: '', line: 2 }, tests: [] }))
    open('write-code')
    await screen.findByTestId('code-input')
    await run()
    expect(output()).toBe('OutputIt stopped on line 2.')
  })

  it('does not judge code that was typed on while it ran', async () => {
    let finish = () => {}
    ran.mockImplementation((_, code) => new Promise(done => { finish = () => done(tried(code, '6')) }) as never)
    open('write-code')
    await write('function double(n) {\n  return n + 2\n}')
    await run()
    await write('function double(n) {\n  return n * 2\n}')
    await act(async () => { finish() })
    expect(verdict()).toBeFalsy()
    expect(screen.getByTestId('page-lesson-remake').textContent).not.toContain("That Isn't Counted")
    expect(screen.getByTestId('lesson-action').textContent).toBe('Run')
  })

  describe('a program that asks', () => {
    const LOGIN = { prompt: 'Say whether the password is right.', language: 'python', code: 'typed = input("Password? ")', solution: 'typed = input("Password? ")\nprint("Welcome")', tests: [{ types: ['1234'], prints: 'Welcome' }], why: 'It answers.' }
    const openLogin = () => {
      const worked = checkCode(LOGIN)
      if (!worked.ok) throw new Error(worked.fixes.join(' '))
      open('write-code', worked.input)
    }
    const label = () => screen.getByTestId('lesson-action').textContent
    const answer = (line: string) => act(async () => {
      const field = screen.getByTestId('code-ask') as HTMLInputElement
      fireEvent.change(field, { target: { value: line } })
      fireEvent.submit(field.closest('form')!)
    })
    beforeEach(() => {
      ran.mockReset()
      ran.mockImplementation((task, code) => {
        const typed = task.tests[0]!.types ?? []
        const says = code.includes('Welcome') ? 'Welcome' : 'Hm'
        const waits = !typed.length
        return { code, right: says === 'Welcome', note: 'Greet them.', passed: 0, more: false, printed: waits ? ['Password? '] : [`Password? ${typed[0]}`, says],
          stopped: waits ? { name: 'EOFError', message: '', line: 1 } : null,
          tests: [{ ok: says === 'Welcome', got: null, wanted: null, type: null, printed: says, stopped: null }] }
      })
    })

    it('is run for the learner, who types its answers, and is then checked with its own', async () => {
      openLogin()
      await write(LOGIN.solution)
      expect(label()).toBe('Run')
      await run()
      expect((await screen.findByTestId('code-ask')).getAttribute('aria-label')).toBe('Password?')
      expect(verdict()).toBeFalsy()
      await answer('opensesame')
      expect(output()).toContain('Password? opensesame\nWelcome')
      expect(ran.mock.calls.every(([task]) => !task.tests[0]!.prints)).toBe(true)
      expect(label()).toBe('Check')
      await run()
      expect(verdict()).toBe('right')
      expect(ran.mock.lastCall![0].tests).toEqual(LOGIN.tests)
      expect(output()).toContain('opensesame')
    })

    it('shows what the check got when it is wrong, and runs for the learner again', async () => {
      openLogin()
      await write('typed = input("Password? ")\nprint("Hm")')
      await run()
      await screen.findByTestId('code-ask')
      await run()
      expect(verdict()).toBe('wrong')
      expect(output()).toContain('Hmshould be Welcome')
      expect(label()).toBe('Run')
      await run()
      expect(await screen.findByTestId('code-ask')).toBeTruthy()
      expect(verdict()).toBeFalsy()
    })

    it('is only run while it is as it was given, and after every change', async () => {
      openLogin()
      await screen.findByTestId('code-input')
      await run()
      await screen.findByTestId('code-ask')
      expect(label()).toBe('Run')
      await write(LOGIN.solution)
      await run()
      expect(label()).toBe('Check')
      await write(`${LOGIN.solution}\n`)
      expect(label()).toBe('Run')
    })
  })

  it('stays up when lines are taken away after Python stopped on a late one', async () => {
    const input = { prompt: 'Print 8.', language: 'python', code: 'x = 1', solution: 'print(8)', tests: [{ prints: '8' }], why: 'It prints.' }
    ran.mockImplementation((_, code) => ({ ...tried(code, ''), stopped: { name: 'SyntaxError', message: 'invalid syntax', line: 6 }, tests: [] }))
    const context = { answer: { value: undefined, evaluation: 'unsubmitted' }, setAnswer: vi.fn() } as unknown as PageContext
    render(<WriteCodePage page={{ id: 'q', kind: 'write-code', input } as unknown as PageDoc} context={context} />)
    await write('a = 1\nb = 2\nc = 3\nd = 4\ne = 5\n5 5')
    await act(async () => { fireEvent.click(screen.getByTestId('code-run')) })
    expect(output()).toContain('It stopped on line 6')
    await write('a = 1')
    expect((screen.getByTestId('code-input') as HTMLTextAreaElement).value).toBe('a = 1')
  })

  it('judges nothing when the code could not be run', async () => {
    ran.mockImplementation(() => { throw new Error('offline') })
    open('write-code')
    await write('function double(n) {\n  return n * 2\n}')
    await run()
    expect(output()).toContain('Check your connection')
    expect(verdict()).toBeFalsy()
    expect(screen.getByTestId('lesson-note').textContent).toBe('')
  })

  it('shows a web page as it is written, and checks it when asked', async () => {
    const real = await vi.importActual<typeof import('../lesson/parts/code/runner')>('../lesson/parts/code/runner')
    const checked = await Promise.all(['<p>Hi</p>', '<h1>Hello</h1>', '<h1>Our menu</h1>'].map(async code => [code, await real.runCode(SITE as unknown as CodeTask, code)] as const))
    ran.mockImplementation((_, code) => checked.find(([one]) => one === code)![1])
    const worked = checkCode(SITE)
    if (!worked.ok) throw new Error('The example page does not work.')
    open('write-code', worked.input)
    const action = () => screen.getByTestId('lesson-action').textContent
    await write('<h1>Hello</h1>')
    expect(action()).toBe('Check')
    await waitFor(() => expect(screen.getByTestId('code-web').getAttribute('srcdoc')).toContain('<h1>Hello</h1>'))
    expect(screen.getByTestId('code-web').getAttribute('sandbox')).toBe('')
    expect(verdict()).toBeFalsy()
    await run()
    expect(verdict()).toBe('wrong')
    await write('<h1>Our menu</h1>')
    await run()
    expect(verdict()).toBe('right')
    expect(action()).toBe('Continue')
  })

  it('gives a whole page to keep, once it is right', async () => {
    const whole = { ...SITE, prompt: 'Write a heading about anything you like.', above: '<!DOCTYPE html>\n<html>\n<body>', below: '</body>\n</html>', tests: [{ find: 'h1' }], solution: '<h1>Cats</h1>' }
    const worked = checkCode(whole)
    if (!worked.ok) throw new Error('The example page does not work.')
    const real = await vi.importActual<typeof import('../lesson/parts/code/runner')>('../lesson/parts/code/runner')
    const run1 = await real.runCode(whole as unknown as CodeTask, '<h1>Dogs</h1>')
    ran.mockImplementation(() => run1)
    open('write-code', worked.input)
    await write('<h1>Dogs</h1>')
    expect(screen.queryByTestId('code-save')).toBeNull()
    await run()
    fireEvent.click(screen.getByTestId('code-save'))
    expect(saved).toHaveBeenCalledWith('index.html', expect.stringContaining('<body>\n<h1>Dogs</h1>\n</body>'), 'text/html')
  })

  it('marks only the words that are different, and nothing where all of it is', () => {
    expect(difference('Total: 7', 'Total: 12')).toEqual({ from: 7, got: 8, wanted: 9 })
    expect(difference('Yes', 'Yes!')).toEqual({ from: 0, got: 3, wanted: 4 })
    expect(difference('Score:\n10 + 5', 'Score:\n15')).toEqual({ from: 7, got: 13, wanted: 9 })
    expect(difference('Largest: 91', 'Largest: 91\nAverage: 72.0')).toEqual({ from: 11, got: 11, wanted: 25 })
    expect(difference('b', 'a b')).toEqual({ from: 0, got: 0, wanted: 2 })
    expect(difference('No', 'Yes!')).toBeNull()
  })
})
