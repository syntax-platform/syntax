// The parts of the course test that count and decide without a model: they must be right, or every number is wrong.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { CourseDoc } from '@syntax-platform/course'
import { BREAKS } from '../bench/broken.ts'
import { isIn, MARKS, scoreOf, settle, truthMark, type Mark, type Read } from '../bench/judge.ts'
import { measure } from '../bench/measure.ts'
import { asText, clean, fromCourse, type Plain } from '../bench/plain.ts'
import { noise, table, type Pair } from '../bench/table.ts'

const COURSE = {
  schemaVersion: 1, kind: 'course', id: 'x', name: 'Syntax Course on Slopes', levelSize: 4, lessons: [
    { id: 'a', name: 'Up the Hill', pages: [
      { id: 'p1', kind: 'choose-one', before: [{ figure: { type: 'code', code: 'rise = 2' } }], input: { prompt: 'Which hill is steeper?', answer: 'a', why: 'It rises more for each step.',
        choices: [{ id: 'a', label: 'The one that rises 3' }, { id: 'b', label: 'The one that rises 1', hint: 'Walk one step on each. Which lifts you more?' }] } },
      { id: 'p2', kind: 'text', input: { body: 'Slope is how far you rise for each step.' } },
    ] },
    { id: 'b', name: 'Fill It In', pages: [
      { id: 'p3', kind: 'text', input: { body: 'One two three four.' } },
      { id: 'p4', kind: 'fill-gaps', input: { prompt: 'Finish it.', text: 'a ___ b', answers: ['+'], extra: ['-'], also: [['*']], mistakes: [{ put: '-', say: 'That takes away. You want more.' }] } },
    ] },
  ],
} as unknown as CourseDoc
const plain = fromCourse(COURSE)

test('a reader sees the question, the right answer and the replies, and no sign of who made it', () => {
  const text = asText(plain)
  for (const part of ['1.1\n', 'rise = 2', 'Which hill is steeper?', 'The one that rises 3  (right)', 'reply: Walk one step', 'Afterwards: It rises more', 'If -: That takes away', '+   or   *']) assert.ok(text.includes(part), part)
  assert.doesNotMatch(text, /syntax|choose-one|fill-gaps|\bp1\b/i)
})

test('a typed answer is shown as the learner types it, never as the maths it was worked out from', () => {
  const shown = (sameAs: string, row: unknown[]) => asText(fromCourse({ ...COURSE, lessons: [{ id: 'a', name: 'A', pages: [{ id: 'p', kind: 'keypad', input: { prompt: 'What does it print?', sameAs, form: 'number', worked: { shown: row } } }] }] } as unknown as CourseDoc))
  assert.match(shown('0 + 1', ['1']), /Right: 1 \(or anything equal to it\)/)
  assert.match(shown('2/6', [{ box: 'fraction', rows: [['1'], ['3']] }]), /Right: 1\/3 /)
})

test('a picture for show is dropped, and a playing card the question needs is not', () => {
  assert.equal(clean('Pick one card: \u2660 \u2665 \u{1f389}'), 'Pick one card: \u2660 \u2665')
})

test('counting', () => {
  const counts = measure(plain)
  assert.equal(counts.questions, 2)
  assert.equal(counts['pages that ask %'], 50)
  assert.equal(counts['lessons that open by asking %'], 50)
  assert.equal(counts['only picking from a list %'], 50)
  assert.equal(counts['questions that answer a mistake %'], 100)
  assert.equal(counts['wrong options with their own reply %'], 100)
})

test('a reply nobody could see is left out of the count, and "Incorrect." is no reply', () => {
  const course = (question: object): Plain => ({ name: '', lessons: [{ name: '', pages: [[{ ask: 'Why?', does: '', right: '', ...question }], [{ ask: 'How?', does: '', right: '', otherwise: 'Look at the last line again.' }]] }] })
  assert.equal(measure(course({ unseen: true }))['questions that answer a mistake %'], 100)
  assert.equal(measure(course({ otherwise: "That's incorrect." }))['questions that answer a mistake %'], 50)
})

const read = (wrong: Read['wrong']): Read => ({ wrong, worst: [], marks: { path: 5, found: 5, climb: 5, doing: 5, replies: 5, wanted: 5, names: 5 } })

test('a fault counts only when its quote is really in the course', () => {
  assert.ok(isIn('which hill is  STEEPER', asText(plain)))
  assert.ok(!isIn('the moon is made of cheese', asText(plain)))
  assert.ok(!isIn('a', asText(plain)))
  const judged = settle(plain, read([{ is: 'key', page: '1.1', quote: 'Which hill is steeper?', why: '' }, { is: 'key', page: '1.1', quote: 'never written anywhere', why: '' }]))
  assert.equal(judged.wrong.length, 1)
  assert.equal(judged.dropped, 1)
})

test('errors weigh against the number of questions, and marks stay between 0 and 10', () => {
  const key = { is: 'key', page: '', quote: '', why: '' } as const
  assert.equal(truthMark([], 30), 10)
  assert.ok(Math.abs(truthMark([key], 30) - 8.67) < 0.01)
  assert.equal(truthMark(Array(30).fill(key), 30), 0)
  const all = (value: number) => Object.fromEntries(MARKS.map(mark => [mark, value])) as Record<Mark, number>
  assert.equal(scoreOf(all(10)), 100)
  assert.equal(scoreOf(all(5)), 50)
  assert.ok(scoreOf({ ...all(5), names: 10 }) < scoreOf({ ...all(5), found: 10 }))
})

test('each course broken on purpose is really broken, and the good one is left alone', () => {
  const before = JSON.stringify(plain)
  for (const [name, { how }] of Object.entries(BREAKS)) assert.notEqual(asText(how(plain)), asText(plain), name)
  assert.equal(JSON.stringify(plain), before)
  assert.ok(asText(BREAKS['wrong answer key']!.how(plain)).includes('The one that rises 1  (right)'))
  assert.equal(measure(BREAKS['no replies']!.how(plain))['questions that answer a mistake %'], 0)
})

test('the table says the noise, and a course that was never made counts as 0', () => {
  const judged = (score: number) => ({ ...settle(plain, read([])), score })
  const pair: Pair = { made: '', id: 'one', ours: [judged(40), judged(44)], other: [judged(60), judged(60)], dollars: 0.2, seconds: 1 }
  assert.deepEqual(noise([pair]), { score: 4, gap: 4, average: 4 / Math.sqrt(2) })
  const said = table('t', [pair, { id: 'two', why: 'no course was made, which counts as 0' }], new Map(), { marker: { model: 'm', effort: 'low' }, maker: 'x' })
  assert.match(said, /\*\*21 \/ 60\*\*/)
  assert.match(said, /two: no course was made/)
  assert.match(said, /Noise: /)
})
