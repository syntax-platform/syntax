const KINDS = ['keypad', 'build-from-tiles', 'write-code', 'run-code', 'workspace'] as const
export type WorkedKind = (typeof KINDS)[number]
/** The lesson types whose questions are worked out. By itself, so that a host can ask without loading what works them out. */
export const WORKED_KINDS: readonly string[] = KINDS
