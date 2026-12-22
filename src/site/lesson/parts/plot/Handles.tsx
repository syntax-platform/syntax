// What a hand can take hold of: a soft disc with a small centre that swells under the finger. A handle that only
// goes one way is a pill with an arrow at each end, and two discs that meet join like drops.
import type { KeyboardEvent, PointerEvent } from 'react'
import { joined } from './merge'

export interface Grip {
  id: string
  x: number
  y: number
  /** Which way it goes: any way, or along a line at this many degrees. */
  way: 'any' | number
  /** From 0 at rest to 1 in the hand, and a little past on the way. */
  press: number
  label?: string
  now?: string
  onKey?: (event: KeyboardEvent<SVGGElement>) => void
}

const DISC = 20
const CENTRE = 5
/** How close two discs come before they join. A step apart they are still two. */
const REACH = DISC * 1.22

const centreOf = (grip: Grip) => (grip.way === 'any' ? CENTRE + 10 * grip.press : 4 + 2.4 * grip.press)

export function Handles({ grips, held, shade, onTake, onFocus }: {
  grips: Grip[]
  held: string | null
  shade: string
  onTake: (event: PointerEvent<SVGGElement>) => void
  onFocus: (id: string | null) => void
}) {
  const discs = grips.filter(grip => grip.way === 'any')
  const pairs = discs.flatMap((a, i) => discs.slice(i + 1).map(b => ({ a, b })))
  const skins = pairs.flatMap(({ a, b }) => joined({ ...a, r: DISC }, { ...b, r: DISC }, REACH) ?? [])
  const inSkin = new Set(pairs.filter(({ a, b }) => Math.hypot(a.x - b.x, a.y - b.y) < REACH).flatMap(({ a, b }) => [a.id, b.id]))
  // Two centres resting on one place stand side by side, so it still shows that there are two.
  const twins = new Map<string, number>()
  const cores = pairs.flatMap(({ a, b }) => {
    const far = Math.hypot(a.x - b.x, a.y - b.y)
    if (far < 2 && a.press + b.press < 0.2) { twins.set(a.id, -4.6); twins.set(b.id, 4.6); return [] }
    return joined({ ...a, r: centreOf(a) }, { ...b, r: centreOf(b) }, centreOf(a) + centreOf(b) + 1.5) ?? []
  })
  const drawn = [...grips].sort((a, b) => Number(a.id === held) - Number(b.id === held))
  return (
    <g className="sx-plot-handles">
      <g className="sx-plot-under" aria-hidden="true">
        {grips.map(grip => <circle key={grip.id} cx={grip.x} cy={grip.y + 1} r={32} fill={`url(#${shade})`} opacity={inSkin.has(grip.id) ? 0.55 : 1} />)}
        <g className="sx-plot-skin">
          {skins.map((d, i) => <path key={i} d={d} />)}
          {discs.filter(grip => !inSkin.has(grip.id)).map(grip => <circle key={grip.id} cx={grip.x} cy={grip.y} r={DISC} />)}
          {grips.map(grip => (grip.way === 'any' ? null : <rect key={grip.id} x={-25} y={-13} width={50} height={26} rx={13} transform={`translate(${grip.x} ${grip.y}) rotate(${-grip.way})`} />))}
        </g>
        {grips.map(grip => (grip.way === 'any' ? null : <path key={grip.id} className="sx-plot-ways" d="M-12.5 -4.2L-16.5 0L-12.5 4.2M12.5 -4.2L16.5 0L12.5 4.2" transform={`translate(${grip.x} ${grip.y}) rotate(${-grip.way})`} />))}
      </g>
      {cores.map((d, i) => <path key={i} className="sx-plot-core" d={d} />)}
      {drawn.map(grip => (
        <g
          key={grip.id}
          className="sx-plot-handle"
          data-grip={grip.id}
          data-held={held === grip.id || undefined}
          transform={`translate(${grip.x} ${grip.y})`}
          onPointerDown={onTake}
          {...(grip.onKey ? {
            role: 'slider', tabIndex: 0, 'aria-label': grip.label, 'aria-valuetext': grip.now, 'aria-valuenow': 0, onKeyDown: grip.onKey,
            onFocus: event => { if (event.currentTarget.matches(':focus-visible')) onFocus(grip.id) },
            onBlur: () => onFocus(null),
          } : { 'aria-hidden': true })}
        >
          <circle className="sx-plot-reach" r={26} />
          <circle className="sx-plot-core" cx={twins.get(grip.id) ?? 0} r={twins.has(grip.id) ? 4 : centreOf(grip)} />
        </g>
      ))}
    </g>
  )
}
