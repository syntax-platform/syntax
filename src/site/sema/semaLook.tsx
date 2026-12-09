import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { DEFAULT_TAIL, type SemaTailName } from './bloub'

/**
 * The tail chosen in Settings. Every Sema that is not given its own tail reads it, so the choice shows everywhere Sema is
 * drawn. The head shape is not carried: each place keeps the shape it was designed with (Settings and Profile pass it).
 */
export interface SemaLook { tail: SemaTailName }

const SemaLookContext = createContext<SemaLook>({ tail: DEFAULT_TAIL })

export function SemaLookProvider({ tail, children }: SemaLook & { children: ReactNode }) {
  const value = useMemo(() => ({ tail }), [tail])
  return <SemaLookContext.Provider value={value}>{children}</SemaLookContext.Provider>
}

export function useSemaLook(): SemaLook {
  return useContext(SemaLookContext)
}
