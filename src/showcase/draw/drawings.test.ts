import { expect, test } from 'vitest'
import { drawingFaults } from '../../../packages/course/src/drawing/check'
import { beginDoing, farFrom, meetsGoal, solve, worthOf, amountOf, fillWords, partsOf } from '../../../packages/course/src/drawing/machine'
import { Drawing } from '../../../packages/course/src/drawing/schema'
import { checkKeypad } from '../../../packages/course/src/work/keypad'
import { GYM } from './gym'
import { WRITTEN } from './written'

const pictureOf = (picture: object) => Drawing.parse({ type: 'drawing', ...picture })
const figures = GYM.pages.flatMap(({ id, before }) => (before ?? []).flatMap(part => ('figure' in part ? [[id, Drawing.parse(part.figure)] as const] : [])))
const faults = (picture: object) => { const read = Drawing.safeParse({ type: 'drawing', ...picture }); return read.success ? drawingFaults(read.data).map(({ path, message, fix }) => `${path.join('.')}: ${message} ${fix}`) : read.error.issues.map(({ message }) => message) }

test('every drawing of the bench is taken', () => {
  for (const [id, { picture }] of Object.entries(WRITTEN)) expect([id, faults(picture)]).toEqual([id, []])
  for (const [id, picture] of figures) expect([id, faults(picture)]).toEqual([id, []])
})

test('every typed page of the gym lesson can be worked out', () => {
  for (const { id, kind, input } of GYM.pages) if (kind === 'keypad') expect([id, checkKeypad(input)]).toEqual([id, expect.objectContaining({ ok: true })])
})

test('of every way to meet a goal, the one nearest to the start is found', () => {
  const picture = pictureOf(WRITTEN['w-panes']!.picture), right = solve(picture, 'n = 6')!
  expect(right).toEqual({ n: [0, 1, 2, 3, 4, 5] })
  expect(meetsGoal(picture, 'n = 6', { n: [0, 2, 3, 5, 6, 7] })).toBe(true)
  const dots = pictureOf({ says: 'Dots.', values: { a: { from: 1, to: 9, start: 7 } }, draw: [{ type: 'row', count: 12, across: 'a', hold: 'a' }] })
  expect(solve(dots, 'a = 3 or a = 6')).toEqual({ a: 6 })
  expect(farFrom(dots, { a: 6 }, beginDoing(dots))).toBeLessThan(farFrom(dots, { a: 3 }, beginDoing(dots)))
  expect(solve(dots, 'a = 20')).toBeNull()
})

test('the sum under the scale is true at every moment', () => {
  const picture = figures.find(([id]) => id === 'scale')![1]
  const line = picture.draw.flatMap(thing => (thing.type === 'sum' ? [thing] : []))
  for (let a = 0; a <= 10; a += 1) for (let b = 0; b <= 5; b += 1) {
    const worth = worthOf(picture, { a: Array.from({ length: a }, (_, i) => i), b: Array.from({ length: b }, (_, i) => i) }, { checked: false })
    const [left, sign, right] = fillWords(line[b === 5 ? 1 : 0]!.says, worth).split(/ ([<>=]) /) as [string, string, string]
    const value = (text: string) => text.split(' + ').reduce((sum, part) => sum + (part.endsWith('x') ? 4 * Number(part.slice(0, -1)) : Number(part)), 0)
    expect(sign).toBe(value(left) > value(right) ? '>' : value(left) < value(right) ? '<' : '=')
  }
})

test('an answer under a drawing is drawn into it', () => {
  const picture = Drawing.parse((GYM.pages[0]!.before![0] as { figure: unknown }).figure)
  const [joining, visits] = [...partsOf(picture.draw)].flatMap(thing => (thing.type === 'row' && thing.of === 'coin' ? [thing] : []))
  const coins = (answer: number) => { const worth = worthOf(picture, {}, { checked: true, said: answer }); return [Math.min(amountOf(joining!.count, worth), amountOf(joining!.filled as string, worth)) * 20 + Math.min(3, amountOf(visits!.filled as string, worth)) * 5] }
  expect([15, 25, 35, 75].flatMap(coins)).toEqual([15, 25, 35, 75])
})

test('a mark that is not on the beam is refused, and a level beam is known', () => {
  const beam = (to: number) => ({ says: 'A bar.', values: { m: { from: 0, to, start: 3 } }, draw: [{ type: 'beam', long: 6, hung: 'm', hold: 'm', weights: [{ at: 0, weighs: 2 }, { at: 6, weighs: 4 }] }] })
  expect(faults(beam(6))).toEqual([])
  expect(faults(beam(8)).join()).toContain('marks from 0 to 6')
  expect(solve(pictureOf(beam(6)), 'level')).toEqual({ m: 4 })
})

test('a fault says what to write', () => {
  const { picture } = WRITTEN['w-angles']!
  expect(faults({ ...picture, draw: picture.draw.slice(0, 3) }).join()).toMatch(/Nothing can be taken hold of/)
  expect(faults({ ...picture, draw: [...picture.draw, { type: 'sum', says: '{b}' }] }).join()).toMatch(/b/)
})

test('two handles on one spot, and a drawing that has to start tiny, are refused with the way out', () => {
  const corner = { angle: 'a', far: '10 * sin(b) / sin(a + b)' }
  const picture = {
    says: 'A triangle.', values: { a: { from: 20, to: 80, step: 5, start: 30 }, b: { from: 20, to: 80, step: 5, start: 50 } },
    draw: [{ type: 'line', from: [0, 0], to: [10, 0] }, { type: 'line', from: [0, 0], to: corner, hold: 'a' }, { type: 'line', from: [10, 0], to: corner, hold: 'b' }] }
  expect(faults(picture)).toContainEqual(expect.stringContaining('"hold": ["a","b"]'))
  const one = { ...picture, draw: [...picture.draw.map(({ hold: _, ...line }: { hold?: string }) => line), { type: 'point', at: corner, hold: ['a', 'b'] }] }
  expect(faults(one)).toContainEqual(expect.stringContaining('tiny at first'))
  expect(faults({ ...one, values: { a: { from: 40, to: 70, step: 5, start: 45 }, b: { from: 40, to: 70, step: 5, start: 50 } } })).toEqual([])
})

test('a second handle beside an arrow, and a row whose pull changes nothing to see, are refused', () => {
  const values = { m: { from: 1, to: 3, start: 1 } }
  const row = { type: 'row', count: 3, says: ['a', 'b', 'c'], arrow: 'm' }
  const row3 = (draw: object[]) => ({ says: 'Three.', values, draw })
  expect(faults(row3([row, { type: 'point', at: ['m', 0], hold: 'm' }]))).toContainEqual(expect.stringContaining('Put "hold": "m" on the row itself'))
  expect(faults(row3([{ ...row, hold: 'm' }]))).toEqual([])
  expect(faults(row3([{ type: 'row', count: 3, worth: 'm', hold: 'm' }]))).toContainEqual(expect.stringContaining('"count", "across", "filled" or "arrow"'))
})
