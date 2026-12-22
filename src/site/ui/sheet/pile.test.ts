import { expect, it } from 'vitest'
import { closeCard, closed, fronted, holds, openCard, opened, readPile, type Pile } from './pile'

const card = (id: string, more: object = {}) => ({ id, title: id, stacks: true, question: false, parent: null, opener: null, close: () => {}, ...more })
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

it('holds the stack still under what does not stack, until that closes', () => {
  const asked = opened(pileOf('a', 'b'), card('q', { stacks: false, question: true }))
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

it('lets a small pop-up make way for a window opened from it, and a question stay', () => {
  const asked: string[] = []
  for (const card of readPile()) closeCard(card.id)
  openCard(card('menu', { stacks: false, close: () => asked.push('menu') }))
  openCard(card('sure', { stacks: false, question: true, close: () => asked.push('sure') }))
  openCard(card('account'))
  expect(asked).toEqual(['menu'])
  expect(readPile().map(item => item.id)).toEqual(['account', 'menu', 'sure'])
})
