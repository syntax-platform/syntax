import { memo, type ReactNode } from 'react'
import { linePath, penPath, WIDTH } from './ink'
import { endsOf, far, LETTER, namePlace, type Axes, type Mark, type Pt } from './shapes'

const LINE = 0.085
const minus = (n: number) => String(n).replace('-', '\u2212')

/** An arrow head at `at`, pointing the way `d` goes. */
const head = (at: Pt, d: Pt) => {
  const long = Math.hypot(d[0], d[1]) || 1
  const [x, y] = [d[0] / long, d[1] / long]
  const back = [at[0] - x * 0.42, at[1] - y * 0.42] as const
  return `M${back[0] - y * 0.2} ${back[1] + x * 0.2}L${at[0]} ${at[1]}L${back[0] + y * 0.2} ${back[1] - x * 0.2}`
}

function AxesView({ mark, wide, high, every }: { mark: Axes; wide: number; high: number; every: number }) {
  const [x, y] = mark.at
  const ticks: ReactNode[] = []
  const small = every > 1 ? 0.78 : 0.5
  for (let i = 1; i < wide; i++) {
    const n = i - x
    if (n && n % every === 0 && i < wide - 0.6) ticks.push(<text key={`x${i}`} x={i} y={y + 0.24 + small * 0.94} fontSize={small} textAnchor="middle">{minus(n * mark.step)}</text>)
  }
  for (let i = 1; i < high; i++) {
    const n = y - i
    if (n && n % every === 0) ticks.push(<text key={`y${i}`} x={x - 0.24} y={i + small * 0.34} fontSize={small} textAnchor="end">{minus(n * mark.step)}</text>)
  }
  const marks = [
    ...Array.from({ length: Math.max(0, Math.floor(wide) - 1) }, (_, i) => (i + 1 === x ? '' : `M${i + 1} ${y - 0.11}V${y + 0.11}`)),
    ...Array.from({ length: Math.max(0, Math.floor(high) - 1) }, (_, i) => (i + 1 === y ? '' : `M${x - 0.11} ${i + 1}H${x + 0.11}`)),
  ].join('')
  return (
    <>
      <path d={`M0.15 ${y}H${wide - 0.15}M${x} 0.15V${high - 0.15}${marks}${head([wide - 0.1, y], [1, 0])}${head([x, 0.1], [0, -1])}`} strokeWidth={0.06} />
      <g className="sx-sketch-numbers">
        {ticks}
        <text x={wide - 0.35} y={y - 0.4} fontSize={0.62} textAnchor="middle" fontStyle="italic">x</text>
        <text x={x + 0.45} y={0.62} fontSize={0.62} textAnchor="middle" fontStyle="italic">y</text>
      </g>
    </>
  )
}

export interface MarkViewProps {
  mark: Mark
  /** The paper it is on, in squares. */
  wide: number
  high: number
  /** Where a point's letter stands. */
  name?: Pt
  /** Axes are numbered at every so many squares. */
  every?: number
  look?: 'chosen' | 'going'
}

const sameName = (a?: Pt, b?: Pt) => a === b || (a !== undefined && b !== undefined && a[0] === b[0] && a[1] === b[1])

export const MarkView = memo(function MarkView({ mark, wide, high, name, every = 1, look }: MarkViewProps) {
  const inner = () => {
    switch (mark.t) {
      case 'ink': {
        const width = WIDTH[mark.wide ? 'wide' : 'fine']
        return mark.pressed ? <path className="is-filled" d={penPath(mark.pts, width)} /> : <path d={linePath(mark.pts)} strokeWidth={width} />
      }
      case 'point': return (
        <>
          <circle className="is-filled" cx={mark.at[0]} cy={mark.at[1]} r={0.17} />
          {name && <text className="sx-sketch-name" x={name[0]} y={name[1]} fontSize={LETTER} textAnchor="middle" dominantBaseline="central">{mark.name}</text>}
        </>
      )
      case 'line': {
        const [a, b] = endsOf(mark, wide, high)
        return <path d={`M${a[0]} ${a[1]}L${b[0]} ${b[1]}`} strokeWidth={LINE} strokeDasharray={mark.dashed ? '.32 .26' : undefined} />
      }
      case 'circle': return (
        <>
          <circle cx={mark.c[0]} cy={mark.c[1]} r={far(mark.c, mark.through)} strokeWidth={LINE} strokeDasharray={mark.dashed ? '.32 .26' : undefined} />
          <circle className="is-filled" cx={mark.c[0]} cy={mark.c[1]} r={0.09} />
        </>
      )
      case 'axes': return <AxesView mark={mark} wide={wide} high={high} every={every} />
      case 'label': return <text className="sx-sketch-label" x={mark.at[0]} y={mark.at[1]} fontSize={LETTER} textAnchor="middle" dominantBaseline="central">{mark.text}</text>
    }
  }
  return <g className="sx-sketch-mark" data-mark={mark.t} data-colour={mark.colour} data-look={look}>{look === 'chosen' && <g className="sx-sketch-halo" aria-hidden="true">{inner()}</g>}{inner()}</g>
}, (was, now) => was.mark === now.mark && was.look === now.look && was.every === now.every && sameName(was.name, now.name)
  // Only axes and lines that go on reach the edges of the paper.
  && ((was.wide === now.wide && was.high === now.high) || !(now.mark.t === 'axes' || (now.mark.t === 'line' && now.mark.whole))))

/** All of a drawing, axes under the rest. */
export function MarksView({ marks, wide, high, every, chosen, going }: {
  marks: readonly Mark[]
  wide: number
  high: number
  every?: number
  chosen?: ReadonlySet<string>
  going?: ReadonlySet<string>
}) {
  const order = [...marks.filter(mark => mark.t === 'axes'), ...marks.filter(mark => mark.t !== 'axes')]
  return order.map(mark => (
    <MarkView key={mark.id} mark={mark} wide={wide} high={high} every={every} name={mark.t === 'point' ? namePlace(mark, marks) : undefined}
      look={going?.has(mark.id) ? 'going' : chosen?.has(mark.id) ? 'chosen' : undefined} />
  ))
}
