import { expect, it } from 'vitest'
import { tidyPages } from '../src/plan.js'
import { solutionType, type SolutionInput } from '../src/lesson-types/solution.js'

const sent = (input: object) => (tidyPages([{ id: 'a', kind: 'solution', why: 'So it is.', ...input }]) as { input: SolutionInput }[])[0]!.input
const issues = (page: SolutionInput) => { const read = solutionType.input.safeParse(page); return read.success ? [] : read.error.issues.map(({ message }) => message) }

it('takes the maths out of the words round it, and what the letters are to the question', () => {
  const page = sent({
    prompt: 'A pen and a notebook cost 10 dollars together. The notebook costs 2 more.', find: ['$x$ and $y$'],
    given: ["$x$ is the pen's price.", "$y$ is the notebook's price.", '$x + y = 10$', '$y = x + 2$'],
    solution: ['Put $x + 2$ in place of $y$ in $x + y = 10$: $x + (x + 2) = 10$.', 'Take 2 from both sides: $2x = 8$.', '$x = 4$', 'So $y = 6$.', 'The pen costs 4 dollars.'],
    mistakes: [{ line: '$2x + 2 = 10$, so $2x = 12$', say: 'The 2 was added.' }, { line: '$x + y = 10$', say: 'This one is true.' }],
  })
  expect(page).toMatchObject({ find: ['x', 'y'], given: ['x + y = 10', 'y = x + 2'], solution: ['x + (x + 2) = 10', '2x = 8', 'x = 4', 'y = 6'], mistakes: [{ line: '2x = 12' }] })
  expect(page.prompt).toContain("$x$ is the pen's price.")
  expect(issues(page)).toEqual([])
})

it('puts two answers on one line, and keeps a number that is only rounded', () => {
  const roots = sent({ prompt: 'Solve $x^2 - 5x + 6 = 0$.', find: ['the two values of $x$'], solution: ['(x - 2)(x - 3) = 0', 'x = 2', 'x = 3'] })
  expect(roots.solution).toEqual(['(x - 2)(x - 3) = 0', 'x = 2 or x = 3'])
  expect(issues(roots)).toEqual([])
  expect(sent({ prompt: 'Find $h$.', find: ['h'], solution: ['h = 10 tan(40)', 'h = 8.39', 'h = 8.4'] }).solution).toHaveLength(3)
})

it('asks for what nobody said: what a letter is, and the places the question wants', () => {
  const wall = { prompt: 'How high does the ladder reach?', solution: ['3^2 + h^2 = 5^2', 'h = 4'] }
  expect(issues(sent({ ...wall, find: ['h'] }))).toEqual(['The question never says what h is.'])
  expect(sent({ ...wall, find: ['$h$, the height up the wall'] }).prompt).toBe('How high does the ladder reach? Let $h$ be the height up the wall.')
  expect(issues(sent({ prompt: 'Find $h$ to 1 decimal place.', find: ['h'], solution: ['h = 10 tan(40)', 'h = 8.39'] }))).toEqual(['The question asks for 1 decimal place, and h has 2.'])
})

it('keeps a wrong point and the line through it beside a graph, and not what is true of the figure', () => {
  const page = sent({
    prompt: 'A triangle has corners $A(-4, 1)$, $B(2, 5)$ and $C(4, -2)$. What is the equation of the median from $C$?', graph: ['ABC'], find: ['the equation'],
    solution: ['The middle of AB: $M = ((-4 + 2)/2, (1 + 5)/2) = (-1, 3)$', '$m = (-2 - 3)/(4 - (-1)) = -1$', '$b = 2$', 'The median is $y = -x + 2$.'],
    mistakes: [{ line: '$M = (3, 2)$', say: 'Halve both.' }, { line: '$y = -x + 6$', say: 'The start is wrong.' }, { line: '$M = (-1, 3)$', say: 'This one is true.' }],
  })
  expect(page).toMatchObject({ find: ['y'], solution: [expect.any(String), expect.any(String), 'b = 2', 'y = -x + 2'] })
  expect(page.mistakes!.map(({ line }) => line)).toEqual(['M = (3, 2)', 'y = -x + 6'])
  expect(issues(page)).toEqual([])
})
