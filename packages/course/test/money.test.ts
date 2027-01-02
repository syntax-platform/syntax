import { expect, it } from 'vitest'
import { dollarsSaid, moneySaid } from '../src/money.js'
import { DOLLAR, markTrouble, pieces, plain, spoken } from '../src/parts/core/text.js'

const $ = (text: string) => text.replaceAll('£', DOLLAR)
it.each([
  ['10% of $40 is $4. 5% is half of that: $4 ÷ 2 = $2.', '10% of £40 is £4. 5% is half of that: £4 ÷ 2 = £2.'],
  ['$60 \\div 10 = 6$, so 10% of $60 is $6.', '$60 \\div 10 = 6$, so 10% of £60 is £6.'],
  ['$4 \\times 1.1^3 = 5.324$, which rounds to $5.32.', '$4 \\times 1.1^3 = 5.324$, which rounds to £5.32.'],
  ['$80 + $16 = 96$', '£80 + $16 = 96$'],
  ['A $5 coupon, and $1 more.', 'A £5 coupon, and £1 more.'],
  ['It cost $1,728 or $2 million.', 'It cost £1,728 or £2 million.'],
  ['Between $5-$10', 'Between £5-£10'],
  ['It costs \\$5, then \\$6.', 'It costs £5, then £6.'],
])('keeps the prices of "%s" as prices', (sent, said) => expect(dollarsSaid(sent)).toBe($(said)))

it('draws and reads a kept price as $, however many stand in a text, and its maths as maths', () => {
  const said = dollarsSaid('The $100 jacket goes up 20%, so it costs $120 and $x = 1.2$.')
  expect(pieces(said).map(({ kind, body }) => [kind, body])).toEqual([['words', 'The $100 jacket goes up 20%, so it costs $120 and '], ['maths', 'x = 1.2'], ['words', '.']])
  expect(plain('It costs \\$5, then \\$6.')).toBe('It costs $5, then $6.')
  expect(spoken(said)).toMatch(/^The \$100 jacket goes up 20%, so it costs \$120 and /)
  expect(markTrouble(said)).toBeNull()
})

it.each([
  'The slope of $y = 2x + 1$ is $2$, and $5$ more than $3$ is $8$.',
  '$5x = 2x + 15$, so $3x = 15$ and $x = 5$. Both cost 25 dollars.',
  'So $\\frac{2}{13}$ of $120$ is $\\text{about } 18$.',
  '`Total: $5` and `${name}: $6` are printed.',
  '```js\nconst line = `$5 for ${name}`\n```',
  'Use $("#menu") to find it.',
])('leaves maths and code alone: %s', text => expect(dollarsSaid(text)).toBe(text))

it('rewords what a learner reads and picks, and never what a program prints', () => {
  const shop = { kind: 'choose-one', before: ['A bag costs $20.'], prompt: 'What is half of $20?', choices: [{ label: '$10' }, { label: '$40', hint: 'That is $20 twice.' }] }
  expect(moneySaid(shop)).toEqual({ kind: 'choose-one', before: [$('A bag costs £20.')], prompt: $('What is half of £20?'), choices: [{ label: $('£10') }, { label: $('£40'), hint: $('That is £20 twice.') }] })
  const printed = { kind: 'choose-one', before: [{ type: 'code', code: 'print(f"${total}")' }], prompt: 'What does it show?', choices: [{ label: 'Total: $5' }] }
  expect(moneySaid(printed)).toEqual(printed)
})

it('counts no dollar sign that stands in code', () => {
  expect(markTrouble('The line `${name}` puts the name in.')).toBeNull()
  expect(markTrouble('It costs $5.')).toMatch(/odd number/)
})

it('keeps a price written in words as a price, and leaves what a program prints', () => {
  const said = (prompt: string, more = {}) => (moneySaid({ kind: 'keypad', prompt, ...more }) as { prompt: string }).prompt
  expect(said('A 100-dollar jacket costs 19.20 dollars less, or 1,200 dollars in all.')).toBe('A ＄100 jacket costs ＄19.20 less, or ＄1,200 in all.')
  for (const same of ['What is the price in dollars?', 'It costs five dollars.', 'Version 2.10 costs dollars.']) expect(said(same)).toBe(same)
  expect(said('It shows 100 dollars.', { code: 'print("100 dollars")' })).toBe('It shows 100 dollars.')
  expect(said('It shows `100 dollars`.')).toBe('It shows `100 dollars`.')
})

it('keeps a price in an introduction a price', () => {
  const opens = { kind: 'introduction', case: 'A taxi asks $3 and then $2 a km.', what: 'It costs $5.', course: ['$4 a ride'] }
  expect(moneySaid(opens)).toMatchObject({ case: $('A taxi asks £3 and then £2 a km.'), what: $('It costs £5.') })
})
