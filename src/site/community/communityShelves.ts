/**
 * What Community puts first, chosen by hand: Featured, and what is New with the day it arrived. Newest
 * first. A lesson named here that does not exist is left out, so a stale id never breaks the page.
 */
export const FEATURED_IDS: readonly string[] = ['sample-boolean-circuits', 'sample-orbits-and-gravity']

export const NEW_ARRIVALS: ReadonlyArray<{ id: string; date: string }> = [
  { id: 'sample-unit-circle', date: '2026-12-18' },
  { id: 'sample-charts-that-tell-truth', date: '2026-12-15' },
  { id: 'sample-modular-clocks', date: '2026-12-12' },
]
