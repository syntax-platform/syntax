import { useRef, type KeyboardEvent, type PointerEvent, type RefObject } from 'react'
import { LINE_LIMITS, clampLine, type HomeCard, type HomeLayout, type LinePlace } from './homeLayout'

/** One press of an arrow key moves a line this share of the Board. */
const STEP = 0.02

/**
 * A line between two cards that can be pulled, like the line between two panes. Both sides follow it, so one card
 * grows as the other shrinks. With the keyboard the arrows move it, and a double press or Enter gives the Board's own
 * size back.
 */
export function HomeLineHandle({ place, layout, board, onPull, onDone, onCancel }: {
  place: LinePlace
  layout: HomeLayout
  board: RefObject<HTMLDivElement | null>
  /** The size while it is being pulled. */
  onPull: (size: number) => void
  /** The size it was let go at, or undefined for the Board's own. */
  onDone: (size: number | undefined) => void
  onCancel: () => void
}) {
  const { line, side } = place
  const upright = line === 'column'
  // Which way makes the line's card larger: away from the side it stands on.
  const sign = side === 'left' || (side === 'top' && line === 'row') ? -1 : 1
  const pull = useRef<{ from: number; size: number; room: number; now: number } | null>(null)

  /** The size the line has now, whoever set it, read once as a pull begins. */
  const measure = () => {
    const whole = board.current!.getBoundingClientRect()
    const box = (card: HomeCard) => board.current!.querySelector(`.sx-home-place[data-card="${card}"]`)!.getBoundingClientRect()
    const [top, under, , across] = layout.order as [HomeCard, HomeCard, HomeCard, HomeCard]
    if (line === 'row') return { size: box(across).height / whole.height, room: whole.height }
    if (line === 'column') return { size: box(layout.hidden.includes(top) ? under : top).width / whole.width, room: whole.width }
    const room = box(top).height + box(under).height
    return { size: box(top).height / room, room }
  }

  const at = (event: PointerEvent) => (upright ? event.clientX : event.clientY)

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    event.stopPropagation()
    event.currentTarget.setPointerCapture?.(event.pointerId)
    const { size, room } = measure()
    pull.current = { from: at(event), size, room, now: size }
  }
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const held = pull.current
    if (!held) return
    const size = clampLine(line, held.size + (sign * (at(event) - held.from)) / held.room)
    if (size === held.now) return
    held.now = size
    onPull(size)
  }
  const onPointerUp = () => {
    const held = pull.current
    pull.current = null
    if (held && held.now !== held.size) onDone(held.now)
    else onCancel()
  }
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const grow = upright ? { ArrowRight: 1, ArrowLeft: -1 }[event.key] : { ArrowDown: 1, ArrowUp: -1 }[event.key]
    if (event.key === 'Enter') onDone(undefined)
    else if (grow) onDone(measure().size + grow * sign * STEP)
    else if (event.key === 'Escape' && pull.current) {
      pull.current = null
      event.stopPropagation()
      onCancel()
    } else return
    event.preventDefault()
  }

  const [least, most] = LINE_LIMITS[line]
  const size = layout.sizes[line]
  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation={upright ? 'vertical' : 'horizontal'}
      aria-label={`Resize ${place.between}`}
      aria-valuemin={Math.round(least * 100)}
      aria-valuemax={Math.round(most * 100)}
      aria-valuenow={size === undefined ? undefined : Math.round(size * 100)}
      className="sx-home-line"
      data-line={line}
      data-side={side}
      data-testid={`home-line-${line}`}
      style={{ gridArea: place.area }}
      title="Pull to resize. Double-click to put it back."
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        pull.current = null
        onCancel()
      }}
      onDoubleClick={() => onDone(undefined)}
      onKeyDown={onKeyDown}
    >
      <span />
    </div>
  )
}
