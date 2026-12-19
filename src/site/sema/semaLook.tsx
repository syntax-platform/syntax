import { createContext, useContext, useMemo, type ReactNode } from 'react'
import type { SemaExpressionName, SemaShapeName, SemaTailName } from './bloub'

/**
 * How the learner's Sema looks: the head shape, the tail and the resting face chosen in Settings. It is the one source
 * for every Sema of the learner's (plan/design/sema.md, "Whose Sema"): `Sema` fills each of the three it is not given
 * from here. A place that gives one keeps it, which is how a mood (curious, excited) shows for a moment.
 */
export interface SemaLook {
  shape: SemaShapeName
  tail: SemaTailName
  expression: SemaExpressionName
}

/** Syntax's own Sema: what a learner has before choosing, and what stands in for someone with no picture. */
export const SYNTAX_SEMA: SemaLook = { shape: 'jenson', tail: 'jenson', expression: 'neutral' }

const SemaLookContext = createContext<SemaLook>(SYNTAX_SEMA)

export function SemaLookProvider({ shape, tail, expression, children }: SemaLook & { children: ReactNode }) {
  const value = useMemo(() => ({ shape, tail, expression }), [shape, tail, expression])
  return <SemaLookContext.Provider value={value}>{children}</SemaLookContext.Provider>
}

export function useSemaLook(): SemaLook {
  return useContext(SemaLookContext)
}
