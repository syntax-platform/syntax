import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newCourse, takeHoldKind } from '@syntax-platform/course'
import { figuresNotShown, kindsFor } from '../src/tools.ts'

test('a page whose drawing is moved is offered only to tools that show it', () => {
  assert.ok(kindsFor(null).names().includes('take-hold'))
  assert.ok(!kindsFor({ kind: 'ai', tools: 'stable' }).names().includes('take-hold'))
  const course = { ...newCourse('a', 'A'), lessons: [{ id: 'one', name: 'One', pages: [{ id: 'p', kind: 'take-hold', input: takeHoldKind.example }] }] } as never
  assert.equal(figuresNotShown({ kind: 'ai', tools: 'stable' }, course)[0]?.message, 'These tools cannot show a page whose drawing is moved.')
  assert.deepEqual(figuresNotShown({ kind: 'ai', tools: 'stable' }, course, course), [])
})
