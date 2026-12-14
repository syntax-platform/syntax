import { useSyncExternalStore } from 'react'

/**
 * Whether the welcome is holding the screen. The site shows the welcome while nobody is signed in,
 * and keeps showing it after the account appears until the welcome has finished its last moments
 * (You're In, the age question, the first lesson card) and says where to go.
 */
let held = false
const listeners = new Set<() => void>()

function emit(): void {
  for (const listener of listeners) {
    try {
      listener()
    } catch {
      // A subscriber never breaks the welcome.
    }
  }
}

export function holdWelcome(): void {
  if (held) return
  held = true
  emit()
}

export function releaseWelcome(): void {
  if (!held) return
  held = false
  emit()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useWelcomeHold(): boolean {
  return useSyncExternalStore(subscribe, () => held, () => false)
}

export function resetWelcomeHoldForTest(): void {
  held = false
  emit()
}
