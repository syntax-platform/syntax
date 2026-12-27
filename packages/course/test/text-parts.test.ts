// A text page whose words come in parts, each lighting what it speaks of in the picture above.
import assert from 'node:assert/strict'
import { test } from 'vitest'
import { checkCourse, craftProblems, newCourse, partInWords, withoutParts, type PageDoc, type ProgramFigure } from '../src/index.js'
import { courseLessonTypes } from '../src/parts/index.js'

const code = 'height = 0\nfor turn in range(10):\n    height = height + 5\n    print(height)'
const program: ProgramFigure = { type: 'program', language: 'python', code }
const said = (parts: unknown, before: unknown[] = [{ figure: program }]) => ({ id: 'said', kind: 'text', before, input: { parts } })
const course = (page: unknown) => ({ ...newCourse('c', 'C'), lessons: [{ id: 'l', name: 'L', pages: [page] }] })
const wrong = (page: unknown) => checkCourse(course(page), courseLessonTypes()).problems.map(problem => problem.at)
const poor = (page: unknown) => {
  const checked = checkCourse(course(page), courseLessonTypes())
  assert.ok(checked.ok, JSON.stringify(checked.problems))
  return craftProblems(checked.course, courseLessonTypes())
}
const good = [
  { say: 'There is one `print`, but ten numbers came out.', on: 'print(height)' },
  { say: '`range(10)` hands out ten numbers.', on: 'range(10)' },
  { say: 'That is a **`for` loop**.' },
]

test('parts over a program pass, and a body stays as it was', () => {
  assert.deepEqual(poor(said(good)), [])
  assert.deepEqual(wrong({ id: 'p', kind: 'text', input: { body: 'Slope is rise over run.' } }), [])
})

test('a page has a body or parts, two or three, and only the last names nothing', () => {
  const at = 'lessons[0].pages[0].input'
  assert.deepEqual(wrong({ id: 'p', kind: 'text', input: {} }), [`${at}.body`])
  assert.deepEqual(wrong({ id: 'p', kind: 'text', input: { body: 'Both.', parts: good } }), [`${at}.parts`])
  assert.deepEqual(wrong(said(good.slice(0, 1))), [`${at}.parts`])
  assert.deepEqual(wrong(said([good[2], good[0]])), [`${at}.parts[0].on`])
})

test('a name that is not there is refused with those that are', () => {
  const [missing] = poor(said([{ say: 'It counts.', on: 'count' }, good[2]]))
  assert.equal(missing?.code, 'part-not-there')
  assert.equal(missing?.at, 'lessons[0].pages[0].input.parts[0].on')
  assert.match(missing!.message, /"for turn in range\(10\):"/)
  assert.match(poor(said([{ say: 'It adds.', on: 'height', nth: 9 }, good[2]]))[0]!.message, /"nth" is 9/)
  assert.deepEqual(poor(said([{ say: 'It adds.', on: 'height' }, good[2]])), [])
  assert.match(poor(said(good, []))[0]!.message, /Those that can: program/)
})

test('too many words in the parts are refused', () => {
  assert.equal(poor(said([{ ...good[0], say: 'word '.repeat(40).trim() }, { say: 'One two three four five six.' }]))[0]?.code, 'parts-long')
})

test('a listener hears which lines are meant', () => {
  assert.equal(partInWords(program, { on: 'range(10)' }), 'Line 2: range(10)')
  assert.equal(partInWords(program, { on: 'height' }), 'Lines 1, 3, 4: height')
  assert.equal(partInWords(program, { on: 'count' }), null)
})

test('a Syntax that knows no parts gets the same words as plain text, and the program as code', () => {
  const plain = withoutParts(said(good) as PageDoc)
  assert.equal((plain.input as { body: string }).body, good.map(part => part.say).join('\n'))
  assert.deepEqual(plain.before, [{ figure: { type: 'code', language: 'python', code } }])
  assert.deepEqual(wrong(plain), [])
  const old = { id: 'p', kind: 'text', input: { body: 'Slope.' } }
  assert.equal(withoutParts(old), old)
})
