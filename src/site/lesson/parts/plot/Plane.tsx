// The plane: grid, axes with their arrows and ticks, and the numbers. It never moves, so it is drawn once.
import { memo } from 'react'
import { clamp, format, rulesOf, type View } from './view'

const ARROW = 'M0.5 0Q-5 -1.6 -9.5 -5.2Q-7.6 0 -9.5 5.2Q-5 1.6 0.5 0Z'

export const Plane = memo(function Plane({ view, grid }: { view: View; grid: boolean }) {
  const { left, right, top, bottom, sx, sy } = view
  const { across, up } = rulesOf(view)
  const axisX = clamp(sx(0), left, right)
  const axisY = clamp(sy(0), top, bottom)
  return (
    <g className="sx-plot-plane" aria-hidden="true">
      {grid ? <g className="sx-plot-grid">
        {across.lines.filter(x => x !== 0).map(x => <path key={`x${x}`} d={`M${sx(x)} ${top}V${bottom}`} />)}
        {up.lines.filter(y => y !== 0).map(y => <path key={`y${y}`} d={`M${left} ${sy(y)}H${right}`} />)}
      </g> : null}
      <g className="sx-plot-axes">
        <path d={`M${left} ${axisY}H${right + 6}M${axisX} ${bottom}V${top - 6}`} />
        <path d={across.lines.filter(x => x !== 0 && sx(x) !== axisX).map(x => `M${sx(x)} ${axisY - 6}v12`).join('') + up.lines.filter(y => y !== 0 && sy(y) !== axisY).map(y => `M${axisX - 6} ${sy(y)}h12`).join('')} />
        <path className="sx-plot-arrow" d={ARROW} transform={`translate(${right + 13} ${axisY})`} />
        <path className="sx-plot-arrow" d={ARROW} transform={`translate(${axisX} ${top - 13}) rotate(-90)`} />
      </g>
    </g>
  )
})

/** The numbers and the names of the axes, over whatever is drawn on the plane. */
export const Numbers = memo(function Numbers({ view, across: acrossName, up: upName }: { view: View; across: string; up: string }) {
  const { left, right, top, bottom, sx, sy, text: size, under, beside } = view
  const { across, up } = rulesOf(view)
  const axisX = clamp(sx(0), left, right)
  const axisY = clamp(sy(0), top, bottom)
  const ups = up.numbered.filter(y => !upName || sy(y) > top + size)
  /** Numbers of the two axes that would stand side by side read as one, so the one along the bottom gives way. */
  const meets = (x: number) => ups.some(y => Math.abs(sy(y) + size * 0.35 - axisY - under) < size && Math.abs(axisX - beside - size * 0.5 - sx(x)) < size * 2)
  return (
    <g className="sx-plot-numbers" fontSize={size} aria-hidden="true">
      {acrossName ? <text className="sx-plot-axis-name" x={right + 14} y={axisY + size + 8} textAnchor="end">{acrossName}</text> : null}
      {upName ? <text className="sx-plot-axis-name" x={axisX - 13} y={top - 8} textAnchor="end">{upName}</text> : null}
      {across.numbered.filter(x => (!acrossName || sx(x) < right - 12) && !meets(x)).map(x => <text key={`x${x}`} x={sx(x)} y={axisY + under} textAnchor="middle">{format(x)}</text>)}
      {ups.map(y => <text key={`y${y}`} x={axisX - beside} y={sy(y) + size * 0.35} textAnchor="end">{format(y)}</text>)}
      {view.x.min === 0 && view.y.min === 0 ? <text x={axisX - beside} y={axisY + size * 0.35} textAnchor="end">0</text> : null}
    </g>
  )
})
