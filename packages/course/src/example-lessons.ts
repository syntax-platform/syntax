// One whole lesson for each way of teaching, handed out before an AI writes its first. A rule says what to do; a small
// AI follows what it has seen done. Each is about something few people ask for, so that it is not copied for its words.
// test/example-lessons.test.ts holds them to the rules every course is held to, and stricter: not one remark.
import type { Way } from './plan.js'

interface ExampleLesson { name: string; pages: { kind: string; input: Record<string, unknown>; before?: Record<string, unknown>[] }[] }

const text = (body: string) => ({ kind: 'text', input: { body } })
const python = (code: string, said?: string) => [...(said ? [{ text: said }] : []), { figure: { type: 'code', language: 'python', code } }]
const scene = (said: string) => [{ text: said }]

const code: ExampleLesson = { name: 'Free Delivery', pages: [
  { kind: 'choose-one', before: python('total = 25\nif total > 20:\n    print("Free delivery")\nprint("Thank you")', 'A shop\'s program. Somebody spends 25.'), input: {
    prompt: 'What does the screen show?', answer: 'both',
    choices: [
      { id: 'both', label: 'Free delivery, then Thank you' },
      { id: 'thanks', label: 'Only Thank you', hint: 'The second line asks if the total is more than 20. Is 25?' },
      { id: 'free', label: 'Only Free delivery', hint: 'Read on to the last line. Is anything stopping it?' },
    ],
    why: '25 is more than 20, so Free delivery shows. Then the last line runs too.' } },
  { kind: 'choose-one', before: python('total = 12\nif total > 20:\n    print("Free delivery")\nprint("Thank you")', 'The next person spends 12.'), input: {
    prompt: 'What does the screen show now?', answer: 'thanks',
    choices: [
      { id: 'both', label: 'Free delivery, then Thank you', hint: 'Put 12 in place of `total`. Is 12 more than 20?' },
      { id: 'thanks', label: 'Only Thank you' },
      { id: 'none', label: 'Nothing at all', hint: 'Only the line pushed in waits for the answer. Where does the last line start?' },
    ],
    why: '12 is not more than 20, so the line pushed in is skipped. The last line is not pushed in, so it always runs.' } },
  text('You just followed an `if`. It asks a question, and the lines pushed in under it run only when the answer is yes.'),
  { kind: 'keypad', before: python('total = 18\nif total > 20:\n    fee = 0\nelse:\n    fee = 4\nprint(total + fee)', '`else` is for every other time.'), input: {
    prompt: 'What number does this print?', sameAs: '22', form: 'number',
    mistakes: [{ entry: '18', say: 'That is a fee of 0. Is 18 more than 20?' }, { entry: '4', say: 'That is the fee alone. Read what stands inside `print`.' }],
    whyRight: '18 is not more than 20, so the fee is 4, and 18 + 4 is 22.' } },
  { kind: 'fill-gaps', input: {
    prompt: 'Build the prices of a pool: over 12 pays 9, everybody else pays 5.', language: 'python', text: '___ age > 12:\n    price = 9\n___:\n    price = 5',
    answers: ['if', 'else'], extra: ['print', 'age'],
    mistakes: [{ put: 'print', say: '`print` shows something on the screen. Which word asks a question?' }, { put: 'age', say: '`age` is the number being asked about. Which word goes with every other time?' }],
    why: '`if` asks about the age, and `else` takes everybody who is not over 12.' } },
  { kind: 'choose-one', before: python('total = 20\nif total > 20:\n    print("Free delivery")\nelse:\n    print("Delivery: 4")', 'The sign in the shop says: free delivery **from 20**.'), input: {
    prompt: 'Somebody spends exactly 20. What do they see?', answer: 'pays',
    choices: [
      { id: 'free', label: 'Free delivery', hint: 'The sign says so. The program only knows `total > 20`: is 20 more than 20?' },
      { id: 'pays', label: 'Delivery: 4' },
      { id: 'none', label: 'Nothing, 20 is neither', hint: '`else` takes every other time. Is this one of them?' },
    ],
    why: '20 is not more than 20, so the program asks for 4. The sign and the program disagree: that is a bug.' } },
  { kind: 'fill-gaps', before: scene('`>` means more than. `>=` means that much **or** more.'), input: {
    prompt: 'Mend the program so that it does what the sign says.', language: 'python', text: 'if total ___ 20:\n    print("Free delivery")',
    answers: ['>='], extra: ['>', '<'],
    mistakes: [{ put: '>', say: 'That is what it said before. Try somebody who spends exactly 20.' }, { put: '<', say: 'Now 12 gets free delivery. Which way should it point?' }],
    why: 'With `>=`, 20 counts too, just as the sign says.' } },
  { kind: 'put-in-order', input: {
    prompt: 'A game gives gold from 50 points. Build it.',
    items: [
      { id: 'points', label: '`points = 50`' }, { id: 'if', label: '`if points >= 50:`' }, { id: 'gold', label: '`    print("Gold!")`' },
      { id: 'else', label: '`else:`' }, { id: 'on', label: '`    print("Keep going")`' },
    ],
    why: '`points` needs a value before `if` can ask about it, and each message stands under its own case.' } },
] }

