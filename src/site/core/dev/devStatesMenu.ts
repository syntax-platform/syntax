import { useSyncExternalStore } from 'react'

/**
 * Whether the States panel is open. It opens from the menu's States row, or with Ctrl and the full stop where there is
 * no menu (sign-in, onboarding, a lesson), so they share this small store.
 */
let open = false
const listeners = new Set<() => void>()

function emit(): void {
  for (const listener of listeners) {
    try {
      listener()
    } catch {
      // A listener never breaks the menu.
    }
  }
}

export function isDevStatesMenuOpen(): boolean {
  return open
}

export function setDevStatesMenuOpen(next: boolean): void {
  if (open === next) return
  open = next
  emit()
}

export function toggleDevStatesMenu(): void {
  setDevStatesMenuOpen(!open)
}

export function subscribeDevStatesMenu(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useDevStatesMenuOpen(): boolean {
  return useSyncExternalStore(subscribeDevStatesMenu, isDevStatesMenuOpen, () => false)
}

export function resetDevStatesMenuForTest(): void {
  open = false
  emit()
}
