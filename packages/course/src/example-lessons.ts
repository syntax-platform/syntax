// One whole lesson for each way of teaching, handed out before an AI writes its first. A rule says what to do; a small
// AI follows what it has seen done. Each is about something few people ask for, so that it is not copied for its words.
// test/example-lessons.test.ts holds them to the rules every course is held to, and stricter: not one remark.
import type { Level } from './level.js'
import type { Way } from './plan.js'

interface ExampleLesson { name: string; /** Who it is written for, so that a course for others is told to go to its own level. */ level: Level; pages: { kind: string; input: Record<string, unknown>; before?: Record<string, unknown>[] }[] }

const text = (...paragraphs: string[]) => ({ kind: 'text', input: { body: paragraphs.join('\n\n') } })
const python = (code: string, said?: string) => [...(said ? [{ text: said }] : []), { figure: { type: 'code', language: 'python', code } }]
const scene = (said: string) => [{ text: said }]

const code: ExampleLesson = { name: 'Free Delivery', level: 'beginner', pages: [
  { kind: 'choose-one', before: python('total = 25\nif total > 20:\n    print("Free delivery")\nprint("Thank you")', 'A shop\'s program. Somebody spends 25.'), input: {
    prompt: 'What does the screen show?', answer: 'both',
    choices: [
      { id: 'both', label: 'Free delivery, then Thank you' },
      { id: 'thanks', label: 'Only Thank you', hint: 'You skipped the line under `if`. Is 25 more than 20?' },
      { id: 'free', label: 'Only Free delivery', hint: 'You stopped after the `if`. The last line is not pushed in under it.' },
    ],
    why: '25 is more than 20, so Free delivery shows. The last line runs too.' } },
  { kind: 'choose-one', before: python('total = 12\nif total > 20:\n    print("Free delivery")\nprint("Thank you")', 'The next person spends 12.'), input: {
    prompt: 'What does the screen show now?', answer: 'thanks',
    choices: [
      { id: 'both', label: 'Free delivery, then Thank you', hint: 'You let the first message through. `total` is 12 now.' },
      { id: 'thanks', label: 'Only Thank you' },
      { id: 'none', label: 'Nothing at all', hint: 'You let the `if` stop everything. It holds back only the line under it.' },
    ],
    why: '12 is not more than 20, so Python skips the line under `if` and goes on to the last one.' } },
  text(
    'An **`if`** asks about `total`. On yes, Python goes into the lines pushed in under it. On no, it jumps to the next line at the edge.',
    '`print("Thank you")` stands at the edge, so both ways lead to it.',
  ),
  { kind: 'keypad', before: python('total = 18\nif total > 20:\n    fee = 0\nelse:\n    fee = 4\nprint(total + fee)', '`else` is for every other time.'), input: {
    prompt: 'What number does this print?', sameAs: '22', form: 'number',
    mistakes: [{ entry: '18', say: 'You added no fee. Is 18 more than 20?' }, { entry: '4', say: 'That is the fee alone. What does `print` add to it?' }],
    whyRight: '18 is not more than 20, so the fee is 4, and 18 + 4 is 22.' } },
  { kind: 'fill-gaps', input: {
    prompt: 'Build the prices of a pool: over 12 pays 9, everybody else pays 5.', language: 'python', text: '___ age > 12:\n    price = 9\n___:\n    price = 5',
    answers: ['if', 'else'], extra: ['print', 'age'],
    mistakes: [{ put: 'print', say: '`print` would show something, and nothing would be asked.' }, { put: 'age', say: '`age` is the number being asked about. Which word does the asking?' }],
    why: '`if` asks about the age, and `else` takes everybody who is not over 12.' } },
  { kind: 'choose-one', before: python('total = 20\nif total > 20:\n    print("Free delivery")\nelse:\n    print("Delivery: 4")', 'The sign in the shop says: free delivery **from 20**.'), input: {
    prompt: 'Somebody spends exactly 20. What do they see?', answer: 'pays',
    choices: [
      { id: 'free', label: 'Free delivery', hint: 'That is what the sign says. The program asks whether 20 is more than 20.' },
      { id: 'pays', label: 'Delivery: 4' },
      { id: 'none', label: 'Nothing, 20 is neither', hint: 'You left 20 out of both. `else` takes every time the `if` says no.' },
    ],
    why: '20 is not more than 20, so the program asks for 4. The sign promised free delivery, so the program has a bug.' } },
  { kind: 'fill-gaps', before: scene('`>` means more than. `>=` means that much **or** more.'), input: {
    prompt: 'Mend the program so that it does what the sign says.', language: 'python', text: 'if total ___ 20:\n    print("Free delivery")',
    answers: ['>='], extra: ['>', '<'],
    mistakes: [{ put: '>', say: 'It said `>` before, and 20 still paid.' }, { put: '<', say: 'Now 12 goes free and 25 pays.' }],
    why: 'With `>=`, 20 counts too.' } },
  { kind: 'put-in-order', input: {
    prompt: 'Build a game that shows gold from 50 points.',
    items: [
      { id: 'points', label: '`points = 50`' }, { id: 'if', label: '`if points >= 50:`' }, { id: 'gold', label: '`    print("Gold!")`' },
      { id: 'else', label: '`else:`' }, { id: 'on', label: '`    print("Keep going")`' },
    ],
    why: '`points` needs a value before `if` can ask about it. Each message stands under its own case.' } },
] }

