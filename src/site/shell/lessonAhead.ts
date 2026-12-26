import { useEffect, useSyncExternalStore } from 'react'
import { MAKES_AHEAD } from '../ui/ready'

/** Home is always there, also under a page, so what it leads to is noted apart from what the page over it leads to. */
type Place = 'home' | 'page'

const wants: Record<Place, string | null> = { home: null, page: null }
const watchers = new Set<() => void>()

function want(place: Place, next: string | null): void {
  wants[place] = next
  for (const watch of watchers) watch()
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

/** Home's own is kept under a page that leads to none, so coming back to Home makes nothing again. */
const wanted = () => wants.page ?? wants.home
export const useLessonWanted = (): string | null => useSyncExternalStore(
  watch => {
    watchers.add(watch)
    return () => { watchers.delete(watch) }
  },
  wanted,
  () => null,
)
