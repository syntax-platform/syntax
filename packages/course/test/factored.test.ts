import { expect, it } from 'vitest'
import { readTyped } from '../src/parts/keypad/entry.js'
import { formTrouble, readEntry } from '../src/parts/keypad/judge.js'
import { tidyPages } from '../src/plan.js'
import { workPage } from '../src/work/index.js'

const trouble = (typed: string) => {
  const { node } = readEntry(readTyped(typed)) as { node: Parameters<typeof formTrouble>[1] }
  return formTrouble('factored', node)
}

it('takes an answer written as things multiplied, whichever way round', () => {
  for (const right of ['(x+2)(x+3)', '(3+x)(x+2)', '(x+5)^2', '2x(x-4)', '-(x-1)(x+6)', '3(x^2+1)', '(2x+1)(x+3)', '(x+1)(x^2-2)', 'x^2+7', '5(a+b)', 'x(x+1)/2'])
    expect(trouble(right), right).toBeNull()
})

it('does not take the question typed back, or a bracket that can still be split', () => {
  for (const back of ['x^2+5x+6', '(x^2+5x+6)', 'x^2-9', 'x^2-4x', '2x+6', 'x(x+5)+6']) expect(trouble(back), back).toMatch(/things multiplied/)
  for (const half of ['2(x^2+5x+6)', '(2x+4)(x+3)', 'x(x^2-9)', '3(x^2+2x)']) expect(trouble(half), half).toMatch(/one bracket can still/)
})

const question = (sameAs: string, form = 'factored') => ({ prompt: 'Factor $x^2 + 5x + 6$.', sameAs, form, mistakes: [{ entry: '(x+1)(x+6)', say: 'Multiply it out: what is in front of x?' }] })

it('has its author write the finished answer, and says so', () => {
  expect(workPage('keypad', question('(x+2)(x+3)')).ok).toBe(true)
  const refused = workPage('keypad', question('x^2+5x+6'))
  expect(JSON.stringify(refused)).toContain('the finished answer, such as')
})

it('knows the other names a small AI gives a form', () => {
  const [page] = tidyPages([{ id: 'a', kind: 'keypad', input: question('(x+2)(x+3)', 'factorised') }]) as { input: { form: string } }[]
  expect(page!.input.form).toBe('factored')
})
