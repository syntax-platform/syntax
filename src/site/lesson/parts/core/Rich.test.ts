import { expect, it } from 'vitest'
import { keepNumbers } from './Rich'

it('never ends a line between a number and what it belongs to', () => {
  const lines = (words: string) => keepNumbers(words).split(' ')
  expect(lines('An AND gate gets 1 and 0. What is its output?')).toContain('and\u00a00.')
  expect(lines('about 7.9 km each second')).toContain('7.9\u00a0km')
  expect(lines('Read 2 on the clock')).toEqual(['Read', '2', 'on', 'the', 'clock'])
  expect(lines('It was in 2026')).toContain('2026')
})
