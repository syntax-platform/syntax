import { expect, test } from 'vitest'
import { pieces } from '../src/parts/core/text.js'

const kinds = (text: string) => pieces(text).map(piece => piece.kind)

test('two prices in one sentence open no maths', () => {
  expect(pieces('It costs $10 plus $2 for each hour.')).toEqual([{ kind: 'words', body: 'It costs $10 plus $2 for each hour.' }])
})

test('maths stays maths beside a comma, a unit and more maths', () => {
  expect(kinds('$y = 2x$, or $3$ cm')).toEqual(['maths', 'words', 'maths', 'words'])
  expect(kinds('$x$ and $2$')).toEqual(['maths', 'words', 'maths'])
})
