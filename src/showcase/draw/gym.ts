// "Which Gym Is Cheaper?" whole. One picture runs through it: a gym with its prices, and one ticket for each visit.

const hill = { type: 'card', looks: 'shop', title: 'Hill Gym', lines: ['Join once: 20', 'Each visit: 5'], color: 'blue' }
const lake = { type: 'card', looks: 'shop', title: 'Lake Gym', lines: ['Join: free', 'Each visit: 10'], color: 'pink' }

/** What was paid, laid out in coins once it is checked: what was left out stays empty, what was paid twice stands twice. */
const paid = (visits: number) => [
  { type: 'beside', when: 'checked', draw: [
    { type: 'row', of: 'coin', count: `if(answer = ${20 * visits + 5 * visits}, ${visits}, 1)`, across: 5, filled: `if(answer = ${5 * visits}, 0, 99)`, says: '20', color: 'blue' },
    { type: 'row', of: 'coin', count: visits, across: 5, filled: `if(answer = 25, 1, ${visits})`, says: '5', color: 'blue' },
  ] },
]

export const GYM = {
  id: 'gym',
  name: 'Which Gym Is Cheaper?',
  pages: [
    {
      id: 'three', kind: 'keypad',
      before: [{ figure: { type: 'drawing', says: 'Hill Gym. Joining costs 20 once, and each visit costs 5. There are 3 tickets.', draw: [hill, { type: 'row', of: 'ticket', count: 3, color: 'ink', when: 'not checked' }, ...paid(3)] } }],
      input: {
        prompt: 'What do you pay for 3 visits, in dollars?', sameAs: '3 \\times 5 + 20', form: 'number',
        mistakes: [
          { entry: '15', say: 'That pays for the 3 visits and leaves out joining.' },
          { entry: '75', say: 'That pays the 20 at every visit. The board says you join once.' },
          { entry: '25', say: 'That pays for joining and 1 visit. You have 3 tickets.' },
        ],
        whyRight: 'The 20 is paid only once.\n5 × 3 + 20 = 35',
      },
    },
    {
      id: 'ten', kind: 'keypad',
      before: [{ figure: { type: 'drawing', says: 'The same gym, now with 10 tickets.', draw: [hill, { type: 'row', of: 'ticket', count: 10, color: 'ink', when: 'not checked' }, ...paid(10)] } }],
      input: {
        prompt: 'And for 10 visits?', sameAs: '10 \\times 5 + 20', form: 'number',
        mistakes: [
          { entry: '50', say: 'That pays for the 10 visits and leaves out joining.' },
          { entry: '250', say: 'That pays the 20 at every visit. The board says you join once.' },
        ],
        whyRight: 'Joining is still paid only once.\n5 × 10 + 20 = 70',
      },
    },
    {
      id: 'bill', kind: 'take-hold',
      input: {
        prompt: 'Pull the row longer. Which number in the bill changes?',
        picture: {
          says: 'A bill: 5 times 3, plus 20. The number of tickets can be changed, from 1 to 12.',
          values: { n: { from: 1, to: 12, start: 3, name: 'Tickets' } },
          draw: [
            hill,
            { type: 'row', of: 'ticket', count: 'n', across: 12, hold: 'n', more: 'solved', color: 'ink' },
            { type: 'sum', says: '[5] × [{n}] + [20]', tap: 'part', when: 'not solved' },
            { type: 'sum', says: '5 × x + 20', when: 'solved' },
          ],
        },
        goal: 'part_2 = 1',
        wrong: [
          { if: 'part_1 = 1', say: 'You tapped the price of one visit. The board keeps it at 5.' },
          { if: 'part_3 = 1', say: 'You tapped the price of joining. You pay it once, so it stays 20.' },
          { say: 'Now tap the number in the bill that changed with the row.' },
        ],
        why: 'Only the number of visits changes.\n**x** stands for any number of them.',
      },
    },
    {
      id: 'price', kind: 'text',
      before: [{ figure: { type: 'drawing', says: 'The board of Hill Gym, a row of tickets that goes on, and the bill: 5x + 20.', values: { n: 3 }, draw: [hill, { type: 'row', of: 'ticket', count: 'n', more: true, color: 'ink' }, { type: 'sum', says: '5x + 20' }] } }],
      input: { parts: [
        { say: 'You did the same sum twice, and only the number of visits changed.', on: 'n' },
        { say: 'So a letter can stand for it, and one line does for any number.', on: 'x' },
        { say: 'That letter is a **variable**.' },
      ] },
    },
    {
      id: 'one', kind: 'take-hold',
      input: {
        prompt: 'You go once. Tap the money you save at Lake Gym.',
        picture: {
          says: 'Hill Gym costs 20 to join and 5 a visit. Lake Gym is free to join and costs 10 a visit. One visit costs five coins of 5 at Hill Gym, and two at Lake Gym.',
          draw: [
            { type: 'beside', draw: [hill, lake] },
            { type: 'row', of: 'coin', name: 'Hill Gym', count: 5, says: ['5', '5', '5', '5', '5'], tap: 'd', color: 'blue' },
            { type: 'row', of: 'coin', name: 'Lake Gym', count: 2, across: 5, says: ['5', '5'], color: 'pink' },
            { type: 'sum', says: '25 − 10 = 15', when: 'solved' },
          ],
        },
        goal: 'd = 3',
        wrong: [
          { if: 'd = 5', say: 'That is all you pay at Hill Gym. You pay something at Lake Gym too.' },
          { if: 'd = 4', say: 'That is joining alone. A visit costs 5 more at Lake Gym.' },
          { if: 'd = 2', say: 'That is what you pay at Lake Gym. How much more is Hill Gym?' },
          { say: 'That is 5. Hill Gym costs 25 for one visit, and Lake Gym costs 10.' },
        ],
        why: 'For one visit Lake Gym is 15 cheaper.',
      },
    },
    {
      id: 'same', kind: 'take-hold',
      input: {
        prompt: 'Stop where both gyms cost the same.',
        picture: {
          says: 'Two bars show what each gym costs. At 1 visit Hill Gym costs 25 and Lake Gym 10. The number of visits can be changed, from 0 to 8.',
          values: { n: { from: 0, to: 8, start: 1, name: 'Visits' } },
          draw: [
            { type: 'beside', draw: [hill, lake] },
            { type: 'bars', bars: [{ name: 'Hill Gym', value: '20 + 5 * n', color: 'blue' }, { name: 'Lake Gym', value: '10 * n', color: 'pink' }] },
            { type: 'row', of: 'ticket', count: 'n', across: 8, hold: 'n', color: 'ink', name: 'Visits' },
          ],
        },
        goal: '20 + 5 * n = 10 * n',
        wrong: [
          { if: 'n < 4', say: 'Hill Gym still costs more here. The visits have not made up for the 20 yet.' },
          { say: 'Lake Gym costs more here. The two bars were level before this.' },
        ],
        why: 'At Hill Gym you save 5 on every visit.\n20 ÷ 5 = 4',
      },
    },
    {
      id: 'scale', kind: 'take-hold',
      input: {
        prompt: 'Clear every x off the right. Keep the scale level.',
        picture: {
          says: 'A scale in balance. On the left ten blocks of x. On the right five blocks of x, and one block of 20.',
          draw: [
            { type: 'balance', names: ['Lake Gym', 'Hill Gym'],
              left: [{ type: 'row', count: 10, across: 5, says: 'x', worth: 4, tap: 'a', color: 'pink' }],
              right: [{ type: 'row', count: 5, says: 'x', worth: 4, tap: 'b', color: 'blue' }, { type: 'row', count: 1, says: '20', worth: 20, color: 'blue' }] },
            { type: 'sum', says: "{10 - a}x {if(a = b, '=', if(a < b, '>', '<'))} {5 - b}x + 20", when: 'not (b = 5)' },
            { type: 'sum', says: "{10 - a}x {if(a = b, '=', if(a < b, '>', '<'))} 20", when: 'b = 5' },
          ],
        },
        goal: 'a = 5 and b = 5',
        wrong: [
          { if: 'a != b', say: 'You took more from one side than from the other. Take the same from both.' },
          { say: 'It is level. There is still an x on the right.' },
        ],
        why: 'The same came off both sides, so it is still level:\n5x = 20',
      },
    },
    {
      id: 'again', kind: 'keypad',
      before: [{ figure: { type: 'drawing', says: 'A scale in balance. On the left eight blocks of x. On the right three blocks of x, and one block of 30.', draw: [
        { type: 'balance', left: [{ type: 'row', count: 8, across: 4, says: 'x', worth: 'if(checked, answer, 6)', color: 'pink' }], right: [{ type: 'row', count: 3, says: 'x', worth: 'if(checked, answer, 6)', color: 'blue' }, { type: 'row', count: 1, says: '30', worth: 30, color: 'blue' }] },
        { type: 'sum', says: '8x = 3x + 30', when: 'not checked' },
        { type: 'sum', says: "{8 * answer} {if(level, '=', if(answer > 6, '>', '<'))} {3 * answer} + 30", when: 'checked' },
      ] } }],
      input: {
        prompt: 'What is one x worth?', sameAs: '30 \\div (8 - 3)', form: 'number',
        mistakes: [
          { entry: '10', say: 'That shares 30 between the 3 x on the right. There are x on the left too.' },
          { entry: '30', say: 'That is what five x blocks are worth together.' },
          { entry: '30/11', say: 'You added the three x on the right to the eight. Take three from both sides instead.' },
          { entry: '30/8', say: 'You shared 30 among all eight x. Three of them stand against the three on the right.' },
        ],
        whyRight: '3x came off both sides, so 5x = 30.\n30 ÷ 5 = 6',
      },
    },
    {
      id: 'phone', kind: 'keypad',
      before: [{ figure: { type: 'drawing', says: 'Plan A costs 15 a month and 2 for each gigabyte. Plan B has no monthly price and costs 5 for each gigabyte.', draw: [
        { type: 'beside', draw: [
          { type: 'card', looks: 'shop', title: 'Plan A', lines: ['Each month: 15', 'Each gigabyte: 2'], color: 'blue' },
          { type: 'card', looks: 'shop', title: 'Plan B', lines: ['Each month: free', 'Each gigabyte: 5'], color: 'pink' },
        ] },
        { type: 'bars', when: 'checked', bars: [{ name: 'Plan A', value: '15 + 2 * max(0, min(40, answer))', color: 'blue' }, { name: 'Plan B', value: '5 * max(0, min(40, answer))', color: 'pink' }] },
      ] } }],
      input: {
        prompt: 'At how many gigabytes do both plans cost the same?', sameAs: '15 \\div (5 - 2)', form: 'number',
        mistakes: [
          { entry: '3', say: 'You divided 15 by 5. Plan A asks 2 for each gigabyte as well.' },
          { entry: '15/7', say: 'You added the 2 and the 5. They belong to different plans.' },
          { entry: '15/2', say: 'You divided 15 by 2. Plan B asks 5 for each gigabyte as well.' },
        ],
        whyRight: 'With Plan A you save 3 on every gigabyte.\n15 ÷ 3 = 5',
      },
    },
  ],
}
