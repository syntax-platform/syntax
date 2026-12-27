import { describe, expect, it } from 'vitest'
import { filledMoves, goalOf, holesOf, moveShapeInput, moveShapeType, moveTiles, stopsOfShape, type MoveShapeInput } from '../src/lesson-types/move-shape.js'

const q = moveShapeType.question!
const page = (moves: unknown[], more = {}) => moveShapeInput.parse({ prompt: 'Bring it home.', x: { min: -6, max: 6 }, y: { min: -6, max: 6 }, shape: [[1, 1], [1, 3], [4, 1]], moves, ...more }) as MoveShapeInput
const note = (input: MoveShapeInput, answer: string[]) => { const verdict = q.judge(input, answer)!; return verdict.outcome === 'wrong' ? verdict.note : verdict.outcome }

describe('moving a shape', () => {
  it('does each move as it is said', () => {
    expect(goalOf(page([{ slide: [-3, 2] }]))).toEqual([[-2, 3], [-2, 5], [1, 3]])
    expect(goalOf(page([{ turn: 90 }]))).toEqual([[-1, 1], [-3, 1], [-1, 4]])
    expect(goalOf(page([{ mirror: ['x', 0] }]))).toEqual([[-1, 1], [-1, 3], [-4, 1]])
    expect(goalOf(page([{ stretch: 1.5 }]))).toEqual([[1.5, 1.5], [1.5, 4.5], [6, 1.5]])
  })

  it('offers the right one in every hole, each once', () => {
    for (const input of [page([{ slide: [2, 2] }]), page([{ mirror: ['y', 0] }]), page([{ turn: 270 }, { slide: [-1, 0] }]), page([{ stretch: 1.5 }])]) {
      const right = q.reveal!(input, [])
      const ids = moveTiles(input).map(({ id }) => id)
      expect(ids).toEqual(expect.arrayContaining(right as string[]))
      expect(new Set(ids).size).toBe(ids.length)
      expect(holesOf(input).every(({ tiles }) => tiles.length > 1)).toBe(true)
      expect(note(input, right as string[])).toBe('right')
    }
  })

  it('offers nothing that would carry the shape off the paper', () => {
    const input = page([{ slide: [-3, 2] }])
    for (const [i, { tiles }] of holesOf(input).entries()) for (const tile of tiles) {
      const answer = (q.reveal!(input, []) as string[]).map((id, at) => (at === i ? `${at + 1}:${tile}` : id))
      const end = stopsOfShape(input.shape, filledMoves(input, answer)!).at(-1)!
      expect(end.every(corner => corner.every(value => Math.abs(value) <= 6))).toBe(true)
    }
  })

  it('counts another way that ends in the same place', () => {
    const twice = page([{ mirror: ['x', 0] }, { mirror: ['y', 0] }])
    expect(note(twice, ['1:y', '2:0', '3:x', '4:0'])).toBe('right')
  })

  it('says where it came to, and not what to change', () => {
    expect(note(page([{ slide: [-3, 2] }]), ['1:-2', '2:2'])).toBe('The shape came 1 too far right.')
    expect(note(page([{ turn: 180 }]), ['1:90'])).toBe('Follow the corner at (1, 1). Yours went to (−1, 1), and it belongs at (−1, −1).')
  })

  it('leaves a given move alone', () => {
    const input = page([{ mirror: ['x', 0], given: true }, { mirror: ['y', 0] }])
    expect(holesOf(input).map(({ move }) => move)).toEqual([1, 1])
    expect(stopsOfShape(input.shape, filledMoves(input, ['1:y', '2:0'])!)).toHaveLength(3)
  })

  it.each([
    ['a shape that leaves the graph', { moves: [{ slide: [5, 0] }] }, 'off the graph'],
    ['moves that change nothing', { moves: [{ turn: 180 }, { turn: 180 }] }, 'back to where it began'],
    ['nothing to fill', { moves: [{ turn: 180, given: true }] }, 'nothing to fill in'],
  ])('refuses %s', (_, more, said) => {
    const read = moveShapeInput.safeParse({ ...moveShapeType.example, ...more })
    expect(read.error?.issues.map(issue => issue.message).join(' ')).toContain(said)
  })
})
