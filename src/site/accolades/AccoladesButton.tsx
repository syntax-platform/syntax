import { readText, writeText } from '../core/storage/device'
import { useEffect, useState } from 'react'
import { finishedLessonCount, useSiteCourses } from '../courses'

const SEEN_COUNT_KEY = 'syntax.v3.accolades.seenCount.v1'
const SEEN_EVENT = 'syntax:accolades-seen'

function readSeenCount(): number {
  return Math.max(0, Number.parseInt(readText(SEEN_COUNT_KEY) ?? '', 10) || 0)
}

export function markAccoladesSeen(earnedCount: number): void {
  writeText(SEEN_COUNT_KEY, String(Math.max(0, Math.floor(earnedCount))))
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
