import { describe, expect, it } from 'vitest'
import { solutionType, type SolutionInput } from '@syntax-platform/course/parts'
import { keysOf } from './keys'

const asked = (more: Partial<SolutionInput>): SolutionInput => ({ ...solutionType.example, ...more })

describe('the keys of one question', () => {
  it('have its letters, and nothing of angles where there are none', () => {
    const { letters, own, signs } = keysOf(asked({}))
    expect(letters).toEqual(['x', 'y'])
    expect(own).toEqual([])
    expect(signs.flat()).not.toContain('sin')
  })
  it('have sine and degrees for a question about an angle', () => {
    const { letters, own } = keysOf(asked({ prompt: 'How high is it?', given: undefined, find: ['h'], solution: ['sin(72°) = h/5', 'h = 5 sin(72°) = 4.8'] }))
    expect(letters[0]).toBe('h')
    expect(own).toEqual(['sin', 'cos', 'tan', '°'])
  })
  it('give a third letter a place over the numbers', () => {
    const { letters, own } = keysOf(asked({ prompt: 'Find r.', given: ['a = 2', 'b = 3', 'r = a + b'], find: ['r'], solution: ['r = 2 + 3', 'r = 5'] }))
    expect([...letters, ...own].sort()).toEqual(['a', 'b', 'r'])
  })
})
