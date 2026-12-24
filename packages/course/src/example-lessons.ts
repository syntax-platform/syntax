// One whole lesson for each way of teaching, handed out before an AI writes its first. A rule says what to do; a small
// AI follows what it has seen done. Each is about something few people ask for, so that it is not copied for its words.
// test/example-lessons.test.ts holds them to the rules every course is held to, and stricter: not one remark.
import type { Teaching } from './plan.js'

interface ExampleLesson { name: string; pages: { kind: string; input: Record<string, unknown>; before?: Record<string, unknown>[] }[] }

const text = (body: string) => ({ kind: 'text', input: { body } })
const python = (code: string) => [{ figure: { type: 'code', language: 'python', code } }]

const code: ExampleLesson = { name: 'Free Delivery', pages: [
  text('```python\ntotal = 25\nif total > 20:\n    print("Free delivery")\n```\nThis prints Free delivery. `if` asks a question: is `total` more than 20? When the answer is yes, the line pushed in under it runs.'),
  { kind: 'choose-one', before: python('total = 12\nif total > 20:\n    print("Free delivery")\nprint("Thank you")'), input: {
    prompt: 'Somebody spends 12. What do they see?', answer: 'thanks',
    choices: [
      { id: 'thanks', label: 'Thank you' },
      { id: 'both', label: 'Free delivery, then Thank you', hint: 'Put 12 in place of `total`. Is 12 more than 20?' },
      { id: 'none', label: 'Nothing at all', hint: 'Only the line pushed in waits for the `if`. Where does the last line start?' },
    ],
    why: '12 is not more than 20, so the line under `if` is skipped. The last line is not pushed in, so it always runs.' } },
  text('```python\nif total > 20:\n    fee = 0\nelse:\n    fee = 4\n```\n`else` is for every other time. A total of 25 makes the fee 0, and a total of 12 makes it 4. Exactly one of the two lines runs.'),
  { kind: 'keypad', before: python('total = 18\nif total > 20:\n    fee = 0\nelse:\n    fee = 4\nprint(total + fee)'), input: {
    prompt: 'What number does this print?', sameAs: '22', form: 'number',
    mistakes: [{ entry: '18', say: 'That is a fee of 0. Is 18 more than 20?' }, { entry: '4', say: 'That is the fee alone. Read what stands inside `print`.' }],
    whyRight: '18 is not more than 20, so the fee is 4, and 18 + 4 is 22.' } },
  text('An order of exactly 20 pays the fee, because 20 is not *more than* 20. To let it in as well, write `>=`:\n```python\nif total >= 20:\n```\nThat asks: is it 20, or more?'),
  { kind: 'fill-gaps', input: {
    prompt: 'A swimming pool: under 12 pays 5, and 12 or over pays 9.', language: 'python', text: 'if age ___ 12:\n    price = 9\n___:\n    price = 5',
    answers: ['>=', 'else'], extra: ['>', 'if'],
    mistakes: [{ put: '>', say: 'Try somebody who is exactly 12. Which price should they get, and which do they get?' }, { put: 'if', say: '`if` needs a question after it. Which word means every other time?' }],
    why: 'Exactly 12 pays 9, so 12 itself has to count. Everybody else pays 5.' } },
  { kind: 'put-in-order', input: {
    prompt: 'A game: 50 points or more wins gold. Everybody else is told to keep going. Build it.',
    items: [
      { id: 'points', label: '`points = 40`' }, { id: 'if', label: '`if points >= 50:`' }, { id: 'gold', label: '`    print("Gold!")`' },
      { id: 'else', label: '`else:`' }, { id: 'on', label: '`    print("Keep going")`' },
    ],
    why: '`points` needs a value before `if` can ask about it, and each message stands under the case it belongs to.' } },
] }

