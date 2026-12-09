import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { DEFAULT_TAIL, type SemaShapeName, type SemaTailName } from './bloub'

/** The head shape and tail chosen in Settings. Every Sema that is not given its own reads them, so a choice shows everywhere. */
export interface SemaLook { shape: SemaShapeName; tail: SemaTailName }

const SemaLookContext = createContext<SemaLook>({ shape: 'classic', tail: DEFAULT_TAIL })

export function SemaLookProvider({ shape, tail, children }: SemaLook & { children: ReactNode }) {
  const value = useMemo(() => ({ shape, tail }), [shape, tail])
  return <SemaLookContext.Provider value={value}>{children}</SemaLookContext.Provider>
}

export function useSemaLook(): SemaLook {
  return useContext(SemaLookContext)
}
