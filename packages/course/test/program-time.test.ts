import { Worker } from 'node:worker_threads'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { rulesOf } from '../src/languages/index.js'
import type { CodeTask } from '../src/parts/code/run.js'
import { runCode } from '../src/work/index.js'
import { CLOCK_MS, watch } from '../src/work/limit.js'
import { MARGIN_MS } from '../src/work/program.js'
// Its threads are files of the built package, which `npm test` makes first.
import { workCourseApart, workPageApart } from '../dist/work/apart.js'

/** One step of the language, which asks nobody for the time while it lasts. */
const BUSY = 'a = list(range(200000, 0, -1))\na.sort()'
const page = (solution = 'print(1 + 1)') => ({ prompt: 'Print two.', language: 'python', code: '# Here', solution, tests: [{ prints: '2' }] })
const run = (code: string, language: CodeTask['language'] = 'python') => runCode({ language, tests: [{ prints: '2' }] }, code)
/** How long this thread stood still at most. */
async function longestStop(work: Promise<unknown>) {
  let [last, most] = [Date.now(), 0]
  const beat = setInterval(() => { most = Math.max(most, Date.now() - last); last = Date.now() }, 20)
  await work
  clearInterval(beat)
  return Math.max(most, Date.now() - last)
}
/** For a busy computer. */
const SLACK_MS = 1500

describe('a program that does not stop by itself', () => {
  it('is ended in time, and the next one runs', () => {
    expect(run('print(2)').right).toBe(true)
    for (let again = 0; again < 3; again++) {
      const began = Date.now()
      expect(run(BUSY).stopped?.name).toBe('TimeLimit')
      expect(Date.now() - began).toBeLessThan(CLOCK_MS + MARGIN_MS + SLACK_MS)
      // Starting a new thread is not this program's time.
      expect(run('print(2)').right).toBe(true)
      expect(run('console.log(2)', 'javascript').right).toBe(true)
    }
  }, 60_000)

  it('never holds a server still, also with ten at once', async () => {
    const all = Promise.all(Array.from({ length: 10 }, (_, n) => workPageApart('write-code', page(n % 2 ? BUSY : undefined))))
    expect(await longestStop(all)).toBeLessThan(SLACK_MS)
    expect((await all).map(({ ok }) => ok)).toEqual([true, false, true, false, true, false, true, false, true, false])
  }, 60_000)

  it('is named by its page, and the rest of the course is still worked out', async () => {
    const pages = [page(), page(BUSY), page()].map((input, n) => ({ id: `p${n}`, kind: 'write-code', input }))
    const { problems, worked } = await workCourseApart({ lessons: [{ id: 'l', name: 'L', pages }] })
    expect(worked).toBe(2)
    expect(problems).toMatchObject([{ at: 'lessons[0].pages[1].input.solution', code: 'code-solution-fails' }])
  }, 60_000)
})

describe('a job on a server', () => {
  afterEach(() => { vi.useRealTimers() })
  const { sample } = rulesOf('java')
  const java = (solution = sample.files[0]!.solution!) => ({ ...sample, files: [{ ...sample.files[0]!, solution }] })

  it('is not refused by the clock while a good Java page is worked out, as long as its call may last', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const page = workPageApart('workspace', java())
    vi.advanceTimersByTime(40_000)
    vi.useRealTimers()
    expect(await page).toMatchObject({ ok: true })
  }, 120_000)

  it('still ends a Java program that never does, and says which page', async () => {
    const said = await workPageApart('workspace', java(sample.files[0]!.solution!.replace(/return total;/, 'while (true) total = 1;')))
    expect(said).toMatchObject({ ok: false, problems: [{ code: 'workspace-solution-fails' }] })
  }, 120_000)

  /** Whether a thread is ended by its limits before it is done, `ms` after it began. */
  const ended = async (does: string, workMs: number, clockMs: number, programs = 0) => {
    const worker = new Worker(`const end = Date.now() + 3000; ${does}; require('node:worker_threads').parentPort.postMessage(1)`, { eval: true })
    const how = await new Promise<boolean>(resolve => {
      const unwatch = watch(worker, workMs, clockMs, () => resolve(true), () => programs)
      worker.once('message', () => { unwatch(); resolve(false) })
    })
    await worker.terminate()
    return how
  }
  const works = 'while (Date.now() < end);'
  const waits = 'Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 3000)'
  it('is stopped by its own work, by that of its programs, and by the clock when it only waits', async () => {
    expect(await Promise.all([ended(works, 100, 60_000), ended(waits, 1000, 60_000, 2000), ended(waits, 1000, 500), ended(waits, 1000, 60_000)])).toEqual([true, true, true, false])
  }, 60_000)

  it('waits for the one its account has already', async () => {
    const order: string[] = []
    const one = (name: string, who: string, solution?: string) => workPageApart('write-code', page(solution), who).then(() => order.push(name))
    await Promise.all([one('first', 'a', BUSY), one('second', 'a')])
    expect(order.indexOf('first')).toBeLessThan(order.indexOf('second'))
  }, 60_000)
})
