import type { Simulation } from '../define.js'
import { pan, valueOf } from './balance.js'

const withX = {
  x: valueOf(0, 'x'),
  'left-x': pan('left', 0, 'how many x are'),
  'left-ones': pan('left', 1, 'ones'),
  'right-x': pan('right', 0, 'how many x are'),
  'right-ones': pan('right', 1, 'ones'),
}

export const equalityExplorer: Simulation = {
  title: 'Equality Explorer',
  file: { version: '1.2.3', sha256: 'a9f7c510e09045aa866ea5e67033ccd76366e8f06ece59a87f5c6a752d65f660' },
  about: ['solving equations', 'solve equations', 'linear equation', 'balance'],
  shows: 'an equation as a balance, and doing the same to both sides',
  screens: {
    basics: {
      n: 1, title: 'Basics',
      opens: 'an empty balance, with shapes and ones to put on each side',
    },
    numbers: {
      n: 2, title: 'Numbers',
      opens: 'an empty balance, with 1 and -1 to put on each side',
      set: {
        'left-ones': pan('left', 0, 'ones'),
        'right-ones': pan('right', 0, 'ones'),
      },
    },
    variables: {
      n: 3, title: 'Variables',
      opens: 'an empty balance, with x, -x, 1 and -1 to put on each side, and a value of x to change',
      set: withX,
    },
    operations: {
      n: 4, title: 'Operations',
      opens: 'an empty balance, with x and ones to put on. Pick +, -, × or ÷ and a number over it, and the yellow arrow does that to both sides',
      set: withX,
    },
  },
}
