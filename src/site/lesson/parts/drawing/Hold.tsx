import type { PointerEvent } from 'react'
import { Handle } from '../core/Handle'
import { useHold, type Holding } from '../core/useHold'

export interface HoldProps extends Holding {
  label: string
  says: string
  /** The thing in the picture is itself what is held, this large. */
  self?: { w: number; h: number }
  onHeld?(held: boolean): void
}

/** Something to take hold of in a drawing. Taking it never moves it: it keeps its distance from the finger. */
export function Hold({ label, says, self, onHeld, ...thing }: HoldProps) {
  const { at, way, stops, values, keys, locked } = thing
  const { held, lean, take, onKeyDown } = useHold({ ...thing, onRelease: () => { onHeld?.(false); thing.onRelease?.() } })
  const across = keys?.[0] ?? Object.keys(stops)[0]!
  const said = {
    role: 'slider', tabIndex: locked ? -1 : 0, 'aria-label': label, 'aria-valuemin': stops[across]!.min, 'aria-valuemax': stops[across]!.max, 'aria-valuenow': values[across],
    'aria-valuetext': says, 'aria-disabled': locked || undefined, onKeyDown,
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (locked) return
      const all = event.currentTarget.closest<HTMLElement>('.d-all')
      // A drawing that was made smaller to fit moves less than the finger does.
      onHeld?.(true)
      take(event, at, all?.offsetWidth ? all.getBoundingClientRect().width / all.offsetWidth || 1 : 1)
    },
  } as const
  if (!self) return <Handle {...said} at={at} way={way} lean={lean} locked={locked} />
  return (
    <div {...said} className="sx-held-thing" data-held={held || undefined} onPointerUp={() => onHeld?.(false)} style={{ transform: `translate(${at.x}px, ${at.y}px)`, width: self.w, height: self.h, margin: `${-self.h / 2}px 0 0 ${-self.w / 2}px` }}>
      <SelfArrows way={way} />
    </div>
  )
}

/** Beside a thing that is held itself: which way it goes. */
function SelfArrows({ way }: { way: HoldProps['way'] }) {
  const sides = way === 'both' ? ['x', 'y'] : [way]
  return sides.flatMap(side => [-1, 1].map(end => <svg key={side + end} className="d-way" data-side={`${side}${end}`} viewBox="0 0 12 20" aria-hidden="true"><path d="M3 4l6 6-6 6" /></svg>))
}

