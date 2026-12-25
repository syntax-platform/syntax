import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { PYTHON_HARNESS } from '@syntax-platform/course/parts/code/python-harness'
import type { RawRun } from '@syntax-platform/course/parts/code/run'
import { heard, telling } from './steps'

const python = new WebAssembly.Module(readFileSync('packages/course/python/python.wasm'))
const harness = (0, eval)(PYTHON_HARNESS) as (module: WebAssembly.Module, job: unknown, emit: () => void, late: () => boolean) => RawRun
const run = (source: string) => harness(python, { source, tests: [] }, () => {}, () => false)
const steps = (code: string) => { const got = run(telling(code)); expect(got.stopped).toBeNull(); return heard(got.printed) }
const said = (code: string) => steps(code).steps.map(step => `${step.line} ${Object.entries(step.values).map(([name, value]) => `${name}=${value}`).join(' ')}`.trim())

it('tells every line of a loop as it runs, with what each name holds', () => {
  expect(said('total = 0\nfor n in [2, 3]:\n    total += n\nprint(total)')).toEqual([
    '1', '2 total=0', '3 total=0 n=2', '2 total=2 n=2', '3 total=2 n=3', '2 total=5 n=3', '4 total=5 n=3',
  ])
  expect(steps('total = 0\nfor n in [2, 3]:\n    total += n').last).toEqual({ total: '5', n: '3' })
})

it('goes into a function with the names it has, and says what is printed by then', () => {
  const { steps: all, printed } = steps('def twice(x):\n    y = x * 2\n    return y\n\nprint("hi")\nprint(twice(4))')
  expect(all.map(step => [step.line, step.values.x, step.values.y, step.printed])).toEqual([
    [5, undefined, undefined, ''], [6, undefined, undefined, 'hi\n'], [2, '4', undefined, 'hi\n'], [3, '4', '8', 'hi\n'],
  ])
  expect(printed).toBe('hi\n8\n')
})

it('says each condition it asks, once, and leaves out what it skips', () => {
  expect(said('n = 3\nwhile n > 1:\n    n -= 1\nif n == 5:\n    print("a")\nelif n == 1:\n    print("b")\nelse:\n    print("c")').map(one => one.split(' ')[0])).toEqual(['1', '2', '3', '2', '3', '2', '4', '6', '7'])
})

it('changes nothing a program prints', () => {
  const programs = [
    'for i in range(3):\n    print(i, end=" ")\nprint()',
    'words = ["a", "b"]\nfor i, word in enumerate(words):\n    if word == "a": continue\n    print(i, word)',
    'def f(n):\n    if n < 2: return n\n    return f(n - 1) + f(n - 2)\nprint([f(i) for i in range(7)])',
    'a, b = 1, 2\na, b = b, a\nprint(f"{a} {b}"); print("two")',
    'text = """one\ntwo"""\nx = 0\nwhile True:\n    x += 1\n    if x > 3: break\nelse:\n    print("no")\nprint(text, x)',
    'def grow(xs, n=2):\n    for x in xs:\n        yield x * n\nprint(list(grow([1, 2])))\ntry:\n    print(1 / 0)\nexcept ZeroDivisionError as e:\n    print("no", e)',
    'print("no new line", end="")',
  ]
  for (const code of programs) expect(steps(code).printed.trimEnd()).toBe(run(code).printed.join('\n').trimEnd())
})