const language: ExampleLesson = { name: 'Is That Too Much?', pages: [
  text('You point at a cheese on a French market stall and ask: **C\'est combien ?** (say kohm-BYAN), how much is it? The seller answers **Deux euros** (duh zuh-ROH), two euros.'),
  { kind: 'choose-one', input: {
    prompt: 'You like a scarf, and there is no price on it. What do you say?', answer: 'much',
    choices: [
      { id: 'much', label: 'C\'est combien ?' }, { id: 'two', label: 'Deux euros.', hint: '**Deux euros** is an answer: two euros. You want to ask.' },
      { id: 'thanks', label: 'Merci, madame.', hint: '**Merci** is thank you. She has not told you anything yet.' },
    ],
    why: '**C\'est combien ?** works for anything you can point at.' } },
  text('Three more prices: **trois** (trwah) is 3, **quatre** (KAT-ruh) is 4 and **cinq** (sank) is 5. Put **euros** after them.'),
  { kind: 'match-pairs', input: {
    prompt: 'You hear these prices. What do you pay?',
    pairs: [{ id: 'five', left: 'Cinq euros', right: '5 €' }, { id: 'two', left: 'Deux euros', right: '2 €' }, { id: 'four', left: 'Quatre euros', right: '4 €' }, { id: 'three', left: 'Trois euros', right: '3 €' }],
    why: '**Quatre** and **cinq** come up most at a market. Say them aloud once.' } },
  text('**C\'est trop cher** (say troh SHEHR) means it is too expensive. **C\'est** is "it is", the same as in **C\'est combien ?** Say **merci** first, and it sounds friendly.'),
  { kind: 'fill-gaps', input: {
    prompt: 'The scarf costs more than you have. Tell the seller, in a friendly way.', text: '___, c\'est ___ cher.',
    answers: ['Merci', 'trop'], extra: ['combien', 'cinq'],
    mistakes: [{ put: 'combien', say: '**Combien** asks how much. You know the price: say that it is too much.' }, { put: 'cinq', say: '**Cinq** is the number five. Which word is "too"?' }],
    why: '**Trop** is "too": **trop cher**, too expensive.' } },
  { kind: 'choose-one', before: [{ text: 'You have 4 € left. You ask: **Bonjour ! C\'est combien ?**\n\nThe seller says: **Cinq euros.**' }], input: {
    prompt: 'What do you answer?', answer: 'dear',
    choices: [
      { id: 'dear', label: 'Merci, c\'est trop cher.' }, { id: 'four', label: 'Merci, quatre euros.', hint: 'That tells her the price is four. What did she ask for, and what do you have?' },
      { id: 'again', label: 'Bonjour, c\'est combien ?', hint: 'She has just told you. Which number did you hear?' },
    ],
    why: '**Cinq** is 5, and you have 4. You asked, understood the price and answered: that is a whole conversation.' } },
] }

const maths: ExampleLesson = { name: 'Which Gym Is Cheaper?', pages: [
  text('A gym asks 20 dollars to join, then 5 for each visit. Three visits cost $5 \\times 3 + 20 = 35$ dollars. For any number of visits, call it $x$, you pay $5x + 20$.'),
  { kind: 'keypad', input: {
    prompt: 'The same gym: 20 to join and 5 a visit. How many dollars are 6 visits?', sameAs: '50', form: 'number',
    mistakes: [{ entry: '30', say: 'That is the visits alone. What did you pay at the door on the first day?' }, { entry: '150', say: 'That pays the 20 again at every visit. You join once.' }],
    whyRight: '$5 \\times 6 = 30$ for the visits, and 20 once to join.' } },
  { kind: 'plot', input: {
    prompt: 'Another gym is free to join and asks 10 a visit. Slide to the number of visits where both cost the same.',
    x: { min: 0, max: 8, label: 'visits' }, y: { min: 0, max: 80, label: 'dollars' },
    curves: [{ name: 'f', formula: '5*x + 20', label: 'join for 20' }, { name: 'g', formula: '10*x', label: 'free to join' }],
    sliders: [{ name: 'v', label: 'Visits', min: 0, max: 8, step: 1, start: 1 }],
    shapes: [{ shape: 'segment', of: [['v', 'f(v)'], ['v', 'g(v)']] }],
    goal: { say: 'At 4 visits both gyms cost 40 dollars.', all: [{ value: 'f(v) - g(v)', equals: 0 }] },
    why: 'Before 4 visits the free one is cheaper. After 4, joining pays off.', hint: 'The line between the two shows the difference. Where does it shrink to nothing?' } },
  text('The same without a picture. Both cost the same when\n\n$10x = 5x + 20$\n\nTake $5x$ from both sides: $5x = 20$.\n\nDivide both by 5: $x = 4$.\n\nPut it back to check: $10 \\times 4 = 40$ and $5 \\times 4 + 20 = 40$.'),
  { kind: 'put-in-order', input: {
    prompt: 'Two phone plans cost the same when $8x = 3x + 30$. Put the solution in order.',
    items: [{ id: 'start', label: '$8x = 3x + 30$' }, { id: 'take', label: '$5x = 30$' }, { id: 'share', label: '$x = 6$' }, { id: 'check', label: '$8 \\times 6 = 48$ and $3 \\times 6 + 30 = 48$' }],
    why: 'Take $3x$ from both sides, divide both by 5, then put 6 back into the first line.' } },
  { kind: 'choose-one', before: [{ text: 'Sam solves $7x = 4x + 12$.\n\nLine 1: $11x = 12$\n\nLine 2: $x = 12 \\div 11$' }], input: {
    prompt: 'What went wrong in line 1?', answer: 'added',
    choices: [
      { id: 'added', label: 'Sam added $4x$ to one side only' }, { id: 'twelve', label: 'The 12 should be gone too', hint: 'Nothing was done to the 12 yet, so it may stay. Look at the $x$ terms.' },
      { id: 'divide', label: 'Sam should have divided by 7 first', hint: 'That is allowed, though it gets messy. Line 1 is wrong for another reason: where did 11 come from?' },
    ],
    why: 'To clear $4x$ on the right, take it from both sides: $3x = 12$, so $x = 4$.' } },
  { kind: 'keypad', input: {
    prompt: 'Plan A costs 15 a month and 2 for each gigabyte. Plan B costs 5 for each gigabyte. At how many gigabytes do they cost the same?', sameAs: '5', form: 'number',
    mistakes: [{ entry: '3', say: 'That is 15 divided by 5. Plan A also asks 2 for each gigabyte: write both costs with $x$ first.' }, { entry: '15', say: 'That is what Plan A asks before you start. Write what each plan costs for $x$ gigabytes.' }],
    whyRight: '$5x = 2x + 15$, so $3x = 15$ and $x = 5$. Both cost 25 dollars.' } },
] }

