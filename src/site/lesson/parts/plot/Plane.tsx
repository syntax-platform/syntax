// The plane: grid, axes with their arrows and ticks, and the numbers. It never moves, so it is drawn once.
import { memo } from 'react'
import type { AxisNumber } from './numbers'
import { clamp, countSize, format, isSmall, rulesOf, type View } from './view'

const ARROW = 'M0 0L-10 -5.5V5.5Z'

export const Plane = memo(function Plane({ view, grid, names }: { view: View; grid: boolean; /** What the help calls the two axes. */ names?: { across: string | null; up: string | null } }) {
  const { left, right, top, bottom, sx, sy, figure } = view
  const { across, up } = rulesOf(view)
  const axisX = clamp(sx(0), left, right)
  const axisY = clamp(sy(0), top, bottom)
  const tick = figure ? 3 : 5
  return (
    <g className="sx-plot-plane" aria-hidden="true">
      {grid ? <g className="sx-plot-grid">
        {across.lines.filter(x => x !== 0).map(x => <path key={`x${x}`} data-between={across.numbered.includes(x) ? undefined : ''} d={`M${sx(x)} ${top}V${bottom}`} />)}
        {up.lines.filter(y => y !== 0).map(y => <path key={`y${y}`} data-between={up.numbered.includes(y) ? undefined : ''} d={`M${left} ${sy(y)}H${right}`} />)}
      </g> : null}
      <g className="sx-plot-axes">
        <path data-part={names?.across ?? undefined} d={`M${left} ${axisY}H${right}`} />
        <path data-part={names?.up ?? undefined} d={`M${axisX} ${bottom}V${top}`} />
        {/* A line of the grid marks its own place on the axis. */}
        {grid && !figure ? null : <path d={across.lines.filter(x => x !== 0 && sx(x) !== axisX).map(x => `M${sx(x)} ${axisY - tick}v${2 * tick}`).join('') + up.lines.filter(y => y !== 0 && sy(y) !== axisY).map(y => `M${axisX - tick} ${sy(y)}h${2 * tick}`).join('')} />}
        <path className="sx-plot-arrow" d={ARROW} transform={`translate(${right + 8} ${axisY})`} />
        <path className="sx-plot-arrow" d={ARROW} transform={`translate(${axisX} ${top - 8}) rotate(-90)`} />
      </g>
    </g>
  )
})

/** The name of the axis across stands in the row of its numbers, where they are short enough to leave it room. */
export const beneath = ({ x }: View) => [x.min, x.max].every(value => format(value).length <= 3)

/** On a small sheet the highest number stands right under the arrow, so a short name goes to the arrow's other side. */
export const isAside = (view: View, up: string) => isSmall(view) && up.length <= 2

/** The numbers and the names of the axes, over whatever is drawn on the plane. */
export const Numbers = memo(function Numbers({ view, numbers, across = '', up = '' }: { view: View; numbers: readonly AxisNumber[]; across?: string; up?: string }) {
  const { left, right, top, bottom, sx, sy, under, text } = view
  const size = countSize(view)
  const aside = isAside(view, up)
  return (
    <g className="sx-plot-numbers" fontSize={size} aria-hidden="true">
      {across ? <text className="sx-plot-axis-name" fontSize={text} x={right + 14} y={clamp(sy(0), top, bottom) + (beneath(view) ? under : -13)} textAnchor="end">{across}</text> : null}
      {up ? <text className="sx-plot-axis-name" fontSize={text} x={clamp(sx(0), left, right) + (aside ? 12 : -12)} y={top - 2} textAnchor={aside ? 'start' : 'end'}>{up}</text> : null}
      {numbers.map(({ key, text, x, y, anchor }) => <text key={key} x={x} y={y} textAnchor={anchor}>{text}</text>)}
    </g>
  )
})
