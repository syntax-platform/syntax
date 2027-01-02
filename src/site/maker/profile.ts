import { useEffect, useState } from 'react'
import type { Result } from '../ai/types'
import { listMakerPublishedCourses, subscribeMadeCourses, type MakerProfileData } from '../create/space/createClient'

type Answer = Result<MakerProfileData>
/** How long an answer is shown again without asking. */
const FRESH_MS = 60_000
const kept = new Map<string, { at: number; answer: Answer }>()
const asking = new Map<string, Promise<void>>()

/** Asks what someone has published, once. A name pointed at asks already, so the pop-up mostly opens with it there. */
export function askAbout(id: string): Promise<void> {
  const known = kept.get(id)
  if (known?.answer.ok && Date.now() - known.at < FRESH_MS) return Promise.resolve()
  const already = asking.get(id)
  if (already) return already
  const question = listMakerPublishedCourses(id).then(answer => {
    // What was there is worth more than why it could not be asked again.
    if (answer.ok || answer.missing || !kept.get(id)?.answer.ok) kept.set(id, { at: Date.now(), answer })
  }).finally(() => asking.delete(id))
  asking.set(id, question)
  return question
}

/** What is known about a maker now, and the way to ask again. */
export function useMakerProfile(id: string | null): { answer: Answer | null; again: () => void } {
  const [, draw] = useState(0)
  useEffect(() => {
    if (!id) return
    let here = true
    const ask = () => void askAbout(id).then(() => here && draw(n => n + 1))
    ask()
    // Published or taken back: what was known is not true any more.
    const stop = subscribeMadeCourses(() => {
      kept.delete(id)
      ask()
    })
    return () => {
      here = false
      stop()
    }
  }, [id])
  return {
    answer: id ? kept.get(id)?.answer ?? null : null,
    again: () => {
      if (!id) return
      kept.delete(id)
      draw(n => n + 1)
      void askAbout(id).then(() => draw(n => n + 1))
    },
  }
}

export function forgetProfilesForTest(): void {
  kept.clear()
  asking.clear()
}
