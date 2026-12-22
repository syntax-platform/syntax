import { useState } from 'react'
import { hex, hueRgb, mixed, nearness, type Rgb } from './rules'
import { clamp, Drawing, Foot, Handle, Slider, Stage, type Point } from './Scene'

const TARGET: Rgb = [207, 74, 44]
const PURE: Point = { x: 210, y: 50 }
const WHITE: Point = { x: 40, y: 390 }
const BLACK: Point = { x: 380, y: 390 }
const SHAPE = `${PURE.x},${PURE.y} ${WHITE.x},${WHITE.y} ${BLACK.x},${BLACK.y}`

export function Colour() {
  const [hue, setHue] = useState(210)
  const [mix, setMix] = useState({ pure: 0.5, white: 0.3 })
  const colour = mixed(hue, mix.pure, mix.white)
  const near = Math.round(nearness(colour, TARGET) * 100)
  const right = near >= 93
  const black = 1 - mix.pure - mix.white
  const at = { x: PURE.x * mix.pure + WHITE.x * mix.white + BLACK.x * black, y: PURE.y * mix.pure + WHITE.y * mix.white + BLACK.y * black }
  const move = (to: Point) => {
    const pure = clamp((WHITE.y - to.y) / (WHITE.y - PURE.y), 0, 1)
    const middle = PURE.x * pure + BLACK.x * (1 - pure)
    setMix({ pure, white: clamp((middle - to.x) / (BLACK.x - WHITE.x), 0, 1 - pure) })
  }
  return (
    <>
      <Stage label="A triangle of one hue, and two swatches">
        <Drawing>
          <defs>
            <linearGradient id="study-pure" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={WHITE.y} y2={PURE.y}><stop stopColor="#000" /><stop offset="1" stopColor={hex(hueRgb(hue))} /></linearGradient>
            {/* White fades along the line square to the side opposite it. */}
            <linearGradient id="study-white" gradientUnits="userSpaceOnUse" x1="312" y1="254" x2={WHITE.x} y2={WHITE.y}><stop stopColor="#000" /><stop offset="1" stopColor="#fff" /></linearGradient>
          </defs>
          <g style={{ isolation: 'isolate' }} strokeLinejoin="round" strokeWidth="14">
            <polygon points={SHAPE} fill="url(#study-pure)" stroke="url(#study-pure)" />
            <polygon points={SHAPE} fill="url(#study-white)" stroke="url(#study-white)" style={{ mixBlendMode: 'plus-lighter' }} />
          </g>
          <path d="M440 215V120q0 -24 24 -24h72q24 0 24 24V215z" fill={hex(TARGET)} />
          <path d="M440 221V316q0 24 24 24h72q24 0 24 -24V221z" fill={hex(colour)} />
        </Drawing>
        <Handle at={at} label="Mix" says={`${Math.round(mix.pure * 100)}% colour, ${Math.round(mix.white * 100)}% white`} tone={right ? 'right' : 'plain'} onMove={move} />
      </Stage>
      <Foot say={right ? 'You cannot see the seam. That is a match.' : 'Make the lower half the same as the upper half.'} done={right}>
        <Slider label="Hue" min={0} max={359} step={1} value={hue} says={`${hue}°`} onChange={setHue} style={{ ['--track' as string]: 'linear-gradient(90deg, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)' }} />
        <span className="sx-study-fact">Match <b>{near}%</b></span>
      </Foot>
    </>
  )
}