const language: ExampleLesson = { name: 'Is That Too Much?', level: 'beginner', pages: [
  { kind: 'choose-one', before: scene('A market in France. You point at a cheese and say:\n\n**C\'est combien ?** (say kohm-BYAN)\n\nThe seller holds up two fingers: **Deux euros.**'), input: {
    prompt: 'What did you ask her?', answer: 'much',
    choices: [
      { id: 'much', label: 'How much is it?' }, { id: 'good', label: 'Is it good?', hint: 'That asks about taste. She answered with a price.' },
      { id: 'two', label: 'Two of these, please', hint: 'The **two** was hers, and it was the price.' },
    ],
    why: 'She answered **deux euros**, two euros, so you had asked the price.' } },
  { kind: 'fill-gaps', before: scene('Next you like a scarf. There is no price on it.'), input: {
    prompt: 'Ask her what the scarf costs.', text: '___ ___ ?', answers: ['C\'est', 'combien'], extra: ['Deux', 'euros'],
    mistakes: [{ put: 'Deux', say: '**Deux** is two. That was her answer at the cheese.' }, { put: 'euros', say: '**Euros** names the money and asks nothing.' }],
    why: '**C\'est combien ?** works for anything you can point at.' } },
  text(
    '**C\'est** is "it is", and **combien** is "how much".',
    'Nothing in the question names the scarf, so your finger has to. The same words then work for a cheese, a scarf or a hat.',
  ),
  { kind: 'match-pairs', before: scene('She counts coins into your hand: **un** (uhn), **deux** (duh), **trois** (trwah), **quatre** (KAT-ruh), **cinq** (sank).'), input: {
    prompt: 'You hear these prices. What do you pay?',
    pairs: [{ id: 'five', left: 'Cinq euros', right: '5 €' }, { id: 'two', left: 'Deux euros', right: '2 €' }, { id: 'four', left: 'Quatre euros', right: '4 €' }, { id: 'three', left: 'Trois euros', right: '3 €' }],
    why: 'She counted from one to five, so **cinq** is 5 and **deux** is 2.' } },
  { kind: 'choose-one', before: scene('You: **C\'est combien ?**\n\nSeller: **Quatre euros.**\n\nYou look into your purse and find two. She asks kindly: **C\'est trop cher ?** (troh SHEHR)'), input: {
    prompt: 'What does she want to know?', answer: 'dear',
    choices: [
      { id: 'dear', label: 'Is it too expensive?' }, { id: 'how', label: 'How many do you want?', hint: 'That asks for a number. She is looking at your two coins.' },
      { id: 'four', label: 'Did you hear me say four?', hint: 'You are still at the **quatre** from before. There is no number in what she says now.' },
    ],
    why: '**Trop** means too and **cher** means expensive. It costs 4 € and you have 2 €.' } },
  { kind: 'fill-gaps', input: {
    prompt: 'Say no in a friendly way: thank you, it is too expensive.', text: '___, c\'est ___ cher.',
    answers: ['Merci', 'trop'], extra: ['combien', 'quatre'],
    mistakes: [{ put: 'combien', say: '**Combien** asks how much, and you know that already.' }, { put: 'quatre', say: 'That says "it is four expensive".' }],
    why: '**Merci** is thank you, and **trop cher** is too expensive.' } },
  { kind: 'choose-one', before: scene('You have 4 €. You ask about a hat: **C\'est combien ?**\n\nThe seller says: **Cinq euros.**'), input: {
    prompt: 'What do you answer?', answer: 'dear',
    choices: [
      { id: 'dear', label: 'Merci, c\'est trop cher.' }, { id: 'four', label: 'Merci, quatre euros.', hint: 'You told her four. She said **cinq**.' },
      { id: 'again', label: 'C\'est combien ?', hint: 'You asked again, and she has just told you: **cinq euros**.' },
    ],
    why: '**Cinq** is 5 and you have 4, so it is too expensive.' } },
] }

