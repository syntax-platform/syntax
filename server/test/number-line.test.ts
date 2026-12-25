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

test('a card that does not know words in parts is given them as plain text, with the program as code', () => {
  const said = { id: 'p', kind: 'text', before: [{ figure: { type: 'program', language: 'python', code: 'print(1)' } }], input: { parts: [{ say: 'One.', on: 'print' }, { say: 'Two.' }] } } as unknown as PageDoc
  assert.deepEqual(pagesForCard([said], { kind: 'ai', tools: 'stable', runId: 'run' }),
    [{ id: 'p', kind: 'text', before: [{ figure: { type: 'code', language: 'python', code: 'print(1)' } }], input: { body: 'One.\nTwo.' } }])
})

test('a card from before graphs that take an answer shows the words of the page, and keeps a graph it knows', () => {
  const actor = { kind: 'ai', tools: 'stable', runId: 'run' } as const
  const over = (part: object) => ({ ...page, before: [part] }) as unknown as PageDoc
  const plot = { x: { min: 0, max: 5 }, y: { min: 0, max: 5 }, curves: [{ formula: 'x' }] }
  assert.equal(pagesForCard([over({ plot, answer: { point: [2, 'answer'] } })], actor)[0]!.kind, 'text')
  const known = over({ plot: { prompt: 'A line.', ...plot } })
  assert.deepEqual(pagesForCard([known], actor), [known])
})
