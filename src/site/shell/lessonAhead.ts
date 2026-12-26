import { useEffect, useSyncExternalStore } from 'react'
import { MAKES_AHEAD } from '../ui/ready'

/** Home is always there, also under a page, so what it leads to is noted apart from what the page over it leads to. */
type Place = 'home' | 'page'
interface Want { path: string }

const wants: Record<Place, Want | null> = { home: null, page: null }
const watchers = new Set<() => void>()

function want(place: Place, next: Want | null): void {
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
    const mine = { path }
    want(place, mine)
    return () => { if (wants[place] === mine) want(place, null) }
  }, [path, place])
}

export const useLessonWanted = (place: Place): string | null => useSyncExternalStore(
  watch => {
    watchers.add(watch)
    return () => { watchers.delete(watch) }
  },
  () => wants[place]?.path ?? null,
  () => null,
)
