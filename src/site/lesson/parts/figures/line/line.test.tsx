import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { comparedWith, partOf } from './about'
import { Line, type Block, type Marked } from './Line'
import { answersOn } from './stand'

const line = { type: 'number-line' as const, low: -6, high: 6, step: 1, marks: [] }

describe('What a question compares with', () => {
  it('is found in the words of the question', () => {
    expect(comparedWith('Which of these are more than −2?')).toEqual([-2])
    expect(comparedWith('Which are at least 3?')).toEqual([3])
    expect(comparedWith('Which lie between -3 and 4?')).toEqual([-3, 4])
  })
  it('is not a sum, nor a part of a fraction', () => {
    expect(comparedWith('Which are 3 more than −2?')).toEqual([])
    expect(comparedWith('Which are more than 1/2?')).toEqual([])
    expect(comparedWith('Which numbers are even?')).toEqual([])
  })
  it('says which part of the line is right, and only where the answers agree', () => {
    expect(partOf([-2], [-1, 3], [-5, -4])).toEqual({ from: -2, to: null })
    expect(partOf([-2], [-5, -4], [-1, 3])).toEqual({ from: null, to: -2 })
    expect(partOf([-3, 4], [0, 1], [-5, 6])).toEqual({ from: -3, to: 4 })
    expect(partOf([-2], [-1], [3])).toBeNull()
  })
})

describe('Answers that have their place on the line', () => {
  it('shows only the part of the line they need', () => {
    const on = answersOn(line, [-5, -1, -4, 3], ['−5', '−1', '−4', '3'], [-2])!
    expect([on.low, on.high]).toEqual([-5, 3])
  })
  it('stay under it where one has no place, or two cannot stand side by side on a small phone', () => {
    expect(answersOn(line, [-5, 9], ['−5', '9'], [])).toBeNull()
    expect(answersOn({ ...line, low: 0, high: 40 }, [1, 2, 40], ['1', '2', '40'], [])).toBeNull()
  })
})

describe('The line', () => {
  afterEach(cleanup)
  const words = (marks: Marked[], blocks: Block[] = []) => {
    const { container } = render(<Line low={0} high={10} step={1} marks={marks} blocks={blocks} />)
    return [...container.querySelectorAll('.sx-rail-line b, .sx-rail-line .sx-rail-number')].map(one => one.textContent)
  }
  it('has each number once', () => {
    const all = words([{ at: 4 }], [{ at: 7, says: '7' }])
    expect(all.filter(one => one === '7')).toHaveLength(1)
    expect(all.filter(one => one === '4')).toHaveLength(1)
  })
  it('writes the number of a piece that says a name', () => {
    expect(words([], [{ at: 7, says: 'Noon' }])).toEqual(expect.arrayContaining(['Noon', '7']))
  })
})
