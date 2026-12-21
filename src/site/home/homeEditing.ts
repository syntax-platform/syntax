import { useSyncExternalStore } from 'react'
import { logInfo } from '../core/log'

// Edit Home is opened from the greeting and from the menu, so whether it is open lives here and not in the page.
let editing = false
const listeners = new Set<() => void>()

export function setHomeEditing(next: boolean, from: string): void {
  if (editing === next) return
  editing = next
  logInfo('home', next ? 'home.edit_opened' : 'home.edit_closed', next ? 'Started editing Home.' : 'Stopped editing Home.', { from })
  listeners.forEach(listener => listener())
}

export function useHomeEditing(): boolean {
  return useSyncExternalStore(
    listener => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => editing,
    () => false,
  )
}
