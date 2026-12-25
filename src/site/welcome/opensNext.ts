import { useSyncExternalStore } from 'react'
import { officialCourses } from '../courses'
import { readReturnRoute } from './returnPath'

/** The course a shared link leads to, named on the sign-in screen so the person knows it was not lost. */
let name: string | null = null
const listeners = new Set<() => void>()

function set(next: string | null): void {
  if (next === name) return
  name = next
  for (const listener of listeners) listener()
}

/** Reads the kept address. Only Syntax's own courses are known here before there is an account. */
export function nameWhatOpensNext(): void {
  const id = /^\/course\/([^/?#]+)/.exec(readReturnRoute() ?? '')?.[1]
  set((id && officialCourses().find(course => course.id === id)?.name) || null)
}

export function forgetWhatOpensNext(): void {
  set(null)
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useOpensNext = (): string | null => useSyncExternalStore(subscribe, () => name, () => null)
