import { useRef, useState, type KeyboardEvent } from 'react'
import { useDrag } from '../core/drag'
import { Grip } from '../figures/Grip'
import { notch, snap, type Numbers, type Stops } from './hand'

export interface Point { x: number; y: number }

export interface HoldProps {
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
  /** Checked: it is where the answer stands, and no longer asks to be moved. */
  settled?: boolean
  /** The thing in the picture is itself what is held, this large. */
  self?: { w: number; h: number }
  onHeld?(held: boolean): void
  onDraw(numbers: Numbers): void
  onChange(numbers: Numbers): void
  onRelease(): void
  onTake?(): void
}

/** Something to take hold of in a drawing. Taking it never moves it: it keeps its distance from the finger. */
export function Hold({ at, way, stops, values, read, label, says, keys, locked, settled, self, onHeld, onDraw, onChange, onRelease, onTake }: HoldProps) {
  const drag = useDrag()
  const [held, setHeld] = useState(false)
  const take = (now: boolean) => { setHeld(now); onHeld?.(now) }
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
      data-self={self ? way : undefined}
      data-settled={settled || undefined}
      role="slider"
      tabIndex={locked ? -1 : 0}
      aria-label={label}
      aria-valuemin={first.min}
      aria-valuemax={first.max}
      aria-valuenow={values[across]}
      aria-valuetext={says}
      aria-disabled={locked || undefined}
      data-held={held || undefined}
      style={{ transform: `translate(${at.x}px, ${at.y}px)`, ...(self ? { width: self.w, height: self.h, margin: `${-self.h / 2}px 0 0 ${-self.w / 2}px` } : {}) }}
      onKeyDown={onKeyDown}
      onPointerUp={() => take(false)}
      onPointerDown={event => {
        if (locked) return
        const { clientX, clientY, currentTarget } = event
        const all = currentTarget.closest<HTMLElement>('.d-all')
        // A drawing that was made smaller to fit moves less than the finger does.
        const small = all?.offsetWidth ? all.getBoundingClientRect().width / all.offsetWidth || 1 : 1
        take(true)
        drag(event, {
          lift() { onTake?.() },
          move(x, y) {
            const raw = read({ x: at.x + (x - clientX) / small, y: at.y + (y - clientY) / small })
            onDraw(Object.fromEntries(names.map(name => [name, notch(raw[name]!, stops[name]!)])))
            put(Object.fromEntries(names.map(name => [name, snap(raw[name]!, stops[name]!)])))
          },
          end() { take(false); onRelease() },
        })
      }}
    >
      {self ? <SelfArrows way={way} /> : <Grip way={way} held={held} locked={locked || settled} />}
    </div>
  )
}

/** Beside a thing that is held itself: which way it goes. */
function SelfArrows({ way }: { way: HoldProps['way'] }) {
  const sides = way === 'both' ? ['x', 'y'] : [way]
  return sides.flatMap(side => [-1, 1].map(end => <svg key={side + end} className="d-way" data-side={`${side}${end}`} viewBox="0 0 12 20" aria-hidden="true"><path d="M3 4l6 6-6 6" /></svg>))
}
