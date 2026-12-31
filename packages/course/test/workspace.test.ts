import { describe, expect, it } from 'vitest'
import { LessonEngine } from '../src/index.js'
import { courseLessonTypes } from '../src/parts/index.js'
import { NOT_CHANGED, workspaceType, type WorkspaceAnswer, type WorkspaceInput } from '../src/parts/workspace/declaration.js'
import { markOfFiles, solvedFiles, startFiles, workMessage, type WorkTask } from '../src/parts/workspace/run.js'
import { readTeach } from '../src/parts/workspace/teach.js'
import { checkWorkspace, runWorkspace, workPage } from '../src/work/index.js'

const { worked, ...written } = structuredClone(workspaceType.example)
const main = (code: string) => ({ 'main.py': code })
const program = (code: string, more: Partial<WorkTask> = {}): WorkTask => ({ language: 'python', files: [{ name: 'main.py', code }], tests: [], ...more })
const refused = (change: (input: any) => void) => {
  const input = structuredClone(written)
  change(input)
  const result = checkWorkspace(input)
  return result.ok ? null : result.problems[0]
}

describe('a program of several files', () => {
  const files = [{ name: 'main.py', code: '' }, { name: 'shop.py', code: 'sold = 0\n\ndef price(n):\n    global sold\n    sold += 1\n    return n * 3\n\ndef bad():\n    return 1 / 0\n', locked: true }]
  const run = (code: string) => runWorkspace(program('', { files }), main(code))

  it('brings in its own files, and each keeps its own values', () => {
    expect(run('import shop\nfrom shop import price\nprint(shop.price(4), price(1), shop.sold)').printed).toEqual(['12 3 2'])
    expect(run('import math\nprint(math.floor(2.5))').printed).toEqual(['2'])
  })
  it('says which file and which line a mistake is in', () => {
    const far = run('import shop\n\nshop.bad()')
    expect(far.stopped).toMatchObject({ name: 'ZeroDivisionError', file: 'shop', line: 9 })
    expect(far.note).toBe('In `shop.py`: something is divided by 0 on line 9, and that has no answer.')
    expect(workMessage(program('', { files }), far.stopped!)).toBe('  File "shop.py", line 9\nZeroDivisionError: division by zero')
    expect(run('import shop\nprint(coins)').stopped).toMatchObject({ name: 'NameError', line: 2 })
    expect(run('import shop\nprint(coins)').stopped).not.toHaveProperty('file')
  })
  it('names the line that asks for what is not there', () => {
    expect(run('import shop\n\nprint(shop.cost)')).toMatchObject({ stopped: { line: 3 }, note: 'There is no `cost` in `shop.py`. Check its spelling in both files.' })
    expect(run('x = 1\nimport shops')).toMatchObject({ stopped: { line: 2 }, note: 'There is no file `shops.py` here. You can import `shop`, `math` and `random`.' })
    expect(run('from shop import *').note).toContain('Name what you need')
  })
  it('finds a mistake on the first lines of a function that only a test calls', () => {
    const task = program('def f(n):\n    return n + gone', { tests: [{ run: 'f(1)', gives: 2 }] })
    expect(runWorkspace(task, {}).tests[0]!.stopped).toMatchObject({ name: 'NameError', line: 2 })
  })
})

