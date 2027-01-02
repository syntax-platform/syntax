// Points to choose from: each a dot in a quiet ring, with room for a finger round it.
import type { MouseEvent } from 'react'
import { signPath } from '../core/Handle'

export interface PointPick {
  says: string
  /** What the help calls it. */
  part?: string
  look?: 'chosen' | 'right' | 'wrong' | 'shown'
  onPick: () => void
}

/** `quiet` ones lie over the points of a graph that is looked at: nothing is drawn until one is pressed. */
export function Picks({ picks, places, closed, quiet }: { picks: PointPick[]; places: { x: number; y: number }[]; closed: boolean; quiet?: boolean }) {
  // Where the room of two points overlaps, the nearer one is meant. Pressed by a key, there is no place to measure from.
  const press = (own: number) => (event: MouseEvent<HTMLButtonElement>) => {
    const sheet = event.currentTarget.parentElement!.getBoundingClientRect()
    const far = ({ x, y }: { x: number; y: number }) => Math.hypot(x - event.clientX + sheet.left, y - event.clientY + sheet.top)
    const near = event.detail ? places.reduce((best, place, i) => (far(place) < far(places[best]!) ? i : best), own) : own
    picks[near]!.onPick()
  }
  return (
    <div className="sx-plot-hands">
      {picks.map(({ says, part, look }, i) => (
        <button
          key={says}
          type="button"
          className="sx-plot-pick"
          data-look={look}
          data-part={part}
          data-quiet={quiet || undefined}
          aria-pressed={!!look && look !== 'shown'}
          data-leaves-enter=""
          aria-label={look === 'right' || look === 'shown' ? `${says}, right` : look === 'wrong' ? `${says}, not right` : says}
          disabled={closed}
          style={{ left: places[i]!.x, top: places[i]!.y }}
          onClick={press(i)}
        >
          {!quiet && look && look !== 'chosen' ? <svg viewBox="-13 -13 26 26" aria-hidden="true"><path d={signPath(look)} /></svg> : <i />}
        </button>
      ))}
    </div>
  )
}