/** For tools whose card cannot draw yet. */
export const PLAIN_MATHS: ExampleLesson = { name: 'Which Gym Is Cheaper?', level: 'middle-school', pages: [
  { kind: 'keypad', before: scene('A gym asks 20 dollars to join, then 5 for each visit.'), input: {
    prompt: 'What do you pay for 3 visits, in dollars?', sameAs: '35', form: 'number',
    mistakes: [{ entry: '15', say: 'That pays for the 3 visits and leaves out joining.' }, { entry: '75', say: 'That pays the 20 at every visit. You join once.' }],
    whyRight: 'You pay 5 again at every visit, but 20 only once.\n$5 \\times 3 + 20 = 35$' } },
  { kind: 'keypad', before: scene('The same gym: 20 to join, then 5 for each visit.'), input: {
    prompt: 'And for 10 visits?', sameAs: '70', form: 'number',
    mistakes: [{ entry: '50', say: 'That pays for the 10 visits and leaves out joining.' }, { entry: '250', say: 'That pays the 20 at every visit. You join once.' }],
    whyRight: '7 visits more cost $7 \\times 5 = 35$ more. The 20 for joining is paid already.\n$5 \\times 10 + 20 = 70$' } },
  text(
    'Write $x$ for the number of visits, whatever it turns out to be.',
    'Each visit adds 5, so $x$ visits add $5x$. You join once, so 20 is added once:',
    '$5x + 20$',
  ),
  { kind: 'keypad', before: scene('Another gym is free to join and asks 10 a visit. The first one still asks 20 to join, then 5 a visit.'), input: {
    prompt: 'For 1 visit, how many dollars cheaper is the free gym?', sameAs: '15', form: 'number',
    mistakes: [{ entry: '5', say: 'That compares one visit alone. The first gym also asks 20 for joining.' }, { entry: '10', say: 'That is what the free gym costs. How much is the other one?' }],
    whyRight: 'Joining puts the first gym 20 behind, and one visit there wins back 5.\n$20 - 5 = 15$' } },
  { kind: 'keypad', before: scene('The same two gyms: 20 to join and 5 a visit, or free to join and 10 a visit.'), input: {
    prompt: 'At how many visits do both cost the same?', sameAs: '4', form: 'number',
    mistakes: [{ entry: '2', say: 'At 2 visits the free gym costs 20, which pays only for joining the other one.' }],
    whyRight: 'The first gym starts 20 behind, and each visit wins back 5, because it costs 5 and not 10.\n$20 \\div 5 = 4$' } },
  { kind: 'keypad', before: scene('The same two gyms with letters, one step a line:\n\n$10x = 5x + 20$\n\nTake $5x$ from both sides: $5x = 20$\n\nDivide both sides by 5: $x = 4$'), input: {
    prompt: 'Now you: $8x = 3x + 30$. What is $x$?', sameAs: '6', form: 'number',
    mistakes: [{ entry: '30/11', say: 'You added $3x$ to the left, and it still stands on the right.' }, { entry: '30', say: 'That is $5x$. You want one $x$.' }],
    whyRight: '$3x$ is on both sides, so it can go from both: $5x = 30$\nFive $x$ share the 30: $x = 6$' } },
  { kind: 'choose-one', before: scene('Somebody solved $7x = 4x + 12$ like this.\n\nLine 1: $11x = 12$\n\nLine 2: $x = 12 \\div 11$'), input: {
    prompt: 'What went wrong in line 1?', answer: 'added',
    choices: [
      { id: 'added', label: '$4x$ was added to one side only' }, { id: 'twelve', label: 'The 12 should be gone too', hint: 'Nothing has been done to the 12 yet, so it may stay. Look at the $x$ terms.' },
      { id: 'divide', label: 'It should start by dividing by 7', hint: 'Dividing by 7 first works too. Where did the 11 come from?' },
    ],
    why: 'Take $4x$ from both sides: $3x = 12$, so $x = 4$.' } },
  { kind: 'keypad', before: scene('Plan A: 15 a month, and 2 for each gigabyte.\n\nPlan B: nothing a month, and 5 for each gigabyte.'), input: {
    prompt: 'At how many gigabytes do they cost the same?', sameAs: '5', form: 'number',
    mistakes: [{ entry: '3', say: 'You divided 15 by 5 and left out the 2 that plan A asks for each gigabyte.' }, { entry: '15/7', say: 'You added the 2 to the 5, and they belong to different plans.' }],
    whyRight: 'Both cost the same: $5x = 2x + 15$\nTake $2x$ from both sides: $3x = 15$\nDivide by 3: $x = 5$' } },
] }

