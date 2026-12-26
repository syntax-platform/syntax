// What a hand can take hold of on the graph: the point itself, in a soft disc as wide as a finger.
import type { KeyboardEvent, PointerEvent } from 'react'

export interface Hand {
  id: string
  x: number
  y: number
  way: 'x' | 'y' | 'both'
  /** On a line it only goes along it: how that line runs, in degrees. */
  turn?: number
  label?: string
  color?: string
  now?: string
  onKey?: (event: KeyboardEvent<HTMLElement>) => void
}

export function Handles({ hands, held, onTake, onFocus }: {
  hands: Hand[]
  held: string | null
  onTake: (event: PointerEvent<HTMLElement>) => void
  onFocus: (id: string | null) => void
}) {
  return (
    <div className="sx-plot-hands">
      {hands.map(hand => (
        <div
          key={hand.id}
          className="sx-plot-hand"
          data-grip={hand.id}
          data-held={held === hand.id || undefined}
          data-way={hand.way}
          data-color={hand.color}
          style={{ transform: `translate(${hand.x}px, ${hand.y}px)` }}
          onPointerDown={onTake}
          {...(hand.onKey ? {
            role: 'slider', tabIndex: 0, 'aria-label': hand.label, 'aria-valuetext': hand.now, 'aria-valuenow': 0, onKeyDown: hand.onKey,
            onFocus: event => { if (event.currentTarget.matches(':focus-visible')) onFocus(hand.id) },
            onBlur: () => onFocus(null),
          } : { 'aria-hidden': true })}
        >
          {hand.way === 'both' ? <b /> : (
            <b style={{ rotate: `${hand.turn ?? (hand.way === 'y' ? 90 : 0)}deg` }}>
              <svg viewBox="-28 -15 56 30" aria-hidden="true"><path d="M-15 -4.5v9l-6.5 -4.5zM15 -4.5v9l6.5 -4.5z" /></svg>
            </b>
          )}
          <i />
        </div>
      ))}
    </div>
  )
}
