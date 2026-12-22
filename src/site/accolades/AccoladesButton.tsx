import { useEffect, useState } from 'react'
import { finishedLessonCount, useSiteCourses } from '../courses'

const SEEN_COUNT_KEY = 'syntax.v3.accolades.seenCount.v1'
const SEEN_EVENT = 'syntax:accolades-seen'

function readSeenCount(): number {
  try {
    const raw = localStorage.getItem(SEEN_COUNT_KEY)
    if (raw === null) return 0
    const parsed = Number.parseInt(raw, 10)
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0
  } catch {
    return 0
  }
}

export function markAccoladesSeen(earnedCount: number): void {
  try {
    localStorage.setItem(SEEN_COUNT_KEY, String(Math.max(0, Math.floor(earnedCount))))
  } catch {
    // Ignore storage errors.
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SEEN_EVENT))
  }
}

/** How many Accolades are earned, and whether one of them has not been looked at yet. */
export function useAccoladeCount(): { earned: number; hasNew: boolean } {
  const { allKnown } = useSiteCourses()
  const [seenCount, setSeenCount] = useState<number>(readSeenCount)
  useEffect(() => {
    const sync = () => setSeenCount(readSeenCount())
    window.addEventListener(SEEN_EVENT, sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(SEEN_EVENT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [])
  const earned = allKnown.filter(c => c.lessons.length > 0 && finishedLessonCount(c) >= c.lessons.length).length
  return { earned, hasNew: earned > seenCount }
}
