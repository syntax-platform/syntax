import { describe, expect, it } from 'vitest'
import { sumIn, sumInWords } from '../src/index.js'
import '../src/work/tiles.js'
import { buildFromTiles, canComeTo, comesTo } from '../src/parts/build-from-tiles/declaration.js'

describe('a sum on the number line', () => {
  it.each([
    ['3 + 4 = 9', [3, 4], 7], ['{3} + {4} = 9', [3, 4], 7], ['9 = 2 + 7', [2, 7], 9], ['3 \\times 4 = 12', [4, 4, 4], 12], ['10 - 4 = 6', [10, -4], 6], ['-3 + 7 = 4', [-3, 7], 4], ['2 \\times 3 + 1 = 7', [3, 3, 1], 7],
  ])('%s', (said, sizes, end) => {
    const walk = sumIn(said)!
    expect(walk.pieces.map(piece => piece.to - piece.from)).toEqual(sizes)
    expect(walk.end).toBe(end)
  })
  it.each(['2x + 1 = 5', '3 + ? = 9', '6 \\div 2 = 3', '3 + 4', '3 4 = 7', ''])('has nothing to draw for "%s"', said => expect(sumIn(said)).toBeNull())
  it('says what it comes to', () => {
    expect(sumInWords(sumIn('3 + 4 = 9')!, 9)).toBe('3 and 4 come to 7, 2 short of 9.')
    expect(sumInWords(sumIn('5 + 4 = 9')!, 9)).toBe('5 and 4 come to 9.')
    expect(sumInWords(sumIn('8 - 4 = 5')!, 5)).toBe('8, then 4 back, ends at 4, 1 short of 5.')
  })
})

it('a wrong line of numbers says what each side comes to', () => {
  const q = buildFromTiles.input.parse({ prompt: 'Make 9.', line: '? + ? = 9', tiles: ['3', '4', '5'], mistakes: [] })
  expect(canComeTo(q)).toBe(true)
  expect(comesTo(q, { spaces: ['t1', 't2'], tried: [] })).toBe('7 \\neq 9')
  expect(comesTo(q, { spaces: ['t2', 't3'], tried: [] })).toBeNull()
  expect(comesTo(q, { spaces: ['t1', null], tried: [] })).toBeNull()
})

describe('a wrong line is told how it comes to what it does', () => {
  const note = (line: string, tiles: string[], ...put: number[]) => {
    const q = buildFromTiles.input.parse({ prompt: 'Make it true.', line, tiles, mistakes: [] })
    return buildFromTiles.judge(q, { spaces: put.map(n => `t${n}`), tried: [] })?.note
  }
  it.each([
    ['? + ? \\times ? = 14', ['2', '3', '4', '5'], [2, 3, 4], '$4 \\times 5$ comes first and makes 20. Then 3 more is 23.'],
    ['? \\times ? - ? = 5', ['2', '3', '4', '1'], [2, 3, 1], '$3 \\times 4$ comes first and makes 12. Then 2 less is 10.'],
    ['? - ? \\times ? = 2', ['8', '2', '3', '1'], [1, 2, 4], '$2 \\times 1$ comes first and makes 2. Then $8 - 2$ is 6.'],
    ['7 = ? \\times 2 + ? \\times 3', ['2', '1', '3'], [1, 3], '$2 \\times 2$ and $3 \\times 3$ come first and make 4 and 9. Then $4 + 9$ is 13.'],
    ['? + ? = 9', ['3', '4', '5'], [1, 2], '3 and 4 come to 7, 2 short of 9.'],
  ])('%s', (line, tiles, put, says) => expect(note(line, tiles, ...put)).toBe(says))
  it('says both values where the page does not show them', () => {
    expect(note('2(x + 3) = ?x + ?', ['2', '3', '6'], 1, 2)).toMatch(/^Try \$x = /)
    expect(note('? \\div ? = 2', ['3', '2', '4'], 1, 2)).toMatch(/^The left side is/)
  })
  it('keeps room for the longest of them', () => {
    const q = buildFromTiles.input.parse({ prompt: 'Make it true.', line: '? + ? \\times ? = 14', tiles: ['2', '3', '4', '5'], mistakes: [] })
    expect(buildFromTiles.everyNote(q).join()).toContain('comes first')
  })
})
