import type { Chosen } from '../choices'

export interface DevSetup {
  /** What was chosen for this checkout, from the list in choices.ts. */
  chosen: Chosen
  /** The courses that were put in it, by id, each with a mark that changes when the course does. */
  courses: Readonly<Record<string, string>>
}

declare global {
  interface Window {
    /** Only on a page of `npm run dev`, which writes it there (scripts/dev-setup.mjs). */
    syntaxDevSetup?: DevSetup
  }
}

/** Undefined everywhere but in Dev: a build has no setup. */
export const devSetup = (): DevSetup | undefined =>
  import.meta.env.VITE_SYNTAX_DEV_HOME === '1' && typeof window !== 'undefined' ? window.syntaxDevSetup : undefined
