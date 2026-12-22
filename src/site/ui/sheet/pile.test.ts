import { expect, it } from 'vitest'
import { closeCard, closed, fronted, holds, openCard, opened, readPile, type Pile } from './pile'

const card = (id: string, more: object = {}) => ({ id, title: id, question: false, parent: null, opener: null, close: () => {}, ...more })
const pileOf = (...ids: string[]) => ids.reduce<Pile>((pile, id) => opened(pile, card(id)), [])
const order = (pile: Pile) => pile.map(item => item.id).join('')

it('puts what is opened last in front, and what is pressed after it', () => {
  const pile = pileOf('a', 'b', 'c')
  expect(order(pile)).toBe('abc')
  expect(order(fronted(pile, 'a'))).toBe('bca')
  expect(fronted(pile, 'c')).toBe(pile)
})

it('closes any of them and keeps the order of the rest', () => {
  expect(order(closed(pileOf('a', 'b', 'c'), 'b'))).toBe('ac')
  expect(order(closed(pileOf('a', 'b', 'c'), 'c'))).toBe('ab')
})

it('never makes a second copy: the one that is open comes to the front', () => {
  expect(order(opened(pileOf('a', 'b'), card('a')))).toBe('ba')
})

it('gives each window a lean of its own that stays through every swap', () => {
  const pile = pileOf('a', 'b', 'c')
  const leans = (of: Pile) => Object.fromEntries(of.map(item => [item.id, item.lean]))
  expect(new Set(pile.map(item => item.lean)).size).toBe(3)
  expect(leans(fronted(fronted(pile, 'a'), 'b'))).toEqual(leans(pile))
})

it('holds the pile still under a question until it is answered', () => {
  const asked = opened(pileOf('a', 'b'), card('q', { question: true }))
  expect(fronted(asked, 'a')).toBe(asked)
  expect(order(opened(asked, card('c')))).toBe('abcq')
  expect(order(closed(asked, 'q'))).toBe('ab')
})

it('knows that a closed window still holds what was opened inside it', () => {
  openCard(card('a'))
  openCard(card('b', { parent: 'a' }))
  openCard(card('c', { parent: 'b' }))
  closeCard('a')
  closeCard('b')
  expect([holds(readPile(), 'a'), holds(readPile(), 'b'), holds(readPile(), 'c')]).toEqual([true, true, false])
})
