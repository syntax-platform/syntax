// Copied from syntax src/site/lesson/parts/core/tokens.ts for the Canvas course renderer. Keep it identical to its source.
// Syntax's own tokens for a lesson: ink and its tints on one surface, one accent for the one main
// action and the focus ring, a good and a not-quite colour for verdicts, and one hue for figures.
// The first block of each list is the set already used by Syntax's screens. The second block is
// what a lesson needed that was missing, added here and listed for the people who own the tokens.
export const light: Record<string, string> = {
  ink: '#0b0b0c',
  'ink-2': 'rgb(0 0 0 / .66)',
  'ink-3': 'rgb(0 0 0 / .56)',
  'step-1': 'rgb(0 0 0 / .04)',
  'step-2': 'rgb(0 0 0 / .07)',
  'step-3': 'rgb(0 0 0 / .12)',
  hair: 'rgb(0 0 0 / .1)',
  accent: '#3f66fa',
  'accent-deep': '#2a4bd0',
  'on-accent': '#fff',
  ring: '#3f66fa',
  good: '#16803f',
  'on-good': '#fff',
  // Added for lessons.
  edge: 'rgb(0 0 0 / .42)', //           the outline of a control at rest: 3 to 1 against the page (3.04; .41 falls under)
  'edge-closed': 'rgb(0 0 0 / .26)', //   the outline of a control that can no longer be used
  'on-ink': '#fff', //                    a mark drawn on ink
  'accent-wash': 'rgb(63 102 250 / .08)', // behind the chosen option
  'good-wash': 'rgb(22 128 63 / .1)', //  behind a right answer
  wrong: '#c7361b', //                    a wrong answer: a warm red, not an alarm
  'on-wrong': '#fff',
  'wrong-wash': 'rgb(199 54 27 / .09)',
  'fig-bg': '#e4ebfe', //                 a figure's ground, fill and line
  'fig-fill': '#9db4fb',
  'fig-line': '#2f62ee',
  stage: '#ffffff', //                    only when a part of a page is shown in the other theme
  tile: '#ffffff', //                     the face of a thing that can be picked up
  'closed-fade': '1', //                  how much of a closed key is left: in light the lost face already says it
}

export const dark: Record<string, string> = {
  ink: '#f4f4f5',
  'ink-2': 'rgb(255 255 255 / .76)',
  'ink-3': 'rgb(255 255 255 / .62)',
  'step-1': 'rgb(255 255 255 / .07)',
  'step-2': 'rgb(255 255 255 / .11)',
  'step-3': 'rgb(255 255 255 / .18)',
  hair: 'rgb(255 255 255 / .14)',
  accent: '#3f66fa',
  'accent-deep': '#2a4bd0',
  'on-accent': '#fff',
  ring: '#8aa2ff',
  good: '#4ad08a',
  'on-good': '#0b2a18',
  edge: 'rgb(255 255 255 / .4)',
  'edge-closed': 'rgb(255 255 255 / .26)',
  'on-ink': '#131316',
  'accent-wash': 'rgb(138 162 255 / .14)',
  'good-wash': 'rgb(74 208 138 / .14)',
  wrong: '#ff8a70',
  'on-wrong': '#2c0d05',
  'wrong-wash': 'rgb(255 138 112 / .15)',
  'fig-bg': '#151f38',
  'fig-fill': '#3d5fc4',
  'fig-line': '#86a8ff',
  stage: '#131316',
  tile: '#232329',
  'closed-fade': '.55', // in dark a key's face is close to the page, so losing it says little: fade the whole key
}

const block = (tokens: Record<string, string>) => Object.entries(tokens).map(([name, value]) => `--${name}: ${value};`).join(' ')

/**
 * The tokens as CSS. They follow the frame the page is shown in (its colour scheme, or a data-theme
 * it sets on the root), and a part of the page can be put in the other theme with data-theme.
 */
export function tokensCss(): string {
  return [
    `:root { color-scheme: light dark; ${block(light)} }`,
    `@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { ${block(dark)} } }`,
    `:root[data-theme="dark"] { ${block(dark)} }`,
    `[data-sx-theme="light"] { color-scheme: light; ${block(light)} }`,
    `[data-sx-theme="dark"] { color-scheme: dark; ${block(dark)} }`,
  ].join('\n')
}
