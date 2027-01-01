// The course test (bench/) without any AI: the solver never sees a key, and luck is not called an improvement.
import assert from 'node:assert/strict'
import { it } from 'node:test'
import type { PageDoc } from '@syntax-platform/course'
import { luck, MEASURES, reachedLimit, report, verdict, type Result } from '../bench/report.ts'
import { asQuestion } from '../bench/solve.ts'

const page = (kind: string, input: object) => ({ id: 'p', kind, input }) as PageDoc
const ids = ['a', 'b', 'c', 'd', 'e']

it('shows the solver a page without its key', () => {
  const picked = asQuestion(page('choose-one', { prompt: 'Which?', answer: 'c', why: 'SECRET', choices: ids.map(id => ({ id, label: id.toUpperCase(), hint: 'SECRET', right: id === 'c' })) }))
  assert.doesNotMatch(JSON.stringify(picked), /SECRET|answer|right/)

  const order = asQuestion(page('put-in-order', { prompt: 'Order', items: ids.map(id => ({ id, label: `step ${id}` })) }))
  assert.notDeepEqual(order.items, ids.map(id => `step ${id}`))
  assert.deepEqual([...order.items as string[]].sort(), ids.map(id => `step ${id}`))

  const pairs = asQuestion(page('match-pairs', { prompt: 'Match', pairs: ids.map(id => ({ id, left: id, right: `${id} right` })) }))
  assert.equal(pairs.pairs, undefined)
  assert.notDeepEqual(pairs.right, ids.map(id => `${id} right`))

  const gaps = asQuestion(page('fill-gaps', { prompt: 'Fill', text: 'at ___', answers: ['nine'], extra: ['ten'], mistakes: [{ put: 'ten', say: 'SECRET' }] }))
  assert.deepEqual([...gaps.tiles as string[]].sort(), ['nine', 'ten'])
  assert.doesNotMatch(JSON.stringify(gaps), /SECRET|answers/)

  const code = asQuestion(page('write-code', { prompt: 'Print 1', code: '# here', solution: 'SECRET', tests: [{ prints: '1', hint: 'SECRET' }] }))
  assert.doesNotMatch(JSON.stringify(code), /SECRET/)
  assert.deepEqual(code.tests, [{ prints: '1' }])
})

const result = (name: string, marks: [number, number][]): Result => ({
  name, date: '2026-12-31', version: name, yardstick: 'y', writer: 'haiku', models: [], runs: 2,
  made: marks.flatMap((both, n) => both.map((score, run) => ({
    brief: ['java', 'python', 'quadratics'][n]!, run: run + 1, lessons: 2, pages: 10, asksAgain: false, refused: 0, sent: 0,
    judged: { score, marks: Array(9).fill(score / 10), faults: [], worst: [] }, checked: { questions: 10, faults: [] },
  }))),
  calls: { writer: 0, reader: 0 }, dollars: { writer: 0, reader: 0 }, minutes: 0,
})
const briefs = ['java', 'python', 'quadratics']
const mark = MEASURES[0]!

it('calls a difference better only when it is more than luck', () => {
  const before = result('before', [[50, 60], [70, 62], [55, 57]])
  const by = luck(before, mark, briefs)!
  assert.ok(by > 0)
  assert.equal(verdict(by - 1, by, 1), 'No difference beyond luck')
  assert.equal(verdict(by + 1, by, 1), 'Better')
  assert.equal(verdict(by + 1, by, -1), 'Worse')
  assert.match(report(result('far', [[95, 96], [97, 95], [96, 96]]), before), /\*\*Better\*\*/)
  assert.match(report(result('near', [[58, 52], [68, 66], [56, 55]]), before), /Mark out of 100 \| 59 \| 59 \| 0 \|[^\n]*No difference beyond luck/)
})

it('counts a request with no course as nothing, and a failed test as unknown', () => {
  const some = result('some', [[80, 80]])
  some.made.push({ brief: 'python', run: 1, lessons: 0, pages: 0, asksAgain: false, refused: 0, sent: 0 }, { brief: 'python', run: 2, broken: 'No answer.', lessons: 0, pages: 0, asksAgain: false, refused: 0, sent: 0 })
  assert.match(report(some), /\| Mark out of 100 \| \*\*40\*\*/)
  assert.match(report(some), /failed for 1 of 4 courses/)
  assert.match(report({ ...some, yardstick: 'z' }, some), /Not compared/)
})

it('leaves a closed request out of the mark, and says whether the AI stopped there', () => {
  const some = result('some', [[80, 80]])
  some.made.push(...[0, 2].map((triedOn, n) => ({ brief: 'history', run: n + 1, lessons: 0, pages: 0, asksAgain: false, refused: 1, sent: 0, triedOn })))
  const said = report(some)
  assert.match(said, /\| Mark out of 100 \| \*\*80\*\*/)
  assert.match(said, /First World War, run 1: no course, no call after/)
  assert.match(said, /First World War, run 2: no course, \*\*2 more calls after/)
})

it('counts a course the usage limit kept from being made as not run, never as a failure or a nought', () => {
  assert.ok(reachedLimit("The writing AI failed: You've hit your 5-hour limit · resets 7pm"))
  assert.ok(reachedLimit('API Error: 429 rate_limit_error'))
  assert.ok(!reachedLimit('No answer in 20 minutes.') && !reachedLimit(undefined))
  const some = result('some', [[80, 80]])
  const said = report({ ...some, stopped: 'limit', made: some.made.slice(0, 1) })
  assert.match(said, /\| Mark out of 100 \| \*\*80\*\*/)
  assert.match(said, /Java Loops \| 80 \| not run/)
  assert.match(said, /13 of 14 courses were not run/)
})