describe('what an author writes', () => {
  it('is proved: the solution passes, the start does not', () => {
    expect(checkWorkspace(written)).toMatchObject({ ok: true, input: { worked } })
    expect(refused(q => { q.files[0].solution = q.files[0].solution.replace('>= 10', '> 10') })).toMatchObject({ code: 'workspace-solution-fails', at: 'files[0].solution', message: expect.stringContaining('tests[2]') })
    expect(refused(q => { q.files[0].code = q.files[0].solution })).toMatchObject({ code: 'workspace-already-right' })
    expect(refused(q => { q.teach += `\n\n\`\`\`\n${q.files[0].solution}\n\`\`\`` })).toMatchObject({ code: 'workspace-answer-shown' })
  })
  it('is told in words what to change', () => {
    expect(refused(q => { q.files[1].name = 'My Ores.py' })?.code).toBe('workspace-file-name')
    expect(refused(q => { q.files[1].name = 'random.py' })?.code).toBe('workspace-file-name')
    expect(refused(q => { q.files[1].name = 'main.py' })?.code).toBe('workspace-files-same-name')
    expect(refused(q => { delete q.files[0].solution })?.code).toBe('workspace-nothing-to-write')
    expect(refused(q => { q.files[1].solution = 'x' })?.code).toBe('workspace-locked-solution')
    expect(refused(q => { q.tests.push({ run: 'haul_worth("iron", 3)' }) })?.code).toBe('workspace-test-empty')
    expect(refused(q => { q.tests.push(q.tests[0]) })?.code).toBe('workspace-test-twice')
    expect(refused(q => { q.tests = [{ run: 'haul_worth("iron", 3)', gives: 12, hidden: true }] })?.code).toBe('workspace-all-hidden')
    expect(refused(q => { q.teach = 'Look:\n\n```\nprint(1)' })?.code).toBe('workspace-words')
    expect(refused(q => { q.teach = '```\nprint(1)\n```' })?.code).toBe('workspace-words')
  })
  it('cannot be marked as proved by hand', () => {
    const made = workPage('workspace', written)
    expect(made.ok && workspaceType.input.safeParse(made.input).success).toBe(true)
    expect(workspaceType.input.safeParse({ ...written, worked: { ran: 'mine' } }).success).toBe(false)
  })
  it('is read as the Markdown it is', () => {
    expect(readTeach('One\nline.\n\n## Then\n- a\n- b\n\n1. c\n```python\nx = 1\n\ny = 2\n```\nEnd.')).toEqual([
      { type: 'words', text: 'One line.' }, { type: 'heading', text: 'Then' }, { type: 'list', ordered: false, items: ['a', 'b'] },
      { type: 'list', ordered: true, items: ['c'] }, { type: 'code', code: 'x = 1\n\ny = 2', tag: 'python' }, { type: 'words', text: 'End.' },
    ])
  })
})

describe('a learner at work', () => {
  const input = workspaceType.example as WorkspaceInput
  const answerOf = (files: Record<string, string>): WorkspaceAnswer => {
    const run = runWorkspace(input as WorkTask, files)
    return { files, ran: { of: run.code, right: run.right, note: run.note } }
  }
  const open = (saved?: unknown) => new LessonEngine([{ id: 'w', kind: 'workspace', input }], courseLessonTypes(), { saved })
  const slip = main('import ores\ndef haul_worth(ore, count):\n    return ores.WORTH[ore] * count\n')

  it('is judged on what was run, and only once for the same code', () => {
    const engine = open()
    expect(engine.read().canCheck).toBe(false)
    engine.send({ type: 'answer', value: { files: slip } })
    expect(engine.send({ type: 'check' }).phase).toBe('ask')
    engine.send({ type: 'answer', value: answerOf(slip) })
    expect(engine.send({ type: 'check' })).toMatchObject({ phase: 'hint', misses: 1, note: '2 of 4 tests pass. 10 pieces earn the bonus too. `>=` means "or more".' })
    engine.send({ type: 'try-again' })
    expect(engine.send({ type: 'check' })).toMatchObject({ phase: 'ask', misses: 1, note: NOT_CHANGED, canShowAnswer: false })
  })
  it('is shown the answer when asked for, and keeps their own', () => {
    const engine = open()
    engine.send({ type: 'answer', value: answerOf(slip) })
    engine.send({ type: 'check' })
    const read = engine.send({ type: 'show-answer' })
    expect(read).toMatchObject({ phase: 'reveal', answer: { files: solvedFiles(input as WorkTask), mine: slip } })
    expect(open(engine.save()).read()).toMatchObject({ phase: 'reveal', answer: { mine: slip } })
  })
  it('finds their code again', () => {
    const engine = open()
    engine.send({ type: 'answer', value: { files: slip } })
    expect(open(engine.save()).read().answer).toEqual({ files: slip })
    expect(markOfFiles(slip)).not.toBe(markOfFiles(startFiles(input as WorkTask)))
  })
  it('does not read a hidden test in the reply', () => {
    const cheat = main('def haul_worth(ore, count):\n    return {"iron": 12, "coal": 9, "gold": 95}[ore]\n')
    const run = runWorkspace(input as WorkTask, cheat)
    expect(run).toMatchObject({ right: false, passed: 3, note: '3 of 4 tests pass. The hidden test does not pass yet. It tries values that the other tests do not.' })
  })
})
