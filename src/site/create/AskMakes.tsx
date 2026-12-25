import { useEffect } from 'react'
import { CreateSpace } from './CreateApp'
import { listMadeCourses } from './space/createClient'
import { useMakes } from './useMakes'

/** Finds out which of its two pages Create opens on, and fetches what that page shows, before anybody opens it. Draws nothing. */
export default function AskMakes({ onReady }: { onReady: () => void }) {
  const makes = useMakes()
  useEffect(() => {
    if (makes === null) return
    let gone = false
    void Promise.all(makes ? [CreateSpace.preload(), listMadeCourses()] : []).then(() => {
      if (!gone) onReady()
    })
    return () => {
      gone = true
    }
  }, [makes, onReady])
  return null
}
