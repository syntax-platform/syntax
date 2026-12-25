import { expect, it } from 'vitest'
import { codeLines, cuts as cutBeside, cutTo, unitsOf, type Laid } from './cutAnswers'

const cuts = (answers: Laid[], most: number) => cutBeside(answers, answers, most)

/** Lays an answer out with so many words to a line. */
const laid = (text: string, each: number): Laid => {
  const units = unitsOf(text)
  return { units, line: units.map((_, i) => Math.floor(i / each) + 1), roomy: units.map((_, i) => i % each < each - 1) }
}
const words = (n: number, first = 'w') => Array.from({ length: n }, (_, i) => `${first}${i}`).join(' ')

it('leaves an answer that fits, or is one line over, as it is', () => {
  expect(cuts([laid(words(12), 4), laid(words(16), 4)], 3)).toEqual([null, null])
})

it('cuts a longer one after a whole word, with room left for the dots', () => {
  const [count] = cuts([laid(words(20), 4)], 3)
  expect(count).toBe(11)
  expect(cutTo(words(20), count!)).toBe('w0 w1 w2 w3 w4 w5 w6 w7 w8 w9 w10...')
})

it('never cuts through a formula or a piece of code, and drops a comma before the dots', () => {
  expect(unitsOf('Take $x + 3$, then `print(a, b)` twice')).toEqual(['Take ', '$x + 3$, ', 'then ', '`print(a, b)` ', 'twice'])
  expect(cutTo('Take $x + 3$, then stop', 2)).toBe('Take $x + 3$...')
})

it('cuts code between two lines and keeps the step in of each', () => {
  const code = codeLines('`for i in x:\n  print(i)\nprint(2)`')
  expect(unitsOf(code)).toEqual(['`for i in x:`\n', '`  print(i)`\n', '`print(2)`'])
  expect(codeLines('`a`\n  `b`')).toBe('`a`\n  `b`')
  expect(cutTo(code, 2)).toBe('`for i in x:`\n`  print(i)`...')
})

it('shows two answers that begin alike as far as they differ', () => {
  const start = words(14)
  const [a, b] = cuts([laid(`${start} up ${words(8, 'z')}`, 4), laid(`${start} down ${words(8, 'z')}`, 4)], 3)
  expect([a, b]).toEqual([15, 15])
})

it('cuts every answer at one height once any of them is cut', () => {
  const [long, near, short] = cuts([laid(words(40), 4), laid(words(16, 'n'), 4), laid(words(12, 's'), 4)], 3)
  expect([long, near, short]).toEqual([11, 11, null])
})

it('reads the lines again where the button takes some width, and only then', () => {
  expect(cutBeside([laid(words(12), 4)], [laid(words(12), 2)], 2)).toEqual([null])
  expect(cutBeside([laid(words(20), 4)], [laid(words(20), 3)], 2)).toEqual([5])
})
