// The robot's few keys, small and quiet: say that again, stop and go on, and how fast. The two bars of Pause are its voice,
// and move with it. On a phone they are half seen once nobody has touched them for a moment.
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { Play, RotateCcw } from 'lucide-react'
import { nextPace, type Pace } from '../../settings/settingsModel'

const QUIET_MS = 2600
/** How loud it is just now, from 0 to 1. */
export type Voice = (loud: number) => void

export interface RobotKeysProps {
  speaking: boolean
  /** Nothing here has a recording. */
  silent: boolean
  /** Its words stand where the keys do on a narrow screen. */
  tells: boolean
  pace: Pace
  voice: Ref<Voice>
  onPlay: () => void
  onAgain: () => void
  onPace: (pace: Pace) => void
}
export function RobotKeys({ speaking, silent, tells, pace, voice, onPlay, onAgain, onPace }: RobotKeysProps) {
  const next = nextPace(pace)
  const bars = useRef<HTMLSpanElement>(null), last = useRef(0)
  useImperativeHandle(voice, () => loud => {
    if (!bars.current) return
    // The second bar is a moment behind the first.
    const was = last.current
    last.current += (loud - was) * 0.4
    for (const [n, high] of [loud, was].entries()) (bars.current.children[n] as HTMLElement).style.transform = `scaleY(${(0.62 + high * 0.62).toFixed(3)})`
  }, [])
  const [touched, setTouched] = useState(0), [quiet, setQuiet] = useState(false)
  useEffect(() => {
    setQuiet(false)
    const timer = window.setTimeout(() => setQuiet(true), QUIET_MS)
    return () => window.clearTimeout(timer)
  }, [touched])
  const play = speaking ? 'Pause' : 'Read Aloud'
  return (
    <div className="sx-robot-keys" role="group" aria-label="Reading Aloud" data-quiet={quiet || undefined} data-tells={tells || undefined}
      onPointerDown={event => { event.preventDefault(); setTouched(touched + 1) }}>
      <button type="button" aria-label="Say That Again" title="Say That Again" data-testid="robot-again" disabled={silent} onClick={onAgain}><RotateCcw strokeWidth={2.3} aria-hidden="true" /></button>
      <button type="button" aria-label={play} title={play} data-testid="robot-play" disabled={silent} onClick={onPlay}>
        {speaking ? <span ref={bars} className="sx-robot-voice" aria-hidden="true"><i /><i /></span> : <Play className="sx-robot-goes" strokeWidth={0} fill="currentColor" aria-hidden="true" />}
      </button>
      <button type="button" className="sx-robot-pace" aria-label={`Speed ${pace}. Change to ${next}`} title="Speed" data-testid="robot-pace" disabled={silent} onClick={() => onPace(next)}><b key={pace}>{pace}×</b></button>
    </div>
  )
}
