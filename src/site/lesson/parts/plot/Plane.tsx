// The plane: grid, axes with their arrows and ticks, and the numbers. It never moves, so it is drawn once.
import { memo } from 'react'
import { clamp, format, ruling, type View } from './view'

const ARROW = 'M0.5 0Q-5 -1.6 -9.5 -5.2Q-7.6 0 -9.5 5.2Q-5 1.6 0.5 0Z'

export const Plane = memo(function Plane({ view, across: acrossName, up: upName, grid }: { view: View; across: string; up: string; grid: boolean }) {
  const { left, right, top, bottom, sx, sy } = view
  const across = ruling(view.x, view.scale[0])
  const up = ruling(view.y, view.scale[1])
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
        <path d={across.lines.filter(x => x !== 0 && sx(x) !== axisX).map(x => `M${sx(x)} ${axisY - 4.5}v9`).join('') + up.lines.filter(y => y !== 0 && sy(y) !== axisY).map(y => `M${axisX - 4.5} ${sy(y)}h9`).join('')} />
        <path className="sx-plot-arrow" d={ARROW} transform={`translate(${right + 13} ${axisY})`} />
        <path className="sx-plot-arrow" d={ARROW} transform={`translate(${axisX} ${top - 13}) rotate(-90)`} />
        {acrossName ? <text className="sx-plot-axis-name" x={right + 14} y={axisY + 20} textAnchor="end">{acrossName}</text> : null}
        {upName ? <text className="sx-plot-axis-name" x={axisX - 13} y={top - 8} textAnchor="end">{upName}</text> : null}
      </g>
      <g className="sx-plot-numbers">
        {across.numbered.filter(x => sx(x) < right - 8).map(x => <text key={`x${x}`} x={sx(x)} y={axisY + 18} textAnchor="middle">{format(x)}</text>)}
        {up.numbered.filter(y => sy(y) > top + 8).map(y => <text key={`y${y}`} x={axisX - 10} y={sy(y) + 4} textAnchor="end">{format(y)}</text>)}
      </g>
    </g>
  )
})
