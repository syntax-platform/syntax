// The handle on the drawing itself. It goes one way, from stop to stop, and moves the same value whether it is
// pulled, or pressed along with the arrow keys. Its layer is as big as the drawing, so that a share of it is a place.
import { useRef, useState, type KeyboardEvent, type PointerEvent, type Ref } from 'react'
import { Grip } from '../figures/Grip'

export interface HoldProps {
  way: 'x' | 'y'
  /** Where each stop is, 0 to 1 along the drawing. */
  places: readonly number[]
  at: number
  label: string
  says: string
  locked: boolean
  onMove(stop: number): void
  /** The layer that the drawing moves. */
  layer: Ref<HTMLDivElement>
}

const LEAN = 0.35
const MOST = 9

export function Hold({ way, places, at, label, says, locked, onMove, layer }: HoldProps) {
  const from = useRef<{ mouse: number; place: number; size: number } | null>(null)
  const key = useRef<HTMLSpanElement>(null)
  const [held, setHeld] = useState(false)
  const last = places.length - 1
  /** Between two stops the key leans after the finger, and at the next it springs over: a stop is felt, not only seen. */
  const lean = (by: number) => { if (key.current) key.current.style.translate = way === 'x' ? `${by}px 0` : `0 ${by}px` }
  const take = (event: PointerEvent<HTMLElement>) => {
    if (locked || event.button) return
    const box = event.currentTarget.parentElement!.getBoundingClientRect()
    event.currentTarget.setPointerCapture(event.pointerId)
    setHeld(true)
    from.current = way === 'x' ? { mouse: event.clientX, place: places[at]!, size: box.width } : { mouse: event.clientY, place: places[at]!, size: -box.height }
  }
  const pull = (event: PointerEvent<HTMLElement>) => {
    const start = from.current
    if (!start) return
    const place = start.place + ((way === 'x' ? event.clientX : event.clientY) - start.mouse) / start.size
    let nearest = 0
    places.forEach((one, i) => { if (Math.abs(one - place) < Math.abs(places[nearest]! - place)) nearest = i })
    lean(Math.max(-MOST, Math.min(MOST, (place - places[nearest]!) * start.size * LEAN)))
    if (nearest !== at) onMove(nearest)
  }
  const drop = () => { from.current = null; setHeld(false); lean(0) }
  const press = (event: KeyboardEvent) => {
    const by = ({ ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: Math.ceil(last / 10), PageDown: -Math.ceil(last / 10), Home: -last, End: last } as Record<string, number>)[event.key]
    if (by === undefined || locked) return
    event.preventDefault()
    const next = Math.max(0, Math.min(last, at + by))
    if (next !== at) onMove(next)
  }
  return (
    <div className="sx-hold-layer" ref={layer}>
      <div
        className="sx-hold"
        data-way={way}
        data-locked={locked || undefined}
        onPointerDown={take}
        onPointerMove={pull}
        onPointerUp={drop}
        onPointerCancel={drop}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={last}
        aria-valuenow={at}
        aria-valuetext={says}
        aria-disabled={locked || undefined}
        aria-orientation={way === 'x' ? 'horizontal' : 'vertical'}
        onKeyDown={press}
      ><span className="sx-hold-lean" ref={key}><Grip way={way} held={held} locked={locked} /></span></div>
    </div>
  )
}
