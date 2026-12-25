// The first pages, each drawn by hand, before there is any language for them.
import { useRef, type ReactNode, type RefObject } from 'react'
import { Hold, type HoldProps } from '../../site/lesson/parts/drawing/Hold'
import type { Numbers, Stops } from '../../site/lesson/parts/drawing/hold'

export interface Sheet { w: number; h: number; phone: boolean }
export interface SceneProps {
  sheet: Sheet
  /** The numbers as drawn, which move smoothly, and as they are. */
  d: Numbers
  v: Numbers
  look: 'asking' | 'again' | 'right' | 'shown'
  hold: Pick<HoldProps, 'sheet' | 'values' | 'locked' | 'onDraw' | 'onChange' | 'onRelease' | 'onTake'>
}
export interface Scene {
  prompt: string
  start: Numbers
  stops: Record<string, Stops>
  answer: Numbers
  right(v: Numbers): boolean
  wrong(v: Numbers): string
  why: string
  /** How tall for its width, on a phone. */
  tall: number
  Draw(props: SceneProps): ReactNode
}
export type SheetRef = RefObject<HTMLDivElement | null>

const RAD = Math.PI / 180
const at = (x: number, y: number, r: number, deg: number) => ({ x: x + r * Math.cos(deg * RAD), y: y - r * Math.sin(deg * RAD) })
const sector = (x: number, y: number, r: number, from: number, to: number) => {
  const [a, b] = [at(x, y, r, from), at(x, y, r, to)]
  return `M${x} ${y}L${a.x} ${a.y}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 0 ${b.x} ${b.y}Z`
}
const arc = (x: number, y: number, r: number, from: number, to: number) => {
  const [a, b] = [at(x, y, r, from), at(x, y, r, to)]
  return `M${a.x} ${a.y}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 0 ${b.x} ${b.y}`
}

// ---- Two angles on a line ----------------------------------------------------------------------------------------
const angles: Scene = {
  prompt: 'Make the two angles equal.',
  start: { a: 50 },
  stops: { a: { min: 30, max: 150, step: 5 } },
  answer: { a: 90 },
  right: v => v.a === 90,
  wrong: v => `One is ${v.a}° and the other is ${180 - v.a!}°. What one gains, the other loses.`,
  why: 'Together they always make a half turn, 180°. Two equal halves of it are 90° each.',
  tall: 0.7,
  Draw({ sheet: { w, h }, d, v, look, hold }) {
    const cx = w / 2
    const R = Math.min(w / 2 - 34, h - 28 - 72)
    const cy = (h + R + 72 - 28) / 2 + 10
    const a = d.a!
    const end = at(cx, cy, R + 40, a)
    const inside = (wide: number) => at(cx, cy, Math.min(0.8, Math.max(0.6, 48 / (R * Math.sin((wide / 2) * RAD)))) * R, 0) && Math.min(0.8, Math.max(0.6, 48 / (R * Math.sin((wide / 2) * RAD)))) * R
    const [one, two] = [at(cx, cy, inside(a), a / 2), at(cx, cy, inside(180 - a), a + (180 - a) / 2)]
    const done = look === 'right' || look === 'shown'
    return (
      <>
        <svg aria-hidden="true">
          <g className={look === 'again' ? 'c-two' : 'c-two c-answer'}><path className="d-soft" d={sector(cx, cy, R, a, 180)} /><path className="d-line" d={arc(cx, cy, R, a, 180)} /></g>
          <g className="c-one c-answer"><path className="d-soft" d={sector(cx, cy, R, 0, a)} /><path className="d-line" d={arc(cx, cy, R, 0, a)} /></g>
          <path className="d-grid" style={{ stroke: 'var(--draw-ink)', opacity: 0.28 }} d={Array.from({ length: 17 }, (_, i) => (i + 1) * 10).map(t => { const [p, q] = [at(cx, cy, R - 6, t), at(cx, cy, R - (t % 30 ? 14 : 22), t)]; return `M${p.x} ${p.y}L${q.x} ${q.y}` }).join('')} />
          {done ? <path className="d-frame d-come" d={`M${cx - 26} ${cy}v-26h52v26`} /> : null}
          <path className="d-line" d={`M${cx - R - 26} ${cy}H${cx + R + 26}M${cx} ${cy}L${end.x} ${end.y}`} />
          <circle className="d-full" cx={cx} cy={cy} r={6} />
          <g className={look === 'again' ? 'c-two' : 'c-two c-answer'}><text className="d-value d-flat" x={two.x} y={two.y}>{180 - v.a!}°</text></g>
          <g className="c-one c-answer"><text className="d-value d-flat" x={one.x} y={one.y}>{v.a}°</text></g>
        </svg>
        <Hold {...hold} at={end} way="x" stops={angles.stops} label="The ray between the two angles" says={`${v.a}° on the right, ${180 - v.a!}° on the left`} keys={['a']}
          read={p => { const t = Math.atan2(cy - p.y, p.x - cx) / RAD; return { a: t < -90 ? 180 : t < 0 ? 0 : t } }} />
      </>
    )
  },
}

