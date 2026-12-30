import { expect, it } from 'vitest'
import { dollarsSaid, moneySaid } from '../src/money.js'
import { markTrouble } from '../src/parts/core/text.js'

it.each([
  ['10% of $40 is $4. 5% is half of that: $4 ÷ 2 = $2.', '10% of 40 dollars is 4 dollars. 5% is half of that: 4 dollars ÷ 2 = 2 dollars.'],
  ['$60 \\div 10 = 6$, so 10% of $60 is $6.', '$60 \\div 10 = 6$, so 10% of 60 dollars is 6 dollars.'],
  ['$4 \\times 1.1^3 = 5.324$, which rounds to $5.32.', '$4 \\times 1.1^3 = 5.324$, which rounds to 5.32 dollars.'],
  ['$80 + $16 = 96$', '80 dollars + $16 = 96$'],
  ['A $5 coupon, and $1 more.', 'A 5 dollar coupon, and 1 dollar more.'],
  ['It cost $1,728 or $2 million.', 'It cost 1,728 dollars or 2 million dollars.'],
  ['Between $5-$10', 'Between 5 dollars-10 dollars'],
])('says the real dollars of "%s" in words', (sent, said) => expect(dollarsSaid(sent)).toBe(said))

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
  expect(moneySaid(shop)).toEqual({ kind: 'choose-one', before: ['A bag costs 20 dollars.'], prompt: 'What is half of 20 dollars?', choices: [{ label: '10 dollars' }, { label: '40 dollars', hint: 'That is 20 dollars twice.' }] })
  const printed = { kind: 'choose-one', before: [{ type: 'code', code: 'print(f"${total}")' }], prompt: 'What does it show?', choices: [{ label: 'Total: $5' }] }
  expect(moneySaid(printed)).toEqual(printed)
})

it('counts no dollar sign that stands in code', () => {
  expect(markTrouble('The line `${name}` puts the name in.')).toBeNull()
  expect(markTrouble('It costs $5.')).toMatch(/odd number/)
  // A dollar sign written as \\$ is shown, and opens nothing.
  expect(markTrouble('The fee is $\\$25$ a month.')).toBeNull()
})
