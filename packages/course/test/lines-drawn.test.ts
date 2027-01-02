import { expect, it } from 'vitest'
import type { PageDoc } from '../src/doc.js'
import { linesNotDrawn, linesPutRight } from '../src/figures/lines-drawn.js'

const drawn = (body: string, ...formulas: string[]) => ({
  id: 't', kind: 'text', input: { body },
  before: [{ plot: { x: { min: -3, max: 4 }, y: { min: -5, max: 6 }, curves: formulas.map((formula, n) => ({ name: `c${n}`, formula })) } }],
}) as PageDoc
const curves = (page: PageDoc) => page.before!.flatMap(part => ('plot' in part ? part.plot.curves!.map(curve => curve.formula) : []))

it('names a graph that draws none of the lines its page names, with the formulas it should draw', () => {
  const parallel = drawn('$2x - y = 1$\n\n$2x - y = 4$\n\nSubtract one from the other: $0 = -3$.', '2*x + 1', '2*x - 2')
  expect(linesNotDrawn(parallel)).toBe('The page names $2x - y = 1$ and $2x - y = 4$, and its graph draws "2*x + 1" and "2*x - 2", which is none of them. As formulas of x, the page\'s lines are "2x - 1" and "2x - 4".')
  expect(linesNotDrawn(drawn('$2x - y = 1$ and $y = 2x - 4$', '2x - 1', '2x - 4'))).toBeNull()
  // A curve that is no straight line, and a page that names no line, are not its business.
  expect(linesNotDrawn(drawn('$y = x^2$ opens upward.', 'x^2 + 1'))).toBeNull()
  expect(linesNotDrawn(drawn('Put $x = 2$ in: $y = 3(2) - 1 = 5$.', 'x + 7'))).toBeNull()
})

it('draws the one missing line itself, where only one pairing can be meant', () => {
  const one = linesPutRight(drawn('$x + y = 5$\n\n$y = 2x - 1$', '5 - x', '2x + 1'))
  expect(curves(one)).toEqual(['5 - x', '2x - 1'])
  const two = drawn('$2x - y = 1$\n\n$2x - y = 4$', '2*x + 1', '2*x - 2')
  expect(linesPutRight(two)).toBe(two)
  const right = drawn('$y = \\frac{1}{2}x + 3$', '0.5x + 3')
  expect(linesPutRight(right)).toBe(right)
})
