import { useState } from 'react'
import { CapsuleControl } from '../../site/ui/tabs'
import { Drawing, Foot, Handle, Stage, type Point } from './Scene'

const CENTRE: Point = { x: 300, y: 225 }
const SIZE = 178
const GOAL = 5 / 8
const onRim = (share: number, size = SIZE): Point => ({ x: CENTRE.x + Math.sin(share * Math.PI * 2) * size, y: CENTRE.y - Math.cos(share * Math.PI * 2) * size })
const slice = (from: number, to: number) => {
  const [a, b] = [onRim(from), onRim(to)]
  return `M${CENTRE.x} ${CENTRE.y}L${a.x} ${a.y}A${SIZE} ${SIZE} 0 0 1 ${b.x} ${b.y}Z`
}

export function Fraction() {
  const [parts, setParts] = useState<'4' | '8' | '16'>('8')
  const [taken, setTaken] = useState(2)
  const cuts = Number(parts)
  const right = taken / cuts === GOAL
  const set = (next: number) => setTaken(Math.min(cuts, Math.max(0, next)))
  const drag = (to: Point) => {
    const share = (Math.atan2(to.x - CENTRE.x, CENTRE.y - to.y) / (Math.PI * 2) + 1) % 1
    // Going past the top stops at empty or whole instead of jumping between them.
    if (taken / cuts > 0.75 && share < 0.25) return set(cuts)
    if (taken / cuts < 0.25 && share > 0.75) return set(0)
    set(Math.round(share * cuts))
  }
  const say = right ? `Yes. ${taken}/${cuts} is five eighths of the whole.` : cuts === 4 ? 'Quarters are too big to make 5/8. Cut it finer.' : 'Drag the edge round until 5/8 is filled.'
  return (
    <>
      <Stage label="A circle cut into equal parts">
        <Drawing>
          <circle cx={CENTRE.x} cy={CENTRE.y} r={SIZE} fill="var(--sx-tint-2)" />
          {Array.from({ length: cuts }, (_, i) => (
            <path key={i} className="sx-study-slice" d={slice(i / cuts, (i + 1) / cuts)} fill={right ? 'var(--sx-right-fill)' : '#2f62ee'} opacity={i < taken ? 1 : 0} />
          ))}
          <g stroke="var(--sx-bg)" strokeWidth="5" strokeLinecap="round">
            {Array.from({ length: cuts }, (_, i) => {
              const end = onRim(i / cuts, SIZE + 2)
              return <line key={i} x1={CENTRE.x} y1={CENTRE.y} x2={end.x} y2={end.y} />
            })}
          </g>
        </Drawing>
        <Handle at={onRim(taken / cuts)} label="Edge of the filled part" says={`${taken} of ${cuts} parts`} tone={right ? 'right' : 'plain'}
          onStep={by => set(taken + by)} onMove={drag} />
      </Stage>
      <Foot say={say} done={right}>
        <CapsuleControl<'4' | '8' | '16'> ariaLabel="Equal parts" size="small" value={parts} onChange={next => {
          setTaken(Math.round((taken / cuts) * Number(next)))
          setParts(next)
        }} choices={[{ value: '4', label: 'Quarters' }, { value: '8', label: 'Eighths' }, { value: '16', label: 'Sixteenths' }]} />
        <span className="sx-study-line">{taken}/{cuts}</span>
      </Foot>
    </>
  )
}
