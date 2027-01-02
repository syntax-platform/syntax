import { describe, expect, it } from 'vitest'
import { aloud, graphWords, namedOnGraph } from '../src/aloud.js'
import type { PageDoc } from '../src/index.js'

const page = (curves: object[], more: object = {}) => ({ id: 'g', kind: 'text', before: [{ plot: { x: { min: -6, max: 10 }, y: { min: -10, max: 160 }, curves, ...more } }], input: { body: '' } }) as PageDoc
/** Each word that names something, and what. */
const named = (on: PageDoc, text: string) => aloud(text).flatMap(({ words }) => [...graphWords(words, namedOnGraph(on))].map(([n, at]) => [words[n]!.seen, 'name' in at ? at.name : 'x' in at ? [at.x, at.y] : at.on]))
const gyms = page([{ name: 'f', formula: '20x' }, { name: 'g', formula: '5x + 90' }])
const bowl = page([{ name: 'f', formula: '(x - 2)^2 - 9' }])

describe('the words of a page and its graph', () => {
  it('names the crossing where the lines meet, in whatever words', () => {
    expect(named(gyms, 'The answer is where the two lines meet.')).toEqual([['meet.', [6, 120]]])
    expect(named(gyms, 'At the intersection both cost the same.')).toEqual([['intersection', [6, 120]]])
  })
  it('names a line by its colour or its equation', () => {
    expect(named(gyms, 'The blue line starts lower.')).toEqual([['line', 'blue line']])
    expect(named(gyms, 'The second gym is $y = 5x + 90$.')).toEqual([['$y = 5x + 90$.', 'orange line']])
  })
  it('names the turn of a curve and where it crosses an axis, and not the crossing of two lines', () => {
    expect(named(bowl, 'The vertex is the lowest point.')).toEqual([['vertex', [2, -9]]])
    expect(named(bowl, 'It crosses the y-axis below zero.')).toEqual([['y-axis', [0, -5]]])
  })
  it('names an axis, also where a curve crosses it more than once', () => {
    expect(named(gyms, 'The **x-axis** goes across, and the $y$-axis goes up.')).toEqual([['x-axis', 'x axis'], ['$y$-axis', 'y axis']])
    expect(named(bowl, 'It crosses the x-axis twice.')).toEqual([['x-axis', 'x axis']])
  })
  it('names a point by its letter, and never a letter that is a word', () => {
    const on = page([{ name: 'f', formula: 'x' }], { points: [{ name: 'A', x: 1, y: 1 }] })
    expect(named(on, 'A line goes through point A.')).toEqual([['A.', 'A']])
  })
  it('says nothing of what is there twice, or not at all', () => {
    expect(named(page([{ name: 'f', formula: 'x' }], { axes: false }), 'Look at the x-axis.')).toEqual([])
    expect(named(page([{ name: 'f', formula: 'x' }]), 'The lines meet at the vertex.')).toEqual([])
    expect(namedOnGraph({ id: 't', kind: 'text', input: { body: 'The lines meet.' } } as PageDoc)).toEqual([])
  })
})
