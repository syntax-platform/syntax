import { spawnSync } from 'node:child_process'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { RawRun } from '../src/parts/code/run.js'
import { engineOf, largeLibraries, rulesOf } from '../src/languages/index.js'
import { runSealed } from '../src/work/seal.js'
import { checkWorkspace } from '../src/work/workspace.js'
import { forCaller, NOT_CHECKED, workPageApart } from '../src/work/apart.js'

const lesson = (code: string, solution: string, tests: object[]) => ({
  title: 'All at Once', prompt: 'Finish `doubled`.', language: 'python', teach: 'An **array** does its maths on every number at once.',
  files: [{ name: 'main.py', code, solution }], tests,
})
const arrays = lesson('import numpy as np\n\ndef doubled(numbers):\n    pass\n', 'import numpy as np\n\ndef doubled(numbers):\n    return np.array(numbers) * 2\n', [{ run: 'doubled([1, 2])', gives: [2, 4] }])
const GAME = 'import random\nsecret = random.randint(1, 10)\nguess = 0\nwhile guess != secret:\n    guess = int(input("Guess: "))\n    if guess < secret:\n        print("Too low")\nprint("Got it")'
const LOOP = "'def go(n):\n    while n:\n        try: n = n + 1\n        except BaseException: pass\n\ndef fine(): return 1'
const GREEDY = 'import numpy as np\n\ndef keep():\n    kept = []\n    while True:\n        kept.append(np.ones(1_000_000))'
const FILES = ['def keep():', '    for one in range(1000):', '        with open(f"/tmp/{one}", "wb") as file: file.write(b"1" * 10_000_000)',
  'def again():', '    for one in range(30):', '        with open("/tmp/one", "wb") as file: file.write(b"1" * 10_000_000)', '        os.remove("/tmp/one")',
  '    with open("/tmp/two", "w") as file: file.write("hi")', '    return open("/tmp/two").read()', 'import os'].join('\n')
const REACH = ['def reach(work):', '    try: print("reached", work())', '    except BaseException as error: print("no")',
  'import js, pyodide_js, os, urllib.request, subprocess',
  'from pyodide.code import run_js',
  'reach(lambda: run_js("1"))',
  'reach(lambda: pyodide_js.loadPackage.constructor("return 1")())',
  'reach(lambda: js.process)', 'reach(lambda: js.require)',
  'reach(lambda: js.TextDecoder.new.constructor("return 1")())',
  'reach(lambda: open("/etc/hosts").read())',
  'reach(lambda: urllib.request.urlopen("http://127.0.0.1:1"))',
  'reach(lambda: subprocess.run(["ls"]))',
  'print("PATH" in os.environ and "/bin" in os.environ["PATH"] and os.path.exists("/Users"))'].join('\n')

describe('a lesson with a large library', () => {
  it('is run by full Python, and no other lesson is', () => {
    const task = arrays as unknown as Parameters<typeof largeLibraries>[0]
    expect(largeLibraries(task)).toEqual(['numpy'])
    expect(engineOf(task).version).toContain('numpy')
    expect(largeLibraries(rulesOf('python').example)).toEqual([])
    expect(engineOf(rulesOf('python').example).version).toBe(rulesOf('python').version)
    expect(largeLibraries({ language: 'python', files: [{ code: 'import matplotlib.pyplot as plt\nfrom pandas import DataFrame' }] })).toEqual(['pandas', 'matplotlib'])
  })
  it('is proved before it is kept, and refused with what it gave', () => {
    const good = checkWorkspace(arrays)
    expect(good.ok && good.input.worked.on).toContain('numpy')
    const bad = checkWorkspace({ ...arrays, tests: [{ run: 'doubled([1, 2])', gives: [2, 5] }] })
    expect(!bad.ok && bad.fixes[0]).toMatch(/does not pass tests\[0\].*gives `array\(\[2, 4\]\)`/)
  }, 60_000)
  describe('on a server', () => {
    const another = (title: string) => ({ ...arrays, title })
    const send = (who: string, input: object) => workPageApart('workspace', input, who).then(done => ({ who, code: done.ok ? 'passed' : done.problems[0]!.code, done }))
    it('waits for its turn, the first to ask first, and another lesson does not wait for it', async () => {
      const ends: string[] = []
      const small = lesson('def twice(n):\n    pass\n', 'def twice(n):\n    return n * 2\n', [{ run: 'twice(2)', gives: 4 }])
      const all = await Promise.all([send('first', another('1')), send('second', another('2')), send('small', small)].map(one => one.then(({ who, code }) => { ends.push(who); return code })))
      expect(all).toEqual(['passed', 'passed', 'passed'])
      expect(ends).toEqual(['small', 'first', 'second'])
    }, 90_000)
    it('stops for a caller who hangs up, and the next one has its turn', async () => {
      const caller = new AbortController()
      const [left, next] = [forCaller(caller.signal, () => send('left', another('3'))), send('next', another('4'))]
      setTimeout(() => caller.abort(), 1000)
      expect((await left).code).toBe(NOT_CHECKED)
      expect((await next).code).toBe('passed')
    }, 60_000)
    it('says at once that there is no time left, and blames nobody', async () => {
      const now = vi.spyOn(Date, 'now').mockReturnValue(Date.now() - 40_000)
      const asked = forCaller(new AbortController().signal, () => { now.mockRestore(); return send('late', another('5')) })
      const { code, done } = await asked
      expect(code).toBe(NOT_CHECKED)
      expect(!done.ok && done.fixes[0]).toMatch(/Nothing was saved, and nothing is wrong with the course\. Try again in a minute/)
    })
  })
  it('may bring in only what is on the list', () => {
    const made = checkWorkspace({ ...arrays, files: [{ ...arrays.files[0], code: 'import seaborn\n' }] })
    expect(!made.ok && made.fixes[0]).toMatch(/Line 1 brings in `seaborn`, which is not here.*`pandas`/)
  })
})

