import { expect, test } from 'vitest'
import { drawingFaults } from '../../../packages/course/src/drawing/check'
import { beginDoing, meetsGoal, solve, worthOf, amountOf, fillWords, partsOf } from '../../../packages/course/src/drawing/machine'
import { Drawing } from '../../../packages/course/src/drawing/schema'
import { takeHoldType } from '../../../packages/course/src/lesson-types/take-hold'
import { checkKeypad } from '../../../packages/course/src/work/keypad'
import { GYM } from './gym'
import { WRITTEN } from './written'

const question = takeHoldType.question as NonNullable<typeof takeHoldType.question>
const page = (over: object = {}) => ({ ...takeHoldType.example as object, ...over })
const faults = (input: unknown) => { const read = takeHoldType.input.safeParse(input); return read.success ? [] : read.error.issues.map(issue => `${issue.path.join('.')}: ${issue.message} ${(issue as { params?: { fix?: string } }).params?.fix ?? ''}`) }

test('the example and every drawing of the bench are taken', () => {
  expect(faults(takeHoldType.example)).toEqual([])
  for (const [id, input] of Object.entries(WRITTEN)) expect([id, faults(input)]).toEqual([id, []])
  for (const { id, kind, input, before } of GYM.pages) {
    if (kind === 'take-hold') expect([id, faults(input)]).toEqual([id, []])
    for (const part of before ?? []) if ('figure' in part) expect([id, drawingFaults(Drawing.parse(part.figure))]).toEqual([id, []])
  }
})

test('every typed page of the gym lesson can be worked out', () => {
  for (const { id, kind, input } of GYM.pages) if (kind === 'keypad') expect([id, checkKeypad(input)]).toEqual([id, expect.objectContaining({ ok: true })])
})

test('a page can be brought to its goal, and starts away from it', () => {
  for (const input of [takeHoldType.example, ...Object.values(WRITTEN)]) {
    const read = takeHoldType.input.parse(input)
    const right = question.reveal!(read, question.begin(read))!
    expect(question.judge(read, right)?.outcome).toBe('right')
    expect(question.valid!(read, right)).toBe(true)
    expect(meetsGoal(read.picture, read.goal, beginDoing(read.picture))).toBe(false)
  }
})

test('any answer that meets the goal is right', () => {
  const read = takeHoldType.input.parse(WRITTEN['w-panes'])
  expect(solve(read.picture, 'n = 6').rights).toBe(1)
  expect(question.judge(read, { n: [0, 2, 3, 5, 6, 7] })?.outcome).toBe('right')
  expect(question.judge(read, { n: [0, 2] })).toEqual({ outcome: 'wrong', note: 'You have coloured 2 of 8 panes. A quarter of the window is 2 panes.' })
})

test('the sum under the scale is true at every moment', () => {
  const { picture } = takeHoldType.input.parse(GYM.pages.find(one => one.id === 'scale')!.input)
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

test('a beam is right only where it is level, and its marks are there', () => {
  const beam = { type: 'beam', long: 6, hung: 'm', hold: 'm', weights: [{ at: 0, weighs: 2 }, { at: 6, weighs: 4 }] }
  const values = { m: { from: 0, to: 6, start: 3 } }
  const asked = (goal: string, over: object = {}, range = values) => faults(page({ goal, wrong: undefined, why: undefined, picture: { says: 'A bar.', values: range, draw: [{ ...beam, ...over }] } })).join()
  expect(asked('level')).toBe('')
  expect(asked('m = 4')).toBe('')
  expect(asked('m = 5')).toContain('Write "goal": "level"')
  expect(asked('level', {}, { m: { from: 0, to: 8, start: 3 } })).toContain('marks from 0 to 6')
  const read = takeHoldType.input.parse(WRITTEN['b-thread'])
  expect(question.canCheck!(read, question.begin(read))).toBe(true)
  expect(question.judge(read, { m: 3 })?.outcome).toBe('wrong')
  expect(question.judge(read, { m: 4 })?.outcome).toBe('right')
})

test('a fault says what to write', () => {
  const picture = (takeHoldType.example as any).picture
  expect(faults(page({ goal: 'a = 92' })).join()).toMatch(/Nothing the learner can do makes "a = 92" true/)
  expect(faults(page({ goal: 'a = 50' })).join()).toMatch(/starts as the goal asks/)
  expect(faults(page({ goal: 'b = 50' })).join()).toMatch(/b/)
  expect(faults(page({ picture: { ...picture, draw: picture.draw.slice(0, 3) } })).join()).toMatch(/Nothing can be taken hold of/)
})

test('two handles on one spot, and a drawing that has to start tiny, are refused with the way out', () => {
  const corner = { angle: 'a', far: '10 * sin(b) / sin(a + b)' }
  const page = { prompt: 'Make the top 60°.', goal: 'a + b = 120', picture: {
    says: 'A triangle.', values: { a: { from: 20, to: 80, step: 5, start: 30 }, b: { from: 20, to: 80, step: 5, start: 50 } },
    draw: [{ type: 'line', from: [0, 0], to: [10, 0] }, { type: 'line', from: [0, 0], to: corner, hold: 'a' }, { type: 'line', from: [10, 0], to: corner, hold: 'b' }] } }
  expect(faults(page)).toContainEqual(expect.stringContaining('"hold": ["a","b"]'))
  const one = { ...page, picture: { ...page.picture, draw: [...page.picture.draw.map(({ hold: _, ...line }: { hold?: string }) => line), { type: 'point', at: corner, hold: ['a', 'b'] }] } }
  expect(faults(one)).toContainEqual(expect.stringContaining('tiny at first'))
  expect(faults({ ...one, picture: { ...one.picture, values: { a: { from: 40, to: 70, step: 5, start: 45 }, b: { from: 40, to: 70, step: 5, start: 50 } } } })).toEqual([])
})

test('a second handle beside an arrow, and a row whose pull changes nothing to see, are refused', () => {
  const values = { m: { from: 1, to: 3, start: 1 } }
  const row = { type: 'row', count: 3, says: ['a', 'b', 'c'], arrow: 'm' }
  const page = (draw: object[]) => ({ prompt: 'Point at b.', goal: 'm = 2', picture: { says: 'Three.', values, draw } })
  expect(faults(page([row, { type: 'point', at: ['m', 0], hold: 'm' }]))).toContainEqual(expect.stringContaining('Put "hold": "m" on the row itself'))
  expect(faults(page([{ ...row, hold: 'm' }]))).toEqual([])
  expect(faults(page([{ type: 'row', count: 3, worth: 'm', hold: 'm' }]))).toContainEqual(expect.stringContaining('"count", "across", "filled" or "arrow"'))
})
