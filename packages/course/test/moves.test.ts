import { expect, it } from 'vitest'
import type { LessonDoc, PageDoc } from '../src/doc.js'
import { movesNotShown, withoutFalseReplies, withWorked } from '../src/plan.js'
import { movesOn } from '../src/work/moves.js'
import { workedExample, type Method } from '../src/work/worked.js'

const text = (id: string, body: string) => ({ id, kind: 'text', input: { body } }) as PageDoc
const solution = (id: string, given: string[], lines: string[]) => ({ id, kind: 'solution', input: { prompt: 'Find where the lines cross.', given, solution: lines, find: ['x', 'y'], why: 'It works in both.' } }) as PageDoc
const moves = (page: PageDoc) => movesOn(page).asks.map(({ move }) => move)
const plan = { subject: 'maths', level: 'high-school' } as const

const shownAlone = text('shown', 'The first equation says what $y$ is.\n\n$y = 2x + 1$\n$x + y = 7$\n\n$x + (2x + 1) = 7$ (put $2x + 1$ in for $y$)\n$3x + 1 = 7$\n$x = 2$')
const freed = solution('freed', ['x + 2y = 8', '3x - y = 10'], ['x = 8 - 2y', '3(8 - 2y) - y = 10', '24 - 7y = 10', 'y = 2', 'x = 4'])

it('reads the moves a question asks for from its lines, and the ones an explanation shows from its own', () => {
  expect(new Set(movesOn(shownAlone).shows.map(({ move }) => move))).toEqual(new Set(['put-in']))
  expect(moves(freed)).toContain('letter-alone')
  expect(moves(freed)).toContain('put-in')
  expect(moves(solution('taken', ['3x + y = 11', 'x + y = 5'], ['2x = 6', 'x = 3', '3 + y = 5', 'y = 2']))).toEqual(['subtract-equations'])
  // A number taken from both sides is a move from the grades before, though "x = 5" take "x - y = 3" gives the same line.
  expect(moves(solution('added', ['x + y = 7', 'x - y = 3'], ['2x = 10', 'x = 5', '5 + y = 7', 'y = 2']))).toEqual(['add-equations'])
  // What the prompt does is done for them; what the answer holds is asked.
  const scaled = { id: 'k', kind: 'keypad', input: { prompt: 'Solve $2x + y = 7$ and $3x - 2y = 0$. What is $x$?', whyRight: '$4x + 2y = 14$ plus $3x - 2y = 0$ gives $7x = 14$.' } } as PageDoc
  expect(moves(scaled)).toEqual(['scale-equation', 'add-equations'])
  expect(moves({ ...scaled, input: { ...scaled.input as object, prompt: 'Multiplying $2x + y = 7$ by two gives $4x + 2y = 14$, with $3x - 2y = 0$. What is $x$?' } } as PageDoc)).toEqual(['add-equations'])
  // "$a$ and $b$" on one line of an example is two lines, and a letter marked and then what is put in for it is a move shown.
  expect(movesOn(text('two', '$y = 3x$ and $x + y = 8$\n\n$x + 3x = 8$')).shows.map(({ move }) => move)).toEqual(['put-in'])
  expect(movesOn(text('marked', '$\\mark{y} = x + 4$\n$\\mark{2x + 1} = x + 4$')).shows.map(({ move }) => move)).toEqual(['put-in'])
})

it('names the first question that asks for a move no worked example before it showed, in this lesson or one before', () => {
  const lesson: LessonDoc = { id: 'one', name: 'One', pages: [shownAlone, solution('put', ['y = x + 3', '2x + y = 12'], ['2x + (x + 3) = 12', '3x = 9', 'x = 3']), freed] }
  expect(movesNotShown(plan, { lessons: [] }, lesson).map(({ n, move }) => [n, move])).toEqual([[2, 'letter-alone']])
  expect(movesNotShown(plan, { lessons: [{ ...lesson, id: 'before', pages: [text('free', '$x + y = 5$\n$x = 5 - y$')] }] }, lesson)).toEqual([])
  // Later than school, these moves are known.
  expect(movesNotShown({ ...plan, level: 'university' }, { lessons: [] }, lesson)).toEqual([])
})

