// The keys the robot stands on: say that again, stop and go on, and how fast.
import { Pause, Play, RotateCcw } from 'lucide-react'
import { PACES, type Pace } from '../../settings/settingsModel'

export interface RobotKeysProps {
  speaking: boolean
  /** Nothing here has a recording. */
  silent: boolean
  pace: Pace
  onPlay: () => void
  onAgain: () => void
  onPace: (pace: Pace) => void
}
export function RobotKeys({ speaking, silent, pace, onPlay, onAgain, onPace }: RobotKeysProps) {
  const next = PACES[(PACES.indexOf(pace) + 1) % PACES.length]!
  const keeps = (event: React.PointerEvent) => event.preventDefault()
  return (
    <div className="sx-robot-keys" role="group" aria-label="Reading Aloud" data-silent={silent || undefined} onPointerDown={keeps}>
      <button type="button" aria-label="Say That Again" title="Say That Again" data-testid="robot-again" disabled={silent} onClick={onAgain}><RotateCcw strokeWidth={2.4} aria-hidden="true" /></button>
      <button type="button" className="sx-robot-play" aria-label={speaking ? 'Pause' : 'Read Aloud'} title={speaking ? 'Pause' : 'Read Aloud'} data-testid="robot-play" disabled={silent} onClick={onPlay}>
        {speaking ? <Pause strokeWidth={0} fill="currentColor" aria-hidden="true" /> : <Play strokeWidth={0} fill="currentColor" aria-hidden="true" />}
      </button>
      <button type="button" aria-label={`Speed ${pace}. Change to ${next}`} title="Speed" data-testid="robot-pace" disabled={silent} onClick={() => onPace(next)}><b>{pace}<small>×</small></b></button>
    </div>
  )
}