const language: ExampleLesson = { name: 'Is That Too Much?', pages: [
  { kind: 'choose-one', before: scene('A market in France. You point at a cheese and say:\n\n**C\'est combien ?** (say kohm-BYAN)\n\nThe seller holds up two fingers: **Deux euros.**'), input: {
    prompt: 'What did you ask her?', answer: 'much',
    choices: [
      { id: 'much', label: 'How much is it?' }, { id: 'good', label: 'Is it good?', hint: 'She answered with two fingers and **euros**. What would that tell you?' },
      { id: 'two', label: 'Two of these, please', hint: 'The **two** came from her, not from you. Two what?' },
    ],
    why: 'She answers with a price, **deux euros**, two euros. So you asked how much it is.' } },
  { kind: 'fill-gaps', before: scene('Next you like a scarf. There is no price on it.'), input: {
    prompt: 'Ask her.', text: '___ ___ ?', answers: ['C\'est', 'combien'], extra: ['Deux', 'euros'],
    mistakes: [{ put: 'Deux', say: 'That is what the seller said: two euros. You want to ask.' }, { put: 'euros', say: 'She would guess, but you know the whole question. What did you say at the cheese?' }],
    why: '**C\'est combien ?** works for anything you can point at.' } },
  text('**C\'est** is "it is", and **combien** is "how much". You will hear **c\'est** all day in France, so keep it.'),
  { kind: 'match-pairs', before: scene('She counts coins into your hand: **un** (uhn), **deux** (duh), **trois** (trwah), **quatre** (KAT-ruh), **cinq** (sank).'), input: {
    prompt: 'You hear these prices. What do you pay?',
    pairs: [{ id: 'five', left: 'Cinq euros', right: '5 €' }, { id: 'two', left: 'Deux euros', right: '2 €' }, { id: 'four', left: 'Quatre euros', right: '4 €' }, { id: 'three', left: 'Trois euros', right: '3 €' }],
    why: 'She counted from one to five. **Quatre** and **cinq** come up most: say them aloud once.' } },
  { kind: 'choose-one', before: scene('You: **C\'est combien ?**\n\nSeller: **Quatre euros.**\n\nYou look into your purse and find two. She asks kindly: **C\'est trop cher ?** (troh SHEHR)'), input: {
    prompt: 'What does she want to know?', answer: 'dear',
    choices: [
      { id: 'dear', label: 'Is it too expensive?' }, { id: 'how', label: 'How many do you want?', hint: 'She saw your purse, not your basket. What is the trouble?' },
      { id: 'four', label: 'Did you hear me say four?', hint: 'No number is in her question. What did she see in your purse?' },
    ],
    why: '**Trop** is too much of something, and **cher** is expensive. You have 2 € and it costs 4 €.' } },
  { kind: 'fill-gaps', input: {
    prompt: 'Say no in a friendly way: thank you, it is too expensive.', text: '___, c\'est ___ cher.',
    answers: ['Merci', 'trop'], extra: ['combien', 'quatre'],
    mistakes: [{ put: 'combien', say: '**Combien** asks how much. You know the price already.' }, { put: 'quatre', say: '**Quatre** is the number four. Which word is "too"?' }],
    why: '**Merci** is thank you, and it makes the no a kind one.' } },
  { kind: 'choose-one', before: scene('You have 4 €. You ask about a hat: **C\'est combien ?**\n\nThe seller says: **Cinq euros.**'), input: {
    prompt: 'What do you answer?', answer: 'dear',
    choices: [
      { id: 'dear', label: 'Merci, c\'est trop cher.' }, { id: 'four', label: 'Merci, quatre euros.', hint: 'That is what you have. Did she say **quatre**, or a number after it?' },
      { id: 'again', label: 'C\'est combien ?', hint: 'She has just told you. Which number did you hear?' },
    ],
    why: '**Cinq** is 5, and you have 4. You asked, understood and answered: a whole conversation.' } },
] }

