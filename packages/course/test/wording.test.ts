import { describe, expect, it } from 'vitest'
import { quantityTwoWays, wordingProblems } from '../src/wording.js'
import type { PageDoc } from '../src/doc.js'

const page = (kind: string, input: Record<string, unknown>, before?: PageDoc['before']): PageDoc => ({ id: 'p', kind, input, ...(before ? { before } : {}) } as PageDoc)
const codes = (one: PageDoc) => wordingProblems(one).map(problem => problem.code)

describe('the countable corrections of the writing repertoire', () => {
  it('finds code written in plain letters, and leaves code in backticks or a box alone', () => {
    expect(codes(page('choose-one', { prompt: 'Which line prints 9?', answer: 'a', choices: [{ id: 'a', label: 'System.out.println(4 + 5);' }, { id: 'b', label: '`System.out.println("4 + 5");`' }] }))).toContain('code-in-words')
    expect(codes(page('choose-one', { prompt: 'Which line prints 9?', answer: 'a', why: '`4 + 5` is 9.', choices: [{ id: 'a', label: '`System.out.println(4 + 5);`' }, { id: 'b', label: '`System.out.println("4 + 5");`' }] }))).not.toContain('code-in-words')
    expect(codes(page('text', { body: '```java\nint seats = 4;\n```\nThis keeps 4 under the name `seats`.' }))).not.toContain('code-in-words')
  })

  it('finds a choice or a chapter named by its place', () => {
    expect(codes(page('choose-many', { prompt: 'Which run?', answers: ['a'], why: 'The first and third are whole statements.', choices: [{ id: 'a', label: 'x' }, { id: 'b', label: 'y' }, { id: 'c', label: 'z' }] }))).toContain('points-by-place')
    expect(codes(page('text', { body: 'In chapter 2 you printed numbers.' }))).toContain('points-by-place')
    expect(codes(page('choose-one', { prompt: 'Which?', answer: 'a', why: 'Position 1 is the second character, `e`.', choices: [{ id: 'a', label: 'e' }, { id: 'b', label: 'g' }] }))).not.toContain('points-by-place')
  })

  it('finds talk about the screen and a statement that runs into a sentence', () => {
    expect(codes(page('choose-one', { prompt: 'What appears on the screen?', answer: 'a', choices: [{ id: 'a', label: '`9`' }, { id: 'b', label: '`4 + 5`' }] }))).toContain('screen-talk')
    expect(codes(page('keypad', { prompt: 'The first line is changed to int tickets = 2; . What does it print?' }))).toContain('line-runs-on')
  })

  it('finds a reason with nothing from its page in it', () => {
    expect(codes(page('choose-one', { prompt: 'What does `7 / 2` print?', answer: 'a', why: 'Whole numbers divide to a whole number.', choices: [{ id: 'a', label: '`3`' }, { id: 'b', label: '`3.5`' }] }))).toContain('why-without-case')
    expect(codes(page('choose-one', { prompt: 'What does `7 / 2` print?', answer: 'a', why: '`7` and `2` are whole numbers, so Java gives `3`.', choices: [{ id: 'a', label: '`3`' }, { id: 'b', label: '`3.5`' }] }))).not.toContain('why-without-case')
  })

  it('finds a long page of explaining with no heading for its parts', () => {
    const long = Array.from({ length: 16 }, () => 'A sentence that explains the idea.').join(' ')
    expect(codes(page('text', { body: long }))).toContain('section-unheaded')
    expect(codes(page('text', { body: `## One Case\n\n${long}` }))).not.toContain('section-unheaded')
  })

  it('finds a quantity written two ways in one course', () => {
    const lesson = (body: string) => ({ id: 'l', name: 'L', pages: [page('text', { body })] })
    expect(quantityTwoWays({ lessons: [lesson('It costs $\\$40$.'), lesson('It costs 40 dollars.')] } as never)).toHaveLength(1)
    expect(quantityTwoWays({ lessons: [lesson('It costs $\\$40$.'), lesson('It costs $\\$55$.')] } as never)).toHaveLength(0)
  })
})
