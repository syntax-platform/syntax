// Whether the Canvas layer is open, and why. A tiny store so the Library, the profile menu and the AI
// button can open it without knowing about each other.
import { useSyncExternalStore } from 'react'
import type { CanvasIntent } from './canvasLink'

let current: CanvasIntent | null = null
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

export function openCanvas(intent: CanvasIntent = { kind: 'new-course' }): void {
  current = intent
  emit()
}

export function closeCanvas(): void {
  if (current === null) return
  current = null
  emit()
}

export function useCanvasIntent(): CanvasIntent | null {
  return useSyncExternalStore(
    listener => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current,
    () => null,
  )
}