/** For tools whose card cannot draw yet. */
export const PLAIN_MATHS: ExampleLesson = { name: 'Which Gym Is Cheaper?', pages: [
  { kind: 'keypad', before: scene('A gym asks 20 dollars to join, then 5 for each visit.'), input: {
    prompt: 'What do you pay for 3 visits, in dollars?', sameAs: '35', form: 'number',
    mistakes: [{ entry: '15', say: 'That is the visits alone. What did you pay on the first day?' }, { entry: '75', say: 'That pays the 20 again at every visit. You join once.' }],
    whyRight: '3 visits are $5 \\times 3 = 15$, and joining is 20 once. $15 + 20 = 35$.' } },
  { kind: 'keypad', before: scene('The same gym: 20 to join, then 5 for each visit.'), input: {
    prompt: 'And for 10 visits?', sameAs: '70', form: 'number',
    mistakes: [{ entry: '50', say: 'That is the visits alone. What else do you pay, once?' }, { entry: '250', say: 'That pays the 20 again at every visit. You join once.' }],
    whyRight: '$5 \\times 10 = 50$ for the visits, and 20 once: 70.' } },
  text('You did the same thing twice: 5 times the visits, and then 20. Write $x$ for the number of visits, and it works for any number: $5x + 20$.'),
  { kind: 'change-and-see', before: scene('Another gym is free to join and asks 10 a visit.'), input: {
    prompt: 'Slide to where both gyms cost the same.',
    controls: [{ name: 'visits', min: 0, max: 8 }],
    results: [{ name: 'joined', label: 'Join for 20, then 5', formula: '20 + 5 * visits', unit: '$' }, { name: 'free', label: 'Free to join, then 10', formula: '10 * visits', unit: '$' }],
    goal: 'joined = free',
    why: 'The free one starts lower and climbs faster, so it catches up. After that, joining pays off.' } },
  { kind: 'keypad', before: scene('Without sliding, one step a line:\n\n$10x = 5x + 20$\n\nTake $5x$ from both sides: $5x = 20$\n\nDivide both sides by 5: $x = 4$'), input: {
    prompt: 'Now you: $8x = 3x + 30$. What is $x$?', sameAs: '6', form: 'number',
    mistakes: [{ entry: '30/11', say: 'That adds $3x$ to $8x$. What do you do to both sides to clear it from the right?' }, { entry: '30', say: 'That is $5x$. How many is one $x$?' }],
    whyRight: 'Take $3x$ from both sides: $5x = 30$. Divide by 5: $x = 6$. Check: $48 = 18 + 30$.' } },
  { kind: 'choose-one', before: scene('Sam solves $7x = 4x + 12$.\n\nLine 1: $11x = 12$\n\nLine 2: $x = 12 \\div 11$'), input: {
    prompt: 'What went wrong in line 1?', answer: 'added',
    choices: [
      { id: 'added', label: 'Sam added $4x$ to one side only' }, { id: 'twelve', label: 'The 12 should be gone too', hint: 'Nothing was done to the 12 yet, so it may stay. Look at the $x$ terms.' },
      { id: 'divide', label: 'Sam should have divided by 7 first', hint: 'That is allowed, though it gets messy. Where did the 11 come from?' },
    ],
    why: 'To clear $4x$ on the right, take it from both sides: $3x = 12$, so $x = 4$.' } },
  { kind: 'keypad', before: scene('Plan A: 15 a month, and 2 for each gigabyte.\n\nPlan B: nothing a month, and 5 for each gigabyte.'), input: {
    prompt: 'At how many gigabytes do they cost the same?', sameAs: '5', form: 'number',
    mistakes: [{ entry: '3', say: 'That is 15 divided by 5. Plan A also asks 2 for each gigabyte: write both costs with $x$ first.' }, { entry: '15/7', say: 'That adds the 2 to the 5. Which side does each one stand on?' }],
    whyRight: '$5x = 2x + 15$, so $3x = 15$ and $x = 5$. Both cost 25 dollars.' } },
] }

