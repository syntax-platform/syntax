import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CodeTask } from '../src/parts/code/run.js'
import { runHere } from '../src/work/engines.js'
import { runCode, workCourse } from '../src/work/index.js'
import { limitOf } from '../src/work/limit.js'
import { RUN_MS, spent } from '../src/work/program.js'

const run = (language: 'python' | 'typescript', code: string) => runCode({ language, tests: [{ prints: SUM.prints }] } as unknown as CodeTask, code)
/** Long enough that it is asked about its time while it runs. */
const SUM = {
  python: 'total = 0\nfor n in range(50000):\n    total = total + n\nprint(total)',
  javascript: 'let total = 0\nfor (let n = 0; n < 2000; n++) total += n\nconsole.log(total > 0 ? 1249975000 : 0)',
  prints: '1249975000',
}

describe('how long a program may run', () => {
  afterEach(() => { vi.restoreAllMocks() })
  /** A computer so busy that the clock goes on this much between two looks at it. */
  const busy = (ms: number) => { let now = Date.now(); vi.spyOn(Date, 'now').mockImplementation(() => (now += ms)) }

  it.each(['python', 'javascript'] as const)('never refuses a good program because the computer is busy: %s', language => {
    busy(450)
    // Here and not in its thread, where nobody can change the clock.
    expect(runHere({ language, source: SUM[language], tests: [{ prints: SUM.prints }], workMs: RUN_MS })).toMatchObject({ stopped: null, printed: [SUM.prints] })
    expect(vi.mocked(Date.now).mock.calls.length).toBeGreaterThan(1)
  })

  it.each([['python', 'while True:\n    pass'], ['typescript', 'while (true) {}']] as const)('ends a program that works without end: %s', (language, code) => {
    expect(run(language, code).stopped).not.toBeNull()
  })

  it('counts work, and has the clock behind it for one that only waits', () => {
    busy(300)
    const late = limitOf(60_000, 1000)
    expect([late(), late(), late(), late()]).toEqual([false, false, false, true])
    vi.restoreAllMocks()
    const working = limitOf(20, 60_000)
    let asked = 0
    while (!working() && asked < 1e7) asked++
    expect(working()).toBe(true)
  })

  it('works a whole course out on a busy computer', () => {
    busy(300)
    const page = { id: 'sum', kind: 'write-code', input: { prompt: 'Add them up.', language: 'python', code: '# Here', solution: SUM.python, tests: [{ prints: SUM.prints }] } }
    const { problems } = workCourse({ lessons: [{ id: 'one', name: 'One', pages: [page, { ...page, id: 'again' }, { ...page, id: 'third' }] }] })
    expect(problems).toEqual([])
  })

  it('counts what the programs of a course have worked, though the one who asks only waits', () => {
    const before = spent.running
    run('typescript', 'while (true) {}')
    // On a busy computer the clock ends it, and then it has worked less than it may.
    expect(spent.running - before).toBeGreaterThan(10)
  })
})
