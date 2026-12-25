import { useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import { useDrag } from '../core/drag'
import { Grip } from '../figures/Grip'
import { notch, snap, type Numbers, type Stops } from './hold'

export interface Point { x: number; y: number }

export interface HoldProps {
  sheet: RefObject<HTMLDivElement | null>
  /** Where it is drawn now. */
  at: Point
  way: 'x' | 'y' | 'both'
  /** The numbers it changes, and where each can stand. */
  stops: Record<string, Stops>
  values: Numbers
  /** The numbers for a place on the sheet, not yet put on a step. */
  read(point: Point): Numbers
  label: string
  says: string
  /** The numbers the arrow keys change: across first, then up. One number answers to all four. */
  keys?: readonly [across: string, up?: string]
  locked: boolean
  onDraw(numbers: Numbers): void
  onChange(numbers: Numbers): void
  onRelease(): void
  onTake?(): void
}

/** Something to take hold of in a drawing. Taking it never moves it: it keeps its distance from the finger. */
export function Hold({ sheet, at, way, stops, values, read, label, says, keys, locked, onDraw, onChange, onRelease, onTake }: HoldProps) {
  const drag = useDrag()
  const [held, setHeld] = useState(false)
  const names = Object.keys(stops)
  const [across, up] = keys ?? [names[0]!, names[1]]
  const latest = useRef(values)
  latest.current = values

  const put = (next: Numbers) => {
    if (names.some(name => next[name] !== latest.current[name])) onChange({ ...latest.current, ...next })
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const turn = ({ ArrowRight: [across, 1], ArrowLeft: [across, -1], ArrowUp: [up ?? across, 1], ArrowDown: [up ?? across, -1], PageUp: [up ?? across, 5], PageDown: [up ?? across, -5], Home: [across, -Infinity], End: [across, Infinity] } as Record<string, [string, number]>)[event.key]
    if (!turn || locked) return
    event.preventDefault()
    const [name, by] = turn
    const range = stops[name]!
    put({ [name]: Number.isFinite(by) ? snap(values[name]! + by * range.step, range) : by < 0 ? range.min : snap(range.max, range) })
  }
  const first = stops[across]!
  return (
    <div
      className="sx-hold"
      role="slider"
      tabIndex={locked ? -1 : 0}
      aria-label={label}
      aria-valuemin={first.min}
      aria-valuemax={first.max}
      aria-valuenow={values[across]}
      aria-valuetext={says}
      aria-disabled={locked || undefined}
      data-held={held || undefined}
      style={{ transform: `translate(${at.x}px, ${at.y}px)` }}
      onKeyDown={onKeyDown}
      onPointerUp={() => setHeld(false)}
      onPointerDown={event => {
        if (locked) return
        const box = sheet.current!.getBoundingClientRect()
        const off = { x: at.x - (event.clientX - box.left), y: at.y - (event.clientY - box.top) }
        setHeld(true)
        drag(event, {
          lift() { onTake?.() },
          move(x, y) {
            const raw = read({ x: x - box.left + off.x, y: y - box.top + off.y })
            onDraw(Object.fromEntries(names.map(name => [name, notch(raw[name]!, stops[name]!)])))
            put(Object.fromEntries(names.map(name => [name, snap(raw[name]!, stops[name]!)])))
          },
          end() { setHeld(false); onRelease() },
        })
      }}
    >
      <Grip way={way} held={held} locked={locked} />
    </div>
  )
}
