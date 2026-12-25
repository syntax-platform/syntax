import { expect, it } from 'vitest'
import { barOf } from './barOf'

const week = [{ label: 'Mon', value: 12 }, { label: 'Tue', value: 18 }, { label: 'Wed', value: 9 }, { label: 'Thu', value: 9 }]

it('finds the bar an answer names, in full, in short or by its number', () => {
  expect(barOf('Tue', week)).toBe(1)
  expect(barOf('Monday', week)).toBe(0)
  expect(barOf('$18$', week)).toBe(1)
})

it('points at nothing when the answer names no bar, two bars, or a sentence', () => {
  for (const answer of ['None', '9', '30', 'Monday sold the most', 'M']) expect(barOf(answer, week)).toBeNull()
})