const drawing = (picture: object) => [{ type: 'drawing', ...picture }]
/** One picture runs through it, and each page sends only what is new in it. */
const maths: ExampleLesson = { name: 'Which Gym Is Cheaper?', level: 'middle-school', pages: [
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
    why: 'Only the number of visits changes.' } },
  { kind: 'text', before: drawing({ like: 1, says: 'The board of Hill Gym, a row of tickets that goes on, and the bill: 5x + 20.', values: { n: 3 }, draw: { 1: { hold: null, across: null, more: true }, 2: { says: '5x + 20', tap: null, when: null }, 3: null } }), input: { parts: [
    { say: 'What is the x doing in this bill?', on: 'x' },
    { say: 'It stands for the number of visits, whatever that is. So one line works out every bill.', on: 'n' },
    { say: 'A letter like that is a **variable**.' },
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
      { say: 'The prices of a visit are 5 apart. But Hill Gym also takes 20 to join.' },
    ],
    why: 'For one visit Lake Gym is 15 cheaper.' } },
  { kind: 'take-hold', input: {
    prompt: 'Both gyms cost the same here. Clear every x off the right, and keep it level.',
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
    whyRight: 'Each gigabyte on Plan A wins back 3 of the 15.\n15 ÷ 3 = 5' } },
] }

