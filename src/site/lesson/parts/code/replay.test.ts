import { expect, it } from 'vitest'
import { beatsOf, replayOf } from './replay'
import type { Told } from './steps'

const CODE = 'height = 0\nfor turn in range(2):\n    height = height + 5\n    print(height)'
const step = (line: number, values: Record<string, string>, printed = '') => ({ line, values, printed })
const told: Told = {
  steps: [
    step(1, {}), step(2, { height: '0' }), step(3, { height: '0', turn: '0' }), step(4, { height: '5', turn: '0' }),
    step(2, { height: '5', turn: '0' }, '5\n'), step(3, { height: '5', turn: '1' }, '5\n'), step(4, { height: '10', turn: '1' }, '5\n'), step(2, { height: '10', turn: '1' }, '5\n10\n'),
  ],
  last: { height: '10', turn: '1' }, printed: '5\n10\n', stopped: null,
}

it('shows what each line did while that line is lit, and counts the turns', () => {
  const { frames, turns, loop } = replayOf(CODE, told)
  expect([turns, loop]).toEqual([2, 2])
  expect(frames.map(({ line, turn, printed }) => [line, turn, printed.length])).toEqual([[1, 0, 0], [2, 1, 0], [3, 1, 0], [4, 1, 1], [2, 2, 1], [3, 2, 1], [4, 2, 2], [2, 2, 2]])
  expect(frames[2]!.beside).toEqual({ 3: { name: 'height', value: '5' } })
  expect(frames.at(-1)!.beside).toEqual({ 3: { name: 'height', value: '10' } })
})

it('says the name of a loop that is read inside it', () => {
  const said = replayOf('for n in range(2):\n    print(n)', { steps: [step(1, {}), step(2, { n: '0' }), step(1, { n: '0' }, '0\n')], last: { n: '0' }, printed: '0\n', stopped: null })
  expect(said.frames[0]!.beside).toEqual({ 1: { name: 'n', value: '0' } })
})

it('is over in two seconds however long it is, with a first turn that can be followed', () => {
  const frames = Array.from({ length: 32 }, (_, i) => ({ line: i ? [2, 3, 4][(i - 1) % 3]! : 1, beside: {}, turn: 0, printed: [] }))
  const beats = beatsOf({ frames, turns: 10, loop: 2 })
  expect(beats.at(-1)).toBeLessThanOrEqual(2000)
  expect(beats[1]! - beats[0]!).toBeGreaterThan(3 * (beats[20]! - beats[19]!))
})
