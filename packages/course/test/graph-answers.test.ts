import { describe, expect, it } from 'vitest'
import { graphsOf, partingFrom } from '../src/index.js'
import { chooseOneKind } from '../src/kinds.js'

const page = (graphs: (string | undefined)[], more: object = {}) => ({
  prompt: 'Which graph is $y = x^2 - 4$?',
  choices: graphs.map((graph, i) => ({ id: `g${i}`, label: `Graph ${i}`, ...(graph ? { graph } : {}) })),
  answer: 'g0',
  ...more,
})
const parabolas = ['x^2 - 4', 'x^2 + 4', '(x - 4)^2', '-x^2 + 4']
const read = (input: object) => chooseOneKind.input.safeParse(input)
const refusal = (input: object) => read(input).error?.issues.map(issue => issue.message).join(' ')
const noteTo = (input: object, id: string) => chooseOneKind.question!.judge(read(input).data!, id).note

describe('answers that are graphs', () => {
  it('draws each on the same axes', () => {
    const graphs = graphsOf(read(page(parabolas)).data!)!
    expect(graphs.map(({ x, y }) => [x, y])).toEqual(Array(4).fill([{ min: -5, max: 5 }, { min: -5, max: 5 }]))
  })

  it('says of a wrong one where it leaves the right one, at a place that can be read off both', () => {
    expect(noteTo(page(parabolas), 'g1')).toBe('At x = 0 this graph is at 4. It should be at −4.')
    expect(noteTo(page(parabolas), 'g2')).toBe('At x = 2 this graph is at 4. It should be at 0.')
    expect(noteTo(page(parabolas), 'g3')).toBe('At x = 0 this graph is at 4. It should be at −4.')
  })

  it('leaves the word to the author where there is one', () => {
    const input = page(parabolas)
    input.choices[1] = { ...input.choices[1]!, hint: 'Minus 4 takes it down.' } as never
    expect(noteTo(input, 'g1')).toBe('Minus 4 takes it down.')
  })

  it('has nothing to show on the right one, or on answers in words', () => {
    expect(partingFrom(read(page(parabolas)).data!, 'g0')).toBeNull()
    const words = read(page([undefined, undefined, undefined])).data!
    expect(graphsOf(words)).toBeNull()
    expect(partingFrom(words, 'g1')).toBeNull()
  })

  it('goes by the axes that are given', () => {
    const waves = page(['2sin(x)', 'sin(2x)'], { axes: { x: { min: 0, max: 7 }, y: { min: -3, max: 3 } } })
    expect(partingFrom(read(waves).data!, 'g1')).toMatchObject({ x: 1 })
  })

  it.each([
    ['one without a graph', page(['x', undefined]), /has no "graph"/],
    ['three of them', page(['x', '2x', '3x']), /two or four/],
    ['one that cannot be read', page(['x', '2x +']), /cannot be drawn/],
    ['a letter that is not x', page(['x', '2t']), /cannot be drawn/],
    ['two that look the same', page(['x^2', 'x * x']), /look the same/],
    ['one that is off the paper', page(['x', 'x + 40']), /Almost nothing/],
    ['axes and no graph', page([undefined, undefined], { axes: { x: { min: 0, max: 5 } } }), /"axes" is for/],
  ])('refuses %s, and says what to do', (_, input, says) => expect(refusal(input)).toMatch(says))
})
