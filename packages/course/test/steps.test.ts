import { describe, expect, it } from 'vitest'
import { equationsInWords, stepOf } from '../src/parts/core/steps.js'
import { mathsInWords } from '../src/parts/core/say-maths.js'

describe('a worked sum', () => {
  it('is cut at the sign that compares its two sides', () => {
    expect(stepOf('$p + 3c = 10$')).toEqual({ left: 'p + 3c', right: '= 10' })
    expect(stepOf('  $\\mark{(c + 2)} + 3c = 10$ (put $c + 2$ in place of $p$)')).toEqual({ left: '\\mark{(c + 2)} + 3c', right: '= 10', note: 'put $c + 2$ in place of $p$' })
    expect(stepOf('$\\frac{a = b}{2} \\leq \\left(x = 1\\right)$')).toEqual({ left: '\\frac{a = b}{2}', right: '\\leq \\left(x = 1\\right)' })
    expect(stepOf('$4c - 2$')).toEqual({ left: '', right: '4c - 2' })
  })

  it('is not a sentence with maths in it', () => {
    for (const line of ['So $x = 3$.', '$x = 3$ is the answer', '$x$ and $y$', '', 'Nothing here']) expect(stepOf(line)).toBeNull()
  })

  it('counts only the equations inside sentences', () => {
    expect(equationsInWords('Put $p = c + 2$ into $p + 3c = 10$ and $c$ is left.\n\n$4c = 8$\n$c = 2$')).toEqual([['p = c + 2', 'p + 3c = 10'], []])
  })

  it('is read out without the mark', () => {
    expect(mathsInWords('\\mark{p} + 3c = 10')).toBe('p plus 3c equals 10')
  })
})
