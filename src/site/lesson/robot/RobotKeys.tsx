// The robot's two keys: say that again, and its voice on or off. The waves of the second are its voice, and move with it.
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { RotateCcw } from 'lucide-react'

const QUIET_MS = 2600
/** How loud it is just now, from 0 to 1. */
export type Voice = (loud: number) => void

export interface RobotKeysProps {
  /** It may be heard. */
  talks: boolean
  speaking: boolean
  /** Nothing here has a recording. */
  silent: boolean
  /** Its words stand where the keys do on a narrow screen. */
  tells: boolean
  voice: Ref<Voice>
  onTalks: () => void
  onAgain: () => void
}
export function RobotKeys({ talks, speaking, silent, tells, voice, onTalks, onAgain }: RobotKeysProps) {
  const waves = useRef<SVGGElement>(null), last = useRef(0)
  useImperativeHandle(voice, () => loud => {
    if (!waves.current) return
    // The outer wave is a moment behind the inner one.
    const was = last.current
    last.current += (loud - was) * 0.4
    for (const [n, high] of [last.current, was * 0.85].entries()) (waves.current.children[n] as SVGElement).style.opacity = (0.3 + Math.min(1, high * 1.3) * 0.7).toFixed(2)
  }, [])
  const [touched, setTouched] = useState(0), [quiet, setQuiet] = useState(false)
  useEffect(() => {
    setQuiet(false)
    const timer = window.setTimeout(() => setQuiet(true), QUIET_MS)
    return () => window.clearTimeout(timer)
  }, [touched, talks])
  const turns = talks ? 'Mute' : 'Turn the Voice On'
  return (
    <div className="sx-robot-keys" role="group" aria-label="Reading Aloud" data-quiet={quiet || undefined} data-tells={tells || undefined}
      onPointerDown={event => { event.preventDefault(); setTouched(touched + 1) }}>
      <button type="button" aria-label={turns} title={turns} data-testid="robot-mute" data-speaking={speaking || undefined} onClick={onTalks}>
        <svg key={String(talks)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path fill="currentColor" d="M11 5.2 7 8.6H4.2a1 1 0 0 0-1 1v4.8a1 1 0 0 0 1 1H7l4 3.4z" />
          {talks ? <g ref={waves}><path d="M14.8 9.2a4 4 0 0 1 0 5.6" /><path d="M17.9 6.4a8 8 0 0 1 0 11.2" /></g> : <path d="m15.4 9.4 5.2 5.2m0-5.2-5.2 5.2" />}
        </svg>
      </button>
      <button type="button" aria-label="Say That Again" title="Say That Again" data-testid="robot-again" disabled={silent} onClick={onAgain}><RotateCcw strokeWidth={2.3} aria-hidden="true" /></button>
    </div>
  )
}
