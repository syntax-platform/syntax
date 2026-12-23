import { createContext, useContext } from 'react'
import type { ChangeName, Power } from './contract'
import type { NavigateOptions } from '../shell/place'
import type { Ask } from './AskSheet'

export interface AdminHost {
  power: Power
  path: string
  /** A list stands beside what it opens. Without the room for that they are two screens. */
  wide: boolean
  go: (path: string, options?: NavigateOptions) => void
  /** Makes a change at once, says so, and offers to undo it. False when the server said no. */
  act: (name: ChangeName, input: object, said: string) => Promise<boolean>
  /** Opens the question that stands before a serious change. */
  ask: (ask: Ask) => void
}
const Host = createContext<AdminHost | null>(null)
export const AdminHostProvider = Host.Provider
export function useAdmin(): AdminHost {
  const host = useContext(Host)
  if (!host) throw new Error('A part of the portal is drawn outside of it.')
  return host
}
