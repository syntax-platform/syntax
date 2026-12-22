// Syntax's own tokens for a lesson: ink and its tints on one surface, one accent for the one main
// action and the focus ring, a good and a not-quite colour for verdicts, and one hue for figures.
// One palette: ink, accent and good are the site's own colours (core/theme/tokens.css), read
// through var(), so a lesson and the rest of Syntax can never drift apart again. The steps stay
// see-through on purpose, so they work on any surface. The second block is what a lesson needed
// that the site does not have, kept here.
export const light: Record<string, string> = {
  ink: 'var(--sx-ink)',
  'ink-2': 'var(--sx-ink-muted)',
  'ink-3': 'var(--sx-ink-subtle)',
  'step-1': 'rgb(0 0 0 / .04)',
  'step-2': 'rgb(0 0 0 / .07)',
  'step-3': 'rgb(0 0 0 / .12)',
  hair: 'var(--sx-border)',
  accent: 'var(--sx-accent)',
  'accent-deep': 'var(--sx-accent-hover)',
  'on-accent': 'var(--sx-accent-ink)',
  ring: 'var(--sx-accent)',
  good: 'var(--sx-right-line)',
  'on-good': 'var(--sx-right-ink)',
  // Added for lessons.
  edge: 'rgb(0 0 0 / .42)', //           the outline of a control at rest: 3 to 1 against the page (3.04; .41 falls under)
  'edge-closed': 'rgb(0 0 0 / .26)', //   the outline of a control that can no longer be used
  'on-ink': '#fff', //                    a mark drawn on ink
  'accent-wash': 'color-mix(in srgb, var(--sx-accent) 8%, transparent)', // behind the chosen option
  'good-wash': 'color-mix(in srgb, var(--sx-right-line) 10%, transparent)', //  behind a right answer
  wrong: 'var(--sx-again-line)', //       not right yet: the lesson's own amber. Nothing in a lesson is red
  'on-wrong': 'var(--sx-again-badge-ink)',
  'wrong-wash': 'var(--sx-again-tint)',
  'fig-bg': '#e4ebfe', //                 a figure's ground, fill and line
  'fig-fill': '#9db4fb',
  'fig-line': '#2f62ee',
  stage: '#ffffff', //                    only when a part of a page is shown in the other theme
  tile: '#ffffff', //                     the face of a thing that can be picked up
  'closed-fade': '1', //                  how much of a closed key is left: in light the lost face already says it
}

export const dark: Record<string, string> = {
  ink: 'var(--sx-ink)',
  'ink-2': 'var(--sx-ink-muted)',
  'ink-3': 'var(--sx-ink-subtle)',
  'step-1': 'rgb(255 255 255 / .07)',
  'step-2': 'rgb(255 255 255 / .11)',
  'step-3': 'rgb(255 255 255 / .18)',
  hair: 'var(--sx-border)',
  accent: 'var(--sx-accent)',
  'accent-deep': 'var(--sx-accent-hover)',
  'on-accent': 'var(--sx-accent-ink)',
  ring: 'var(--sx-accent)',
  good: 'var(--sx-right-line)',
  'on-good': 'var(--sx-right-ink)',
  edge: 'rgb(255 255 255 / .4)',
  'edge-closed': 'rgb(255 255 255 / .26)',
  'on-ink': '#131316',
  'accent-wash': 'color-mix(in srgb, var(--sx-accent) 14%, transparent)',
  'good-wash': 'color-mix(in srgb, var(--sx-right-line) 14%, transparent)',
  wrong: 'var(--sx-again-line)',
  'on-wrong': 'var(--sx-again-badge-ink)',
  'wrong-wash': 'var(--sx-again-tint)',
  'fig-bg': '#151f38',
  'fig-fill': '#3d5fc4',
  'fig-line': '#86a8ff',
  stage: '#131316',
  tile: '#232329',
  'closed-fade': '.55', // in dark a key's face is close to the page, so losing it says little: fade the whole key
}
