import { expect, it } from 'vitest'
import { reasonsBeside, withReasons } from '../src/work/reasons.js'
import type { PageDoc } from '../src/doc.js'

const reasons = (body: string) => withReasons(body).split('\n').map(line => /^\$[^$]+\$ \((.*)\)$/.exec(line)?.[1]).filter(Boolean)

it('says the move beside each line of a worked example, where it can prove it', () => {
  expect(reasons('$y = 2x - 1$\n$3x + 2y = 12$\n\nPut it in:\n\n$3x + 2(\\mark{2x - 1}) = 12$\n\nThen solve:\n\n$3x + 4x - 2 = 12$\n$7x - 2 = 12$\n$7x = 14$\n$x = 2$')).toEqual([
    'put $2x - 1$ in for $y$', 'multiply out the brackets', 'collect like terms', 'add $2$ to both sides', 'divide both sides by $7$',
  ])
  expect(reasons('$y = 2x + 1$\n$y = x + 4$\n\n$\\mark{2x + 1 = x + 4}$\n$x + 1 = 4$\n$x = 3$')).toEqual(['put $2x + 1$ in for $y$', 'take $x$ from both sides', 'take $1$ from both sides'])
  expect(reasons('$2x + 3y = 12$\n$x + y = 5$\n\n$2x + 2y = 10$\n$y = 2$')).toEqual(['multiply both sides by $2$', 'take $2x + 2y = 10$ from $2x + 3y = 12$'])
  expect(reasons('$x + 2y = 10$\n$3x - 2y = 6$\n\n$4x = 16$\n$x = 4$\n$3(4) - 2y = 6$\n$12 - 2y = 6$')).toEqual(['add the two equations', 'divide both sides by $4$', 'put $4$ in for $x$', 'work out $3(4)$'])
})

it('leaves a page as it is where most lines cannot be proved, a check proves nothing, and a reason already there stays', () => {
  const unproved = '$2x + 3 = 11$\n$x = 9$\n$x + 1 = 3$'
  expect(withReasons(unproved)).toBe(unproved)
  expect(withReasons('$x + 1 = 4$\n$x = 3$\n$3 + 1 = 4$')).toBe('$x + 1 = 4$\n$x = 3$\n$3 + 1 = 4$')
  const given = '$x - 2 = 0$ (a square is smallest when it is zero)\n$x = 2$ (add 2 to both sides)'
  expect(withReasons(given)).toBe(given)
  const question = { id: 'q', kind: 'keypad', input: { prompt: '$x + 1 = 4$\n$x = 3$' } } as unknown as PageDoc
  expect(reasonsBeside(question)).toBe(question)
})
