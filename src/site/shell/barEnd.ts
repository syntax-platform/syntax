import { useSyncExternalStore } from 'react'

/** What can stand open at the end of the bar. */
export type BarEnd = 'search' | 'menu' | 'profile'

let shown: BarEnd | null = null
const watchers = new Set<() => void>()

/** The end of the bar holds one thing at a time, so opening one is what closes the other. */
export function showAtEnd(next: BarEnd | null): void {
  if (shown === next) return
  shown = next
  for (const watch of [...watchers]) watch()
}

/** Closes it if it is the one that is open: what closes itself late never closes what came after it. */
export const hideAtEnd = (what: BarEnd): void => {
  if (shown === what) showAtEnd(null)
}

export const useAtEnd = (what: BarEnd): boolean =>
  useSyncExternalStore(
    watch => {
      watchers.add(watch)
      return () => watchers.delete(watch)
    },
    () => shown === what,
    () => false,
  )
