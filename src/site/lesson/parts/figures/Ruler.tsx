import type { CSSProperties, ReactNode } from 'react'
import { sayNumber } from '@syntax-platform/course'
import './hand.css'
import './ruler.css'

/** The narrowest and the widest a line is drawn, to find which of its numbers have room. */
export const PHONE = 300
export const DESK = 700

export const where = (style: Record<`--${string}`, number>) => style as CSSProperties

export interface Place { at: number; name?: string }

/** The one line with numbers that every lesson draws on. What stands on it is given as children, over the line, and
    `--p` (0 to 1) says how far along it is. `now` is the number something stands at: it is always written, and the numbers
    beside it give way. `only` names the numbers to write, and `hidden` the one never to. `under` hangs below the numbers, on the same scale. */
export function Ruler({ low, high, step, places = [], now, only, hidden, under, children }: {
  low: number; high: number; step: number; places?: readonly Place[]; now?: number; only?: readonly number[]; hidden?: number; under?: ReactNode; children?: ReactNode
}) {
  const part = (value: number) => (value - low) / (high - low)
  const count = Math.round((high - low) / step)
  const all = Array.from({ length: count + 1 }, (_, i) => Number((low + i * step).toPrecision(12)))
  const must = new Set(places.map(place => place.at))
  // It may stand between two ticks.
  const written = now === undefined || all.includes(now) ? all : [...all, now]
  const widest = Math.max(...written.map(value => sayNumber(value).length))
  const zero = Math.max(0, all.indexOf(0))
  const fits = (wide: number) => {
    const room = (widest * 11 + 12) / wide
    const every = [1, 2, 5, 10, 20].find(one => one / count >= room) ?? count + 1
    const clear = (value: number, one: number) => Math.abs(part(one) - part(value)) * wide >= (sayNumber(one).length + sayNumber(value).length) * 5.5 + 8
    return (value: number, i: number) => only ? only.includes(value) || must.has(value) : value !== hidden && (value === now || ((now === undefined || clear(value, now)) &&
      (must.has(value) || ((i - zero) % every === 0 && [...must].every(one => clear(value, one) && (value === 0 || Math.abs(one - value) / step > every - 0.5))))))
  }
  const [narrow, wide] = [fits(PHONE), fits(DESK)]

  // Two names that would touch stand one under the other.
  const names = places.flatMap(({ at, name }) => (name ? [{ at, name, p: part(at) }] : [])).sort((a, b) => a.p - b.p)
  const rows: number[] = []
  names.forEach(({ name, p }, i) => {
    const before = names[i - 1]
    rows.push(before && !rows[i - 1] && p - before.p < (name.length + before.name.length + 2) * 5 / PHONE ? 1 : 0)
  })

  return (
    <div className="sx-ruler" aria-hidden="true">
      <div className="sx-ruler-on">{children}</div>
      <div className="sx-ruler-line">
        {all.map((value, i) => <i key={value} data-named={must.has(value) || undefined} data-zero={value === 0 || undefined} data-quiet={narrow(value, i) ? undefined : ''} style={where({ '--p': part(value) })} />)}
      </div>
      <div className="sx-ruler-numbers">
        {written.map((value, i) => {
          const [small, large] = [narrow(value, i), wide(value, i)]
          return small || large ? <span key={value} data-only={small && large ? undefined : large ? 'wide' : 'narrow'} data-named={must.has(value) || undefined} data-now={value === now || undefined} style={where({ '--p': part(value) })}>{sayNumber(value)}</span> : null
        })}
      </div>
      {under ? <div className="sx-ruler-under">{under}</div> : null}
      {names.length ? (
        <div className="sx-ruler-names" data-two={rows.includes(1) || undefined}>
          {names.map(({ name, at, p }, i) => <span key={at} data-side={p < 0.1 ? 'left' : p > 0.9 ? 'right' : undefined} style={where({ '--p': p, '--row': rows[i]! })}>{name}</span>)}
        </div>
      ) : null}
    </div>
  )
}
