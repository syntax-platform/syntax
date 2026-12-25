import { useSyncExternalStore } from 'react'
import { officialCourses } from '../courses'
import { readReturnRoute, routeHere } from './returnPath'

/** The course a shared link leads to, named on the sign-in screen so the person knows it was not lost. */
let name: string | null | undefined
const listeners = new Set<() => void>()

/** Only Syntax's own courses are known here before there is an account. */
function courseIn(route: string | null): string | null {
  const id = /^\/course\/([^/?#]+)/.exec(route ?? '')?.[1]
  return (id && officialCourses().find(course => course.id === id)?.name) || null
}

// Read from the address the first time: Clerk's form keeps the words it starts with (seen in Safari), so they must be
// right before the sign-in screen has kept the address.
function read(): string | null {
  if (name === undefined) name = courseIn(routeHere() ?? readReturnRoute())
  return name
}

function set(next: string | null): void {
  if (next === read()) return
  name = next
  for (const listener of listeners) listener()
}

/** Reads the kept address again. */
export function nameWhatOpensNext(): void {
  set(courseIn(readReturnRoute()))
}

export function forgetWhatOpensNext(): void {
  set(null)
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useOpensNext = (): string | null => useSyncExternalStore(subscribe, read, () => null)
