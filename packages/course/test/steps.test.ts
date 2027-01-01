import { describe, expect, it } from 'vitest'
import { equationsInWords, mathsSaid, stepOf } from '../src/parts/core/steps.js'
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

describe('maths between two dollar signs', () => {
  it('becomes steps on lines of their own', () => {
    expect(mathsSaid('Put them together:\n\n$$x + 2 = 5$$\n\nSo x is 3.')).toBe('Put them together:\n\n$x + 2 = 5$\n\nSo x is 3.')
    expect(mathsSaid('$$\n\\begin{aligned}\nx + 2 &= 5 \\\\\nx &= 3\n\\end{aligned}\n$$')).toBe('$x + 2 = 5$\n$x = 3$')
    expect(mathsSaid('Now take 2 away: $$x = 3$$')).toBe('Now take 2 away: \n\n$x = 3$')
    expect(mathsSaid('\\[a = b\\]')).toBe('$a = b$')
  })

  it('stays in the sentence or the bullet it stands in', () => {
    expect(mathsSaid('Here $$x = 3$$ is the answer, and \\(y = 2\\) too.')).toBe('Here $x = 3$ is the answer, and $y = 2$ too.')
    expect(mathsSaid('- Take away 2: $$x = 3$$')).toBe('- Take away 2: $x = 3$')
  })

  it('loses its bullets when the list is nothing but sums', () => {
    expect(mathsSaid('So:\n\n- $p + 3c = 10$\n- $4c = 8$ (only $c$ is left)\n\nDone.')).toBe('So:\n\n$p + 3c = 10$\n$4c = 8$ (only $c$ is left)\n\nDone.')
    expect(mathsSaid('1. $2x = 4$\n2. $x = 2$')).toBe('$2x = 4$\n$x = 2$')
    for (const list of ['- $x$\n- $y$', '- $x = 2$\n- Check it.', '- $x = 2$']) expect(mathsSaid(list)).toBe(list)
  })

  it('leaves code and single signs alone', () => {
    for (const text of ['`echo $$`', '```sh\necho $$ and $$\n```', 'So $x = 3$.']) expect(mathsSaid(text)).toBe(text)
  })
})
