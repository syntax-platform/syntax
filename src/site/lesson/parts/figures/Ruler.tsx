import type { ReactNode } from 'react'
import { sayNumber } from '@syntax-platform/course'
import { where } from './line/Line'
import './hand.css'
import './ruler.css'

/** The narrowest and the widest a graph is drawn, to find which of its numbers have room. */
const PHONE = 300
const DESK = 700

/** The foot of a graph: its line, its numbers in even steps from zero, and what hangs `under` them on the same scale. The
    graph itself is given as children. `now` is the number something stands at: it is always written, and the numbers beside
    it give way. A line that is a picture of its own is `Line`. */
export function Ruler({ low, high, step, now, under, children }: {
  low: number; high: number; step: number; now?: number; under?: ReactNode; children?: ReactNode
}) {
  const part = (value: number) => (value - low) / (high - low)
  const count = Math.round((high - low) / step)
  const all = Array.from({ length: count + 1 }, (_, i) => Number((low + i * step).toPrecision(12)))
  // It may stand between two ticks.
  const written = now === undefined || all.includes(now) ? all : [...all, now]
  const widest = Math.max(...written.map(value => sayNumber(value).length))
  const zero = Math.max(0, all.indexOf(0))
  const fits = (long: number) => {
    const every = [1, 2, 5, 10, 20].find(one => one / count >= (widest * 11 + 12) / long) ?? count + 1
    return (value: number) => {
      if (value === now) return true
      const i = all.indexOf(value)
      return i >= 0 && (i - zero) % every === 0 && (now === undefined || Math.abs(part(now) - part(value)) * long >= (sayNumber(value).length + sayNumber(now).length) * 5.5 + 8)
    }
  }
  const has = { narrow: fits(PHONE), wide: fits(DESK) }

  return (
    <div className="sx-ruler" aria-hidden="true">
      <div className="sx-ruler-on">{children}</div>
      <div className="sx-ruler-line">
        {all.map(value => <i key={value} data-zero={value === 0 || undefined} data-quiet={has.narrow(value) ? undefined : ''} style={where({ '--p': part(value) })} />)}
      </div>
      <div className="sx-ruler-numbers">
        {written.filter(value => has.narrow(value) || has.wide(value)).map(value => (
          <span key={value} data-not={(['narrow', 'wide'] as const).filter(room => !has[room](value)).join(' ') || undefined} data-now={value === now || undefined} style={where({ '--p': part(value) })}>{sayNumber(value)}</span>
        ))}
      </div>
      {under ? <div className="sx-ruler-under">{under}</div> : null}
    </div>
  )
}