const puzzles: ExampleLesson = { name: 'Cross It Out', level: 'beginner', pages: [
  { kind: 'choose-one', before: scene('Four friends water a garden, one day each, Monday to Thursday.\n\nAmir is not on Monday. Amir is not on Thursday.'), input: {
    prompt: 'What is sure about Amir?', answer: 'two',
    choices: [
      { id: 'one', label: 'It is Tuesday', hint: 'You settled on Tuesday. Does either clue cross out Wednesday?' },
      { id: 'two', label: 'It is Tuesday or Wednesday' },
      { id: 'none', label: 'Nothing yet', hint: 'The clues cross out Monday and Thursday.' },
    ],
    why: 'Monday and Thursday are crossed out. Tuesday and Wednesday are left.' } },
  { kind: 'fill-gaps', before: scene('The same four friends. Amir is not on Monday or Thursday.\n\nOne clue more: Bea has Wednesday.'), input: {
    prompt: 'Which day is Amir\'s now?', text: 'Amir waters on ___.', answers: ['Tuesday'], extra: ['Monday', 'Wednesday', 'Thursday'],
    mistakes: [{ put: 'Wednesday', say: 'That day is Bea\'s, and each friend has a day alone.' }, { put: 'Monday', say: 'The first clue crosses out Monday for Amir.' }, { put: 'Thursday', say: 'The first clue crosses out Thursday for Amir.' }],
    why: 'Tuesday and Wednesday were left for Amir. Bea takes Wednesday, so only Tuesday is left.' } },
  { kind: 'match-pairs', before: scene('Amir has Tuesday and Bea has Wednesday.\n\nThe last clue: Cleo is not on Monday.'), input: {
    prompt: 'Give every friend a day.',
    pairs: [{ id: 'cleo', left: 'Cleo', right: 'Thursday' }, { id: 'amir', left: 'Amir', right: 'Tuesday' }, { id: 'dov', left: 'Dov', right: 'Monday' }, { id: 'bea', left: 'Bea', right: 'Wednesday' }],
    why: 'Monday and Thursday are left, and Cleo cannot have Monday. So Cleo has Thursday, and Monday goes to Dov.' } },
  text(
    'No two friends share a day. So the day you give to one is crossed out for all the others, and that can leave one of them with a single day.',
    'That\'s how a clue about Bea settled Amir. After each day you give away, look at the others again.',
  ),
  { kind: 'keypad', before: scene('Seven seats in a row, 1 to 7. Ida is not in 1, 2 or 3. She is not in 6.'), input: {
    prompt: 'How many seats can Ida still have?', sameAs: '3', form: 'number',
    mistakes: [{ entry: '4', say: 'You counted the seats that are crossed out.' }],
    whyRight: 'Seats 1, 2, 3 and 6 are out. That leaves 4, 5 and 7, so 3 seats.' } },
  { kind: 'choose-many', before: scene('Four talks, 1st to 4th. Kai speaks before Lena.'), input: {
    prompt: 'Which places can Lena have?', answers: ['b', 'c', 'd'],
    choices: [{ id: 'a', label: '1st', hint: 'You put Lena first, and Kai speaks before her.' }, { id: 'b', label: '2nd' }, { id: 'c', label: '3rd' }, { id: 'd', label: '4th' }],
    why: 'Kai speaks before her, so 1st is out. In 2nd, 3rd or 4th there is room for Kai ahead of her.' } },
  { kind: 'put-in-order', before: scene('Five shops, one on each floor.\n\nTea is on floor 3. Toys is right above Tea.\n\nBooks is not on floor 1 or floor 5. Hats is above Shoes.'), input: {
    prompt: 'Put the shops in order, floor 1 first.',
    items: [{ id: 'shoes', label: 'Shoes' }, { id: 'books', label: 'Books' }, { id: 'tea', label: 'Tea' }, { id: 'toys', label: 'Toys' }, { id: 'hats', label: 'Hats' }],
    why: 'Tea is 3 and Toys is 4, so 1, 2 and 5 are left. Books can only be 2. Hats is above Shoes, so Hats is 5 and Shoes is 1.' } },
  { kind: 'choose-one', before: scene('Four runners, 1st to 4th, no ties.\n\nNoor is not 1st. Noor is not 2nd. Otto is 4th.'), input: {
    prompt: 'What is sure about Noor?', answer: 'third',
    choices: [
      { id: 'either', label: '3rd or 4th', hint: 'That uses the two clues about Noor. Which place does Otto take?' },
      { id: 'third', label: '3rd' },
      { id: 'none', label: 'Nothing yet', hint: 'The three clues cross out three of the four places.' },
    ],
    why: 'Noor is not 1st or 2nd, and Otto is 4th. Only 3rd is left.' } },
] }