it('writes the missing worked example itself, on numbers none of the lesson uses, with a proved reason on every line', () => {
  const lesson: LessonDoc = { id: 'one', name: 'One', pages: [shownAlone, freed] }
  const made = withWorked(plan, { lessons: [] }, lesson)!
  expect(made.pages.map(page => page.id)).toEqual(['shown', 'freed-worked', 'freed'])
  const body = String((made.pages[1]!.input as { body: string }).body)
  expect((made.pages[1]!.input as { title: string }).title).toBe('Getting a Letter Alone First')
  expect(body).toMatch(/\$x = \d+ - \d?y\$ \(take \$\d?y\$ from both sides of \$x \+ \d?y = \d+\$\)/)
  expect(body).not.toContain('x + 2y = 8')
  expect(made.notes).toEqual(['Page 2: Syntax added a worked example, because page 3 has them get a letter alone in an equation that has two letters and no example before it did. It is another pair of equations solved the same way, with the reason beside each line. Say it in your own words if you like, with "at".'])
  expect(movesNotShown(plan, { lessons: [] }, { ...lesson, pages: made.pages })).toEqual([])
  expect(withWorked(plan, { lessons: [] }, { ...lesson, pages: [shownAlone] })).toBeNull()
})

it('proves every line of every worked example it can write', () => {
  for (const method of ['put-in', 'letter-alone', 'add-equations', 'subtract-equations', 'scale-add', 'scale-subtract'] satisfies Method[]) {
    const made = workedExample(method, ['x', 'y'], [])!
    const worked = made.body.split('\n\n')[2]!.split('\n')
    expect(worked.every(line => /^\$[^$]+\$ \(.+\)$/.test(line)), `${method}:\n${made.body}`).toBe(true)
  }
  // Other letters are kept, and the letter found first is the one named first.
  expect(workedExample('add-equations', ['a', 'b'], [])!.body).toMatch(/\$a = \d+\$ \(divide both sides/)
})

it('takes out a reply to a typed answer that names what they cannot have done, and keeps the others', () => {
  const page = { id: 'k', kind: 'keypad', input: { prompt: 'What is $x$?', sameAs: '2', whyRight: '$7x = 14$, so $x = 2$.', mistakes: [
    { entry: '14', say: 'That stops before dividing both sides by $7$.' },
    { entry: '7', say: 'That adds $4x + 3x = 7x$ and stops before dividing both sides by $7$.' },
    { entry: '9', say: 'That would mean $x = 9$, which is too big.' },
  ] } } as PageDoc
  const { pages, notes } = withoutFalseReplies([page])
  expect((pages[0]!.input as { mistakes: { entry: string }[] }).mistakes.map(({ entry }) => entry)).toEqual(['14'])
  expect(notes).toEqual([
    'Page 1: Syntax took out the reply to 7, because stopping before dividing by 7 gives 14, not 7.',
    'Page 1: Syntax took out the reply to 9, because it says what the answer would mean and not what they did to get it.',
  ])
})

it('takes out a reply that says two numbers were added, where adding them gives another answer', () => {
  const page = { id: 'q', kind: 'keypad', input: { form: 'number', sameAs: '5', prompt: 'What is $y$?', whyRight: '$2(3) - 1 = 6 - 1 = 5$.', mistakes: [
    { entry: '2', say: '$2x$ means multiplying $2$ by $3$, not adding $2$ and $3$.' },
    { entry: '4', say: '$2x$ means multiplying $2$ by $3$, not adding $2$ and $3$.' },
    { entry: '7', say: '$2(3)$ is $6$, and the equation subtracts $1$ instead of adding it.' },
  ] } } as unknown as PageDoc
  const { pages, notes } = withoutFalseReplies([page])
  expect((pages[0]!.input as { mistakes: { entry: string }[] }).mistakes.map(({ entry }) => entry)).toEqual(['4', '7'])
  expect(notes).toEqual(['Page 1: Syntax took out the reply to 2, because adding 2 and 3 gives 4, not 2.'])
})
