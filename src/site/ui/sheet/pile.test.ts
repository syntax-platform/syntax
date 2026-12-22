import { expect, it } from 'vitest'
import { closed, depthOf, fronted, opened, type Pile } from './pile'

const card = (id: string, more: object = {}) => ({ id, key: id, title: id, question: false, parent: null, opener: null, close: () => {}, ...more })
const pileOf = (...ids: string[]) => ids.reduce<Pile>((pile, id) => opened(pile, card(id)), [])
const order = (pile: Pile) => pile.map(item => item.id).join('')

it('puts what is opened last in front, and what is pressed after it', () => {
  const pile = pileOf('a', 'b', 'c')
  expect(order(pile)).toBe('abc')
  expect(order(fronted(pile, 'a'))).toBe('bca')
  expect(fronted(pile, 'c')).toBe(pile)
  expect([depthOf(pile, 'a'), depthOf(pile, 'c')]).toEqual([2, 0])
})

it('closes any of them and keeps the order of the rest', () => {
  expect(order(closed(pileOf('a', 'b', 'c'), 'b'))).toBe('ac')
  expect(order(closed(pileOf('a', 'b', 'c'), 'c'))).toBe('ab')
})

it('never makes a second copy: the one that is open comes to the front', () => {
  expect(order(opened(pileOf('a', 'b'), card('z', { key: 'a' })))).toBe('ba')
})

it('gives each window a lean of its own that stays through every swap', () => {
  const pile = pileOf('a', 'b', 'c')
  const leans = () => Object.fromEntries(pile.map(item => [item.id, item.lean]))
  expect(new Set(pile.map(item => item.lean)).size).toBe(3)
  expect(Object.fromEntries(fronted(fronted(pile, 'a'), 'b').map(item => [item.id, item.lean]))).toEqual(leans())
})

it('holds the pile still under a question until it is answered', () => {
  const asked = opened(pileOf('a', 'b'), card('q', { question: true }))
  expect(fronted(asked, 'a')).toBe(asked)
  expect(depthOf(asked, 'b')).toBe(0)
  expect(order(opened(asked, card('c')))).toBe('abcq')
  expect(order(closed(asked, 'q'))).toBe('ab')
})
