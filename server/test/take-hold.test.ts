import assert from 'node:assert/strict'
import { test } from 'node:test'
import { takeHoldType, type PageDoc } from '@syntax-platform/course'
import { lessonTypesFor, pagesForCard } from '../src/tools.ts'

test('a page whose drawing is moved is offered only to tools that show it, and an older card shows its words', () => {
  assert.ok(lessonTypesFor(null).names().includes('take-hold'))
  assert.ok(!lessonTypesFor({ kind: 'ai', tools: 'stable' }).names().includes('take-hold'))
  const page: PageDoc = { id: 'p', kind: 'take-hold', input: takeHoldType.example }
  const [shown] = pagesForCard([page], { kind: 'ai', tools: 'stable', runId: 'run' })
  assert.equal(shown!.kind, 'text')
  assert.ok(String((shown!.input as { body: string }).body).startsWith((takeHoldType.example as { prompt: string }).prompt))
})
