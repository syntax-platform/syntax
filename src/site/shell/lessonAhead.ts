import { useEffect, useSyncExternalStore } from 'react'
import { whenIdle } from '../core/whenIdle'
import { MAKES_AHEAD } from '../ui/ready'

/** Home is always there, also under a page, so what it leads to is noted apart from what the page over it leads to. */
type Place = 'home' | 'page'

const wants: Record<Place, string | null> = { home: null, page: null }
const watchers = new Set<() => void>()

let telling = false
/** Told once the hand is still: a page that is left says so in the middle of the press that leaves it, and nothing is made before then anyway. */
function want(place: Place, next: string | null): void {
  wants[place] = next
  if (telling) return
  telling = true
  whenIdle(() => {
    telling = false
    for (const watcher of watchers) watcher()
  }, 'first')
}

/** A phone that says it has this little memory (in GB) keeps no lesson it was not asked for. Safari does not say. */
const LEAST_MEMORY = 2
const hasRoom = () => ((navigator as { deviceMemory?: number }).deviceMemory ?? Infinity) > LEAST_MEMORY

/** The lesson the main button here leads to. It is made out of sight for as long as this stands (pages/keptPages.tsx). */
export function useLessonAhead(courseId: string | undefined, lessonId: string | null | undefined, place: Place = 'page'): void {
  const path = courseId && lessonId ? `/course/${encodeURIComponent(courseId)}/lesson/${encodeURIComponent(lessonId)}` : null
  useEffect(() => {
    if (!path || !MAKES_AHEAD || !hasRoom()) return
    want(place, path)
    return () => { if (wants[place] === path) want(place, null) }
  }, [path, place])
}

const watch = (watcher: () => void) => {
  watchers.add(watcher)
  return () => { watchers.delete(watcher) }
}

export const useLessonWanted = (place: Place): string | null => useSyncExternalStore(watch, () => wants[place], () => null)
