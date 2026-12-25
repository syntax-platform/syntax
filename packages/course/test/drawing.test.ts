import { expect, test } from 'vitest'
import { withPicturesLike } from '../src/drawing/like.js'
import { DrawingFigure, builtInKinds, takeHoldKind } from '../src/index.js'
import { readKind } from '../src/schema.js'

const door = { type: 'card', looks: 'shop', title: 'Hill Gym', lines: ['Each visit: 5'] }
const first = { kind: 'keypad', before: [{ text: 'A gym.' }, { figure: { type: 'drawing', says: '3 tickets.', draw: [door, { type: 'row', of: 'ticket', count: 3 }] } }], input: { prompt: 'How much?' } }

test('the same picture again is sent as only its change, and kept whole', () => {
  const again = { kind: 'keypad', before: { figure: { type: 'drawing', like: 0, says: '10 tickets.', draw: { 1: { count: 10 } } } }, input: {} }
  const sent = withPicturesLike([first, again]) as { pages: any[] }
  expect(sent.pages[0]).toEqual(first)
  expect(sent.pages[1].before.figure).toEqual({ type: 'drawing', says: '10 tickets.', draw: [door, { type: 'row', of: 'ticket', count: 10 }] })
  expect(DrawingFigure.safeParse(sent.pages[1].before.figure).success).toBe(true)
})

test('a picture that is held can be like one that was only shown, and like one that was held', () => {
  const held = { kind: 'take-hold', input: { prompt: 'Pull it to 6.', goal: 'n = 6', picture: { like: 0, values: { n: { from: 1, to: 12, start: 3 } }, draw: { 0: null, 1: { count: 'n', hold: 'n' } } } } }
  const then = { kind: 'take-hold', input: { prompt: 'And to 9.', goal: 'n = 9', picture: { like: 1, values: { n: { start: 6 } } } } }
  const { pages } = withPicturesLike([first, held, then]) as { pages: any[] }
  expect(pages[1].input.picture).toEqual({ says: '3 tickets.', values: { n: { from: 1, to: 12, start: 3 } }, draw: [{ type: 'row', of: 'ticket', count: 'n', hold: 'n' }] })
  expect(pages[2].input.picture.values).toEqual({ n: { from: 1, to: 12, start: 6 } })
  for (const page of pages.slice(1)) expect(takeHoldKind.input.safeParse(page.input).success).toBe(true)
})

test('a picture like none says which page to name', () => {
  expect(withPicturesLike([{ kind: 'text', input: {} }, { kind: 'keypad', before: { figure: { like: 0, draw: {} } } }])).toEqual({ fix: expect.stringContaining('no drawing on that page') })
})

test('an AI is told of every part of a drawing once, in a few thousand letters', () => {
  const { input } = readKind(builtInKinds(), 'take-hold') as { input: string }
  expect(input.length).toBeLessThan(7500)
  for (const part of ['point', 'line', 'arrow', 'angle', 'circle', 'box', 'shape', 'curve', 'grid', 'ruler', 'words', 'thing', 'turn', 'row', 'card', 'bars', 'balance', 'sum', 'table', 'beside']) expect(input.split(`{ type: "${part}"`)).toHaveLength(2)
})