const drawing = (picture: object) => [{ type: 'drawing', ...picture }]
/** One picture runs through it, and each page sends only what is new in it. */
const maths: ExampleLesson = { name: 'Which Gym Is Cheaper?', pages: [
  { kind: 'keypad', before: drawing({ says: 'Hill Gym. Joining costs 20 once, and each visit costs 5. There are 3 tickets.', values: { n: 3 }, draw: [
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
  { kind: 'keypad', before: drawing({ like: 0, says: 'The same gym, now with 10 tickets.', values: { n: 10 } }), input: {
    prompt: 'And for 10 visits?', sameAs: '10 \\times 5 + 20', form: 'number',
    mistakes: [
      { entry: '50', say: 'That pays for the 10 visits and leaves out joining.' },
      { entry: '250', say: 'That pays the 20 at every visit. The board says you join once.' },
    ],
    whyRight: 'Joining is still paid only once.\n5 × 10 + 20 = 70' } },
  { kind: 'take-hold', input: {
    prompt: 'Pull the row longer. Which number in the bill changes?',
    picture: { like: 0, says: 'A bill: 5 times 3, plus 20. The number of tickets can be changed, from 1 to 12.',
      values: { n: { from: 1, to: 12, start: 3, name: 'Tickets' } },
      draw: { 1: { hold: 'n', across: 12, more: 'solved', when: null }, 2: null, 3: { type: 'sum', says: '[5] × [{n}] + [20]', tap: 'part', when: 'not solved' }, 4: { type: 'sum', says: '5 × x + 20', when: 'solved' } } },
    goal: 'part_2 = 1',
    wrong: [
      { if: 'part_1 = 1', say: 'You tapped the price of one visit. The board keeps it at 5.' },
      { say: 'You tapped the price of joining. You pay it once, so it stays 20.' },
    ],
    why: 'Only the number of visits changes.\n**x** stands for any number of them.' } },
  { kind: 'text', before: drawing({ like: 2, says: 'The board of Hill Gym, a row of tickets that goes on, and the bill: 5x + 20.', values: { n: 3 }, draw: { 1: { hold: null, across: null, more: true }, 2: { says: '5x + 20', tap: null, when: null }, 3: null } }), input: { parts: [
    { say: 'You did the same sum twice, and only the number of visits changed.', on: 'n' },
    { say: 'So a letter can stand for it, and one line does for any number.', on: 'x' },
    { say: 'That letter is a **variable**.' },
  ] } },
  { kind: 'take-hold', input: {
    prompt: 'You go once. Tap the money you save at Lake Gym.',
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
      { say: 'That is 5. Hill Gym costs 25 for one visit, and Lake Gym costs 10.' },
    ],
    why: 'For one visit Lake Gym is 15 cheaper.' } },
  { kind: 'take-hold', input: {
    prompt: 'Stop where both gyms cost the same.',
    picture: { like: 4, says: 'Two bars show what each gym costs. At 1 visit Hill Gym costs 25 and Lake Gym 10. The number of visits can be changed, from 0 to 8.',
      values: { n: { from: 0, to: 8, start: 1, name: 'Visits' } },
      draw: { 1: null, 2: null, 3: null, 4: { type: 'bars', bars: [{ name: 'Hill Gym', value: '20 + 5 * n', color: 'blue' }, { name: 'Lake Gym', value: '10 * n', color: 'pink' }] }, 5: { type: 'row', of: 'ticket', count: 'n', across: 8, hold: 'n', color: 'ink', name: 'Visits' } } },
    goal: '20 + 5 * n = 10 * n',
    wrong: [
      { if: 'n < 4', say: 'Hill Gym still costs more here. The visits have not made up for the 20 yet.' },
      { say: 'Lake Gym costs more here. The two bars were level before this.' },
    ],
    why: 'At Hill Gym you save 5 on every visit.\n20 ÷ 5 = 4' } },
  { kind: 'take-hold', input: {
    prompt: 'Clear every x off the right. Keep the scale level.',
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
  { kind: 'keypad', before: drawing({ says: 'A scale in balance. On the left eight blocks of x. On the right three blocks of x, and one block of 30.', values: { x: 'if(checked, answer, 6)' }, draw: [
    { type: 'balance', left: [{ type: 'row', count: 8, across: 4, says: 'x', worth: 'x', color: 'pink' }], right: [{ type: 'row', count: 3, says: 'x', worth: 'x', color: 'blue' }, { type: 'row', count: 1, says: '30', worth: 30, color: 'blue' }] },
    { type: 'sum', says: '8x = 3x + 30', when: 'not checked' },
    { type: 'sum', says: "{8 * x} {if(level, '=', if(x > 6, '>', '<'))} {3 * x} + 30", when: 'checked' },
  ] }), input: {
    prompt: 'What is one x worth?', sameAs: '30 \\div (8 - 3)', form: 'number',
    mistakes: [
      { entry: '10', say: 'That shares 30 between the 3 x on the right. There are x on the left too.' },
      { entry: '30', say: 'That is what five x blocks are worth together.' },
      { entry: '30/11', say: 'You added the three x on the right to the eight. Take three from both sides instead.' },
      { entry: '30/8', say: 'You shared 30 among all eight x. Three of them stand against the three on the right.' },
    ],
    whyRight: '3x came off both sides, so 5x = 30.\n30 ÷ 5 = 6' } },
  { kind: 'keypad', before: drawing({ says: 'Plan A costs 15 a month and 2 for each gigabyte. Plan B has no monthly price and costs 5 for each gigabyte.', draw: [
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
    whyRight: 'With Plan A you save 3 on every gigabyte.\n15 ÷ 3 = 5' } },
] }

const puzzles: ExampleLesson = { name: 'Cross It Out', pages: [
  { kind: 'choose-one', before: scene('Four friends water a garden, one day each, Monday to Thursday.\n\nAmir is not on Monday. Amir is not on Thursday.'), input: {
    prompt: 'What is sure about Amir?', answer: 'two',
    choices: [
      { id: 'one', label: 'It is Tuesday', hint: 'Try Wednesday. Does either clue say no?' },
      { id: 'two', label: 'It is Tuesday or Wednesday' },
      { id: 'none', label: 'Nothing yet', hint: 'Two of the four days are crossed out. How many are left?' },
    ],
    why: 'Two of four days are out, so two are left. Nothing says which one yet.' } },
  { kind: 'solve-clues', input: {
    prompt: 'Now find the day of each friend.', things: ['Cleo', 'Amir', 'Dov', 'Bea'], places: ['Monday', 'Tuesday', 'Wednesday', 'Thursday'],
    clues: ['Amir is not Monday or Thursday', 'Cleo is not next to Dov'] } },
  text('No clue named the last days. You crossed out days until one was left, and then it was sure. Four places need three crosses.'),
  { kind: 'keypad', before: scene('Seven seats in a row, 1 to 7. Ida is not in 1, 2 or 3. She is not in 6.'), input: {
    prompt: 'How many seats can Ida still have?', sameAs: '3', form: 'number',
    mistakes: [{ entry: '4', say: 'That counts the seats crossed out. How many of the seven are left?' }],
    whyRight: 'Seats 1, 2, 3 and 6 are out. Seats 4, 5 and 7 are left, and that is 3.' } },
  { kind: 'choose-many', before: scene('Four talks, 1st to 4th. Kai speaks before Lena.'), input: {
    prompt: 'Which places can Lena have?', answers: ['b', 'c', 'd'],
    choices: [{ id: 'a', label: '1st', hint: 'Who would speak before her then?' }, { id: 'b', label: '2nd' }, { id: 'c', label: '3rd' }, { id: 'd', label: '4th' }],
    why: 'Somebody is before her, so 1st is out. Kai can always stand ahead in the others.' } },
  { kind: 'solve-clues', input: {
    prompt: 'Five shops, one on each floor. Which is where?', things: ['Books', 'Shoes', 'Toys', 'Hats', 'Tea'], places: ['Floor 1', 'Floor 2', 'Floor 3', 'Floor 4', 'Floor 5'],
    clues: ['Toys is not next to Books', 'Tea is after Hats'] } },
  { kind: 'choose-one', before: scene('Four runners, 1st to 4th, no ties.\n\nNoor is not 1st. Noor is not 2nd. Otto is 4th.'), input: {
    prompt: 'What is sure about Noor?', answer: 'third',
    choices: [
      { id: 'either', label: '3rd or 4th', hint: 'Her own two clues leave those. Who has 4th?' },
      { id: 'third', label: '3rd' },
      { id: 'none', label: 'Nothing yet', hint: 'Cross out each place that is taken or forbidden. What is left?' },
    ],
    why: 'Her own clues cross out 1st and 2nd, and Otto takes 4th. Only 3rd is left.' } },
] }

const science: ExampleLesson = { name: 'Cold After a Warm Swim', pages: [
  { kind: 'choose-one', before: scene('Ana and Ben climb out of a warm pool on a warm day. Ana dries herself at once. Ben stays wet.'), input: {
    prompt: 'Who feels colder after five minutes?', answer: 'ben',
    choices: [
      { id: 'ben', label: 'Ben' }, { id: 'ana', label: 'Ana', hint: 'Think of the last time you stood wet beside a pool. What did you reach for?' },
      { id: 'same', label: 'Both the same', hint: 'The pool and the air are the same for both. One thing is not.' },
    ],
    why: 'The only difference is the water on Ben, so the water must be what cools him.' } },
  { kind: 'change-and-see', before: scene('The pool was warm and the air is 25 °C. What makes Ben shiver?'), input: {
    prompt: 'Make it feel colder than 18 °C to Ben.',
    controls: [{ name: 'skin', choices: ['Dry', 'Wet'] }, { name: 'wind', min: 0, max: 30, step: 10, unit: 'km/h' }],
    results: [{ name: 'feels', label: 'Feels like', formula: "25 - if(skin = 'Wet', 4 + wind / 5, wind / 15)", unit: '°C' }],
    goal: 'feels < 18',
    why: 'Wind alone hardly cools dry skin. On wet skin it does, and the pool was warm all along.' } },
  text('Water on your skin slowly turns into gas and drifts away. That takes energy, and it takes it from you, as heat. This is called **evaporation**.'),
  { kind: 'put-in-order', input: {
    prompt: 'What happens to one drop on a warm arm?',
    items: [{ id: 'sits', label: 'The drop lies on warm skin' }, { id: 'takes', label: 'It takes in heat from the skin' }, { id: 'gas', label: 'With that energy it becomes a gas' }, { id: 'gone', label: 'The gas drifts off, and the heat goes with it' }],
    why: 'The drop can only leave once it has the energy, so the skin pays first.' } },
  { kind: 'keypad', before: [{ figure: { type: 'bars', title: 'Minutes until a wet towel is dry', bars: [{ label: 'Damp, still', value: 180 }, { label: 'Dry, still', value: 90 }, { label: 'Dry, windy', value: 30 }] } }], input: {
    prompt: 'In dry air, how many times faster does the towel dry with wind?', sameAs: '3', form: 'number',
    mistakes: [{ entry: '60', say: 'That is how many minutes the wind saves. How many times does 30 go into 90?' }, { entry: '6', say: 'That starts from the damp air. Which two bars are dry?' }],
    whyRight: '90 minutes without wind, 30 with it, and $90 \\div 30 = 3$. A wet swimmer loses heat faster in wind too.' } },
  { kind: 'fill-gaps', before: scene('In hot countries people keep water in clay pots. A little seeps through, so the outside is always wet.'), input: {
    prompt: 'Say why the water inside stays cool.', text: 'The wet outside turns into ___, and that takes ___ from the pot.',
    answers: ['gas', 'heat'], extra: ['ice', 'cold'],
    mistakes: [{ put: 'ice', say: 'It is a hot day. Where did the drop on your arm go?' }, { put: 'cold', say: 'The pot gets colder, so what must have left it?' }],
    why: 'The pot sweats, just as you do. The faster the water leaves, the more heat it takes along.' } },
  { kind: 'choose-one', before: scene('Mia says: "You only feel cold because pool water is cold."'), input: {
    prompt: 'Which test shows whether Mia is right?', answer: 'warm',
    choices: [
      { id: 'warm', label: 'Wet one arm with water as warm as skin' }, { id: 'ice', label: 'Wet one arm with ice water', hint: 'It would feel cold whoever is right. Which water takes away Mia\'s reason?' },
      { id: 'long', label: 'Stay in the pool for longer', hint: 'Under water nothing evaporates from you. What happens after getting out?' },
    ],
    why: 'If the arm still turns cold, cold water cannot be the reason. It does turn cold: try it.' } },
] }

const history: ExampleLesson = { name: 'The Street Cut in Two', pages: [
  { kind: 'choose-one', before: [{ text: 'It is August 1961, and you govern East Germany. One party rules here. In Berlin, anybody can still walk across the street into the West, where elections are free.' }, { figure: { type: 'bars', title: 'People who left for the West, in thousands', bars: [{ label: '1959', value: 144 }, { label: '1960', value: 199 }, { label: 'Part of 1961', value: 155 }] } }], input: {
    prompt: 'What do these numbers tell you?', answer: 'faster',
    choices: [
      { id: 'faster', label: 'People are leaving faster than ever' }, { id: 'better', label: 'It got better in 1961', hint: 'The last bar stops on 13 August. What would a whole year have come to?' },
      { id: 'steady', label: 'About the same leave each year', hint: 'Compare the first two bars, then look at how short the last year still is.' },
    ],
    why: '155 thousand in under eight months is on the way to about 250 thousand in a year.' } },
  { kind: 'choose-one', before: scene('Your police send a report. Many of those who leave are young. Many are doctors, teachers and engineers.'), input: {
    prompt: 'What worries you most?', answer: 'work',
    choices: [
      { id: 'work', label: 'Who will run the hospitals and factories' }, { id: 'homes', label: 'Where they will all find homes', hint: 'That is the West\'s trouble now. What is missing in your own towns?' },
      { id: 'old', label: 'That only the old are leaving', hint: 'Read the report again. How old are they, and what is their work?' },
    ],
    why: 'A country that loses its doctors and engineers is soon in trouble, whoever governs it.' } },
  text('On Sunday 13 August 1961, soldiers rolled barbed wire across the streets of Berlin. By evening most people could no longer cross. The wire became the **Berlin Wall**, and it stood for 28 years.'),
  { kind: 'fill-gaps', input: {
    prompt: 'Say why the government acted that summer.', text: 'So many ___ were leaving that East Germany ___, so it closed the way ___.',
    answers: ['trained workers', 'could not run well', 'out'], extra: ['soldiers', 'in'],
    mistakes: [{ put: 'soldiers', say: 'Think of the hospitals and factories. Whose work was missing?' }, { put: 'in', say: 'Which way were people walking?' }],
    why: 'It was losing the people it needed most, and Berlin was the last easy way to go.' } },
  { kind: 'put-in-order', input: {
    prompt: 'Each of these led to the next. Put them in order.',
    items: [{ id: 'split', label: 'The winners of a war split Germany in two' }, { id: 'differ', label: 'Life in the two halves grows apart' }, { id: 'leave', label: 'Trained people leave through Berlin' }, { id: 'short', label: 'Hospitals and factories run short' }, { id: 'wall', label: 'The government closes the border' }],
    why: 'Nobody leaves before there are two halves to choose between, and nobody builds a wall before people leave.' } },
  { kind: 'choose-one', before: scene('East Germany\'s government called it a wall of protection, against enemies in the West.'), input: {
    prompt: 'Which fact speaks most strongly against that?', answer: 'guards',
    choices: [
      { id: 'guards', label: 'Its guards watched for people going west' }, { id: 'night', label: 'It was begun at night', hint: 'That shows it was meant as a surprise. It does not show who was being stopped.' },
      { id: 'families', label: 'It divided families', hint: 'True and cruel, but a wall against enemies would do that too. Who was it stopping?' },
    ],
    why: 'A wall against enemies watches those who come in. This one stopped its own people from getting out.' } },
  { kind: 'fill-gaps', before: scene('A classmate writes: "The Wall went up in one night. It shows how strong East Germany was."'), input: {
    prompt: 'Finish your answer.', text: 'It was built to keep its own ___ from ___. A strong country need not do that.',
    answers: ['people', 'leaving'], extra: ['enemies', 'entering'],
    mistakes: [{ put: 'enemies', say: 'The guards watched for people going west. Were those enemies?' }, { put: 'entering', say: 'Which way did the doctors and teachers go?' }],
    why: 'Force can close a street in a night. That people had to be kept in is the sign of what was missing.' } },
] }

export const EXAMPLE_LESSONS: Record<Way, ExampleLesson> = { code, language, maths, puzzles, science, history, writing: history, other: science }
