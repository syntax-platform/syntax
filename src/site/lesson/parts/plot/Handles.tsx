// What a hand can take hold of on the graph: a handle on each point and line that goes.
import type { KeyboardEvent, PointerEvent } from 'react'
import { Handle, type Sign } from '../core/Handle'

export interface Hand {
  id: string
  x: number
  y: number
  way: 'x' | 'y' | 'both'
  /** On a line it only goes along it: how that line runs, in degrees. */
  turn?: number
  label?: string
  /** What the help calls it. */
  part?: string
  color?: string
  now?: string
  onKey?: (event: KeyboardEvent<HTMLElement>) => void
}

export function Handles({ hands, held, sign, onTake, onFocus }: {
  hands: Hand[]
  held: string | null
  sign?: Sign
  onTake: (event: PointerEvent<HTMLElement>) => void
  onFocus: (id: string | null) => void
}) {
  return (
    <div className="sx-plot-hands">
      {hands.map(hand => (
        <Handle
          key={hand.id}
          data-color={hand.color}
          data-part={hand.part}
          at={hand}
          way={hand.way}
          turn={hand.turn}
          held={held === hand.id}
          sign={sign}
          onPointerDown={onTake}
          {...(hand.onKey ? {
            role: 'slider', tabIndex: 0, 'aria-label': hand.label, 'aria-valuetext': hand.now, 'aria-valuenow': 0, onKeyDown: hand.onKey,
            onFocus: event => { if (event.currentTarget.matches(':focus-visible')) onFocus(hand.id) },
            onBlur: () => onFocus(null),
          } : { 'aria-hidden': true })}
        />
      ))}
    </div>
  )
}
