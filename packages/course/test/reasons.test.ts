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

it('names a move by what really changed', () => {
  expect(reasons('$y = 2x - 1$\n$4x - y = 5$\n\n$4x - (2x - 1) = 5$\n$4x - 2x + 1 = 5$\n$2x + 1 = 5$\n$2x = 4$')).toEqual([
    'put $2x - 1$ in for $y$', 'take the brackets away: the minus turns each sign inside', 'collect like terms', 'take $1$ from both sides',
  ])
  expect(reasons('$y = x + 2$\n$2x - y = 1$\n\n$2x - (x + 2) = 1$\n$x - 2 = 1$\n$x = 3$')).toEqual([
    'put $x + 2$ in for $y$', 'take the brackets away: the minus turns each sign inside, then collect like terms', 'add $2$ to both sides',
  ])
  // Written another way round is no move at all.
  expect(reasons('$x + 3 = 5$\n$3 + x = 5$\n$x = 2$\n$x + 1 = 3$')).toEqual(['take $3$ from both sides', 'add $1$ to both sides'])
})

it('gives no reason to a sum worked out beside the example, and none because of it', () => {
  expect(withReasons('$2x + y = 11$\n$2x - 3y = -1$\n\nSubtract:\n\n$2x - 2x = 0$\n$y - (-3y) = 4y$\n$11 - (-1) = 12$\n\n$4y = 12$\n$y = 3$')).toBe(
    '$2x + y = 11$\n$2x - 3y = -1$\n\nSubtract:\n\n$2x - 2x = 0$\n$y - (-3y) = 4y$\n$11 - (-1) = 12$\n\n$4y = 12$ (take $2x - 3y = -1$ from $2x + y = 11$)\n$y = 3$ (divide both sides by $4$)')
})

it('takes out a sentence above a line that says only the move beside it', () => {
  const body = 'Neither letter matches yet.\n\n$2x + y = 5$\n\n$3x - 2y = 11$\n\nMultiply the entire first line by $2$:\n\n$4x + 2y = 10$\n\nAdd the two lines straight down:\n\n$7x = 21$\n\nTo get $x$ alone, divide by $7$:\n\n$x = 3$'
  expect(withReasons(body)).toBe('Neither letter matches yet.\n\n$2x + y = 5$\n\n$3x - 2y = 11$\n\n$4x + 2y = 10$ (multiply both sides of $2x + y = 5$ by $2$)\n\n$7x = 21$ (add the two equations)\n\nTo get $x$ alone, divide by $7$:\n\n$x = 3$ (divide both sides by $7$)')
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

it('takes out a line above two worked lines that only says the two moves they say beside themselves', () => {
  const body = 'Then $x$ is found.\n\nAdd two to both sides, then divide by seven:\n\n$7x = 14$ (add $2$ to both sides)\n$x = 2$ (divide both sides by $7$)'
  expect(withReasons(body)).toBe('Then $x$ is found.\n\n$7x = 14$ (add $2$ to both sides)\n$x = 2$ (divide both sides by $7$)')
  // One that says why, or a move the lines do not, stays.
  const why = 'Add two to both sides, so that only $7x$ is left:\n\n$7x = 14$ (add $2$ to both sides)\n$x = 2$ (divide both sides by $7$)'
  expect(withReasons(why)).toBe(why)
  const more = 'Add two, then divide by seven, then check it:\n\n$7x = 14$ (add $2$ to both sides)\n$x = 2$ (divide both sides by $7$)'
  expect(withReasons(more)).toBe(more)
})
