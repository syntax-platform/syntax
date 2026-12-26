// The same map from straight above, in the colours of the planet, for a browser that cannot draw in three dimensions.
import { useEffect, useId } from 'react'
import type { RoadMap, RoverPlace } from '@syntax-platform/course'
import { HALF, SIZE, type Spot } from './path'
import type { World } from './worlds'
import above from './above.webp'
import './flatMap.css'

/** The white edge of a road, how round the inside of a corner is, and how large a landing pad is. */
const [EDGE, ROUND, PAD] = [0.035, 0.15, 0.33]
/** How far from the middle of a pad its edge has become the edge of the road. */
const JOINS = Math.sqrt((PAD + ROUND) ** 2 - (HALF + ROUND) ** 2)
/** Where nothing hides it, some of the ground: small craters, by their share of the planet. */
const CRATERS = [[-0.78, 0.2, 0.07], [0.74, -0.34, 0.09], [0.8, 0.3, 0.05], [-0.5, 0.74, 0.06], [0.3, 0.83, 0.08], [-0.66, -0.52, 0.05], [0.1, -0.86, 0.06]] as const
const STAR = Array.from({ length: 10 }, (_, i) => { const [way, out] = [(i * Math.PI) / 5, i % 2 ? 0.075 : 0.145]; return `${(Math.sin(way) * out).toFixed(3)} ${(-Math.cos(way) * out).toFixed(3)}` }).join('L')

