// An AI whose own card cannot draw a number line is told so, and one that is there already stays and can be worked on.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { CourseDoc } from '@syntax-platform/course'
import { asShownTo, figuresNotShown } from '../src/tools.ts'

const course = (...ids: string[]) => ({
  schemaVersion: 1, levelSize: 5, id: 'c', kind: 'course', name: 'C',
  lessons: [{ id: 'l', name: 'L', pages: ids.map(id => ({ id, kind: 'choose-one', input: {}, before: [{ figure: { type: 'number-line', low: 0, high: 5, step: 1, marks: [] } }] })) }],
}) as CourseDoc

test('older tools are refused a new number line and never an old one', () => {
  const old = { kind: 'ai', tools: 'stable' } as const
  assert.deepEqual(figuresNotShown(old, course('a', 'b'), course('a')).map(problem => problem.at), ['lessons[0].pages[1].before'])
  assert.deepEqual(figuresNotShown(old, course('a'), course('a')), [])
  assert.deepEqual(figuresNotShown({ kind: 'person' }, course('a')), [])
  assert.deepEqual(figuresNotShown({ kind: 'ai' }, course('a')), [])
})

test('older tools are refused a drawing, and told it is a drawing', () => {
  const drawn = course('a')
  drawn.lessons[0]!.pages[0]!.before = [{ figure: { type: 'drawing', says: 'A dot.', values: {}, draw: [{ type: 'point', at: [0, 0] }] } }]
  const [problem] = figuresNotShown({ kind: 'ai', tools: 'stable' }, drawn)
  assert.equal(problem?.message, 'These tools cannot show a drawing.')
  assert.deepEqual(figuresNotShown({ kind: 'ai', tools: 'stable' }, drawn, drawn), [])
})

test('older tools are given words that light a picture as plain text', () => {
  const said = {
    schemaVersion: 1, levelSize: 5, id: 'c', kind: 'course', name: 'C',
    lessons: [{ id: 'l', name: 'L', pages: [{ id: 'p', kind: 'text', before: [{ figure: { type: 'program', language: 'python', code: 'print(1)' } }], input: { parts: [{ say: 'One.', on: 'print' }, { say: 'Two.' }] } }] }],
  } as CourseDoc
  assert.deepEqual(asShownTo({ kind: 'ai', tools: 'stable' }, said).lessons[0]!.pages[0]!.input, { body: 'One.\nTwo.' })
  assert.equal(asShownTo({ kind: 'person' }, said), said)
})
