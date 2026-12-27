import { describe, expect, it } from 'vitest'
import { graphsOf, partingFrom } from '../src/index.js'
import { chooseOneType } from '../src/lesson-types.js'
import { laidOutOps, tidyPages } from '../src/plan.js'

const page = (graphs: (string | undefined)[], more: object = {}) => ({
  prompt: 'Which graph is $y = x^2 - 4$?',
  choices: graphs.map((graph, i) => ({ id: `g${i}`, label: `Graph ${i}`, ...(graph ? { graph } : {}) })),
  answer: 'g0',
  ...more,
})
const parabolas = ['x^2 - 4', 'x^2 + 4', '(x - 4)^2', '-x^2 + 4']
const read = (input: object) => chooseOneType.input.safeParse(input)
const refusal = (input: object) => read(input).error?.issues.map(issue => issue.message).join(' ')
const noteTo = (input: object, id: string) => chooseOneType.question!.judge(read(input).data!, id).note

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

describe('graphs as an AI sends them', () => {
  type Sent = Record<string, unknown>
  const sent = (graphs: unknown[], more: Sent = {}) => ({ kind: 'choose-one', prompt: 'Which graph is it?', why: 'So.', choices: graphs.map((graph, i) => ({ graph, ...(i ? {} : { right: true }) })), ...more })
  const taken = (page: object) => {
    const [tidy] = tidyPages([page]) as [{ input: object }]
    const done = read(tidy.input)
    expect(done.error?.issues).toBeUndefined()
    return done.data!
  }

  it('needs nothing but the graphs, and says itself how each one looks', () => {
    const input = taken(sent(parabolas))
    expect(input.answer).toBe(input.choices[0]!.id)
    expect(input.choices.map(choice => choice.label)).toEqual([
      'Goes through (−3, 5), (0, −4), (3, 5)', 'Goes through (−1, 5), (0, 4), (1, 5)', 'Goes through (2, 4), (4, 0), (5, 1)', 'Goes through (−3, −5), (0, 4), (3, −5)',
    ])
  })

  it.each<[string, (graph: string) => unknown]>([
    ['y =', graph => `y = ${graph}`], ['f(x) =', graph => `f(x) = ${graph}`], ['dollars', graph => `$y = ${graph}$`], ['a raised 2', graph => graph.replace('^2', '²')], ['**', graph => graph.replace('^', '**')],
    ['a formula in it', formula => ({ formula })], ['a plot', formula => ({ x: { min: -5, max: 5 }, y: { min: -5, max: 5 }, curves: [{ formula }] })],
  ])('reads a graph written with %s', (_, write) => {
    expect(taken(sent(parabolas.map(write))).choices.map(choice => choice.graph)).toEqual(parabolas)
  })

  it('reads the axes beside the question, and as pairs', () => {
    const wide = { x: { min: 0, max: 6 }, y: { min: 0, max: 9 } }
    expect(taken(sent(['x', '9 - x'], wide)).axes).toEqual(wide)
    expect(taken(sent(['x', '9 - x'], { axes: { x: [0, 6], y: [0, 9] } })).axes).toEqual(wide)
  })

  it.each<[string, string[], number, number]>([
    ['small ones', parabolas, 5, 5], ['waves', ['sin(x)', 'cos(x)'], 5, 5], ['one that turns lower', ['x^2 - 9', 'x^2 + 9', '(x - 9)^2', '9 - x^2'], 10, 20], ['steep lines', ['20x + 50', '50x + 20', '50 - 20x', '20x'], 5, 100],
  ])('finds the paper for %s', (_, graphs, x, y) => expect(taken(sent(graphs)).axes).toEqual({ x: { min: -x, max: x }, y: { min: -y, max: y } }))

  it('keeps the side that is given, and shows the right one to its end', () => {
    const input = taken({ kind: 'choose-one', prompt: 'Which one is the price?', why: 'So.', x: { min: 0, max: 5 }, choices: [{ graph: '50x + 20' }, { graph: '20x + 50', right: true }] })
    expect(input.axes).toEqual({ x: { min: 0, max: 5 }, y: { min: 0, max: 200 } })
  })

  it('writes a label again that tells nothing, gives the answer away or has gone stale, and keeps an author\'s', () => {
    const labels = ['y = x^2 - 4', 'Graph B', 'Goes through (0, 0)', 'Opens down, top at 4']
    const page = sent(parabolas)
    const input = taken({ ...page, choices: page.choices.map((choice, i) => ({ ...choice, label: labels[i] })) })
    expect(input.choices.map(choice => choice.label.startsWith('Goes through (') && !labels.includes(choice.label))).toEqual([true, true, true, false])
    expect(input.choices[3]!.label).toBe(labels[3])
  })

  it('takes them in an edit too', () => {
    const choices = parabolas.map((graph, i) => ({ id: `g${i}`, graph: `y = ${graph}` }))
    const [call] = laidOutOps([{ op: 'page.set', args: { lessonId: 'l', pageId: 'p', input: { prompt: 'Which?', choices, answer: 'g0' } } }], true) as [{ args: { input: object } }]
    expect(read(call.args.input).success).toBe(true)
  })

  it('still says what to do about what it cannot read', () => {
    const [page] = tidyPages([sent(['20t - 5t^2', '20t'])]) as [{ input: object }]
    expect(refusal(page.input)).toMatch(/with x as its letter/)
  })
})
