import type { CSSProperties, ReactNode } from 'react'
import { sayNumber } from '@syntax-platform/course'
import './hand.css'
import './ruler.css'

/** The narrowest and the widest a line is drawn, and the lowest it stands, to find which of its numbers have room. */
export const PHONE = 300
export const DESK = 700
export const TALL = 220

export const where = (style: Record<`--${string}`, number>) => style as CSSProperties

/** Something with a place of its own. With `end` it has no name, and its number is written apart where the line does not write it. */
export interface Place { at: number; name?: string; end?: true }

/** The one line with numbers that every lesson draws on. What stands on it is given as children, over the line, and
    `--p` (0 to 1) says how far along it is. Its numbers go in even steps from zero, since a learner counts by them, and a
    named place says its own number. `now` is the number something stands at: it is always written, and the numbers
    beside it give way. `only` names the numbers to write, and `hidden` the one never to. `under` hangs below the numbers, on the same scale. */
export function Ruler({ low, high, step, places = [], now, only, hidden, under, children }: {
  low: number; high: number; step: number; places?: readonly Place[]; now?: number; only?: readonly number[]; hidden?: number; under?: ReactNode; children?: ReactNode
}) {
  const part = (value: number) => (value - low) / (high - low)
  const count = Math.round((high - low) / step)
  const all = Array.from({ length: count + 1 }, (_, i) => Number((low + i * step).toPrecision(12)))
  // It may stand between two ticks.
  const written = now === undefined || all.includes(now) ? all : [...all, now]
  const widest = Math.max(...written.map(value => sayNumber(value).length))
  const zero = Math.max(0, all.indexOf(0))
  const fits = (long: number, room: number, near: (one: number, other: number) => number) => {
    const every = [1, 2, 5, 10, 20].find(one => one / count >= room / long) ?? count + 1
    return (value: number) => {
      if (only) return only.includes(value)
      if (value === hidden) return false
      if (value === now) return true
      const i = all.indexOf(value)
      return i >= 0 && (i - zero) % every === 0 && (now === undefined || Math.abs(part(now) - part(value)) * long >= near(value, now))
    }
  }
  const letters = (one: number, other: number) => (sayNumber(one).length + sayNumber(other).length) * 5.5 + 8
  const has = { narrow: fits(PHONE, widest * 11 + 12, letters), wide: fits(DESK, widest * 11 + 12, letters), up: fits(TALL, 28, () => 28) }
  const but = (seen: (room: 'narrow' | 'wide' | 'up') => boolean) => (['narrow', 'wide', 'up'] as const).filter(room => !seen(room)).join(' ') || undefined

  // Two names that would touch stand one under the other.
  const names = places.flatMap(({ at, name, end }) => (name || end ? [{ at, name, number: sayNumber(at), p: part(at) }] : [])).sort((a, b) => a.p - b.p)
  const rows: number[] = []
  const long = ({ name = '', number }: { name?: string; number: string }) => name.length + number.length + 1
  names.forEach((one, i) => {
    const before = names[i - 1]
    rows.push(before && !rows[i - 1] && one.p - before.p < (long(one) + long(before) + 2) * 5 / PHONE ? 1 : 0)
  })

  return (
    <div className="sx-ruler" aria-hidden="true">
      <div className="sx-ruler-on">{children}</div>
      <div className="sx-ruler-line">
        {all.map(value => <i key={value} data-named={places.some(({ at }) => at === value) || undefined} data-zero={value === 0 || undefined} data-quiet={has.narrow(value) ? undefined : ''} style={where({ '--p': part(value) })} />)}
      </div>
      <div className="sx-ruler-numbers">
        {written.filter(value => has.narrow(value) || has.wide(value) || has.up(value)).map(value => (
          <span key={value} data-not={but(room => has[room](value))} data-now={value === now || undefined} style={where({ '--p': part(value) })}>{sayNumber(value)}</span>
        ))}
      </div>
      {under ? <div className="sx-ruler-under">{under}</div> : null}
      {names.length ? (
        <div className="sx-ruler-names" data-two={rows.includes(1) || undefined} style={where({ '--long': Math.max(...names.map(long)) })}>
          {names.map(({ name, number, at, p }, i) => (
            <span key={at} data-not={name ? undefined : but(room => !has[room](at))} data-side={p < 0.1 ? 'left' : p > 0.9 ? 'right' : undefined} style={where({ '--p': p, '--row': rows[i]! })}>
              {name ? <>{name} <b>{number}</b></> : <b>{number}</b>}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  )
}
