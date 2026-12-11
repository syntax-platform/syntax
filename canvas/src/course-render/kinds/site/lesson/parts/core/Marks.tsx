// Copied from syntax src/site/lesson/parts/core/Marks.tsx for the Canvas course renderer. Keep it identical to its source.
// The three small drawings a verdict uses, in one place so every kind and the player draw the same
// ones. They are decoration: the words beside them, or the name of the thing they sit on, say it.
const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.6, strokeLinecap: 'round' } as const

export const Tick = () => <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true"><path d="M4.5 10.5l3.6 3.6 7.4-8" {...stroke} strokeLinejoin="round" /></svg>
export const Cross = () => <svg viewBox="0 0 20 20" width="12" height="12" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" {...stroke} /></svg>
/** Not judged: neither a tick nor a cross. */
export const Dash = () => <svg viewBox="0 0 20 20" width="12" height="12" aria-hidden="true"><path d="M5 10h10" {...stroke} /></svg>
