import { describe, expect, it } from 'vitest'
import { graphOfWords } from './saidGraph'

const marks = (text: string) => graphOfWords(text)?.points.map(({ x, y }) => [x, y])

describe('the graph of an explanation', () => {
  it('draws the curve the words name, with the places they name marked', () => {
    const text = 'The zeros are where the curve crosses the x-axis.\n\n$y = (x + 1)(x - 5)$\n\n$x + 1 = 0 \\quad \\text{so} \\quad x = -1$\n\n$x - 5 = 0 \\quad \\text{so} \\quad x = 5$'
    const graph = graphOfWords(text)!
    expect(marks(text)).toEqual([[-1, 0], [5, 0]])
    expect(graph.x.min).toBeLessThan(-1)
    expect(graph.x.max).toBeGreaterThan(5)
    expect(graph.y.min).toBeLessThan(-9)
    expect(graph.y.max).toBeGreaterThan(0)
  })

  it('marks a vertex the words name, and not a place the curve never goes', () => {
    expect(marks('Here $y = (x - 2)^2 + 1$ has its vertex at $(2, 1)$, and not at $(-2, 1)$.')).toEqual([[2, 1]])
    expect(marks('$y = 2x + 1$ meets the y-axis at $(0, 1)$.')).toEqual([[0, 1]])
  })

  it('draws nothing where there is no one curve to draw', () => {
    for (const text of ['Half of 8 is 4.', '$y = a(x - h)^2 + k$', '$y = x^2$ and $y = 2x^2$', '$y = 4$', '$y = \\frac{1}{x}$', '$x + 2 = 5$']) expect(graphOfWords(text)).toBeNull()
  })

  it('draws nothing for the equations of a table of steps, and still draws what the words round it name', () => {
    const steps = '| Write | Then |\n| --- | --- |\n| $2y = -4x + 8$ | Divide by 2 |\n| $y = -2x + 4$ | Now $y$ is alone |\n\nEvery part means all three.'
    expect(graphOfWords(steps)).toBeNull()
    expect(graphOfWords(`${steps} So $y = -2x + 4$ crosses at $(0, 4)$.`)?.points).toHaveLength(1)
  })
})
