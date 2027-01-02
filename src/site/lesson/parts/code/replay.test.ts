import { expect, it } from 'vitest'
import { beatsOf, replayOf, turnsOf } from './replay'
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

it('shows what each line did while that line is lit, with the true value of the name of the loop', () => {
  const { frames, turns, loop, inside } = replayOf(CODE, told)
  expect([turns, loop, inside]).toEqual([2, 2, [3, 4]])
  expect(frames.map(({ line, turn, printed }) => [line, turn, printed.length])).toEqual([[1, 0, 0], [2, 1, 0], [3, 1, 0], [4, 1, 1], [2, 2, 1], [3, 2, 1], [4, 2, 2], [2, 2, 2]])
  expect(frames[2]!.beside).toEqual({ 2: { name: 'turn', value: '0' }, 3: { name: 'height', value: '5' } })
  expect(frames.at(-1)!.beside).toEqual({ 2: { name: 'turn', value: '1' }, 3: { name: 'height', value: '10' } })
})

it('says the name of a loop that is read inside it', () => {
  const said = replayOf('for n in range(2):\n    print(n)', { steps: [step(1, {}), step(2, { n: '0' }), step(1, { n: '0' }, '0\n')], last: { n: '0' }, printed: '0\n', stopped: null })
  expect(said.frames[0]!.beside).toEqual({ 1: { name: 'n', value: '0' } })
})

it('goes line by line through the first run and the last, and takes each run between as one', () => {
  const frames = Array.from({ length: 32 }, (_, i) => ({ line: i ? [2, 3, 4][(i - 1) % 3]! : 1, beside: {}, values: {}, turn: Math.min(10, Math.ceil(i / 3)), printed: [] }))
  const beats = beatsOf({ frames, turns: 10, loop: 2, inside: [3, 4] })
  expect(beats.at(-1)).toBeLessThanOrEqual(2700)
  expect(new Set(beats.slice(4, 7)).size).toBe(1)
  expect(beats[7]! - beats[4]!).toBeGreaterThanOrEqual(120)
  expect(beats[30]! - beats[29]!).toBeGreaterThan(150)
})

it('tells what a loop changes run by run, only where it prints less often than it runs', () => {
  const replay = replayOf(CODE, told)
  expect(turnsOf(replay)).toBeNull()
  const quiet = { ...replay, frames: replay.frames.map(frame => ({ ...frame, printed: [] })) }
  expect(turnsOf(quiet)).toEqual({ ends: [3, 6], names: [{ name: 'height', values: ['5', '10'] }, { name: 'turn', values: ['0', '1'] }] })
})
