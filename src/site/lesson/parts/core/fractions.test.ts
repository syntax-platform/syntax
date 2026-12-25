import { expect, it } from 'vitest'
import { stacked } from './fractions'

it('draws a fraction as one number over the other among numbers and formulas', () => {
  expect(stacked(['1/2', '2', '50%', '$x^2$'])).toEqual(['$\\frac{1}{2}$', '2', '50%', '$x^2$'])
  expect(stacked(['-3/4', '1 1/2'])).toEqual(['$-\\frac{3}{4}$', '$1\\frac{1}{2}$'])
})

it('leaves a slash alone among words, and answers without one', () => {
  const names = ['24/7', 'Only at night']
  expect(stacked(names)).toBe(names)
  expect(stacked(['2', '4'])).toEqual(['2', '4'])
})
