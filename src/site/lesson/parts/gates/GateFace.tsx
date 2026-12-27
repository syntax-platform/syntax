// A gate drawn as a clean wire outline, in the shape an engineer draws it. A small ring at its end turns the answer round.
import type { GateName } from '@syntax-platform/course'

const and = (w: number, h: number) => `M0 0H${w - h / 2}A${h / 2} ${h / 2} 0 0 1 ${w - h / 2} ${h}H0Z`
const or = (w: number, h: number) => `M0 0H${w * 0.36}C${w * 0.68} 0 ${w * 0.88} ${h * 0.24} ${w} ${h / 2}C${w * 0.88} ${h * 0.76} ${w * 0.68} ${h} ${w * 0.36} ${h}H0Q${w * 0.17} ${h / 2} 0 0Z`
const not = (w: number, h: number) => `M0 0L${w} ${h / 2}L0 ${h}Z`
const SHAPE: Record<GateName, (w: number, h: number) => string> = { AND: and, NAND: and, OR: or, NOR: or, XOR: or, NOT: not }

export function GateFace({ gate, w, h }: { gate: GateName; w: number; h: number }) {
  const turns = gate === 'NOT' || gate === 'NAND' || gate === 'NOR'
  const ring = Math.min(h * 0.14, w * 0.1)
  const back = gate === 'XOR' ? Math.max(8, w * 0.1) : 0
  // Keep half a stroke inside the box so the wire outline is never clipped.
  const pen = 2
  const [across, down] = [w - pen * 2 - back - (turns ? ring * 2 : 0), h - pen * 2]
  const shape = SHAPE[gate](across, down)
  const bow = back ? `M0 0Q${across * 0.17} ${down / 2} 0 ${down}` : ''
  const middle = { AND: 0.45, NAND: 0.45, OR: 0.5, NOR: 0.5, XOR: 0.52, NOT: 0.35 }[gate] * across
  return (
    <svg className="sx-gate" data-gate={gate} width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <g className="sx-gate-top" transform={`translate(${pen + back} ${pen})`}>
        {bow ? <path className="sx-gate-bow" d={bow} transform={`translate(${-back} 0)`} /> : null}
        <path className="sx-gate-body" d={shape} />
        {turns ? <circle className="sx-gate-ring" cx={across + ring} cy={down / 2} r={ring} /> : null}
        <text x={middle} y={down / 2} fontSize={Math.min(h * 0.3, (across * (gate === 'NOT' ? 0.6 : gate === 'XOR' ? 0.64 : 0.7)) / (gate.length * 0.68))}>{gate}</text>
      </g>
    </svg>
  )
}
