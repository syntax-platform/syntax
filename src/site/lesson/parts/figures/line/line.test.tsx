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

describe('Answers that are numbers of the line', () => {
  const on = (more: object, says: (number | string)[], asked: number[] = []) => answersOn({ ...line, ...more }, says, says.map(one => String(one).replace('-', '−')), asked)
  it('have a cell each on the stretch that shows them', () => {
    expect(on({}, [-5, -1, -4, 3], [-2])).toEqual({ low: -5, high: 3, step: 1, places: [-5, -1, -4, 3] })
    expect(on({ low: 0, high: 6 }, [2, 4])).toMatchObject({ low: 0, high: 6 })
    expect(on({ low: 0, high: 40 }, [20, 23], [21])).toMatchObject({ low: 18, high: 26 })
  })
  it('stay under the line where a strip would be squeezed, or where one is no whole number', () => {
    expect(on({}, [-5, 9])).toBeNull()
    expect(on({ low: 0, high: 40 }, [1, 2, 40])).toBeNull()
    expect(on({ low: 0, high: 2, step: 0.5 }, [0.5, 1])).toBeNull()
    expect(on({ low: 1000, high: 1009 }, [1001, 1008])).toBeNull()
    expect(on({ marks: [{ at: 3, name: 'Noon' }] }, [1, 3])).toBeNull()
    expect(on({}, [1, 3], [1.5])).toBeNull()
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
