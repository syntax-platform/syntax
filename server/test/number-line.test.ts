// The card of older tools cannot draw a number line. The page is kept as it is, and that card shows its words.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { PageDoc } from '@syntax-platform/course'
import { pagesForCard } from '../src/tools.ts'

const page = { id: 'q', kind: 'choose-one', input: { prompt: 'How far is it?', choices: [{ id: 'a', label: '3' }, { id: 'b', label: '4' }], answer: 'a' },
  before: [{ figure: { type: 'number-line', low: 0, high: 5, step: 1, marks: [] } }] } as unknown as PageDoc

test('a card that cannot draw a number line shows the words of its page', () => {
  const [shown] = pagesForCard([page], { kind: 'ai', tools: 'stable', runId: 'run' })
  assert.equal(shown!.kind, 'text')
  assert.match(String((shown!.input as { body: string }).body), /^How far is it\?/)
  assert.deepEqual(pagesForCard([page], { kind: 'person' }), [page])
})
