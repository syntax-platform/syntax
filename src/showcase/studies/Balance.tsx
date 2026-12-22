import { useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { Key } from '../../site/ui/key'
import { clamp, Drawing, Foot, Stage } from './Scene'

const X_WEIGHS = 3
const START = { boxes: 2, left: 1, right: 7 }
const side = (boxes: number, ones: number) => [boxes ? `${boxes > 1 ? boxes : ''}x` : '', ones || !boxes ? String(ones) : ''].filter(Boolean).join(' + ')

export function Balance() {
  const [pans, setPans] = useState(START)
  const { boxes, left, right } = pans
  const lean = right - (boxes * X_WEIGHS + left)
  const tilt = clamp(lean * 4.5, -14, 14)
  const level = lean === 0
  const solved = level && boxes === 1 && left === 0
  const canHalve = level && boxes === 2 && left % 2 === 0 && right % 2 === 0
  const change = (pan: 'left' | 'right', by: number) => setPans(now => ({ ...now, [pan]: clamp(now[pan] + by, 0, 9) }))
  const weights = (pan: 'left' | 'right') => {
    const ones = pan === 'left' ? left : right
    const x = pan === 'left' ? 115 : 485
    const drop = Math.sin((tilt * Math.PI) / 180) * 185 * (pan === 'left' ? -1 : 1)
    const boxesHere = pan === 'left' ? boxes : 0
    return (
      <g className="sx-study-pan" style={{ transform: `translateY(${drop}px)` }}>
        <path d={`M${x} 130L${x - 74} 292M${x} 130L${x + 74} 292`} stroke="var(--sx-tile-side)" strokeWidth="3" />
        <path d={`M${x - 88} 292h176q-10 30 -46 30h-84q-36 0 -46 -30z`} fill="var(--sx-tile-line)" />
        {Array.from({ length: boxesHere }, (_, i) => (
          <g key={`x${i}`}>
            <rect x={x - 66 + i * 50} y="246" width="44" height="44" rx="10" fill="#2f62ee" />
            <text x={x - 44 + i * 50} y="276" textAnchor="middle" fill="#fff" fontSize="26" fontWeight="700" fontStyle="italic">x</text>
          </g>
        ))}
        {Array.from({ length: ones }, (_, i) => {
          const wide = boxesHere ? 1 : 5
          return <rect key={i} x={(boxesHere ? x - 62 + boxesHere * 50 : x - 70) + (i % wide) * 28} y={266 - Math.floor(i / wide) * 28} width="24" height="24" rx="7" fill="#f0b52e" />
        })}
      </g>
    )
  }
  const stepper = (pan: 'left' | 'right', word: string) => (
    <div className="sx-study-stepper" data-side={pan} role="group" aria-label={`${word} pan`}>
      <button type="button" aria-label={`Take 1 from the ${pan} pan`} disabled={!pans[pan]} onClick={() => change(pan, -1)}><Minus aria-hidden="true" size={18} /></button>
      <button type="button" aria-label={`Add 1 to the ${pan} pan`} disabled={pans[pan] === 9} onClick={() => change(pan, 1)}><Plus aria-hidden="true" size={18} /></button>
    </div>
  )
  return (
    <>
      <Stage label="A balance with x on one side">
        <Drawing>
          <path d="M300 120V380M230 384h140" stroke="var(--sx-ink)" strokeWidth="12" strokeLinecap="round" />
          <g className="sx-study-beam" style={{ transform: `rotate(${tilt}deg)` }}>
            <path d="M115 130H485" stroke="var(--sx-ink)" strokeWidth="12" strokeLinecap="round" />
          </g>
          <circle cx="300" cy="130" r="14" fill={level ? 'var(--sx-right-fill)' : 'var(--sx-again-fill)'} stroke="var(--sx-bg)" strokeWidth="4" />
          {weights('left')}
          {weights('right')}
        </Drawing>
        {stepper('left', 'Left')}
        {stepper('right', 'Right')}
      </Stage>
      <Foot say={solved ? 'x is 3. You kept both sides equal the whole way.' : canHalve ? 'Two boxes weigh 6. Halve both sides.' : level ? 'Take the same from both sides until x stands alone.' : 'It leans. Do the same to the other side.'} done={solved}>
        <span className="sx-study-line">{side(boxes, left)} {level ? '=' : lean > 0 ? '<' : '>'} {right}</span>
        <Key size="small" width="words" tone={canHalve ? 'ink' : 'quiet'} waiting={!canHalve && !solved} onClick={() => {
          if (solved) setPans(START)
          else if (canHalve) setPans({ boxes: 1, left: left / 2, right: right / 2 })
        }}>{solved ? 'Start Again' : 'Halve Both Sides'}</Key>
      </Foot>
    </>
  )
}