const science: ExampleLesson = { name: 'Cold After a Warm Swim', level: 'middle-school', pages: [
  { kind: 'choose-one', before: scene('Ana and Ben climb out of a warm pool on a warm day. Ana dries herself at once. Ben stays wet.'), input: {
    prompt: 'Who feels colder after five minutes?', answer: 'ben',
    choices: [
      { id: 'ben', label: 'Ben' }, { id: 'ana', label: 'Ana', hint: 'Ana is dry. Think of standing wet beside a pool.' },
      { id: 'same', label: 'Both the same', hint: 'The air is the same for both. Their skin is not.' },
    ],
    why: 'The only difference is the water on Ben, so the water must be cooling him.' } },
  { kind: 'choose-one', before: scene('A dry thermometer hangs beside the pool. It shows 25 °C, as warm as the air. Somebody turns a fan on it.'), input: {
    prompt: 'What does the thermometer show now?', answer: 'same',
    choices: [
      { id: 'same', label: 'Still 25 °C' }, { id: 'less', label: 'Less than 25 °C', hint: 'A fan feels cool on you, but your skin is damp. The thermometer is dry.' },
      { id: 'more', label: 'More than 25 °C', hint: 'That needs air warmer than 25 °C, and the fan only moves the air that is there.' },
    ],
    why: 'The air that blows on it is 25 °C too. Wind alone does not make a dry thing colder than the air.' } },
  { kind: 'put-in-order', before: scene('Three thermometers in the same air of 25 °C. Two of them have a wet cloth round them.'), input: {
    prompt: 'Which shows least? Put the coldest first.',
    items: [{ id: 'both', label: 'Wet, with a fan' }, { id: 'wet', label: 'Wet, no fan' }, { id: 'dry', label: 'Dry, with a fan' }],
    why: 'The dry one stays at 25 °C. Both wet ones fall below it, and the fan makes the wet one colder still.' } },
  text(
    'Some particles in the water move faster than others, and only the fastest break away as a gas. That is **evaporation**.',
    'The slow ones stay, so the water gets colder and takes heat from the skin. Wind carries the gas off before it can fall back, so more gets away.',
  ),
  { kind: 'put-in-order', input: {
    prompt: 'What happens to one drop on a warm arm?',
    items: [{ id: 'sits', label: 'The drop lies on warm skin' }, { id: 'takes', label: 'It takes in heat from the skin' }, { id: 'gas', label: 'With that energy it becomes a gas' }, { id: 'gone', label: 'The gas drifts off, and the heat goes with it' }],
    why: 'The drop needs energy to become a gas, and it gets it from the skin.' } },
  { kind: 'keypad', before: [{ figure: { type: 'bars', title: 'Minutes until a wet towel is dry', bars: [{ label: 'Damp, still', value: 180 }, { label: 'Dry, still', value: 90 }, { label: 'Dry, windy', value: 30 }] } }], input: {
    prompt: 'In dry air, how many times faster does the towel dry with wind?', sameAs: '3', form: 'number',
    mistakes: [{ entry: '60', say: 'That is 90 take away 30, the minutes saved. How many times does 30 go into 90?' }, { entry: '6', say: 'You started from the bar for damp air. Both bars you need are dry.' }],
    whyRight: '90 minutes without wind and 30 with it: $90 \\div 30 = 3$.' } },
  { kind: 'fill-gaps', before: scene('In hot countries people keep water in clay pots. A little seeps through, so the outside is always wet.'), input: {
    prompt: 'Say why the water inside stays cool.', text: 'The wet outside turns into ___, and that takes ___ from the pot.',
    answers: ['gas', 'heat'], extra: ['ice', 'cold'],
    mistakes: [{ put: 'ice', say: 'Nothing freezes on a hot day. What did the drop on the arm turn into?' }, { put: 'cold', say: 'The pot gets colder, so it has lost something. It has not lost cold.' }],
    why: 'The water leaves as a gas and takes heat from the pot, as the drop did from the arm.' } },
  { kind: 'choose-one', before: scene('Somebody says: "You only feel cold because pool water is cold."'), input: {
    prompt: 'Which test shows whether that is true?', answer: 'warm',
    choices: [
      { id: 'warm', label: 'Wet one arm with water as warm as skin' }, { id: 'ice', label: 'Wet one arm with ice water', hint: 'Ice water would feel cold anyway, so that tells you nothing.' },
      { id: 'long', label: 'Stay in the pool for longer', hint: 'Nothing evaporates under water. The cold comes after getting out.' },
    ],
    why: 'This water is not cold, so if the arm still turns cold, something else is cooling it. Try it.' } },
] }

