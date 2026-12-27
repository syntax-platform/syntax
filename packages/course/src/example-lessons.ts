// One whole lesson for each way of teaching, handed out before an AI writes its first. A rule says what to do; a small
// AI follows what it has seen done. Each is about something few people ask for, so that it is not copied for its words.
// test/example-lessons.test.ts holds them to the rules every course is held to, and stricter: not one remark.
import type { Level } from './level.js'
import type { Way } from './plan.js'

interface ExampleLesson { name: string; /** Who it is written for, so that a course for others is told to go to its own level. */ level: Level; pages: { kind: string; input: Record<string, unknown>; before?: Record<string, unknown>[] }[] }

const text = (...paragraphs: string[]) => ({ kind: 'text', input: { body: paragraphs.join('\n\n') } })
const python = (code: string, said?: string) => [...(said ? [{ text: said }] : []), { figure: { type: 'code', language: 'python', code } }]
/** Syntax runs it: above a question once the answer is checked, and beside words as it ends. */
const program = (code: string) => [{ figure: { type: 'program', language: 'python', code } }]
const scene = (said: string) => [{ text: said }]

const code: ExampleLesson = { name: 'Free Delivery', level: 'beginner', pages: [
  { kind: 'choose-one', before: program('total = 25\nif total > 20:\n    print("Free delivery")\nprint("Thank you")'), input: {
    prompt: 'What does this shop\'s screen show?', answer: 'both',
    choices: [
      { id: 'both', label: 'Free delivery, then Thank you' },
      { id: 'thanks', label: 'Only Thank you', hint: 'You skipped the line under `if`. Is 25 more than 20?' },
      { id: 'free', label: 'Only Free delivery', hint: 'You stopped after the `if`. The last line is not pushed in under it.' },
    ],
    why: '25 is more than 20, so Free delivery shows. The last line runs too.' } },
  { kind: 'run-code', input: {
    prompt: 'Make the screen say only Thank you.', language: 'python', code: 'total = ___\nif total > 20:\n    print("Free delivery")\nprint("Thank you")',
    holes: [{ answer: '12', others: [{ put: '21', say: '21 is more than 20 too, so Free delivery came.' }, { put: '25', say: 'That is the 25 from before, so Free delivery came again.' }] }],
    why: '12 is not more than 20, so Python skips the line under `if` and goes on to the last one.' } },
  { kind: 'text', before: program('total = 12\nif total > 20:\n    print("Free delivery")\nprint("Thank you")'), input: { parts: [
    { say: 'Why does Thank you show every time?', on: 'print("Thank you")' },
    { say: 'An **`if`** asks: is `total` more than 20? The line pushed in under it waits for a yes.', on: 'print("Free delivery")' },
    { say: 'This one is not pushed in, so it never waits.', on: 'print("Thank you")' },
  ] } },
  { kind: 'keypad', before: program('total = 18\nif total > 20:\n    fee = 0\nelse:\n    fee = 4\nprint(total + fee)'), input: {
    prompt: '`else` is for every other time. What number does this print?', sameAs: '22', form: 'number',
    mistakes: [{ entry: '18', say: 'You added no fee. Is 18 more than 20?' }, { entry: '4', say: 'That is the fee alone. What does `print` add to it?' }],
    whyRight: '18 is not more than 20, so the fee is 4, and 18 + 4 is 22.' } },
  { kind: 'run-code', input: {
    prompt: 'Make everybody over 12 pay 9, and everybody else 5.', language: 'python', code: 'age = 12\nif age > ___:\n    price = 9\nelse:\n    price = ___\nprint(price)',
    holes: [
      { answer: '12', others: [{ put: '11', say: 'Somebody of 12 paid 9, because 12 is more than 11.' }] },
      { answer: '5', others: [{ put: '9', say: 'Somebody of 12 paid 9. That is the price for people over 12.' }] },
    ],
    why: '12 is not more than 12, so Python takes the line under `else`.' } },
  { kind: 'choose-one', before: program('total = 20\nif total > 20:\n    print("Free delivery")\nelse:\n    print("Delivery: 4")'), input: {
    prompt: 'The shop\'s sign says free delivery from 20. What do you see if you spend exactly 20?', answer: 'pays',
    choices: [
      { id: 'free', label: 'Free delivery', hint: 'That is what the sign says. The program asks whether 20 is more than 20.' },
      { id: 'pays', label: 'Delivery: 4' },
      { id: 'none', label: 'Nothing, 20 is neither', hint: 'You left 20 out of both. `else` takes every time the `if` says no.' },
    ],
    why: '20 is not more than 20, so the program asks for 4. The sign promised free delivery, so the program has a bug.' } },
  { kind: 'run-code', input: {
    prompt: '`>=` means that much or more. How do you make 20 free, as the sign says?', language: 'python', code: 'total = 20\nif total ___ 20:\n    print("Free delivery")\nelse:\n    print("Delivery: 4")',
    holes: [{ answer: '>=', others: [{ put: '>', say: 'It still asked for 4. 20 is not more than 20.' }, { put: '<', say: 'It still asked for 4. 20 is not less than 20.' }] }],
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
  { kind: 'choose-one', input: {
    prompt: 'You point at a cheese and ask **C\'est combien ?** (kohm-BYAN). She says **Deux euros.** What did you ask?', answer: 'much',
    choices: [
      { id: 'much', label: 'How much is it?' }, { id: 'good', label: 'Is it good?', hint: 'That asks about taste. She answered with a price.' },
      { id: 'two', label: 'Two of these, please', hint: 'The **two** was hers, and it was the price.' },
    ],
    why: 'She answered **deux euros**, two euros, so you had asked the price.' } },
  { kind: 'fill-gaps', input: {
    prompt: 'How do you ask what a scarf costs?', text: '___ ___ ?', answers: ['C\'est', 'combien'], extra: ['Deux', 'euros'],
    mistakes: [{ put: 'Deux', say: '**Deux** is two. That was her answer at the cheese.' }, { put: 'euros', say: '**Euros** names the money and asks nothing.' }],
    why: '**C\'est combien ?** works for anything you can point at.' } },
  text(
    '**C\'est** is "it is", and **combien** is "how much".',
    'Nothing in the question names the scarf, so your finger has to. The same words then work for a cheese, a scarf or a hat.',
  ),
  { kind: 'match-pairs', input: {
    prompt: 'She counts **un, deux, trois, quatre, cinq**. What do you pay for each of these?',
    pairs: [{ id: 'five', left: 'Cinq euros (sank)', right: '5 €', hint: '**Cinq** is the last word she counts.' }, { id: 'two', left: 'Deux euros (duh)', right: '2 €', hint: 'She says **deux** right after **un**.' }, { id: 'four', left: 'Quatre euros (KAT-ruh)', right: '4 €', hint: '**Quatre** comes just before the last word she counts.' }, { id: 'three', left: 'Trois euros (trwah)', right: '3 €', hint: '**Trois** is the middle word of the five.' }],
    why: 'She counted from one to five, so **cinq** is 5 and **deux** is 2.' } },
  { kind: 'choose-one', input: {
    prompt: 'It costs four, and you hold two. She asks **C\'est trop cher ?** (troh SHEHR). What does she mean?', answer: 'dear',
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
  { kind: 'choose-one', input: {
    prompt: 'You have 4 €, and the hat costs **cinq euros**. What do you say?', answer: 'dear',
    choices: [
      { id: 'dear', label: 'Merci, c\'est trop cher.' }, { id: 'four', label: 'Merci, quatre euros.', hint: 'You told her four. She said **cinq**.' },
      { id: 'again', label: 'C\'est combien ?', hint: 'You asked again, and she has just told you: **cinq euros**.' },
    ],
    why: '**Cinq** is 5 and you have 4, so it is too expensive.' } },
] }

const maths: ExampleLesson = { name: 'Which Gym Is Cheaper?', level: 'middle-school', pages: [
  { kind: 'keypad', input: {
    prompt: 'A gym asks 20 to join and 5 a visit. What do 3 visits cost, in dollars?', sameAs: '35', form: 'number',
    mistakes: [{ entry: '15', say: 'That pays for the 3 visits and leaves out joining.' }, { entry: '75', say: 'That pays the 20 at every visit. You join once.' }],
    whyRight: 'You pay 5 again at every visit, but 20 only once.\n$5 \\times 3 + 20 = 35$' } },
  { kind: 'keypad', input: {
    prompt: 'The gym still asks 20 to join and 5 a visit. What do 10 visits cost?', sameAs: '70', form: 'number',
    mistakes: [{ entry: '50', say: 'That pays for the 10 visits and leaves out joining.' }, { entry: '250', say: 'That pays the 20 at every visit. You join once.' }],
    whyRight: '7 visits more cost $7 \\times 5 = 35$ more. The 20 for joining is paid already.\n$5 \\times 10 + 20 = 70$' } },
  text(
    'You did the same sum twice, and only the number of visits changed. So let a letter stand for it, a **variable**, and one line does for any number:',
    '$5x + 20$',
  ),
  { kind: 'keypad', input: {
    prompt: 'This gym asks 20 to join and 5 a visit. Another is free to join and asks 10 a visit. For 1 visit, how much cheaper is the free one?', sameAs: '15', form: 'number',
    mistakes: [{ entry: '5', say: 'That compares one visit alone. The first gym also asks 20 for joining.' }, { entry: '10', say: 'That is what the free gym costs. How much is the other one?' }],
    whyRight: 'Joining puts the first gym 20 behind, and one visit there wins back 5.\n$20 - 5 = 15$' } },
  { kind: 'keypad', input: {
    prompt: 'One gym asks 20 to join and 5 a visit. The other asks only 10 a visit. At how many visits do both cost the same?', sameAs: '4', form: 'number',
    mistakes: [{ entry: '2', say: 'At 2 visits the free gym costs 20, which pays only for joining the other one.' }],
    whyRight: 'The first gym starts 20 behind, and each visit wins back 5, because it costs 5 and not 10.\n$20 \\div 5 = 4$' } },
  { kind: 'keypad', input: {
    prompt: 'Take $5x$ from both sides of $10x = 5x + 20$, and $5x = 20$ is left. Now solve $8x = 3x + 30$. What is $x$?', sameAs: '6', form: 'number',
    mistakes: [{ entry: '30/11', say: 'You added $3x$ to the left, and it still stands on the right.' }, { entry: '30', say: 'That is $5x$. You want one $x$.' }],
    whyRight: '$3x$ is on both sides, so it can go from both: $5x = 30$\nFive $x$ share the 30: $x = 6$' } },
  { kind: 'choose-one', input: {
    prompt: 'Somebody went from $7x = 4x + 12$ to $11x = 12$. What went wrong?', answer: 'added',
    choices: [
      { id: 'added', label: '$4x$ was added to one side only' }, { id: 'twelve', label: 'The 12 should be gone too', hint: 'Nothing has been done to the 12 yet, so it may stay. Look at the $x$ terms.' },
      { id: 'divide', label: 'It should start by dividing by 7', hint: 'Dividing by 7 first works too. Where did the 11 come from?' },
    ],
    why: 'Take $4x$ from both sides: $3x = 12$, so $x = 4$.' } },
  { kind: 'keypad', input: {
    prompt: 'Plan A costs 15 a month and 2 for each gigabyte. Plan B costs just 5 for each gigabyte. At how many gigabytes do they cost the same?', sameAs: '5', form: 'number',
    mistakes: [{ entry: '3', say: 'You divided 15 by 5 and left out the 2 that plan A asks for each gigabyte.' }, { entry: '15/7', say: 'You added the 2 to the 5, and they belong to different plans.' }],
    whyRight: 'Both cost the same: $5x = 2x + 15$\nTake $2x$ from both sides: $3x = 15$\nDivide by 3: $x = 5$' } },
] }

const puzzles: ExampleLesson = { name: 'Cross It Out', level: 'beginner', pages: [
  { kind: 'choose-one', input: {
    prompt: 'Four friends take a day each, Monday to Thursday. Amir can\'t do Monday or Thursday. What is sure about Amir?', answer: 'two',
    choices: [
      { id: 'one', label: 'It is Tuesday', hint: 'You settled on Tuesday. Does either clue cross out Wednesday?' },
      { id: 'two', label: 'It is Tuesday or Wednesday' },
      { id: 'none', label: 'Nothing yet', hint: 'The clues cross out Monday and Thursday.' },
    ],
    why: 'Monday and Thursday are crossed out. Tuesday and Wednesday are left.' } },
  { kind: 'fill-gaps', input: {
    prompt: 'Amir can\'t do Monday or Thursday. Bea takes Wednesday. Which day is left for Amir?', text: 'Amir waters on ___.', answers: ['Tuesday'], extra: ['Monday', 'Wednesday', 'Thursday'],
    mistakes: [{ put: 'Wednesday', say: 'That day is Bea\'s, and each friend has a day alone.' }, { put: 'Monday', say: 'The first clue crosses out Monday for Amir.' }, { put: 'Thursday', say: 'The first clue crosses out Thursday for Amir.' }],
    why: 'Tuesday and Wednesday were left for Amir. Bea takes Wednesday, so only Tuesday is left.' } },
  { kind: 'match-pairs', input: {
    prompt: 'Amir has Tuesday and Bea has Wednesday. Cleo can\'t do Monday. Which day does each friend get?',
    pairs: [{ id: 'cleo', left: 'Cleo', right: 'Thursday', hint: 'Two days are left when Amir and Bea have theirs, and one of them Cleo can\'t do.' }, { id: 'amir', left: 'Amir', right: 'Tuesday', hint: 'The question gives Amir a day already.' }, { id: 'dov', left: 'Dov', right: 'Monday', hint: 'Dov gets the day that nobody else can have.' }, { id: 'bea', left: 'Bea', right: 'Wednesday', hint: 'The question gives Bea a day already.' }],
    why: 'Monday and Thursday are left, and Cleo cannot have Monday. So Cleo has Thursday, and Monday goes to Dov.' } },
  text(
    'A clue about Bea told you Amir\'s day. No two friends share one, so giving Bea hers crossed it out for him.',
    'After each day you give away, look at the others again.',
  ),
  { kind: 'keypad', input: {
    prompt: 'There are 7 seats in a row. Ida is not in seat 1, 2, 3 or 6. How many seats can she still have?', sameAs: '3', form: 'number',
    mistakes: [{ entry: '4', say: 'You counted the seats that are crossed out.' }],
    whyRight: 'Seats 1, 2, 3 and 6 are out. That leaves 4, 5 and 7, so 3 seats.' } },
  { kind: 'choose-many', input: {
    prompt: 'Four people give a talk, one after another. Kai speaks before Lena. Which places can Lena have?', answers: ['b', 'c', 'd'],
    choices: [{ id: 'a', label: '1st', hint: 'You put Lena first, and Kai speaks before her.' }, { id: 'b', label: '2nd' }, { id: 'c', label: '3rd' }, { id: 'd', label: '4th' }],
    why: 'Kai speaks before her, so 1st is out. In 2nd, 3rd or 4th there is room for Kai ahead of her.' } },
  { kind: 'put-in-order', input: {
    prompt: 'Tea is on floor 3, with Toys right above it. Books is not on 1 or 5, and Hats is above Shoes. What is the order from floor 1 up?',
    items: [{ id: 'shoes', label: 'Shoes' }, { id: 'books', label: 'Books' }, { id: 'tea', label: 'Tea' }, { id: 'toys', label: 'Toys' }, { id: 'hats', label: 'Hats' }],
    why: 'Tea is 3 and Toys is 4, so 1, 2 and 5 are left. Books can only be 2. Hats is above Shoes, so Hats is 5 and Shoes is 1.' } },
  { kind: 'choose-one', input: {
    prompt: 'Four runners finish a race. Noor is not 1st or 2nd, and Otto is 4th. What is sure about Noor?', answer: 'third',
    choices: [
      { id: 'either', label: '3rd or 4th', hint: 'That uses the two clues about Noor. Which place does Otto take?' },
      { id: 'third', label: '3rd' },
      { id: 'none', label: 'Nothing yet', hint: 'The three clues cross out three of the four places.' },
    ],
    why: 'Noor is not 1st or 2nd, and Otto is 4th. Only 3rd is left.' } },
] }

const science: ExampleLesson = { name: 'Cold After a Warm Swim', level: 'middle-school', pages: [
  { kind: 'choose-one', input: {
    prompt: 'After a warm swim Ana dries herself and Ben stays wet. Who feels colder after five minutes?', answer: 'ben',
    choices: [
      { id: 'ben', label: 'Ben' }, { id: 'ana', label: 'Ana', hint: 'Ana is dry. Think of standing wet beside a pool.' },
      { id: 'same', label: 'Both the same', hint: 'The air is the same for both. Their skin is not.' },
    ],
    why: 'The only difference is the water on Ben, so the water must be cooling him.' } },
  { kind: 'choose-one', input: {
    prompt: 'A fan blows air of 25 °C on a dry thermometer. What does it show?', answer: 'same',
    choices: [
      { id: 'same', label: 'Still 25 °C' }, { id: 'less', label: 'Less than 25 °C', hint: 'A fan feels cool on you, but your skin is damp. The thermometer is dry.' },
      { id: 'more', label: 'More than 25 °C', hint: 'That needs air warmer than 25 °C, and the fan only moves the air that is there.' },
    ],
    why: 'The air that blows on it is 25 °C too. Wind alone does not make a dry thing colder than the air.' } },
  { kind: 'put-in-order', input: {
    prompt: 'These thermometers are all in air of 25 °C. What is their order, coldest first?',
    items: [{ id: 'both', label: 'Wet, with a fan' }, { id: 'wet', label: 'Wet, no fan' }, { id: 'dry', label: 'Dry, with a fan' }],
    why: 'The dry one stays at 25 °C. Both wet ones fall below it, and the fan makes the wet one colder still.' } },
  text(
    'Only the fastest particles in the water break away as a gas. The slow ones stay, so the water left behind is colder and takes heat from your skin.',
    'That is cooling by **evaporation**.',
  ),
  { kind: 'put-in-order', input: {
    prompt: 'What happens to one drop on a warm arm?',
    items: [{ id: 'sits', label: 'The drop lies on warm skin' }, { id: 'takes', label: 'It takes in heat from the skin' }, { id: 'gas', label: 'With that energy it becomes a gas' }, { id: 'gone', label: 'The gas drifts off, and the heat goes with it' }],
    why: 'The drop needs energy to become a gas, and it gets it from the skin.' } },
  { kind: 'keypad', before: [{ figure: { type: 'bars', title: 'Minutes until a wet towel is dry', bars: [{ label: 'Damp, still', value: 180 }, { label: 'Dry, still', value: 90 }, { label: 'Dry, windy', value: 30 }] } }], input: {
    prompt: 'In dry air, how many times faster does the towel dry with wind?', sameAs: '3', form: 'number',
    mistakes: [{ entry: '60', say: 'That is 90 take away 30, the minutes saved. How many times does 30 go into 90?' }, { entry: '6', say: 'You started from the bar for damp air. Both bars you need are dry.' }],
    whyRight: '90 minutes without wind and 30 with it: $90 \\div 30 = 3$.' } },
  { kind: 'fill-gaps', input: {
    prompt: 'A clay pot lets a little water through to its outside. Why does the water inside stay cool?', text: 'The wet outside turns into ___, and that takes ___ from the pot.',
    answers: ['gas', 'heat'], extra: ['ice', 'cold'],
    mistakes: [{ put: 'ice', say: 'Nothing freezes on a hot day. What did the drop on the arm turn into?' }, { put: 'cold', say: 'The pot gets colder, so it has lost something. It has not lost cold.' }],
    why: 'The water leaves as a gas and takes heat from the pot, as the drop did from the arm.' } },
  { kind: 'choose-one', input: {
    prompt: 'Perhaps you feel cold only because pool water is cold. Which test would show that?', answer: 'warm',
    choices: [
      { id: 'warm', label: 'Wet one arm with water as warm as skin' }, { id: 'ice', label: 'Wet one arm with ice water', hint: 'Ice water would feel cold anyway, so that tells you nothing.' },
      { id: 'long', label: 'Stay in the pool for longer', hint: 'Nothing evaporates under water. The cold comes after getting out.' },
    ],
    why: 'This water is not cold, so if the arm still turns cold, something else is cooling it. Try it.' } },
] }

const history: ExampleLesson = { name: 'The Street Cut in Two', level: 'middle-school', pages: [
  { kind: 'choose-one', before: [{ figure: { type: 'bars', title: 'People who left for the West, in thousands', bars: [{ label: '1959', value: 144 }, { label: '1960', value: 199 }, { label: 'Part of 1961', value: 155 }] } }], input: {
    prompt: 'You govern East Germany in August 1961. What do these numbers tell you?', answer: 'faster',
    choices: [
      { id: 'faster', label: 'People are leaving faster than ever' }, { id: 'better', label: 'It got better in 1961', hint: 'The last bar is not a whole year. It stops on 13 August.' },
      { id: 'steady', label: 'About the same leave each year', hint: 'The second bar is 55 thousand higher than the first.' },
    ],
    why: '155 thousand in under eight months would make about 250 thousand in a year.' } },
  { kind: 'choose-one', input: {
    prompt: 'Many of those who leave are young doctors, teachers and engineers. What worries you most?', answer: 'work',
    choices: [
      { id: 'work', label: 'Who will run the hospitals and factories' }, { id: 'homes', label: 'Where they will all find homes', hint: 'That is the West\'s problem. What is missing in your own towns?' },
      { id: 'old', label: 'That only the old are leaving', hint: 'You have it the other way round. Many of them are young.' },
    ],
    why: 'Hospitals need the doctors and factories need the engineers, and both are leaving.' } },
  text(
    'The border had been shut since 1952, but in Berlin you could still cross a street into the West.',
    'On 13 August 1961 barbed wire closed that way too. It became the **Berlin Wall**.',
  ),
  { kind: 'fill-gaps', input: {
    prompt: 'Why did the government act that summer?', text: 'So many ___ were leaving that East Germany ___, so it closed the way ___.',
    answers: ['trained workers', 'could not run well', 'out'], extra: ['soldiers', 'in'],
    mistakes: [{ put: 'soldiers', say: 'The soldiers stayed, and they closed the streets.' }, { put: 'in', say: 'Hardly anybody was coming in.' }],
    why: 'It was losing the people it needed most, and Berlin was the last easy way out.' } },
  { kind: 'put-in-order', input: {
    prompt: 'Which of these led to which, from first to last?',
    items: [{ id: 'split', label: 'The winners of a war split Germany in two' }, { id: 'differ', label: 'Life in the two halves grows apart' }, { id: 'leave', label: 'Trained people leave through Berlin' }, { id: 'short', label: 'Hospitals and factories run short' }, { id: 'wall', label: 'The government closes the border' }],
    why: 'Nobody can leave one half before there are two, and nobody closes a border that people are not crossing.' } },
  { kind: 'choose-one', input: {
    prompt: 'The government called it a wall against enemies in the West. Which fact speaks most strongly against that?', answer: 'guards',
    choices: [
      { id: 'guards', label: 'Its guards watched for people going west' }, { id: 'night', label: 'It was begun at night', hint: 'That shows it was meant as a surprise. Who was being stopped?' },
      { id: 'families', label: 'It divided families', hint: 'A wall against enemies would do that too.' },
    ],
    why: 'Guards against enemies watch for people coming in. These watched their own people going out.' } },
  { kind: 'fill-gaps', input: {
    prompt: 'A classmate says the wall shows how strong East Germany was. What was it really for?', text: 'It was built to keep its own ___ from ___.',
    answers: ['people', 'leaving'], extra: ['enemies', 'entering'],
    mistakes: [{ put: 'enemies', say: 'That is what the government said. The guards watched for people going west.' }, { put: 'entering', say: 'You have them coming in. The doctors and teachers were going the other way.' }],
    why: 'The guards were there because East Germany\'s own people were leaving.' } },
] }

export const EXAMPLE_LESSONS: Record<Way, ExampleLesson> = { code, language, maths, puzzles, science, history, writing: history, other: science }

/** The first lesson of a new course: what the subject is, what this course will teach, then a first try.
 *  A small AI copies the lesson it is shown, so the opening cannot be the later-lesson example. */
const opening = (name: string, pages: ExampleLesson['pages']): ExampleLesson => ({ name, level: 'beginner', pages })
export const OPENING_LESSONS: Record<Way, ExampleLesson> = {
  code: opening('What Python Is', [
    { kind: 'text', before: program('print("Hello")'), input: { body: 'What is Python?\n\nPython is a language for writing programs. A program is a list of instructions the computer follows, one line at a time. This one says hello.' } },
    text('This course starts with printing, then names that keep a value, then a program that decides. Each lesson adds one new thing, and you try it before the next.'),
    { kind: 'fill-gaps', input: { prompt: 'Make the screen say Hello.', language: 'python', text: '___("Hello")', answers: ['print'], extra: ['say'], mistakes: [{ put: 'say', say: 'Python has no `say`. The word that shows text is `print`.' }], why: '`print` shows what is between the quotes.' } },
  ]),
  maths: opening('What a Percent Is', [
    text('What is a percentage?\n\nA percentage is a number out of every 100. 10% means 10 out of every 100, which is one tenth.'),
    text('This course starts with 10% of a price, then any percentage, then what is left to pay. Each lesson adds one new thing, and you try it before the next.'),
    { kind: 'keypad', input: { prompt: 'A shop takes 10% off a £50 coat. How much comes off, in pounds?', sameAs: '5', form: 'number', mistakes: [{ entry: '10', say: 'That takes £10 off for 10%, whatever the price. 10% of £50 is one tenth of 50.' }, { entry: '45', say: 'That is what is left to pay. The question asks how much comes off.' }], whyRight: '10% is one tenth, and one tenth of £50 is £5.' } },
  ]),
  puzzles: opening('What a Clue Puzzle Is', [
    text('What is a clue puzzle?\n\nA clue puzzle gives facts that are each too weak alone. Together they leave one order.'),
    text('This course starts with a small puzzle, then more people, then clues that rule a place out. Each lesson adds one new thing, and you try it before the next.'),
    { kind: 'choose-one', input: { prompt: 'Ana is not last. Ben is last. Who is first, if the three are Ana, Ben and Cat?', answer: 'cat', choices: [{ id: 'cat', label: 'Cat' }, { id: 'ana', label: 'Ana', hint: 'Ana is not last, but that does not put her first. Who is left when Ben is last?' }, { id: 'ben', label: 'Ben', hint: 'Ben is last, so he cannot be first.' }], why: 'Ben is last, and Ana is not last, so Cat is first.' } },
  ]),
  language: opening('What This Language Is', [
    text('What is a first phrase?\n\nA first phrase is a whole sentence you can say, not a list of words. You meet it, then you use it.'),
    text('This course starts with a greeting, then a price, then a short reply. Each lesson adds one new thing, and you try it before the next.'),
    { kind: 'fill-gaps', input: { prompt: 'Someone says hello. Write the greeting back.', text: '___', answers: ['Hello'], extra: ['Goodbye', 'Please'], mistakes: [{ put: 'Goodbye', say: 'That ends a meeting. They have just arrived.' }, { put: 'Please', say: 'That asks for something. They only said hello.' }], why: 'A greeting is answered with a greeting.' } },
  ]),
  science: opening('What a Force Is', [
    text('What is a force?\n\nA force is a push or a pull. A heavier push changes how something moves more than a light one.'),
    text('This course starts with a push you can see, then two forces, then what happens when they balance. Each lesson adds one new thing, and you try it before the next.'),
    { kind: 'choose-one', input: { prompt: 'A book sits still on a table. What is true of the forces on it?', answer: 'balance', choices: [{ id: 'balance', label: 'They balance' }, { id: 'none', label: 'There are none', hint: 'The table pushes up, and the Earth pulls down.' }, { id: 'down', label: 'Only a downward force', hint: 'If only the pull down acted, the book would fall.' }], why: 'The book stays still, so the upward push and the downward pull balance.' } },
  ]),
  history: opening('What This History Is', [
    text('What is a cause?\n\nA cause is something that helps make a later event happen. One event can have more than one cause.'),
    text('This course starts with one event, then the causes that led to it, then which cause mattered most. Each lesson adds one new thing, and you try it before the next.'),
    { kind: 'choose-one', input: { prompt: 'A city runs short of bread, and riots follow. Which is a cause of the riots?', answer: 'bread', choices: [{ id: 'bread', label: 'The shortage of bread' }, { id: 'riot', label: 'The riots themselves', hint: 'The riots are what happened. What came before them?' }, { id: 'later', label: 'A law passed the next year', hint: 'That came after. A cause comes first.' }], why: 'The shortage came first, and the riots followed it.' } },
  ]),
  writing: opening('What This Writing Is', [
    text('What is a clear sentence?\n\nA clear sentence says one thing, in words the reader already knows. The next sentence can add the next thing.'),
    text('This course starts with one clear sentence, then two that follow, then a short paragraph. Each lesson adds one new thing, and you try it before the next.'),
    { kind: 'choose-one', input: { prompt: 'Which sentence is clearer?', answer: 'short', choices: [{ id: 'short', label: 'The dog barked.' }, { id: 'long', label: 'The canine vocalised loudly.', hint: 'Those words are longer. Do they say more?' }, { id: 'vague', label: 'Something happened.', hint: 'That could be anything. Who did what?' }], why: 'The short sentence names who did what, in everyday words.' } },
  ]),
  other: opening('What This Subject Is', [
    text('What is this subject?\n\nIt is a set of ideas you can try, not a list to memorise. You see one small case, then you do it.'),
    text('This course starts with that first case, then a change to it, then a case of your own. Each lesson adds one new thing, and you try it before the next.'),
    { kind: 'choose-one', input: { prompt: 'You have just been shown one small case. What should you do next?', answer: 'try', choices: [{ id: 'try', label: 'Try the same kind of case' }, { id: 'skip', label: 'Skip to the hardest case', hint: 'The hardest case uses things you have not tried yet.' }, { id: 'list', label: 'Memorise a list of terms', hint: 'A list does not show whether you can do the thing.' }], why: 'Trying the same kind of case shows whether the first one made sense.' } },
  ]),
}

export const openingLesson = (way: Way, topic: string): ExampleLesson =>
  way === 'code' && /\bjava\b(?!\s*script)/i.test(topic)
    ? opening('What Java Is', [
      { kind: 'text', before: [{ figure: { type: 'code', language: 'java', code: 'System.out.println("Hello");' } }], input: { body: 'What is Java?\n\nJava is a language for writing programs. A program is a list of instructions the computer follows, one line at a time. This one uses `println` to print hello.' } },
      text('This course starts with printing, then names that keep a value, then a program that decides. Each lesson adds one new thing, and you try it before the next.'),
      { kind: 'fill-gaps', input: { prompt: 'Make the screen say Hello.', language: 'java', text: 'System.out.___("Hello");', answers: ['println'], extra: ['print'], mistakes: [{ put: 'print', say: 'Java\'s word that also moves to the next line is `println`.' }], why: '`println` shows the text, then moves to the next line.' } },
    ])
    : OPENING_LESSONS[way]