// ---- A lamp, a mirror and an eye -----------------------------------------------------------------------------------
const LAMP = { x: 2, y: 3 }, EYE = { x: 14, y: 6 }
/** How high the light is when it comes past the eye. */
const heightAt = (m: number) => (m > LAMP.x ? (LAMP.y * (EYE.x - m)) / (m - LAMP.x) : Infinity)
const mirror: Scene = {
  prompt: 'Where must the light hit the mirror to reach the eye?',
  start: { m: 10 },
  stops: { m: { min: 0, max: 16, step: 1 } },
  answer: { m: 6 },
  right: v => v.m === 6,
  wrong: v => (heightAt(v.m!) < EYE.y ? 'The light leaves the mirror as flat as it came, and passes under the eye.' : 'The light leaves the mirror as steep as it came, and passes over the eye.'),
  why: 'Light leaves a mirror at the angle it came in. The eye is twice as high as the lamp, so it needs twice the way.',
  tall: 0.86,
  Draw({ sheet: { w, h, phone }, d, v, look, hold }) {
    const under = phone ? 92 : 104
    const u = Math.min((w - 36) / 16, (h - under - 34) / 6.6)
    const left = (w - 16 * u) / 2
    const y0 = (h + 6.6 * u + 34 - under) / 2
    const X = (x: number) => left + x * u
    const Y = (y: number) => y0 - y * u
    const m = d.m!
    const lamp = { x: X(LAMP.x), y: Y(LAMP.y) }, eye = { x: X(EYE.x), y: Y(EYE.y) }
    const hit = { x: X(m), y: y0 - 2 }
    const out = look !== 'asking'
    // As it came in, so it leaves: the same slope, turned over.
    const [dx, dy] = [v.m! - LAMP.x, LAMP.y]
    const reach = look === 'again' ? Math.min(dx > 0 ? (16.4 - v.m!) / dx : dx < 0 ? (v.m! + 0.4) / -dx : 9, 7.2 / dy) : (EYE.x - v.m!) / dx
    const angle = Math.abs(Math.atan2(LAMP.y, Math.abs(dx)) / RAD)
    const r = Math.min(52, 1.9 * u)
    const s = phone ? 0.82 : 1.12
    const spread = (deg: number) => at(hit.x, y0, r + (phone ? 24 : 30), deg)
    const [inA, outA] = dx >= 0 ? [180 - angle / 2, angle / 2] : [angle / 2, 180 - angle / 2]
    return (
      <>
        <svg aria-hidden="true">
          <path className="d-grid d-dash" d={`M${lamp.x} ${lamp.y}V${y0}M${eye.x} ${eye.y}V${y0}`} />
          <path className="d-line" style={{ stroke: 'var(--draw-faint)', strokeWidth: 12, strokeLinecap: 'butt' }} d={`M${X(-0.3)} ${y0 + 6}H${X(16.3)}`} />
          <path className="d-frame" d={`M${X(-0.3)} ${y0}H${X(16.3)}`} />
          <path className="d-frame" d={Array.from({ length: 17 }, (_, i) => `M${X(i)} ${y0 + 1}v${i % 2 ? 7 : 11}`).join('')} />
          {Array.from({ length: 17 }, (_, i) => i).filter(i => i % (phone ? 4 : 2) === 0 && Math.abs(i - v.m!) >= (phone ? 2 : 1)).map(i => <text key={i} x={X(i)} y={y0 + 32}>{i}</text>)}
          <text x={lamp.x - (phone ? 14 : 18)} y={(lamp.y + y0) / 2 + 8}>{LAMP.y}</text>
          <text x={eye.x + (phone ? 14 : 18)} y={(eye.y + y0) / 2}>{EYE.y}</text>
          <g className="c-one c-answer">
            {out ? <><path className="d-frame d-come" d={arc(hit.x, y0, r, 0, angle)} /><path className="d-frame d-come" d={arc(hit.x, y0, r, 180 - angle, 180)} /></> : null}
            <path className="d-line" d={`M${lamp.x} ${lamp.y}L${hit.x} ${hit.y}`} />
            {out ? <g transform={`translate(${hit.x} ${hit.y})`}><path key={look} className="d-line d-go" d={`M0 0L${dx * reach * u} ${-dy * reach * u}`} /></g> : null}
            {out ? <g className="d-come"><text className="d-flat" x={spread(outA).x} y={spread(outA).y}>{Math.round(angle)}°</text><text className="d-flat" x={spread(inA).x} y={spread(inA).y}>{Math.round(angle)}°</text></g> : null}
            <circle className="d-full" cx={hit.x} cy={hit.y} r={6} />
            <text className="d-value" style={{ fontSize: 'calc(var(--draw-number) * 1.25)' }} x={hit.x} y={y0 + 32}>{v.m}</text>
          </g>
          <g transform={`translate(${lamp.x} ${lamp.y}) scale(${s}) rotate(-38)`} className="c-one">
            <path className="d-frame d-soft" style={{ stroke: 'var(--draw-ink)' }} d="M-7 -15C-7 -11 -17 -6 -17 6A17 17 0 0 0 17 6C17 -6 7 -11 7 -15Z" />
            <path className="d-frame d-paper" style={{ stroke: 'var(--draw-ink)' }} d="M-8 -28h16v13h-16Z" />
            <path className="d-frame" style={{ stroke: 'var(--draw-ink)' }} d="M-8 -21.5h16M-6 7l4 -5 4 5 4 -5" />
          </g>
          <g transform={`translate(${eye.x} ${eye.y}) scale(${s})`}>
            <path className="d-frame d-paper" d="M-30 0Q0 -30 30 0Q0 30 -30 0Z" />
            <g className={look === 'right' ? 'c-answer' : ''}><circle className="d-full" r={10.5} cx={-4} cy={3} /></g>
            <circle style={{ fill: 'var(--sx-bg)' }} r={3.2} cx={-1} cy={-0.5} />
          </g>
        </svg>
        <Hold {...hold} at={{ x: hit.x, y: y0 + (phone ? 70 : 78) }} way="x" stops={mirror.stops} label="Where the light hits the mirror" says={`${v.m} along the mirror`} read={p => ({ m: (p.x - left) / u })} />
      </>
    )
  },
}

