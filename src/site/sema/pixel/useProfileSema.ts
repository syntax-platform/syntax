import { useCallback, useEffect, useRef, useState } from 'react'
import type { SemaExpressionName } from '../bloub'
import { ProfileSemaEngine, type ProfileReactionName, type ProfileSemaSnapshot } from './profileSemaEngine'

export interface ProfileSemaControl {
  snapshot: ProfileSemaSnapshot
  react: (name: ProfileReactionName) => void
}

/**
 * Runs a ProfileSemaEngine on the clock: plays each reaction's later steps with a timer and re-renders with the cues
 * due now. `rest` is the expression chosen in Settings and follows it live.
 */
export function useProfileSema(rest: SemaExpressionName): ProfileSemaControl {
  const engineRef = useRef<ProfileSemaEngine | null>(null)
  if (!engineRef.current) engineRef.current = new ProfileSemaEngine(rest)
  const [snapshot, setSnapshot] = useState<ProfileSemaSnapshot>(() => engineRef.current!.snapshot())
  const timerRef = useRef(0)

  const schedule = useCallback(() => {
    window.clearTimeout(timerRef.current)
    const engine = engineRef.current!
    const wait = engine.msUntilNext(performance.now())
    if (wait === null) return
    timerRef.current = window.setTimeout(() => {
      setSnapshot(engine.advance(performance.now()))
      schedule()
    }, wait)
  }, [])

  useEffect(() => {
    const engine = engineRef.current!
    engine.setRest(rest)
    setSnapshot(engine.snapshot())
  }, [rest])

  useEffect(() => () => window.clearTimeout(timerRef.current), [])

  const react = useCallback(
    (name: ProfileReactionName) => {
      setSnapshot(engineRef.current!.react(name, performance.now()))
      schedule()
    },
    [schedule],
  )

  return { snapshot, react }
}
