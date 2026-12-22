import { useRef, useState } from 'react'
import { CapsuleControl } from '../../site/ui/tabs'
import { Drawing, Foot, Slider, Stage, useFrames } from './Scene'

const SHAPES = { pure: [1, 0, 0, 0, 0], square: [1, 0, 0.33, 0, 0.2], saw: [1, 0.5, 0.33, 0.25, 0.2] } as const
type Shape = keyof typeof SHAPES
const NAMES = ['1st', '2nd', '3rd', '4th', '5th']

function curve(levels: readonly number[], shift: number): string {
  const most = Math.max(1, levels.reduce((sum, level) => sum + level, 0) * 0.72)
  return Array.from({ length: 121 }, (_, i) => {
    const angle = (i / 120) * Math.PI * 4 + shift
    const height = levels.reduce((sum, level, n) => sum + level * Math.sin(angle * (n + 1)), 0)
    return `${i ? 'L' : 'M'}${i * 5} ${(225 - (height / most) * 165).toFixed(1)}`
  }).join('')
}

export function Tones() {
  const stage = useRef<HTMLDivElement>(null)
  const path = useRef<SVGPathElement>(null)
  const shift = useRef(0)
  const [levels, setLevels] = useState<readonly number[]>(SHAPES.square)
  const shape = (Object.keys(SHAPES) as Shape[]).find(name => SHAPES[name].every((level, i) => Math.abs(level - levels[i]!) < 0.03)) ?? null
  useFrames(stage, seconds => {
    shift.current = (shift.current + seconds * 1.4) % (Math.PI * 2)
    path.current?.setAttribute('d', curve(levels, shift.current))
  }, true, true)
  return (
    <>
      <Stage night label="The sound's shape" stageRef={stage}>
        <Drawing>
          <line x1="0" x2="600" y1="225" y2="225" stroke="#fff" strokeOpacity=".16" strokeWidth="2" />
          <path ref={path} d={curve(levels, shift.current)} fill="none" stroke="#7aa2ff" strokeWidth="7" strokeLinejoin="round" />
        </Drawing>
      </Stage>
      <Foot say={shape === 'square' ? 'Only the odd tones, each quieter than the last, and the wave squares off.' : shape === 'saw' ? 'Every tone together makes a ramp.' : shape === 'pure' ? 'One tone alone is a smooth wave.' : 'Mix the tones. Any sound can be built this way.'}>
        <CapsuleControl<Shape> ariaLabel="Shape" size="small" value={shape} onChange={next => setLevels(SHAPES[next])}
          choices={[{ value: 'pure', label: 'Pure' }, { value: 'square', label: 'Square' }, { value: 'saw', label: 'Ramp' }]} />
        <div className="sx-study-mixer">
          {levels.map((level, i) => <Slider key={NAMES[i]} label={NAMES[i]!} min={0} max={1} step={0.01} value={level} says={`${Math.round(level * 100)}%`} onChange={next => setLevels(levels.map((old, at) => (at === i ? next : old)))} />)}
        </div>
      </Foot>
    </>
  )
}