// ---- A beam that tips -----------------------------------------------------------------------------------------------
const beam: Scene = {
  prompt: 'Slide the 2 kg weight until the beam is level.',
  start: { x: 2 },
  stops: { x: { min: 1, max: 7, step: 1 } },
  answer: { x: 6 },
  right: v => v.x === 6,
  wrong: v => `Your side pulls with 2 × ${v.x} = ${2 * v.x!}. The other side pulls with 4 × 3 = 12.`,
  why: 'A weight pulls more the further out it sits. 2 × 6 and 4 × 3 are both 12.',
  tall: 0.86,
  Draw({ sheet: { w, h, phone }, d, v, hold }) {
    const u = Math.min((w - 24) / 14.6, 62)
    const [cx, cy] = [w / 2, h * 0.5]
    const tilt = Math.max(-12, Math.min(12, (2 * d.x! - 12) * 1.15))
    const [c, s] = [Math.cos(tilt * RAD), Math.sin(tilt * RAD)]
    /** A place on the beam: so far along, so far over it. */
    const on = (x: number, up: number) => ({ x: cx + x * u * c + up * s, y: cy + x * u * s - up * c })
    const block = (x: number, kg: number, color: string) => {
      const side = (phone ? 23 : 38) * Math.sqrt(kg)
      const p = on(x, 6)
      return (
        <g className={color} transform={`translate(${p.x} ${p.y}) rotate(${tilt})`}>
          <rect x={-side / 2} y={-side} width={side} height={side} rx={phone ? 8 : 11} style={{ fill: 'var(--side)' }} />
          <rect x={-side / 2} y={-side} width={side} height={side - 6} rx={phone ? 8 : 11} className="d-full" />
          <text className="d-flat" y={-side / 2 - 3} style={{ fill: 'var(--on)', stroke: 'none', fontWeight: 700 }}>{kg} kg</text>
        </g>
      )
    }
    const [a, b] = [on(-7.2, 0), on(7.2, 0)]
    const grip = on(d.x!, phone ? -62 : -78)
    const foot = phone ? 118 : 150
    return (
      <>
        <svg aria-hidden="true">
          <path className="d-frame d-paper" d={`M${cx} ${cy + 5}L${cx - foot * 0.36} ${cy + foot}H${cx + foot * 0.36}Z`} />
          <path className="d-frame" d={`M${cx - foot * 0.7} ${cy + foot}H${cx + foot * 0.7}`} />
          {Array.from({ length: 15 }, (_, i) => i - 7).filter(i => i).map(i => { const [p, q, t] = [on(i, -4), on(i, -11), on(i, phone ? -26 : -30)]; return <g key={i}><path className="d-frame" d={`M${p.x} ${p.y}L${q.x} ${q.y}`} />{phone && i % 2 === 0 && Math.abs(i) !== v.x ? null : <g className={i === v.x ? 'c-one c-answer' : i === -3 ? 'c-two' : ''}><text x={t.x} y={t.y} style={i === v.x || i === -3 ? { fontWeight: 700 } : undefined}>{Math.abs(i)}</text></g>}</g> })}
          <path className="d-line" style={{ strokeWidth: 10 }} d={`M${a.x} ${a.y}L${b.x} ${b.y}`} />
          <circle cx={cx} cy={cy} r={9} className="d-frame d-paper" />
          {block(-3, 4, 'c-two')}
          {block(d.x!, 2, 'c-one')}
        </svg>
        <Hold {...hold} at={grip} way="x" stops={beam.stops} label="The 2 kg weight" says={`${v.x} from the middle. ${v.x! < 6 ? 'The other side is down.' : v.x! > 6 ? 'This side is down.' : 'The beam is level.'}`} read={p => ({ x: ((p.x - cx) * c + (p.y - cy) * s) / u })} />
      </>
    )
  },
}

