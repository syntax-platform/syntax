import { describe, expect, it } from 'vitest'
import { equationsInWords, mathsSaid, movesOf, stepOf } from '../src/parts/core/steps.js'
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

describe('a worked example', () => {
  const body = 'Both are $y$.\n\n$2x + 1 = x + 4$\n$x + 1 = 4$ (take $x$ from both sides)\n$x = 3$ (take 1 from both sides)\n\nThey cross at 3.'

  it('comes a line at a time, each with the words before it, and the last with what follows', () => {
    expect(movesOf(body)).toEqual(['Both are $y$.\n\n$2x + 1 = x + 4$', '$x + 1 = 4$ (take $x$ from both sides)', '$x = 3$ (take 1 from both sides)\n\nThey cross at 3.'])
    expect(movesOf(body)!.join('\n')).toBe(body)
  })

  it('is only one where the lines say why, and never in a program', () => {
    expect(movesOf('$2x = 4$\n$x = 2$')).toBeNull()
    expect(movesOf('```\n$a = 1$ (one)\n$b = 2$ (two)\n```')).toBeNull()
  })

  it('takes a reason in plain words, and puts it in brackets', () => {
    expect(mathsSaid('$2x + 1 = x + 4$\n$x + 1 = 4$ Take $x$ from both sides.\n$x = 3$: take 1 from both sides')).toBe('$2x + 1 = x + 4$\n$x + 1 = 4$ (Take $x$ from both sides)\n$x = 3$ (take 1 from both sides)')
  })

  it('leaves a sentence that begins with maths as it is', () => {
    for (const text of ['$x = 3$ is the hours.\n$y = 7$ is the price.', '$x = 3$: that is where they cross.', '$x$ The letter.\n$y$ The other.']) expect(mathsSaid(text)).toBe(text)
  })
})
