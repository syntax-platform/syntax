// The examples that live with the kind. Every question here is our own writing.
// The last two are mistakes an author would make, kept so the messages they get can be seen.
import type { Example } from '../core/example'

export const examples: Example[] = [
  {
    id: 'plain',
    title: 'Plain',
    shows: 'The plain case: four short options, a reason for each wrong one.',
    input: {
      prompt: 'A train leaves at 9:40 and the trip takes 35 minutes. When does it arrive?',
      options: [
        { id: 'a', text: '10:05', whyWrong: 'That is 25 minutes later. Count on 35.' },
        { id: 'b', text: '10:15' },
        { id: 'c', text: '9:75', whyWrong: 'An hour has 60 minutes, so 75 minutes rolls over into the next hour.' },
        { id: 'd', text: '10:25', whyWrong: 'That is 45 minutes later. Count on 35.' },
      ],
      answer: 'b',
      whyRight: '20 minutes takes you to 10:00, and the other 15 take you to 10:15.',
    },
  },
  {
    id: 'maths',
    title: 'With maths',
    shows: 'Maths in the prompt and in every option, set two to a row.',
    input: {
      prompt: 'Which expression is equal to $(x + 3)^2$?',
      layout: 'grid',
      options: [
        { id: 'a', text: '$x^2 + 9$', whyWrong: 'Squaring a sum is not squaring each part. The middle term is missing.' },
        { id: 'b', text: '$x^2 + 6x + 9$' },
        { id: 'c', text: '$x^2 + 3x + 9$', whyWrong: 'The middle term appears twice when you multiply out: $3x + 3x$.' },
        { id: 'd', text: '$2x + 6$', whyWrong: 'That is $2(x + 3)$. Squaring multiplies the bracket by itself.' },
      ],
      answer: 'b',
      whyRight: '$(x + 3)(x + 3) = x^2 + 3x + 3x + 9$.',
    },
  },
  {
    id: 'chart',
    title: 'With a chart',
    shows: 'A figure above the control: the question is about the chart.',
    input: {
      prompt: 'The chart shows cups of tea sold each day. On which day were twice as many sold as on Monday?',
      figure: {
        type: 'bars',
        title: 'Cups of tea sold',
        unit: 'cups',
        bars: [
          { label: 'Mon', value: 12 },
          { label: 'Tue', value: 18 },
          { label: 'Wed', value: 9 },
          { label: 'Thu', value: 24 },
          { label: 'Fri', value: 21 },
        ],
      },
      layout: 'grid',
      options: [
        { id: 'tue', text: 'Tuesday', whyWrong: 'Tuesday is 18, which is one and a half times Monday.' },
        { id: 'wed', text: 'Wednesday', whyWrong: 'Wednesday is 9, fewer than Monday.' },
        { id: 'thu', text: 'Thursday' },
        { id: 'fri', text: 'Friday', whyWrong: 'Friday is 21. Twice Monday would be 24.' },
      ],
      answer: 'thu',
      whyRight: 'Monday is 12 and Thursday is 24, exactly double.',
    },
  },
  {
    id: 'code',
    title: 'With code',
    shows: 'A block of code above the control, and code inside the options.',
    input: {
      prompt: 'What does this program print?',
      figure: { type: 'code', code: 'total = 0\nfor n in [2, 4, 6]:\n    total = total + n\nprint(total)' },
      layout: 'grid',
      options: [
        { id: 'a', text: '`6`', whyWrong: 'That is the last number in the list. The loop adds every number.' },
        { id: 'b', text: '`12`' },
        { id: 'c', text: '`246`', whyWrong: 'The numbers are added, not written side by side.' },
        { id: 'd', text: '`0`', whyWrong: 'That is where the total starts, before the loop runs.' },
      ],
      answer: 'b',
      whyRight: 'The total grows 2, then 6, then 12.',
    },
  },
  {
    id: 'long',
    title: 'Long options',
    shows: 'Long text: options that wrap to three lines on a phone and still line up.',
    input: {
      prompt: 'A shop takes 20% off a coat, then adds 20% tax to the new price. Compared with the first price, the final price is:',
      options: [
        { id: 'same', text: 'exactly the same, because taking off 20% and then adding 20% cancel each other out', whyWrong: 'The two percentages are taken of different amounts, so they do not cancel.' },
        { id: 'lower', text: 'a little lower, because the tax is 20% of a price that has already been made smaller' },
        { id: 'higher', text: 'a little higher, because the tax is always added last and so it counts for more', whyWrong: 'The order does not make the tax larger. What matters is what it is a percentage of.' },
      ],
      answer: 'lower',
      whyRight: 'On a coat of 100, the discount gives 80, and 20% of 80 is 16, so the final price is 96.',
    },
  },
  {
    id: 'two',
    title: 'Two options',
    shows: 'The fewest options a choice can have.',
    input: {
      prompt: 'Is 91 a prime number?',
      layout: 'grid',
      options: [
        { id: 'yes', text: 'Yes', whyWrong: 'Try dividing it by 7.' },
        { id: 'no', text: 'No' },
      ],
      answer: 'no',
      whyRight: '$91 = 7 \\times 13$.',
    },
  },
  {
    id: 'eight',
    title: 'Eight options',
    shows: 'The most options a choice can have.',
    input: {
      prompt: 'Which of these is the largest?',
      layout: 'grid',
      options: [
        { id: 'a', text: '$\\tfrac{1}{2}$' },
        { id: 'b', text: '$\\tfrac{3}{5}$' },
        { id: 'c', text: '$0.55$' },
        { id: 'd', text: '$\\tfrac{5}{8}$' },
        { id: 'e', text: '$62\\%$' },
        { id: 'f', text: '$\\tfrac{2}{3}$' },
        { id: 'g', text: '$0.6$' },
        { id: 'h', text: '$\\tfrac{7}{12}$' },
      ],
      answer: 'f',
      whyRight: '$\\tfrac{2}{3}$ is about 0.667, just above $\\tfrac{5}{8} = 0.625$ and $62\\%$.',
    },
  },
  {
    id: 'mistake-answer',
    title: 'A mistake',
    shows: 'A mistake an author would make: the answer names an option that does not exist, and two options say the same thing.',
    input: {
      prompt: 'Which planet is closest to the Sun?',
      options: [
        { id: 'a', text: 'Venus' },
        { id: 'b', text: 'Mercury' },
        { id: 'c', text: 'venus' },
      ],
      answer: 'mercury',
    },
  },
  {
    id: 'mistake-shape',
    title: 'Mistake two',
    shows: 'A mistake a model would make: one option only, a field this kind does not take, and maths that never closes.',
    input: {
      prompt: 'What is $3 + 4?',
      options: [{ id: 'a', text: '7' }],
      answer: 'a',
      correctIndex: 0,
    },
  },
]
