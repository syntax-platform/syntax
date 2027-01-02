// A face with numbers round it and one hand, the same at the size of a stamp and of a page.
import { useState } from 'react'
import { sayNumber } from '@syntax-platform/course'
import type { Point } from '../core/useHold'
import { handOf, turnedTo, type Dial } from './laid'

interface DialProps { dial: Dial; at: Point; r: number; turn: number; hand: number; was?: number; color: string }

const RAD = Math.PI / 180
const round = (turn: number) => ((turn % 360) + 360) % 360

/** A hand that turns by itself takes the short way to a number on the face, and goes all the way round to one past it. */
function useTurned({ numbers, first, hold }: Dial, hand: number): number {
  const goal = turnedTo({ numbers }, hand)
  const [turned, setTurned] = useState({ goal, at: goal })
  if (turned.goal === goal) return turned.at
  const onFace = hand >= first && hand < first + numbers
  const away = round(goal - turned.at)
  const at = hold || !onFace ? goal : turned.at + (away > 180 ? away - 360 : away)
  setTurned({ goal, at })
  return at
}

export function DialFace({ dial, at, r, turn, hand, was, color }: DialProps) {
  const { numbers, first } = dial
  const turned = useTurned(dial, hand)
  const longest = Math.max(`${first}`.length, `${first + numbers - 1}`.length)
  const size = Math.max(11, Math.min(46, r * 0.2, (r * 4.4) / numbers / Math.max(1.4, longest * 0.7)))
  const tick = Math.max(5, r * 0.075)
  const out = r - tick - size * 0.82
  const wide = Math.max(3.5, r * 0.046), far = Math.min(r * handOf(dial), out - size * 0.72)
  const spot = (part: number, long: number) => ({ x: long * Math.sin((part * 360 * RAD) / numbers), y: -long * Math.cos((part * 360 * RAD) / numbers) })
  const marks = Array.from({ length: numbers }, (_, i) => { const [a, b] = [spot(i, r - tick), spot(i, r)]; return `M${a.x} ${a.y}L${b.x} ${b.y}` }).join('')
  const body = `M${-wide} 0L${-wide * 0.45} ${-far}A${wide * 0.45} ${wide * 0.45} 0 0 1 ${wide * 0.45} ${-far}L${wide} 0Z`
  return <g transform={`translate(${at.x} ${at.y}) rotate(${turn})`}>
    <circle className="d-face" r={r} />
    <path className="d-dialmarks" d={marks} />
    <g aria-hidden="true">{Array.from({ length: numbers }, (_, i) => { const p = spot(first + i, out); return <text key={i} className="d-dialnumber" x={p.x} y={p.y} transform={turn ? `rotate(${-turn} ${p.x} ${p.y})` : undefined} style={{ fontSize: size }}>{sayNumber(first + i)}</text> })}</g>
    {was === undefined ? null : <g className="c-pale"><path className="d-hand" data-was="" d={body} style={{ transform: `rotate(${turnedTo(dial, was)}deg)` }} /></g>}
    <g className={color}>
      <path className="d-hand" data-held={dial.hold ? '' : undefined} d={body} style={{ transform: `rotate(${turned}deg)` }} />
      <circle className="d-full" r={wide * 2} />
    </g>
    <circle className="d-paper" r={wide * 0.75} />
  </g>
}
