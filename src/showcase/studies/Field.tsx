import { useState } from 'react'
import { CapsuleControl } from '../../site/ui/tabs'
import { clamp, Drawing, Foot, Handle, Stage, TALL, WIDE, type Point } from './Scene'

const NEEDLES = Array.from({ length: 80 }, (_, i) => ({ x: 30 + (i % 10) * 60, y: 28 + Math.floor(i / 10) * 56 }))

export function Field() {
  const [charge, setCharge] = useState<Point>({ x: 300, y: 225 })
  const [pulls, setPulls] = useState<'in' | 'out'>('in')
  return (
    <>
      <Stage label="A field of needles around a charge">
        <Drawing>
          {NEEDLES.map(needle => {
            const dx = charge.x - needle.x
            const dy = charge.y - needle.y
            const strong = clamp(150 / (Math.hypot(dx, dy) + 30), 0.3, 1)
            const turn = (Math.atan2(dy, dx) * 180) / Math.PI + (pulls === 'in' ? 0 : 180)
            return (
              <g key={`${needle.x}-${needle.y}`} transform={`translate(${needle.x} ${needle.y}) rotate(${turn}) scale(${0.55 + strong * 0.5})`} stroke={pulls === 'in' ? '#2f62ee' : '#e0603f'} strokeOpacity={strong} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none">
                <path d="M-19 0H17M8 -9L18 0L8 9" />
              </g>
            )
          })}
        </Drawing>
        <Handle at={charge} label="Charge" says={`${Math.round(charge.x)} across, ${Math.round(charge.y)} down`} step={20} onMove={to => setCharge({ x: clamp(to.x, 30, WIDE - 30), y: clamp(to.y, 30, TALL - 30) })}>{pulls === 'in' ? '−' : '+'}</Handle>
      </Stage>
      <Foot say="Drag the charge. Every needle shows which way a small positive charge would be pushed, and how hard.">
        <CapsuleControl<'in' | 'out'> ariaLabel="Charge" size="small" value={pulls} onChange={setPulls} choices={[{ value: 'in', label: 'Negative' }, { value: 'out', label: 'Positive' }]} />
      </Foot>
    </>
  )
}
