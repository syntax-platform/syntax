import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { PageDoc } from '@syntax-platform/course'
import { renderPage } from '../../../course/pages'
import type { PageContext } from '../../../course/pageTypes'

const words: PageDoc = { id: 'told', kind: 'text', input: { body: 'It adds the same each hour.' } }
const choices = [{ id: 'a', label: '4 hours' }, { id: 'b', label: '5 hours' }]
const one: PageDoc = { id: 'one', kind: 'choose-one', input: { prompt: 'A plumber asks 20 an hour. How long is a bill of 80?', choices, answer: 'a' } }

const context = (earlier?: PageDoc[]): PageContext => ({ answer: { value: undefined, evaluation: 'unsubmitted' }, tried: [], setAnswer: () => {}, act: () => {}, showAnswer: () => {}, earlier })

function told(earlier: PageDoc[] | undefined, page = words) {
  render(<>{renderPage(page, context(earlier))}</>)
  return screen.queryByTestId('recap')
}

describe('a page of words after a question', () => {
  afterEach(cleanup)

  it('keeps what was asked, without its story, and only the right answer', () => {
    const recap = told([one])!
    expect(recap.textContent).toMatch(/How long is a bill of\s80\?/)
    expect(recap.textContent).not.toContain('A plumber')
    expect(recap.textContent).toMatch(/4\shours/)
    expect(recap.textContent).not.toMatch(/5\shours/)
    expect(recap.compareDocumentPosition(screen.getByText(/It adds the same/)) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('keeps an order in its order, and pairs together', () => {
    const items = [{ id: 'x', label: 'Ice' }, { id: 'y', label: 'Water' }, { id: 'z', label: 'Steam' }]
    expect(within(told([{ id: 'o', kind: 'put-in-order', input: { prompt: 'Coldest first?', items } }])!).getAllByRole('listitem').map(item => item.textContent)).toEqual(['Ice', 'Water', 'Steam'])
    cleanup()
    const pairs = [{ id: 'x', left: 'Ice', right: 'Solid' }, { id: 'y', left: 'Steam', right: 'Gas' }]
    expect(within(told([{ id: 'm', kind: 'match-pairs', input: { prompt: 'Which is which?', pairs } }])!).getAllByRole('listitem').map(item => item.textContent)).toEqual(['IceSolid', 'SteamGas'])
  })

  it('leaves out the lines of a program, which are nothing without their indents', () => {
    const items = ['guess = 0', 'while guess != 7:', '    guess = int(input())', 'print("Correct!")'].map(line => ({ id: line, label: `\`${line}\`` }))
    expect(told([{ id: 'o', kind: 'put-in-order', input: { prompt: 'In which order?', items } }])).toBeNull()
  })

  it('leaves out an answer that would push the words off a phone', () => {
    const items = ['x', 'y', 'z'].map(id => ({ id, label: `${id} ${'a long step of the work '.repeat(6)}` }))
    expect(told([{ id: 'o', kind: 'put-in-order', input: { prompt: 'First?', items } }])).toBeNull()
  })

  it('shows the picture the question was about', () => {
    const figure = { figure: { type: 'bars', title: 'Days', bars: [{ label: 'Mon', value: 3 }, { label: 'Tue', value: 5 }] } }
    told([{ ...one, before: [figure] } as unknown as PageDoc])
    expect(screen.getByTestId('page-text').textContent).toContain('Tue')
  })

  it('keeps the question of a graph that was the answer', () => {
    const recap = told([{ id: 'g', kind: 'choose-one', input: { prompt: 'It starts at 2. Which graph is it?', answer: 'a', axes: { x: { min: -5, max: 5 }, y: { min: -5, max: 5 } }, choices: [{ id: 'a', label: 'Up', graph: 'x + 2' }, { id: 'b', label: 'Down', graph: '2 - x' }] } }])!
    expect(recap.textContent).toMatch(/^Which graph is it\?$/)
  })

  it('looks back at the last page only, and at nothing where there is no question', () => {
    expect(told([one, words])).toBeNull()
    cleanup()
    expect(told([])).toBeNull()
    cleanup()
    expect(told(undefined)).toBeNull()
  })

  it('leaves a page that brings its own picture alone', () => {
    const figure = { figure: { type: 'bars', title: 'Days', bars: [{ label: 'Mon', value: 3 }, { label: 'Tue', value: 5 }] } }
    expect(told([one], { ...words, before: [figure] } as unknown as PageDoc)).toBeNull()
  })
})
