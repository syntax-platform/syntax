import { describe, expect, it } from 'vitest'
import type { CodeTask } from '../src/parts/code/run.js'
import { runCode } from '../src/work/index.js'
import { CLOCK_MS } from '../src/work/limit.js'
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
