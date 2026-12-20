/**
 * The screens after signing up, in order: say hello, pick a few lessons, and done. The screens are in steps/, the
 * place in useFlow.ts.
 */

export const STEPS = ['welcome', 'starters', 'all-set'] as const

export type StepId = (typeof STEPS)[number]

/** What the person has chosen. Only ids, so it can be kept in the browser's history. */
export interface Draft {
  starterIds: readonly string[]
}

/** The screen `/welcome?step=` opens, for States and for a link back to one screen; null for the first. */
export function stepOf(raw: string | null): StepId | null {
  return STEPS.find(step => step === raw) ?? null
}

/** What every screen is given. */
export interface StepProps {
  draft: Draft
  showSema: boolean
  /** Changes a choice on this screen. */
  choose: (patch: Partial<Draft>) => void
  /** Goes to the next screen. */
  next: () => void
  /** Saves what was chosen and opens Home. */
  finish: () => void
}