// ---- Two arrows, one after the other ---------------------------------------------------------------------------------
const A = [4, 1] as const, B = [1, 3] as const
const arrows: Scene = {
  prompt: 'Walk along a, then along b. Where do you end?',
  start: { x: 2, y: 2 },
  stops: { x: { min: 0, max: 8, step: 1 }, y: { min: 0, max: 5, step: 1 } },
  answer: { x: 5, y: 4 },
  right: v => v.x === 5 && v.y === 4,
  wrong: () => 'Start b where a ends. Then count how far you are from the start.',
  why: 'a goes 4 across and b 1 more. a goes 1 up and b 3 more. That is 5 across and 4 up.',
  tall: 0.76,
  Draw({ sheet: { w, h, phone }, d, v, look, hold }) {
    const u = Math.min((w - 20) / 8.6, (h - 24) / 5.7)
    const [x0, y0] = [(w - 8 * u) / 2, (h + 5 * u) / 2]
    const X = (x: number) => x0 + x * u, Y = (y: number) => y0 - y * u
    const head = phone ? 13 : 17
    const arrow = (from: readonly [number, number], to: readonly [number, number], short = 0) => {
      const [p, q] = [{ x: X(from[0]), y: Y(from[1]) }, { x: X(to[0]), y: Y(to[1]) }]
      const long = Math.hypot(q.x - p.x, q.y - p.y) || 1
      const [ex, ey] = [(q.x - p.x) / long, (q.y - p.y) / long]
      const tip = { x: q.x - ex * short, y: q.y - ey * short }
      const base = { x: tip.x - ex * head, y: tip.y - ey * head }
      return <><path className="d-line" d={`M${p.x} ${p.y}L${base.x} ${base.y}`} /><path className="d-full d-line" d={`M${tip.x} ${tip.y}L${base.x - ey * head * 0.52} ${base.y + ex * head * 0.52}L${base.x + ey * head * 0.52} ${base.y - ex * head * 0.52}Z`} /></>
    }
    const out = look !== 'asking'
    const name = (text: string, x: number, y: number) => <text className="d-value" x={X(x)} y={Y(y)} style={{ fontStyle: 'italic', fontWeight: 600 }}>{text}</text>
    return (
      <>
        <svg aria-hidden="true">
          <path className="d-grid" d={Array.from({ length: 9 }, (_, i) => `M${X(i)} ${Y(0)}V${Y(5)}`).join('') + Array.from({ length: 6 }, (_, i) => `M${X(0)} ${Y(i)}H${X(8)}`).join('')} />
          <g className="c-one c-answer">
            <path className="d-frame d-dash" style={{ opacity: 0.55 }} d={`M${X(0)} ${Y(0)}H${X(d.x!)}V${Y(d.y!)}`} />
            <path className="d-line" d={`M${X(0)} ${Y(0)}L${X(d.x!)} ${Y(d.y!)}`} />
          </g>
          {arrow([0, 0], A)}
          <g className="c-two">{out ? <g key={look} className="d-slide" style={{ '--x': `${-A[0] * u}px`, '--y': `${A[1] * u}px` } as React.CSSProperties}>{arrow(A, [A[0] + B[0], A[1] + B[1]])}</g> : arrow([0, 0], B)}</g>
          {out ? <g className="c-two" style={{ opacity: 0.28 }}>{arrow([0, 0], B)}</g> : null}
          {name('a', 2.45, 0.28)}
          <g className="c-two">{name('b', 0.12, 2.1)}</g>
          <circle className="d-full" cx={X(0)} cy={Y(0)} r={phone ? 7 : 9} />
          <g className="c-one c-answer">
            {v.x ? <text x={X(d.x! / 2)} y={Y(0) + (phone ? 0 : 0)} style={{ fontWeight: 700 }}>{v.x}</text> : null}
            {v.y ? <text x={X(d.x!)} y={Y(d.y! / 2)} style={{ fontWeight: 700 }}>{v.y}</text> : null}
          </g>
        </svg>
        <Hold {...hold} at={{ x: X(d.x!), y: Y(d.y!) }} way="both" stops={arrows.stops} label="Where you end" says={`${v.x} across, ${v.y} up`} read={p => ({ x: (p.x - x0) / u, y: (y0 - p.y) / u })} />
      </>
    )
  },
}