const science: ExampleLesson = { name: 'Cold After a Warm Swim', pages: [
  text('You climb out of a warm pool on a warm day, and you shiver. The water was warm and so is the air. Yet something is pulling heat out of your skin.'),
  { kind: 'choose-one', input: {
    prompt: 'Ana dries herself at once. Ben stays wet. Who is colder after five minutes?', answer: 'ben',
    choices: [
      { id: 'ben', label: 'Ben' }, { id: 'ana', label: 'Ana', hint: 'Both left the same pool. What does Ben still have on his skin that Ana does not?' },
      { id: 'same', label: 'Both the same', hint: 'The pool and the air are the same for both. One thing is not.' },
    ],
    why: 'The only difference is the water left on Ben, so the water must be what cools him.' } },
  text('Water on your skin slowly turns into gas and drifts away. It needs energy to do that, and it takes it from you, as heat. This is called **evaporation**.'),
  { kind: 'put-in-order', input: {
    prompt: 'What happens to one drop on a warm arm?',
    items: [{ id: 'sits', label: 'The drop lies on warm skin' }, { id: 'takes', label: 'It takes in heat from the skin' }, { id: 'gas', label: 'With that energy it becomes a gas' }, { id: 'gone', label: 'The gas drifts off, and the heat goes with it' }],
    why: 'The drop can only leave once it has the energy, so the skin pays first.' } },
  text('Air can hold only so much water. Damp air is nearly full, so little more can leave your skin. Wind takes the damp air away and brings drier air, so the water leaves faster.'),
  { kind: 'choose-one', before: [{ figure: { type: 'bars', title: 'Minutes until a wet towel is dry', bars: [{ label: 'Damp, still', value: 180 }, { label: 'Dry, still', value: 90 }, { label: 'Dry, windy', value: 30 }] } }], input: {
    prompt: 'In which air would a wet swimmer get cold fastest?', answer: 'windy',
    choices: [
      { id: 'windy', label: 'Dry and windy' }, { id: 'damp', label: 'Damp and still', hint: 'That towel stayed wet longest. Does heat leave you while the water stays?' },
      { id: 'dry', label: 'Dry and still', hint: 'Water does leave quickly there. Is there a shorter bar?' },
    ],
    why: 'The towel dries fastest there, so water leaves skin fastest too, and takes heat with it.' } },
  { kind: 'choose-one', before: [{ text: 'Mia says: "You only feel cold because pool water is cold."' }], input: {
    prompt: 'Which test would show whether Mia is right?', answer: 'warm',
    choices: [
      { id: 'warm', label: 'Wet one arm with water as warm as skin' }, { id: 'ice', label: 'Wet one arm with ice water', hint: 'It would feel cold whoever is right. Which water takes away Mia\'s reason?' },
      { id: 'long', label: 'Stay in the pool for longer', hint: 'You are in the water the whole time, so nothing evaporates from you. What happens after getting out?' },
    ],
    why: 'If the arm still turns cold, cold water cannot be the reason. It does turn cold: try it.' } },
  { kind: 'choose-one', before: [{ text: 'In hot countries people keep drinking water in clay pots. A little seeps through the clay, so the outside is always wet.' }], input: {
    prompt: 'When does the pot keep its water coolest?', answer: 'dry',
    choices: [
      { id: 'dry', label: 'On a dry, windy afternoon' }, { id: 'damp', label: 'On a still, damp evening', hint: 'Think of the towel in damp air. How fast does the water leave the clay?' },
      { id: 'paint', label: 'When it is painted so nothing seeps out', hint: 'Then the outside is dry. What was carrying the heat away?' },
    ],
    why: 'The pot sweats, just as you do. The faster the water leaves, the more heat it takes along.' } },
] }

