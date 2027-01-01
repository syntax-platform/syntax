import { type Simulation } from '../define.js'

export const functionBuilder: Simulation = {
  title: 'Function Builder',
  file: { version: '1.2.16', sha256: 'ba6b4b5dcc3a80d64d10f45342fdcc0de522fbc0fec23a49f4468676db22c1b6' },
  about: ['function', 'input and output', 'domain'],
  shows: 'numbers going into a function machine and coming out changed',
  screens: {
    patterns: {
      n: 1, title: 'Patterns',
      opens: 'an empty machine with pictures to put through it. Drag in a function, then a picture',
    },
    numbers: {
      n: 2, title: 'Numbers',
      opens: 'an empty machine with two places. Drag in functions such as + 2, then a number',
    },
    equations: {
      n: 3, title: 'Equations',
      opens: 'an empty machine with three places. Drag in + and - functions, then a number or x',
    },
  },
}