const history: ExampleLesson = { name: 'The Street Cut in Two', level: 'middle-school', pages: [
  { kind: 'choose-one', before: [{ text: 'It is August 1961, and you govern East Germany. One party rules here. In Berlin, anybody can still walk across the street into the West, where elections are free.' }, { figure: { type: 'bars', title: 'People who left for the West, in thousands', bars: [{ label: '1959', value: 144 }, { label: '1960', value: 199 }, { label: 'Part of 1961', value: 155 }] } }], input: {
    prompt: 'What do these numbers tell you?', answer: 'faster',
    choices: [
      { id: 'faster', label: 'People are leaving faster than ever' }, { id: 'better', label: 'It got better in 1961', hint: 'The last bar is not a whole year. It stops on 13 August.' },
      { id: 'steady', label: 'About the same leave each year', hint: 'The second bar is 55 thousand higher than the first.' },
    ],
    why: '155 thousand in under eight months would make about 250 thousand in a year.' } },
  { kind: 'choose-one', before: scene('Your police send a report. Many of those who leave are young. Many are doctors, teachers and engineers.'), input: {
    prompt: 'What worries you most?', answer: 'work',
    choices: [
      { id: 'work', label: 'Who will run the hospitals and factories' }, { id: 'homes', label: 'Where they will all find homes', hint: 'That is the West\'s problem. What is missing in your own towns?' },
      { id: 'old', label: 'That only the old are leaving', hint: 'The report says that many of them are young.' },
    ],
    why: 'Hospitals need the doctors and factories need the engineers, and both are leaving.' } },
  text(
    'East Germany shut its border in 1952. But half of Berlin was the West\'s, so crossing a street still got you out.',
    'So on 13 August 1961 the government ran barbed wire through the city. It became the **Berlin Wall**.',
  ),
  { kind: 'fill-gaps', input: {
    prompt: 'Say why the government acted that summer.', text: 'So many ___ were leaving that East Germany ___, so it closed the way ___.',
    answers: ['trained workers', 'could not run well', 'out'], extra: ['soldiers', 'in'],
    mistakes: [{ put: 'soldiers', say: 'The soldiers stayed, and they closed the streets.' }, { put: 'in', say: 'Hardly anybody was coming in.' }],
    why: 'It was losing the people it needed most, and Berlin was the last easy way out.' } },
  { kind: 'put-in-order', input: {
    prompt: 'Each of these led to the next. Put them in order.',
    items: [{ id: 'split', label: 'The winners of a war split Germany in two' }, { id: 'differ', label: 'Life in the two halves grows apart' }, { id: 'leave', label: 'Trained people leave through Berlin' }, { id: 'short', label: 'Hospitals and factories run short' }, { id: 'wall', label: 'The government closes the border' }],
    why: 'Nobody can leave one half before there are two, and nobody closes a border that people are not crossing.' } },
  { kind: 'choose-one', before: scene('East Germany\'s government called it a wall of protection, against enemies in the West.'), input: {
    prompt: 'Which fact speaks most strongly against that?', answer: 'guards',
    choices: [
      { id: 'guards', label: 'Its guards watched for people going west' }, { id: 'night', label: 'It was begun at night', hint: 'That shows it was meant as a surprise. Who was being stopped?' },
      { id: 'families', label: 'It divided families', hint: 'A wall against enemies would do that too.' },
    ],
    why: 'Guards against enemies watch for people coming in. These watched their own people going out.' } },
  { kind: 'fill-gaps', before: scene('A classmate writes: "The Wall went up in one night. It shows how strong East Germany was."'), input: {
    prompt: 'Answer your classmate: what was the wall for?', text: 'It was built to keep its own ___ from ___.',
    answers: ['people', 'leaving'], extra: ['enemies', 'entering'],
    mistakes: [{ put: 'enemies', say: 'That is what the government said. The guards watched for people going west.' }, { put: 'entering', say: 'You have them coming in. The doctors and teachers were going the other way.' }],
    why: 'The guards were there because East Germany\'s own people were leaving.' } },
] }

export const EXAMPLE_LESSONS: Record<Way, ExampleLesson> = { code, language, maths, puzzles, science, history, writing: history, other: science }