const history: ExampleLesson = { name: 'The Street Cut in Two', pages: [
  text('On Sunday 13 August 1961, people in Berlin woke to soldiers rolling barbed wire across their streets. Some had parents or a job on the other side. By evening they could no longer cross.'),
  text('Germany had lost a war, and the winners had split it. West Berlin held free elections. East Berlin belonged to East Germany, where one party ruled and the state owned most of the work. Until that Sunday, you could still walk from one to the other.'),
  { kind: 'choose-one', before: [{ figure: { type: 'bars', title: 'People leaving East Germany, in thousands', bars: [{ label: '1959', value: 144 }, { label: '1960', value: 199 }, { label: 'Part of 1961', value: 155 }] } }], input: {
    prompt: 'You govern East Germany in August 1961. What do these numbers tell you?', answer: 'faster',
    choices: [
      { id: 'faster', label: 'People are leaving faster than ever' }, { id: 'better', label: 'It got better in 1961', hint: 'The last bar stops on 13 August. What would a whole year have come to?' },
      { id: 'steady', label: 'About the same leave each year', hint: 'Compare the first two bars, then look at how short the last year still is.' },
    ],
    why: '155 thousand in under eight months is on the way to about 250 thousand in a year.' } },
  text('Many who left were young, and many were doctors, teachers and engineers. They went for better pay, for free elections, or to be with family. A country that loses its doctors is soon in trouble.'),
  { kind: 'fill-gaps', input: {
    prompt: 'Say why the government acted that summer.', text: 'So many ___ were leaving that East Germany ___, so it closed the way ___.',
    answers: ['trained workers', 'could not run well', 'out'], extra: ['soldiers', 'in'],
    mistakes: [{ put: 'soldiers', say: 'Look back at who was leaving. Whose work does every town need?' }, { put: 'in', say: 'Which way were people walking in the numbers you saw?' }],
    why: 'It was losing the people it needed most, and Berlin was the last easy way to go.' } },
  { kind: 'choose-one', before: [{ text: 'East Germany\'s government called it a wall of protection, against enemies in the West.' }], input: {
    prompt: 'Which fact speaks most strongly against that?', answer: 'guards',
    choices: [
      { id: 'guards', label: 'Its guards watched for people going west' }, { id: 'night', label: 'It was begun at night', hint: 'That shows it was meant as a surprise. It does not show who was being stopped.' },
      { id: 'families', label: 'It divided families', hint: 'True and cruel, but a wall against enemies would do that too. Who was the wall facing?' },
    ],
    why: 'A wall against enemies watches those who come in. This one stopped its own people from getting out.' } },
  { kind: 'choose-one', input: {
    prompt: 'A classmate writes: "The Wall shows that East Germany was strong." What is the best reply?', answer: 'weak',
    choices: [
      { id: 'weak', label: 'It had to stop its own people leaving' }, { id: 'war', label: 'It had lost the war', hint: 'So had the West of Germany, and nobody walled that in. What was only true of the East?' },
      { id: 'yes', label: 'Yes: it was built in a single night', hint: 'Quick work needs soldiers and wire. Why was it needed at all?' },
    ],
    why: 'Force can close a street. That people had to be kept in is the sign of what was missing.' } },
] }

export const EXAMPLE_LESSONS: Record<Teaching, ExampleLesson> = { code, language, maths, science, history, writing: history, other: science }
