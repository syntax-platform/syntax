import { expect, test } from 'vitest'
import { withPicturesLike } from '../src/drawing/like.js'
import { drawingFaults, DrawingFigure, lightsOn, partInWords, partTrouble } from '../src/index.js'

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
  const held = { kind: 'text', before: [{ figure: { type: 'drawing', like: 0, values: { n: { from: 1, to: 12, start: 3 } }, draw: { 0: null, 1: { count: 'n', hold: 'n' } } } }], input: { body: 'Pull it.' } }
  const then = { kind: 'text', before: [{ figure: { type: 'drawing', like: 1, values: { n: { start: 6 } } } }], input: { body: 'Again.' } }
  const figures = (withPicturesLike([first, held, then]) as { pages: any[] }).pages.slice(1).map(page => page.before[0].figure)
  expect(figures[0]).toEqual({ type: 'drawing', says: '3 tickets.', values: { n: { from: 1, to: 12, start: 3 } }, draw: [{ type: 'row', of: 'ticket', count: 'n', hold: 'n' }] })
  expect(figures[1].values).toEqual({ n: { from: 1, to: 12, start: 6 } })
  for (const figure of figures) expect(drawingFaults(DrawingFigure.parse(figure))).toEqual([])
})

test('a picture like none says which page to name', () => {
  expect(withPicturesLike([{ kind: 'text', input: {} }, { kind: 'keypad', before: { figure: { like: 0, draw: {} } } }])).toEqual({ fix: expect.stringContaining('no drawing on that page') })
})

const said = (picture: object) => {
  const read = DrawingFigure.safeParse({ type: 'drawing', says: 'A picture.', ...picture })
  return read.success ? drawingFaults(read.data).map(({ message, fix }) => `${message} ${fix}`).join(' ') : read.error.issues.map(({ message }) => message).join(' ')
}

test('what is tapped may also have a range, for that says nothing else', () => {
  const lamp = (tap: string, at: number) => ({ type: 'thing', what: 'lamp', at: [at, 0], tap })
  expect(said({ values: { a: { from: 0, to: 1 }, b: { from: 0, to: 1 } }, draw: [lamp('a', 0), lamp('b', 2)] })).toBe('')
  expect(said({ values: { a: 3 }, draw: [lamp('a', 0), lamp('b', 2)] })).toContain('Take "a" out of "values"')
})

test('the length of the lines of a row can be what is pulled', () => {
  expect(said({ values: { a: { from: 1, to: 7, start: 3 } }, draw: [{ type: 'row', count: 7, across: 'a', hold: 'a' }] })).toBe('')
  expect(said({ values: { a: { from: 0, to: 7, start: 3 } }, draw: [{ type: 'row', count: 7, across: 'a', hold: 'a' }] })).toContain('at least 1 stands in a line')
})

test('a number that only follows is asked for as a formula', () => {
  expect(said({ values: { d: { from: 1, to: 10 }, k: { from: 2, to: 20 } }, draw: [{ type: 'line', from: [0, 0], to: ['d', 0], hold: 'd' }, { type: 'sum', says: '{k}' }] })).toContain('"k": "2 * d"')
})

test('a value may follow from one that stands under it, for a saved course does not keep their order', () => {
  const ladder = (values: object) => said({ values, draw: [{ type: 'line', from: [0, 0], to: ['out', 0], name: '{d} m' }, { type: 'line', from: [0, 0], to: { angle: 'a', far: 10 }, hold: 'a' }] })
  const a = { from: 15, to: 75, step: 5, start: 30 }
  expect(ladder({ a, out: '10 * cos(a)', d: 'round(10 * out) / 10' })).toBe('')
  expect(ladder({ a, d: 'round(10 * out) / 10', out: '10 * cos(a)' })).toBe('')
  expect(ladder({ a, d: 'out / 10', out: 'd * 10' })).toContain('is not a name')
})

const board = DrawingFigure.parse({
  type: 'drawing', says: 'A gym, its tickets and its bill.', values: { n: 3, bill: '5 * n + 20' },
  draw: [door, { type: 'row', of: 'ticket', count: 'n' }, { type: 'sum', says: '5x + 20 = {bill}' }, { type: 'bars', bars: [{ name: 'Hill', value: 'bill' }, { name: 'Lake', value: 30 }] }],
})
const above = { before: [{ figure: board }] } as Parameters<typeof partTrouble>[0]

test('a value lights all that hangs on it, and copied words light only themselves', () => {
  const [card, row, sum, bars] = board.draw as any[]
  expect([...lightsOn(board, 'n').keys()]).toEqual([row, sum, bars.bars[0]])
  expect(lightsOn(board, 'x').get(sum)).toEqual({ letters: [[1, 2]] })
  expect(lightsOn(board, 'Each visit: 5').get(card)).toEqual({ lines: [0] })
  expect([...lightsOn(board, 'Lake').keys()]).toEqual([bars.bars[1]])
})

test('what a drawing has not is refused with what it has, and nth counts', () => {
  expect(partTrouble(above, { on: 'x' })).toBeNull()
  expect(partTrouble(above, { on: 'pool' })).toMatch(/"pool" is not in the picture above\. It has: "n", "bill", "Hill Gym"/)
  expect(partTrouble(above, { on: '5', nth: 2 })).toBeNull()
  expect(partTrouble(above, { on: '5', nth: 3 })).toMatch(/"nth" is 3/)
  expect(partTrouble(above, { on: 'visi' })).not.toBeNull()
})

test('a listener hears what a value lights by its name', () => {
  expect(partInWords(board, { on: 'n' })).toBe('tickets, 5x + 20 =, Hill')
  expect(partInWords(board, { on: 'x' })).toBe('x')
})

test('a picture sent flat above a question can be like another', () => {
  const flat = [{ kind: 'keypad', before: [{ type: 'drawing', says: 'A.', draw: [door, { type: 'row', count: 3 }] }] }, { kind: 'keypad', before: { type: 'drawing', like: 0, says: 'B.', draw: { 1: { count: 5 } } } }]
  const { pages } = withPicturesLike(flat) as { pages: any[] }
  expect(pages[1].before).toEqual({ type: 'drawing', says: 'B.', draw: [door, { type: 'row', count: 5 }] })
})

test('a dial is a face, a hand and nothing else to send, and its hand can be held', () => {
  const dial = (more: object) => ({ values: { h: { from: 1, to: 12, start: 10 } }, draw: [{ type: 'dial', numbers: 12, hand: 'h', hold: 'h', ...more }] })
  expect(said(dial({}))).toBe('')
  expect(said(dial({ was: 'late' }))).toContain('late')
  expect(said(dial({ hand: 10 }))).toContain('nothing of this thing moves with it')
})