describe('full Python', () => {
  // It takes long to start, so both are asked of one.
  let runs: RawRun[]
  beforeAll(() => {
    runs = runSealed('python', ['numpy'], [
      { source: LOOP, files: [], tests: [{ run: 'fine()', gives: 1 }, { run: 'go(1)', gives: 1 }], each: true },
      { source: REACH, files: [], tests: [{ types: [] }], each: true },
      { source: GREEDY, files: [], tests: [{ run: 'keep()', gives: 1 }], each: true },
      { source: FILES, files: [], tests: [{ run: 'again()', gives: 'hi' }, { run: 'keep()', gives: 1 }], each: true },
      { source: GAME, files: [], tests: [{ random: [7], types: ['5', '7'], prints: 'Too low\nGot it' }, { random: [3], types: ['3'], prints: 'Got it' }, { random: [4], types: ['3', '4'], prints: 'Too high\nGot it' }], each: true },
    ], 1500)
  }, 60_000)
  it('ends a loop that never ends, says its line, and goes on to the next program', () => {
    const { stopped, tests } = runs[0]!
    expect(stopped).toBeNull()
    expect(tests.map(test => test.ok)).toEqual([true, false])
    expect(tests[1]!.stopped).toMatchObject({ name: 'TimeLimit', line: 2 })
  })
  it('tells a program that keeps more and more that there is no room', () => {
    expect(runs[2]!.tests[0]!.stopped).toMatchObject({ name: 'MemoryError', line: 6 })
  })
  it('gives a test the numbers it says chance gives, and the next test its own', () => {
    expect(runs[4]!.tests.map(test => test.ok)).toEqual([true, true, false])
  })
  it('counts what a program writes in files too, and not what it has taken away', () => {
    expect(runs[3]!.tests.map(test => test.stopped?.name ?? test.ok)).toEqual([true, 'MemoryError'])
  })
  // An older Node has no such permission. There the bare realm is what keeps a program from the network.
  it.runIf(Number(process.versions.node.split('.')[0]) >= 25)('is in a process that Node keeps from the network', () => {
    const { stdout } = spawnSync(process.execPath, ['--permission', '-e', "require('net').connect(9, '127.0.0.1').on('error', error => console.log(error.code))"], { encoding: 'utf8' })
    expect(stdout.trim()).toBe('ERR_ACCESS_DENIED')
  })
  it('says a mistake in plain words, as the small Python does', () => {
    const said = (name: string, message: string) => rulesOf('python').explain({ name, message, line: 1 }, { name: 'main.py', code: 'x = 1' }, [{ name: 'main.py', code: 'x = 1' }])
    expect(said('TypeError', 'can only concatenate str (not "int") to str')).toMatch(/given text and a number/)
    expect(said('TypeError', "unsupported operand type(s) for -: 'str' and 'int'")).toMatch(/`-` on line 1 does not work with text and a number/)
    expect(said('TypeError', "f() missing 1 required positional argument: 'n'")).toMatch(/still needs a value in its brackets: `n`/)
    expect(said('ValueError', 'operands could not be broadcast together with shapes (2,) (3,) ')).toMatch(/not the same size: `\(2,\)` and `\(3,\)`/)
    expect(said('ModuleNotFoundError', "No module named 'pandas'")).toBe('This lesson does not have `pandas`. It can be written without it.')
  })
  it('has nothing outside in reach', () => {
    expect(runs[1]!.printed).toEqual([...Array(8).fill('no'), 'False'])
  })
})
