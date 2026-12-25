// An AI whose own card cannot draw a number line is told so, and one that is there already stays and can be worked on.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { CourseDoc } from '@syntax-platform/course'
import { figuresNotShown } from '../src/tools.ts'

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
