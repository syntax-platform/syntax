import { useSyncExternalStore } from 'react'
import { tabSession } from './devHome'

/**
 * The States panel's own memory. It opens from the menu's States row, or with Ctrl and the full stop where there is no
 * menu (sign-in, onboarding, a lesson), and stays until its X is pressed. Every state opens on a fresh page, so this is
 * kept in the tab's own session storage, outside Dev's home, where no state can clear it.
 */
interface DevStatesPanel {
  open: boolean
  /** Only the head is shown, so the page under it can be seen on a phone. */
  folded: boolean
  /** The states, or what this Dev shows. */
  view: 'states' | 'setup'
  /** The state opened last. */
  current: string | null
}

const KEY = 'syntax.dev.states-panel.v1'
const SHUT: DevStatesPanel = { open: false, folded: false, view: 'states', current: null }
let panel: DevStatesPanel | null = null
const listeners = new Set<() => void>()

function read(): DevStatesPanel {
  if (panel) return panel
  panel = SHUT
  try {
    const kept = JSON.parse(tabSession()?.getItem(KEY) ?? 'null') as Partial<DevStatesPanel> | null
    if (kept) panel = { open: kept.open === true, folded: kept.folded === true, view: kept.view === 'setup' ? 'setup' : 'states', current: typeof kept.current === 'string' ? kept.current : null }
  } catch {
    // Not readable: the panel starts shut.
  }
  return panel
}

function change(next: Partial<DevStatesPanel>): void {
  panel = { ...read(), ...next }
  try {
    tabSession()?.setItem(KEY, JSON.stringify(panel))
  } catch {
    // Not kept: the panel still works until the next page.
  }
  for (const listener of listeners) listener()
}

export const isDevStatesMenuOpen = (): boolean => read().open
export const setDevStatesMenuOpen = (open: boolean): void => change(open ? { open, folded: false } : { open })
export const setDevStatesView = (view: DevStatesPanel['view']): void => change({ view, folded: false })
export const toggleDevStatesMenu = (): void => setDevStatesMenuOpen(!read().open)
export const foldDevStatesMenu = (folded: boolean): void => change({ folded })
export const setDevStateOpened = (current: string): void => change({ current })

export function useDevStatesPanel(): DevStatesPanel {
  return useSyncExternalStore(
    listener => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    read,
    () => SHUT,
  )
}

/** Forgets what is in memory, as a fresh page does. */
export function resetDevStatesMenuForTest(): void {
  panel = null
}
