// "Which Gym Is Cheaper?" with a drawing on every page. One picture runs through it, and each page sends only what is new in it.
import { withPicturesLike } from '@syntax-platform/course'

interface Page { id: string; kind: string; input: Record<string, unknown>; before?: Record<string, unknown>[] }
const drawing = (picture: object) => [{ type: 'drawing', ...picture }]

const WRITTEN: Page[] = [
  { id: 'three', kind: 'keypad', before: drawing({ says: 'Hill Gym. Joining costs 20 once, and each visit costs 5. There are 3 tickets.', values: { n: 3 }, draw: [
    { type: 'card', looks: 'shop', title: 'Hill Gym', lines: ['Join once: 20', 'Each visit: 5'], color: 'blue' },
    { type: 'row', of: 'ticket', count: 'n', color: 'ink', when: 'not checked' },
    { type: 'beside', when: 'checked', draw: [
      { type: 'row', of: 'coin', says: '20', count: 'if(answer = 25 * n, n, 1)', filled: 'if(answer = 5 * n, 0, 99)', across: 5, color: 'blue' },
      { type: 'row', of: 'coin', says: '5', count: 'n', filled: 'if(answer = 25, 1, n)', across: 5, color: 'blue' },
    ] },
  ] }), input: {
    prompt: 'What do you pay for 3 visits, in dollars?', sameAs: '3 \\times 5 + 20', form: 'number',
    mistakes: [
      { entry: '15', say: 'That pays for the 3 visits and leaves out joining.' },
      { entry: '75', say: 'That pays the 20 at every visit. The board says you join once.' },
      { entry: '25', say: 'That pays for joining and 1 visit. You have 3 tickets.' },
    ],
    whyRight: 'The 20 is paid only once.\n5 × 3 + 20 = 35' } },
  { id: 'ten', kind: 'keypad', before: drawing({ like: 0, says: 'The same gym, now with 10 tickets.', values: { n: 10 } }), input: {
    prompt: 'And for 10 visits?', sameAs: '10 \\times 5 + 20', form: 'number',
    mistakes: [
      { entry: '50', say: 'That pays for the 10 visits and leaves out joining.' },
      { entry: '250', say: 'That pays the 20 at every visit. The board says you join once.' },
    ],
    whyRight: 'Ten visits, and you still join once.\n5 × 10 + 20 = 70' } },
  { id: 'bill', kind: 'take-hold', input: {
    prompt: 'Which number in the bill grows with every visit?',
    picture: { like: 0, says: 'A bill: 5 times 3, plus 20. The number of tickets can be changed, from 1 to 12.',
      values: { n: { from: 1, to: 12, start: 3, name: 'Tickets' } },
      draw: { 1: { hold: 'n', across: 12, more: 'solved', when: null }, 2: null, 3: { type: 'sum', says: '[5] × [{n}] + [20]', tap: 'part', when: 'not solved' }, 4: { type: 'sum', says: '5 × x + 20', when: 'solved' } } },
    goal: 'part_2 = 1',
    wrong: [
      { if: 'part_1 = 1', say: 'You tapped the price of one visit. The board keeps it at 5.' },
      { say: 'You tapped the price of joining. You pay it once, so it stays 20.' },
    ],
    why: 'Only the number of visits changes.' } },
  { id: 'price', kind: 'text', before: drawing({ like: 2, says: 'The board of Hill Gym, a row of tickets that goes on, and the bill: 5x + 20.', values: { n: 3 }, draw: { 1: { hold: null, across: null, more: true }, 2: { says: '5x + 20', tap: null, when: null }, 3: null } }), input: { parts: [
    { say: 'What is the x doing in this bill?', on: 'x' },
    { say: 'It stands for the number of visits, whatever that is. So one line works out every bill.', on: 'n' },
    { say: 'A letter like that is a **variable**.' },
  ] } },
  { id: 'one', kind: 'take-hold', input: {
    prompt: 'Which coins would you keep at Lake Gym if you go once?',
    picture: { says: 'Hill Gym costs 20 to join and 5 a visit. Lake Gym is free to join and costs 10 a visit. One visit costs five coins of 5 at Hill Gym, and two at Lake Gym.', draw: [
      { type: 'beside', draw: [
        { type: 'card', looks: 'shop', title: 'Hill Gym', lines: ['Join once: 20', 'Each visit: 5'], color: 'blue' },
        { type: 'card', looks: 'shop', title: 'Lake Gym', lines: ['Join: free', 'Each visit: 10'], color: 'pink' },
      ] },
      { type: 'row', of: 'coin', name: 'Hill Gym', count: 5, says: ['5', '5', '5', '5', '5'], tap: 'd', color: 'blue' },
      { type: 'row', of: 'coin', name: 'Lake Gym', count: 2, across: 5, says: ['5', '5'], color: 'pink' },
      { type: 'sum', says: '25 − 10 = 15', when: 'solved' },
    ] },
    goal: 'd = 3',
    wrong: [
      { if: 'd = 5', say: 'That is all you pay at Hill Gym. You pay something at Lake Gym too.' },
      { if: 'd = 4', say: 'That is joining alone. A visit costs 5 more at Lake Gym.' },
      { if: 'd = 2', say: 'That is what you pay at Lake Gym. How much more is Hill Gym?' },
      { say: 'The prices of a visit are 5 apart. But Hill Gym also takes 20 to join.' },
    ],
    why: 'For one visit Lake Gym is 15 cheaper.' } },
  { id: 'same', kind: 'take-hold', input: {
    prompt: 'Stop where both gyms cost the same.',
    picture: { like: 4, says: 'Two bars show what each gym costs. At 1 visit Hill Gym costs 25 and Lake Gym 10. The number of visits can be changed, from 0 to 8.',
      values: { n: { from: 0, to: 8, start: 1, name: 'Visits' } },
      draw: { 1: null, 2: null, 3: null, 4: { type: 'bars', bars: [{ name: 'Hill Gym', value: '20 + 5 * n', color: 'blue' }, { name: 'Lake Gym', value: '10 * n', color: 'pink' }] }, 5: { type: 'row', of: 'ticket', count: 'n', across: 8, hold: 'n', color: 'ink', name: 'Visits' } } },
    goal: '20 + 5 * n = 10 * n',
    wrong: [
      { if: 'n < 4', say: 'Hill Gym still costs more here. The visits have not made up for the 20 yet.' },
      { say: 'Lake Gym costs more here. The two bars were level before this.' },
    ],
    why: 'Each visit at Hill Gym wins back 5 of the 20 you paid to join.\n20 ÷ 5 = 4' } },
  { id: 'scale', kind: 'take-hold', input: {
    prompt: 'How do you clear x off the right and keep the scale level?',
    picture: { says: 'A scale in balance. On the left ten blocks of x. On the right five blocks of x, and one block of 20.', draw: [
      { type: 'balance', names: ['Lake Gym', 'Hill Gym'],
        left: [{ type: 'row', count: 10, across: 5, says: 'x', worth: 4, tap: 'a', color: 'pink' }],
        right: [{ type: 'row', count: 5, says: 'x', worth: 4, tap: 'b', color: 'blue' }, { type: 'row', count: 1, says: '20', worth: 20, color: 'blue' }] },
      { type: 'sum', says: "{10 - a}x {if(a = b, '=', if(a < b, '>', '<'))} {5 - b}x + 20", when: 'not (b = 5)' },
      { type: 'sum', says: "{10 - a}x {if(a = b, '=', if(a < b, '>', '<'))} 20", when: 'b = 5' },
    ] },
    goal: 'a = 5 and b = 5',
    wrong: [
      { if: 'a != b', say: 'You took more from one side than from the other. Take the same from both.' },
      { say: 'It is level. There is still an x on the right.' },
    ],
    why: 'The same came off both sides, so it is still level:\n5x = 20' } },
  { id: 'again', kind: 'keypad', before: drawing({ says: 'A scale in balance. On the left eight blocks of x. On the right three blocks of x, and one block of 30.', values: { x: 'if(checked, answer, 6)' }, draw: [
    { type: 'balance', left: [{ type: 'row', count: 8, across: 4, says: 'x', worth: 'x', color: 'pink' }], right: [{ type: 'row', count: 3, says: 'x', worth: 'x', color: 'blue' }, { type: 'row', count: 1, says: '30', worth: 30, color: 'blue' }] },
    { type: 'sum', says: '8x = 3x + 30', when: 'not checked' },
    { type: 'sum', says: "{8 * x} {if(level, '=', if(x > 6, '>', '<'))} {3 * x} + 30", when: 'checked' },
  ] }), input: {
    prompt: 'What is one x worth?', sameAs: '30 \\div (8 - 3)', form: 'number',
    mistakes: [
      { entry: '10', say: 'That shares the 30 among the 3 x beside it. There are 8 x on the left too.' },
      { entry: '30', say: 'That is what five x blocks are worth together.' },
      { entry: '30/11', say: 'You added the three x on the right to the eight. Take three from both sides instead.' },
      { entry: '30/8', say: 'You shared 30 among all eight x. Three of them stand against the three on the right.' },
    ],
    whyRight: '3x came off both sides, so 5x = 30.\n30 ÷ 5 = 6' } },
  { id: 'phone', kind: 'keypad', before: drawing({ says: 'Plan A costs 15 a month and 2 for each gigabyte. Plan B has no monthly price and costs 5 for each gigabyte.', draw: [
    { type: 'beside', draw: [
      { type: 'card', looks: 'shop', title: 'Plan A', lines: ['Each month: 15', 'Each gigabyte: 2'], color: 'blue' },
      { type: 'card', looks: 'shop', title: 'Plan B', lines: ['Each month: free', 'Each gigabyte: 5'], color: 'pink' },
    ] },
    { type: 'bars', when: 'checked', bars: [{ name: 'Plan A', value: '15 + 2 * max(0, min(40, answer))', color: 'blue' }, { name: 'Plan B', value: '5 * max(0, min(40, answer))', color: 'pink' }] },
  ] }), input: {
    prompt: 'At how many gigabytes do both plans cost the same?', sameAs: '15 \\div (5 - 2)', form: 'number',
    mistakes: [
      { entry: '3', say: 'You divided 15 by 5. Plan A asks 2 for each gigabyte as well.' },
      { entry: '15/7', say: 'You added the 2 and the 5. They belong to different plans.' },
      { entry: '15/2', say: 'You divided 15 by 2. Plan B asks 5 for each gigabyte as well.' },
    ],
    whyRight: 'Each gigabyte on Plan A wins back 3 of the 15.\n15 ÷ 3 = 5' } },
]
const whole = withPicturesLike(WRITTEN)
if ('fix' in whole) throw new Error(whole.fix)

export const GYM = {
  id: 'gym',
  name: 'Which Gym Is Cheaper?',
  pages: (whole.pages as Page[]).map(({ before, ...page }) => ({ ...page, ...(before ? { before: before.map(figure => ({ figure })) } : {}) })),
}