// ---- Three quarters of a window ----------------------------------------------------------------------------------------
const PANES = Array.from({ length: 8 }, (_, i) => `p${i + 1}`)
const lit = (v: Numbers) => PANES.filter(name => v[name]).length
const panes: Scene = {
  prompt: 'Colour 3/4 of the window.',
  start: Object.fromEntries(PANES.map((name, i) => [name, i < 1 ? 1 : 0])),
  stops: {},
  answer: Object.fromEntries(PANES.map((name, i) => [name, i % 4 < 3 ? 1 : 0])),
  right: v => lit(v) === 6,
  wrong: v => `Four quarters of 2 panes make the window. You have coloured ${lit(v)} ${lit(v) === 1 ? 'pane' : 'panes'}, not three quarters.`,
  why: 'A quarter of 8 panes is 2 panes. Three quarters are 6, and any 6 will do.',
  tall: 0.62,
  Draw({ sheet: { w, h }, v, look, hold }) {
    const gap = 10
    const u = Math.min((w - 40) / 4, (h - 56) / 2)
    const [x0, y0] = [(w - 4 * u) / 2, (h - 2 * u) / 2]
    return (
      <>
        <svg aria-hidden="true">
          <rect className="d-frame" x={x0 - gap} y={y0 - gap} width={4 * u + 2 * gap} height={2 * u + 2 * gap} rx={20} />
          {look === 'again' || look === 'right' ? <g className="d-come">{[0, 1, 2, 3].map(i => <rect key={i} className="d-frame d-dash" x={x0 + i * u + 1} y={y0 + 1} width={u - 2} height={2 * u - 2} rx={14} />)}</g> : null}
        </svg>
        <Panes names={PANES} across={4} v={v} hold={hold} box={i => ({ x: x0 + (i % 4) * u + gap / 2 + 2, y: y0 + Math.floor(i / 4) * u + gap / 2 + 2, w: u - gap - 4, h: u - gap - 4 })} />
      </>
    )
  },
}

/** Parts to tap. A finger that slides over them goes on with what the first one began: colouring, or taking it away. */
function Panes({ names, across, v, hold, box }: { names: string[]; across: number; v: Numbers; hold: SceneProps['hold']; box(i: number): { x: number; y: number; w: number; h: number } }) {
  const latest = useRef(v)
  latest.current = v
  const painting = useRef<number | null>(null)
  const put = (name: string, to: number) => {
    if (hold.locked || latest.current[name] === to) return
    latest.current = { ...latest.current, [name]: to }
    hold.onChange(latest.current)
    hold.onTake?.()
  }
  return names.map((name, i) => {
    const { x, y, w, h } = box(i)
    return (
      <button key={name} type="button" className="sx-part-tap" role="checkbox" aria-checked={!!v[name]} aria-label={`Pane ${i + 1}`} data-leaves-enter="" data-part={name} disabled={hold.locked} tabIndex={i ? -1 : 0}
        style={{ left: x, top: y, width: w, height: h }}
        onPointerDown={event => { event.currentTarget.releasePointerCapture?.(event.pointerId); painting.current = v[name] ? 0 : 1; put(name, painting.current) }}
        onPointerMove={event => { if (painting.current === null || !event.buttons) return; const over = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-part]')?.dataset.part; if (over) put(over, painting.current) }}
        onPointerUp={() => { painting.current = null }}
        onClick={event => { if (!event.detail) put(name, v[name] ? 0 : 1) }}
        onKeyDown={event => { const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -across, ArrowDown: across }[event.key]; if (!by) return; event.preventDefault(); (event.currentTarget.parentElement!.querySelectorAll<HTMLElement>('[data-part]')[i + by])?.focus() }}
      ><i /></button>
    )
  })
}

