// What a hand can take hold of on the graph: the point itself, in a soft disc as wide as a finger.
import type { KeyboardEvent, PointerEvent } from 'react'

export interface Hand {
  id: string
  x: number
  y: number
  way: 'x' | 'y' | 'both'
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
          data-way={hand.way}
          style={{ transform: `translate(${hand.x}px, ${hand.y}px)` }}
          onPointerDown={onTake}
          {...(hand.onKey ? {
            role: 'slider', tabIndex: 0, 'aria-label': hand.label, 'aria-valuetext': hand.now, 'aria-valuenow': 0, onKeyDown: hand.onKey,
            onFocus: event => { if (event.currentTarget.matches(':focus-visible')) onFocus(hand.id) },
            onBlur: () => onFocus(null),
          } : { 'aria-hidden': true })}
        >
          <i />
        </div>
      ))}
    </div>
  )
}
