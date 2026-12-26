import { shapeOf } from '@syntax-platform/course/parts/build-from-tiles/declaration'
import { describe, expect, it } from 'vitest'
import { wrapGroups } from './line-breaks'

const groups = (line: string) => wrapGroups(shapeOf(line).fixed)

describe('a line of tiles', () => {
  it('draws two gaps over each other as one fraction, with what stands round it', () => {
    expect(groups('\\sin A = \\frac{?}{?} + 1')).toEqual([
      [{ kind: 'maths', latex: '\\sin A{}' }],
      [{ kind: 'maths', latex: '{}={}' }, { kind: 'fraction', over: 0, under: 1 }],
      [{ kind: 'maths', latex: '{}+ 1' }],
    ])
  })
  it('keeps every other gap in the open line', () => {
    expect(groups('? \\times ? = ?').flat().filter(item => item.kind === 'space')).toHaveLength(3)
    expect(groups('? \\times ? = ?').map(group => group.length)).toEqual([3, 2])
  })
})
