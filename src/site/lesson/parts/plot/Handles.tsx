// What a hand can take hold of on the graph: the one handle of every picture, standing on its point.
import type { KeyboardEvent, PointerEvent } from 'react'
import { Grip } from '../figures/Grip'

export interface Hand {
  id: string
  x: number
  y: number
  way: 'x' | 'y' | 'both'
  /** Which way it slides, in degrees, where it goes along a line. */
  turn: number | null
  label?: string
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
          style={{ transform: `translate(${hand.x}px, ${hand.y}px)` }}
          onPointerDown={onTake}
          {...(hand.onKey ? {
            role: 'slider', tabIndex: 0, 'aria-label': hand.label, 'aria-valuetext': hand.now, 'aria-valuenow': 0, onKeyDown: hand.onKey,
            onFocus: event => { if (event.currentTarget.matches(':focus-visible')) onFocus(hand.id) },
            onBlur: () => onFocus(null),
          } : { 'aria-hidden': true })}
        >
          <Grip way={hand.way} held={held === hand.id} />
        </div>
      ))}
    </div>
  )
}