// ---- A string that sounds ------------------------------------------------------------------------------------------------
const string: Scene = {
  prompt: 'Press the string where it sounds an octave higher: two waves for one.',
  start: { p: 12 },
  stops: { p: { min: 0, max: 48, step: 2 } },
  answer: { p: 30 },
  right: v => v.p === 30,
  wrong: v => `${60 - v.p!} cm still swing. That makes ${(60 / (60 - v.p!)).toFixed(1)} waves where the whole string makes 1.`,
  why: 'Half the string swings twice as fast. Twice as fast is what we hear as an octave higher.',
  tall: 0.9,
  Draw({ sheet: { w, h, phone }, d, v, hold }) {
    const edge = phone ? 18 : 40
    const u = (w - 2 * edge) / 60
    const X = (x: number) => edge + x * u
    const under = phone ? 96 : 108
    const ys = h - under
    const top = phone ? 20 : 24
    const mid = top + (ys - top) * 0.27, tall = (ys - top) * 0.21
    const wave = (times: number) => 'M' + Array.from({ length: 121 }, (_, i) => `${X(i / 2).toFixed(1)} ${(mid - tall * Math.sin((i / 120) * times * 2 * Math.PI)).toFixed(1)}`).join('L')
    const p = d.p!
    const swing = (ys - top) * 0.13 * Math.sqrt((60 - p) / 60)
    const bow = (sign: number) => `M${X(p)} ${ys}Q${X((p + 60) / 2)} ${ys - sign * 2 * swing} ${X(60)} ${ys}`
    const every = phone ? 20 : 10
    return (
      <>
        <svg aria-hidden="true">
          <path className="d-grid" d={`M${X(0)} ${mid}H${X(60)}`} />
          <g className="c-two"><path className="d-line d-dash" d={wave(1)} /></g>
          <g className="c-one c-answer"><path className="d-line" d={wave(60 / (60 - p))} /></g>
          <g className="c-one"><path className="d-soft" d={`${bow(1)}Q${X((p + 60) / 2)} ${ys + 2 * swing} ${X(p)} ${ys}Z`} /><path className="d-line" d={bow(1)} /><path className="d-line" style={{ opacity: 0.35 }} d={bow(-1)} /></g>
          <path className="d-frame" d={`M${X(0)} ${ys}H${X(p)}`} />
          <path className="d-frame" d={Array.from({ length: 13 }, (_, i) => `M${X(i * 5)} ${ys + 26}v${i % 2 ? 7 : 11}`).join('')} />
          <path className="d-frame" d={`M${X(0)} ${ys + 26}H${X(60)}`} />
          <path className="d-line" d={`M${X(0)} ${ys - 16}V${ys + 26}M${X(60)} ${ys - 16}V${ys + 26}`} />
          {Array.from({ length: 60 / every + 1 }, (_, i) => i * every).filter(i => Math.abs(i - v.p!) * u > (phone ? 28 : 36)).map(i => <text key={i} x={X(i)} y={ys + 54}>{i}</text>)}
          <g className="c-one c-answer"><circle className="d-full" cx={X(p)} cy={ys} r={7} /><text x={X(p)} y={ys + 54} style={{ fontWeight: 700 }}>{v.p}</text></g>
        </svg>
        <Hold {...hold} at={{ x: X(p), y: ys + (phone ? 82 : 90) }} way="x" stops={string.stops} label="Where the string is pressed" says={`${v.p} centimetres from the left. ${60 - v.p!} centimetres swing.`} read={q => ({ p: (q.x - edge) / u })} />
      </>
    )
  },
}

export const SCENES: Record<string, Scene> = { angles, mirror, beam, arrows, panes, string }
