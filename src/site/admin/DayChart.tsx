import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { calendarDay, count } from './adminWords'

/** The next round number over the tallest day, so the line at the top has a number people can read. */
export function ceilingOf(most: number): number {
  if (most <= 4) return 4
  const step = 10 ** Math.floor(Math.log10(most))
  return [1, 2, 3, 4, 5, 6, 8, 10].map(times => times * step).find(top => top >= most)!
}

/**
 * One number, day by day. The day under the pointer, the finger or the arrow keys is said in one place above the bars, so
 * nothing ever covers them. Today is lighter, because it is not over.
 */
export function DayChart({ label, days, say, control }: {
  label: string
  days: readonly { day: string; value: number }[]
  say: (value: number) => string
  /** How far back it goes. */
  control: ReactNode
}) {
  const [at, setAt] = useState<number | null>(null)
  const plot = useRef<{ left: number; width: number } | null>(null)
  const last = days.length - 1
  const top = ceilingOf(Math.max(...days.map(day => day.value)))
  const shown = Math.min(at ?? last, last)
  const day = days[shown]!
  const named = shown === last ? 'Today so far' : calendarDay(day.day, true)

  const point = (event: PointerEvent<HTMLDivElement>) => {
    const { left, width } = (plot.current ??= event.currentTarget.getBoundingClientRect())
    setAt(Math.max(0, Math.min(last, Math.floor(((event.clientX - left) / width) * days.length))))
  }
  const leave = () => {
    plot.current = null
    setAt(null)
  }
  const step = (event: KeyboardEvent) => {
    const to = { ArrowLeft: shown - 1, ArrowRight: shown + 1, Home: 0, End: last }[event.key]
    if (to === undefined) return
    event.preventDefault()
    setAt(Math.max(0, Math.min(last, to)))
  }

  return (
    <figure className="adm-chart">
      <figcaption><span><b>{say(day.value)}</b> {named}</span>{control}</figcaption>
      <div className="adm-chart-body">
        <span className="adm-chart-top" aria-hidden="true">{count(top)}</span>
        <div
          className="adm-chart-plot"
          role="slider"
          tabIndex={0}
          aria-label={`${label}, day by day`}
          aria-valuemin={0}
          aria-valuemax={last}
          aria-valuenow={shown}
          aria-valuetext={`${named}, ${say(day.value)}`}
          data-choosing={at !== null || undefined}
          data-testid="admin-chart"
          onPointerEnter={() => { plot.current = null }}
          onPointerDown={point}
          onPointerMove={point}
          onPointerLeave={leave}
          onPointerCancel={leave}
          onKeyDown={step}
          onBlur={() => setAt(null)}
          style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))`, columnGap: days.length > 60 ? 1 : days.length > 10 ? 3 : 10 }}
        >
          {days.map(({ day, value }, index) => (
            <span key={day} data-on={(at !== null && index === shown) || undefined} data-today={index === last || undefined}>
              <i style={{ height: value ? `max(3px, ${(value / top) * 100}%)` : 0 }} />
            </span>
          ))}
        </div>
      </div>
      <div className="adm-chart-days" aria-hidden="true">
        <span>{calendarDay(days[0]!.day)}</span>
        <span>{calendarDay(days[Math.floor(last / 2)]!.day)}</span>
        <span>Today</span>
      </div>
    </figure>
  )
}
