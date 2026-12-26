import { describe, expect, it } from 'vitest'
import { runWorkspace } from '../src/work/index.js'
import { placeOf, type WorkTask } from '../src/parts/workspace/run.js'

const run = (code: string, more: Partial<WorkTask> = {}) => runWorkspace({ language: 'python', files: [{ name: 'main.py', code }], tests: [], ...more }, {})

describe('a program that never ends', () => {
  it('is stopped, and its loop is named', () => {
    const done = run('for i in range(3):\n    print(i)\nn = 0\nwhile n < 5:\n    for k in range(2):\n        n = n * 1\nprint("end")')
    expect(done.stopped).toMatchObject({ name: 'TimeLimit', line: 4 })
    expect(done.printed).toEqual(['0', '1', '2'])
    expect(done.note).toBe('The program was still running, so it was stopped. Does the loop on line 4 ever end?')
  })
  it('is found in the function a test calls, and in another file', () => {
    const files = [{ name: 'main.py', code: 'import dig\ndef f(n):\n    while n:  # down\n        pass\n    return n' }, { name: 'dig.py', code: 'def deep():\n    x = 1\n    while True:\n        x = 2' }]
    expect(run('', { files, tests: [{ run: 'f(0)', gives: 0 }, { run: 'f(1)', gives: 0 }] }).tests[1]!.stopped).toMatchObject({ name: 'TimeLimit', line: 3 })
    expect(run('', { files, tests: [{ run: 'dig.deep()', gives: 0 }] }).tests[0]!.stopped).toMatchObject({ name: 'TimeLimit', line: 3, file: 'dig' })
  })
  it('is cut short while it prints for ever', () => {
    const done = run('while True:\n    print("dig")')
    expect(done.stopped).toMatchObject({ name: 'PrintLimit', line: 1 })
    expect(done.printed).toHaveLength(200)
  })
  it('is told that a function calls itself for ever', () => {
    expect(run('def f(n):\n    return f(n + 1)\nf(1)').note).toContain('keeps calling itself')
  })
})

describe('one that stops on its way', () => {
  const tests = [{ run: 'double(4)', gives: 8 }, { run: 'half(4)', gives: 2 }]
  it('still has its functions tested', () => {
    const done = run('def double(n):\n    return n * 2\nprint(oar)\ndef half(n):\n    return n / 2', { tests })
    expect(done).toMatchObject({ right: false, passed: 1, stopped: { name: 'NameError', line: 3 } })
    expect(done.tests[1]!.stopped).toMatchObject({ name: 'NameError', line: 3 })
  })
  it('shares nothing between two tests', () => {
    expect(run('box = []\ndef put(n):\n    box.append(n)\n    return len(box)', { tests: [{ run: 'put(1)', gives: 1 }, { run: 'put(2)', gives: 1 }] })).toMatchObject({ right: true })
  })
})

describe('where a mistake is', () => {
  const about = (code: string) => {
    const task: WorkTask = { language: 'python', files: [{ name: 'main.py', code }], tests: [] }
    const at = placeOf(task, {}, runWorkspace(task, {}).stopped!)!
    return `${at.line} ${code.split('\n')[at.line - 1]!.slice(at.from, at.to)}`
  }
  it.each([
    ['print("oar", oar)  # oar', '1 oar'],
    ['x = {"a": 1}\nprint(x["b"] + 2)', '2 x["b"]'],
    ['n = 0\nprint(10 / n)', '2 / n'],
    ['print("a".uper())', '1 .uper'],
    ['    x = [1]\n', '1 x = [1]'],
    ['print(int("four") + 1)', '1 int("four")'],
    ['if 1 > 0\n    pass', '1 if 1 > 0'],
  ])('%s', (code, wanted) => expect(about(code)).toBe(wanted))
})
