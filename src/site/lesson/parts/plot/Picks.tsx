// Points to choose from: each a dot in a quiet ring, with room for a finger round it.
import type { MouseEvent } from 'react'

export interface PointPick {
  says: string
  look?: 'chosen' | 'right' | 'wrong' | 'shown'
  onPick: () => void
}

export function Picks({ picks, places, closed }: { picks: PointPick[]; places: { x: number; y: number }[]; closed: boolean }) {
  // Where the room of two points overlaps, the nearer one is meant. Pressed by a key, there is no place to measure from.
  const press = (own: number) => (event: MouseEvent<HTMLButtonElement>) => {
    const sheet = event.currentTarget.parentElement!.getBoundingClientRect()
    const far = ({ x, y }: { x: number; y: number }) => Math.hypot(x - event.clientX + sheet.left, y - event.clientY + sheet.top)
    const near = event.detail ? places.reduce((best, place, i) => (far(place) < far(places[best]!) ? i : best), own) : own
    picks[near]!.onPick()
  }
  return (
    <div className="sx-plot-hands">
      {picks.map(({ says, look }, i) => (
        <button
          key={says}
          type="button"
          className="sx-plot-pick"
          data-look={look}
          aria-pressed={!!look && look !== 'shown'}
          data-leaves-enter=""
          aria-label={look === 'right' || look === 'shown' ? `${says}, right` : look === 'wrong' ? `${says}, not right` : says}
          disabled={closed}
          style={{ left: places[i]!.x, top: places[i]!.y }}
          onClick={press(i)}
        >
          <i />
        </button>
      ))}
    </div>
  )
}
