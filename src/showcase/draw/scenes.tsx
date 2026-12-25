// The first pages, each drawn by hand, before there is any language for them.
import type { ReactNode, RefObject } from 'react'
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

export const SCENES: Record<string, Scene> = { angles, mirror }
