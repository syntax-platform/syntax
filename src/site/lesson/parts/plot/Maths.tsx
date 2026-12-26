// The live maths of a graph: one quiet row of true fractions, each number on a tint of the side it measures. Every number has a place as wide as its longest, and stands in the middle of it, so nothing else moves in a drag.
import type { NumberNow, RatioNow } from '@syntax-platform/course'
import { mathsWidth } from './labels'

/** The sign for degrees, the same small ring in the picture, in the row and on a tile. */
export function Degrees({ text, size }: { text: string; size?: number }) {
  const [number, after] = text.split('°')
  if (after === undefined) return text
  return size ? <>{number}<tspan fontSize={size * 0.7} dy={size * -0.36}>∘</tspan>{after}</> : <>{number}<sup className="sx-ratio-ring">∘</sup>{after}</>
}

const longest = (texts: string[]) => Math.max(...texts.map(text => mathsWidth(text, 1)))

export interface MathsProps {
  ratios: readonly RatioNow[]
  /** The same ratios at every place the learner can drag to, for how wide a number gets. */
  every: readonly RatioNow[][]
  lit: string | null
  onLight: (color: string | null) => void
}

export function Maths({ ratios, every, lit, onLight }: MathsProps) {
  const number = (one: NumberNow, wide: number, kind: string) => <b className={kind} data-met={one.met || undefined} style={{ width: `${wide.toFixed(2)}em` }}><span>{one.text}</span></b>
  const part = (one: NumberNow, wide: number, named: boolean) => (
    <span className="sx-ratio-part" data-color={one.color} data-lit={(one.color && one.color === lit) || undefined} onPointerEnter={() => onLight(one.color ?? null)} onPointerLeave={() => onLight(null)}>
      {number(one, wide, 'sx-ratio-number')}
      {named && one.name ? <small>{one.name}</small> : null}
    </span>
  )
  /** Fractions that are always one number are said to be equal to each other, and then to that number. */
  const alike = ratios.length > 1 && every.every(now => now.every(({ value }) => Math.abs(value - now[0]!.value) < 1e-6))
  return (
    <div className="sx-plot-maths" role="group" aria-label="Maths" data-alike={alike || undefined}>
      {ratios.map((ratio, i) => {
        const all = [...every.map(now => now[i]!), ratio]
        const wide = longest(all.flatMap(({ over, under }) => [over.text, under.text]))
        return (
          <div key={i} className="sx-ratio">
            <span className="sx-page-said">{ratio.words}{ratio.result.met || ratio.over.met || ratio.under.met ? ', right' : ''}</span>
            <span className="sx-ratio-live" aria-hidden="true">
              {ratio.label ? <><span className="sx-ratio-label" style={{ width: `${longest(all.map(({ label }) => label ?? '')).toFixed(2)}em` }}><Degrees text={ratio.label} /></span><span className="sx-ratio-sign">{ratio.named}</span></> : null}
              <span className="sx-ratio-fraction">{part(ratio.over, wide, !!ratio.label)}<span className="sx-ratio-bar" />{part(ratio.under, wide, !!ratio.label)}</span>
              <span className="sx-ratio-sign">{ratio.sign}</span>
              {alike && i < ratios.length - 1 ? null : number(ratio.result, longest(all.map(({ result }) => result.text)), 'sx-ratio-result')}
            </span>
          </div>
        )
      })}
    </div>
  )
}
