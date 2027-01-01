// The examples that live with the lesson type. Every question here is our own writing.
// No example states an answer: each says what the answer must equal, from the question, and in what
// form, and the piece works the answer out. The last four are mistakes an author would make, kept
// so the messages they get can be seen.
import type { Example } from '../core/example.js'

export const examples: Example[] = [
  {
    id: 'distance',
    title: 'An expression with a letter',
    shows: 'The plain case: a slot with words either side, the expressions pad with one letter, any form that means the same.',
    input: {
      prompt: 'A cyclist rides 12 km every hour. How far have they gone after $t$ hours?',
      before: 'd =',
      after: '\\text{km}',
      sameAs: '12t',
      mistakes: [{ entry: '12 + t', say: 'That adds the hours to the speed. Each hour adds another 12 km.' }],
      whyRight: '12 km for each of $t$ hours is $12 \\times t$ km.',
    },
  },
  {
    id: 'pencils',
    title: 'A number, worked out',
    shows: 'The numbers pad. The form is one number, so typing the sum itself is not enough.',
    input: {
      prompt: 'How many pencils are in 12 boxes of 18?',
      sameAs: '12 \\times 18',
      form: 'number',
      mistakes: [{ entry: '30', say: 'That adds the boxes and the pencils. Each of the 12 boxes holds 18.' }],
      whyRight: 'Each of the 12 boxes holds 18, so there are 12 lots of 18: $12 \\times 18 = 216$.',
    },
  },
  {
    id: 'add-fractions',
    title: 'A fraction in lowest terms',
    shows: 'The fraction key on the numbers pad. An equal fraction that is not in lowest terms is told so, not just marked wrong.',
    input: {
      prompt: 'Add $\\frac{1}{4}$ and $\\frac{1}{6}$. Give a fraction in its lowest terms.',
      sameAs: '\\frac{1}{4} + \\frac{1}{6}',
      form: 'fraction',
      mistakes: [{ entry: '2/10', say: 'That adds the tops and adds the bottoms. Give both fractions the same bottom first.' }],
      whyRight: 'With 12 as the bottom: $\\frac{3}{12} + \\frac{2}{12} = \\frac{5}{12}$.',
    },
  },
  {
    id: 'expand',
    title: 'Multiply out a bracket',
    shows: 'The form is "expanded", so the bracket itself is equal but not accepted. A named mistake, and every other wrong answer told a value where it differs.',
    input: {
      prompt: 'Multiply out $3(x + 4)$.',
      sameAs: '3(x + 4)',
      form: 'expanded',
      mistakes: [{ entry: '3x + 4', say: 'The 3 multiplies both parts of the bracket: the $x$ and the 4.' }],
    },
  },
  {
    id: 'square',
    title: 'Square a bracket',
    shows: 'Powers on the keypad, and the slip most learners make.',
    input: {
      prompt: 'Multiply out $(x + 5)^2$.',
      sameAs: '(x + 5)^2',
      form: 'expanded',
      mistakes: [{ entry: 'x^2 + 25', say: '$(x + 5)^2$ is $(x + 5)(x + 5)$: four products, not two.' }],
      whyRight: '$(x + 5)(x + 5) = x^2 + 5x + 5x + 25$.',
    },
  },
  {
    id: 'factor',
    title: 'Factor an expression',
    shows: 'The form is "factored", so the question typed back is equal but not accepted. Here "sameAs" is the finished answer.',
    input: {
      prompt: 'Factor $x^2 + 5x + 6$.',
      sameAs: '(x + 2)(x + 3)',
      form: 'factored',
      mistakes: [{ entry: '(x + 1)(x + 6)', say: '1 and 6 do multiply to 6. Do they add to 5?' }],
      whyRight: '2 and 3 multiply to 6 and add to 5.',
    },
  },
  {
    id: 'mean',
    title: 'With a chart',
    shows: 'A figure above the slot. The answer is worked out from the numbers the chart shows, and comes out as a decimal.',
    input: {
      prompt: 'A stall sold cups of tea on four days. What was the mean number of cups a day?',
      figure: {
        type: 'bars',
        title: 'Cups of tea sold',
        unit: 'cups',
        bars: [
          { label: 'Mon', value: 12 },
          { label: 'Tue', value: 18 },
          { label: 'Wed', value: 23 },
          { label: 'Thu', value: 9 },
        ],
      },
      sameAs: '\\frac{12 + 18 + 23 + 9}{4}',
      form: 'number',
      mistakes: [{ entry: '62', say: 'That is the total for the four days. Share it equally among them.' }],
    },
  },
  {
    id: 'side',
    title: 'A root left in',
    shows: 'The root key. Any form that means the same is right: the root of 20, or 2 times the root of 5.',
    input: {
      prompt: 'A square has an area of 20 square metres. How long is each side? Leave the root in your answer.',
      after: '\\text{m}',
      sameAs: '\\sqrt{20}',
      pad: 'expressions',
      mistakes: [{ entry: '10', say: 'That halves the area. The side times itself makes the area.' }],
    },
  },
  {
    id: 'pole',
    title: 'A side worked out with sine',
    shows: 'A rounded answer on the calculator pad. The calculation is right, and so is the number to one decimal place; a calculator in radians and cosine for sine are named without the author.',
    input: {
      prompt: 'A 12 m wire runs from the top of a pole to the ground and makes an angle of 35° with the ground. How tall is the pole?',
      before: 'h =',
      after: '\\text{m}',
      sameAs: '12 \\sin(35^\\circ)',
      form: 'rounded',
      to: 1,
      whyRight: 'The pole is opposite the angle and the wire is the hypotenuse, so $\\sin(35^\\circ) = \\frac{h}{12}$.',
    },
  },
  {
    id: 'ramp-angle',
    title: 'An angle from two sides',
    shows: 'The inverse keys, and an answer to the nearest whole number.',
    input: {
      prompt: 'A ramp rises 1.5 m over 8 m of ground. What angle does it make with the ground, to the nearest degree?',
      after: '^{\\circ}',
      sameAs: '\\tan^{-1}(\\frac{1.5}{8})',
      form: 'rounded',
      to: 0,
    },
  },
  {
    id: 'typed-answer',
    title: 'Author mistake: the answer typed in',
    shows: 'An author who types the answer is told that this lesson type takes none, and what to write in its place.',
    input: {
      prompt: 'How many pencils are there in 12 boxes of 18?',
      answer: '216',
      sameAs: '12 \\times 18',
      form: 'number',
    },
  },
  {
    id: 'form-impossible',
    title: 'Author mistake: a form the answer cannot take',
    shows: 'A third written as a decimal never ends, so the question is refused before a learner meets it.',
    input: {
      prompt: 'Write $\\frac{1}{3}$ as a decimal.',
      sameAs: '\\frac{1}{3}',
      form: 'decimal',
    },
  },
  {
    id: 'mistake-right',
    title: 'Author mistake: a "mistake" that is right',
    shows: 'A named mistake that means the same as the answer, in the form asked for, is refused.',
    input: {
      prompt: 'Multiply out $3(x + 4)$.',
      sameAs: '3(x + 4)',
      form: 'expanded',
      mistakes: [{ entry: '12 + 3x', say: 'Look again at the order of the terms.' }],
    },
  },
  {
    id: 'no-key',
    title: 'Author mistake: maths the keypad cannot type',
    shows: 'A question with pi and a letter has no number to round to, so it is refused, with what to do instead.',
    input: {
      prompt: 'Our round rug has a radius of $r$ metres. How many square metres of floor does it cover?',
      sameAs: '\\pi r^2',
    },
  },
]
