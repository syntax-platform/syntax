// One whole lesson for each way of teaching, handed out before an AI writes its first. A rule says what to do; a small
// AI follows what it has seen done. Each is about something few people ask for, so that it is not copied for its words.
// test/example-lessons.test.ts holds them to the rules every course is held to, and stricter: not one remark.
import type { Teaching } from './plan.js'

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
  { kind: 'choose-one', before: scene('Next you like a scarf. There is no price on it.'), input: {
    prompt: 'What do you say?', answer: 'much',
    choices: [
      { id: 'much', label: 'C\'est combien ?' }, { id: 'two', label: 'Deux euros.', hint: 'That is what the seller said: two euros. You want to ask.' },
      { id: 'euros', label: 'Euros ?', hint: 'She would guess, but you know the whole question. What did you say at the cheese?' },
    ],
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

const maths: ExampleLesson = { name: 'Which Gym Is Cheaper?', pages: [
  { kind: 'keypad', before: scene('A gym asks 20 dollars to join, then 5 for each visit.'), input: {
    prompt: 'What do you pay for 3 visits, in dollars?', sameAs: '35', form: 'number',
    mistakes: [{ entry: '15', say: 'That is the visits alone. What did you pay on the first day?' }, { entry: '75', say: 'That pays the 20 again at every visit. You join once.' }],
    whyRight: '3 visits are $5 \\times 3 = 15$, and joining is 20 once. $15 + 20 = 35$.' } },
  { kind: 'keypad', before: scene('The same gym: 20 to join, then 5 for each visit.'), input: {
    prompt: 'And for 10 visits?', sameAs: '70', form: 'number',
    mistakes: [{ entry: '50', say: 'That is the visits alone. What else do you pay, once?' }, { entry: '250', say: 'That pays the 20 again at every visit. You join once.' }],
    whyRight: '$5 \\times 10 = 50$ for the visits, and 20 once: 70.' } },
  text('You did the same thing twice: 5 times the visits, and then 20. Write $x$ for the number of visits, and it works for any number: $5x + 20$.'),
  { kind: 'plot', input: {
    prompt: 'Another gym is free to join and asks 10 a visit. Slide to where both cost the same.',
    x: { min: 0, max: 8, label: 'visits' }, y: { min: 0, max: 80, label: 'dollars' },
    curves: [{ name: 'f', formula: '5*x + 20', label: 'join for 20' }, { name: 'g', formula: '10*x', label: 'free to join' }],
    sliders: [{ name: 'v', label: 'Visits', min: 0, max: 8, step: 1, start: 1 }],
    shapes: [{ shape: 'segment', of: [['v', 'f(v)'], ['v', 'g(v)']] }],
    goal: { say: 'At 4 visits both gyms cost 40 dollars.', all: [{ value: 'f(v) - g(v)', equals: 0 }] },
    why: 'Before 4 visits the free one is cheaper. After 4, joining pays off.', hint: 'The line between the two shows the difference. Where does it shrink to nothing?' } },
  { kind: 'keypad', before: scene('Without a picture, one step a line:\n\n$10x = 5x + 20$\n\nTake $5x$ from both sides: $5x = 20$\n\nDivide both sides by 5: $x = 4$'), input: {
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

const science: ExampleLesson = { name: 'Cold After a Warm Swim', pages: [
  { kind: 'choose-one', before: scene('Ana and Ben climb out of a warm pool on a warm day. Ana dries herself at once. Ben stays wet.'), input: {
    prompt: 'Who feels colder after five minutes?', answer: 'ben',
    choices: [
      { id: 'ben', label: 'Ben' }, { id: 'ana', label: 'Ana', hint: 'Think of the last time you stood wet beside a pool. What did you reach for?' },
      { id: 'same', label: 'Both the same', hint: 'The pool and the air are the same for both. One thing is not.' },
    ],
    why: 'The only difference is the water on Ben, so the water must be what cools him.' } },
  { kind: 'choose-one', before: scene('Try it now if you like. Wet the back of one hand and keep the other dry. Blow on both.'), input: {
    prompt: 'Which hand feels colder?', answer: 'wet',
    choices: [
      { id: 'wet', label: 'The wet one' }, { id: 'dry', label: 'The dry one', hint: 'The breath is the same on both. Which hand is like Ben?' },
      { id: 'same', label: 'Both the same', hint: 'The breath is the same. What is on one hand and not on the other?' },
    ],
    why: 'The same breath and the same skin. Only the water is different, and again the wet side is colder.' } },
  text('Water on your skin slowly turns into gas and drifts away. That takes energy, and it takes it from you, as heat. This is called **evaporation**.'),
  { kind: 'put-in-order', input: {
    prompt: 'What happens to one drop on a warm arm?',
    items: [{ id: 'sits', label: 'The drop lies on warm skin' }, { id: 'takes', label: 'It takes in heat from the skin' }, { id: 'gas', label: 'With that energy it becomes a gas' }, { id: 'gone', label: 'The gas drifts off, and the heat goes with it' }],
    why: 'The drop can only leave once it has the energy, so the skin pays first.' } },
  { kind: 'choose-one', before: [{ figure: { type: 'bars', title: 'Minutes until a wet towel is dry', bars: [{ label: 'Damp, still', value: 180 }, { label: 'Dry, still', value: 90 }, { label: 'Dry, windy', value: 30 }] } }], input: {
    prompt: 'In which air does a wet swimmer get cold fastest?', answer: 'windy',
    choices: [
      { id: 'windy', label: 'Dry and windy' }, { id: 'damp', label: 'Damp and still', hint: 'That towel stayed wet longest. Does heat leave you while the water stays?' },
      { id: 'dry', label: 'Dry and still', hint: 'Water does leave quickly there. Is there a shorter bar?' },
    ],
    why: 'The towel dries in 30 minutes there, so water leaves skin fastest too, and takes heat with it.' } },
  { kind: 'choose-one', before: scene('In hot countries people keep water in clay pots. A little seeps through, so the outside is always wet.'), input: {
    prompt: 'When does the pot keep its water coolest?', answer: 'dry',
    choices: [
      { id: 'dry', label: 'On a dry, windy afternoon' }, { id: 'damp', label: 'On a still, damp evening', hint: 'Think of the towel in damp air. How fast does the water leave the clay?' },
      { id: 'paint', label: 'When paint keeps the outside dry', hint: 'What was carrying the heat away?' },
    ],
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
  { kind: 'choose-one', before: scene('A classmate writes: "The Wall went up in one night. It shows how strong East Germany was."'), input: {
    prompt: 'What is the best reply?', answer: 'weak',
    choices: [
      { id: 'weak', label: 'It had to stop its own people leaving' }, { id: 'war', label: 'It had lost the war', hint: 'So had the West, and nobody walled that in. What was only true of the East?' },
      { id: 'yes', label: 'Yes, quick work takes a strong army', hint: 'It does take soldiers and wire. Why was the work needed at all?' },
    ],
    why: 'Force can close a street. That people had to be kept in is the sign of what was missing.' } },
] }

export const EXAMPLE_LESSONS: Record<Teaching, ExampleLesson> = { code, language, maths, science, history, writing: history, other: science }
