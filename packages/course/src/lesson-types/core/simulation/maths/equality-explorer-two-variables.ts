import type { Simulation } from '../define.js'
import { pan, valueOf } from './balance.js'

export const equalityExplorerTwoVariables: Simulation = {
  title: 'Equality Explorer: Two Variables',
  file: { version: '1.2.3', sha256: 'f8bc7efc50a812135ab90aee452521257e5d2597338aba08ed0ea5e642739d12' },
  about: ['two variables', 'two unknowns', 'linear system', 'simultaneous equation', 'system of equations'],
  shows: 'an equation in x and y as a balance',
  screens: {
    balance: {
      n: 1, title: 'Two Variables',
      opens: 'an empty balance, with x, y and ones to put on each side, and values of x and y to change',
      set: {
        x: valueOf(0, 'x'),
        y: valueOf(1, 'y'),
        'left-x': pan('left', 0, 'how many x are'),
        'left-y': pan('left', 1, 'how many y are'),
        'left-ones': pan('left', 2, 'ones'),
        'right-x': pan('right', 0, 'how many x are'),
        'right-y': pan('right', 1, 'how many y are'),
        'right-ones': pan('right', 2, 'ones'),
      },
    },
  },
}