export function FlatMap({ map, goals, world, pose, reached }: { map: RoadMap; goals: readonly RoverPlace[]; world: World; pose: Pick<Spot, 'x' | 'y' | 'turn'>; reached: readonly boolean[] }) {
  const id = useId()
  useEffect(() => { import('./flatSky.css').catch(() => undefined) }, [])
  const [xs, ys] = [map.places.map(([x]) => x), map.places.map(([, y]) => -y)]
  const [left, right, top, low] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const [x, y, ball] = [(left + right) / 2, (top + low) / 2, Math.hypot(right - left, low - top) / 2 + 0.75]
  /** Every road and pad, this much wider than it is. */
  const roads = (more: number) => <>
    {map.roads.map(([a, b]) => <line key={`${a}-${b}`} x1={a[0]} y1={-a[1]} x2={b[0]} y2={-b[1]} strokeWidth={(HALF + more) * 2} />)}
    {map.places.flatMap(([px, py]) => {
      const goes = (dx: number, dy: number) => map.roads.some(([a, b]) => [[a, b], [b, a]].some(([from, to]) => from![0] === px && from![1] === py && Math.sign(to![0] - px) === dx && Math.sign(to![1] - py) === dy))
      return [[1, 1], [1, -1], [-1, 1], [-1, -1]].filter(([dx, dy]) => goes(dx!, 0) && goes(0, -dy!)).map(([dx, dy]) => {
        const [near, far] = [HALF + more, HALF + ROUND]
        return <path key={`${px}-${py}-${dx}-${dy}`} stroke="none" d={`M${px} ${-py}H${px + dx! * far}V${-py + dy! * near}A${far - near} ${far - near} 0 0 ${dx === dy ? 0 : 1} ${px + dx! * near} ${-py + dy! * far}H${px}Z`} />
      })
    })}
    {goals.map(([gx, gy]) => <circle key={`${gx}-${gy}`} cx={gx} cy={-gy} r={PAD + more} stroke="none" />)}
    {goals.flatMap(([gx, gy]) => map.roads.filter(road => road.some(([ax, ay]) => ax === gx && ay === gy)).flatMap(([a, b]) => {
      // The pad runs into each of its roads as softly as two roads meet.
      const [bx, by] = [a[0] + b[0] - 2 * gx, a[1] + b[1] - 2 * gy]
      const part = (PAD + more) / (PAD + ROUND)
      const turn = (Math.atan2(-by, bx) * 180) / Math.PI
      return [1, -1].map(side => <path key={`${gx}-${gy}-${turn}-${side}`} stroke="none" transform={`translate(${gx} ${-gy}) rotate(${turn}) scale(1 ${side})`} d={`M0 0H${JOINS}V${HALF + more}A${ROUND - more} ${ROUND - more} 0 0 0 ${JOINS * part} ${(HALF + ROUND) * part}Z`} />)
    }))}
  </>
  return (
    <div className="sx-rover-flat" data-sky={world.sky}>
      <svg viewBox={`${left - 0.5} ${top - 0.55} ${right - left + 1} ${low - top + 1.05}`}>
        <defs>
          <radialGradient id={`${id}ground`} cx=".36" cy=".3" r=".8"><stop offset="0" stopColor={world.pale} /><stop offset=".45" stopColor={world.soil} /><stop offset="1" stopColor={world.edge} /></radialGradient>
          <radialGradient id={`${id}air`}><stop offset=".86" stopColor={world.air} stopOpacity=".75" /><stop offset="1" stopColor={world.air} stopOpacity="0" /></radialGradient>
        </defs>
        <circle cx={x} cy={y} r={ball * 1.12} fill={`url(#${id}air)`} />
        <circle cx={x} cy={y} r={ball} fill={`url(#${id}ground)`} />
        {CRATERS.map(([cx, cy, r]) => <g key={cx} transform={`translate(${x + cx * ball} ${y + cy * ball}) scale(${r * ball})`}><circle r="1" fill={world.pale} cx=".12" cy=".14" opacity=".55" /><circle r="1" fill={world.edge} opacity=".7" /></g>)}
        <g className="sx-rover-flat-shade" fill={world.shade} stroke={world.shade} transform="translate(.03 .05)">{roads(EDGE)}</g>
        <g className="sx-rover-flat-edge">{roads(EDGE)}</g>
        <g className="sx-rover-flat-road">{roads(0)}</g>
        {map.roads.flatMap(([a, b]) => [0.34, 0.5, 0.66].map(t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] as const)
          .filter(([dx, dy]) => !goals.some(([gx, gy]) => Math.hypot(gx - dx, gy - dy) < 0.4))
          .map(([dx, dy]) => { const flat = a[1] === b[1]; return <rect key={`${dx}-${dy}`} className="sx-rover-flat-dash" x={dx - (flat ? 0.065 : 0.018)} y={-dy - (flat ? 0.018 : 0.065)} width={flat ? 0.13 : 0.036} height={flat ? 0.036 : 0.13} rx=".006" /> }))}
        {map.roads.filter(([a, b]) => map.shut(a, b)).map(([a, b]) => (
          <g key={`${a}-${b}`} className="sx-rover-flat-bar" transform={`translate(${(a[0] + b[0]) / 2} ${-(a[1] + b[1]) / 2}) rotate(${a[1] === b[1] ? 90 : 0})`}>
            {[-2, -1, 0, 1, 2].map(i => <rect key={i} data-red={i % 2 ? undefined : ''} x={i * 0.092 - 0.047} y="-.04" width=".094" height=".08" />)}
          </g>
        ))}
        {goals.map(([gx, gy], i) => (
          <g key={`${gx}-${gy}`} className="sx-rover-flat-goal" data-reached={reached[i] ? '' : undefined} transform={`translate(${gx} ${-gy})`}>
            <circle r=".2525" /><path className="sx-rover-flat-fall" d={`M${STAR}Z`} transform="translate(.02 .045)" /><path className="sx-rover-flat-star" d={`M${STAR}Z`} />
          </g>
        ))}
        <g transform={`translate(${pose.x} ${-pose.y})`}>
          <rect className="sx-rover-flat-under" x="-.2" y="-.24" width=".4" height=".48" rx=".07" transform={`translate(.025 .04) rotate(${pose.turn * 90})`} />
          <image href={above} x={-SIZE / 2} y={-SIZE / 2} width={SIZE} height={SIZE} transform={`rotate(${pose.turn * 90})`} />
        </g>
      </svg>
    </div>
  )
}
