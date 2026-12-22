import { useState } from 'react'
import { Key } from '../../site/ui/key'
import { CapsuleControl } from '../../site/ui/tabs'
import { CHORDS, closeness, smooth, type Chord } from './rules'
import { clamp, Drawing, Foot, Handle, Stage, type Point } from './Scene'

const MIDDLE = 225
const REACH = 170
const START = [0.42, 0, -0.3]
const line = (nodes: readonly number[]): Point[] => [0, ...nodes, 0].map((height, i) => ({ x: 60 + i * 120, y: MIDDLE - height * REACH }))

export function Wave() {
  const [chord, setChord] = useState<Chord>('minor')
  const [nodes, setNodes] = useState(START)
  const match = Math.round(closeness(nodes, CHORDS[chord]) * 100)
  const fits = match >= 94
  const points = line(nodes)
  return (
    <>
      <Stage night label="A wave and the shape it should match">
        <Drawing>
          {[-1, -0.5, 0, 0.5, 1].map(row => <line key={row} x1="40" x2="560" y1={MIDDLE + row * REACH} y2={MIDDLE + row * REACH} stroke="#fff" strokeOpacity={row ? 0.07 : 0.2} strokeWidth="2" />)}
          <path d={smooth(line(CHORDS[chord]))} fill="none" stroke="#f0b52e" strokeWidth="5" strokeDasharray="1 14" strokeLinecap="round" />
          <path d={smooth(points)} fill="none" stroke={fits ? '#5ed196' : '#ff7a59'} strokeWidth="8" strokeLinecap="round" />
          {[points[0]!, points[4]!].map(end => <circle key={end.x} cx={end.x} cy={end.y} r="8" fill="#8b92a0" />)}
        </Drawing>
        {nodes.map((node, i) => (
          <Handle key={i} at={points[i + 1]!} label={`Point ${i + 1}`} says={`Height ${node.toFixed(2)}`} step={7} tone={fits ? 'right' : 'plain'}
            onMove={to => setNodes(now => now.map((old, at) => (at === i ? clamp((MIDDLE - to.y) / REACH, -1, 1) : old)))} />
        ))}
      </Stage>
      <Foot say={fits ? 'That is the chord.' : 'Drag the three points until your wave lies on the dotted one.'} done={fits}>
        <CapsuleControl<Chord> ariaLabel="Chord" size="small" value={chord} onChange={setChord}
          choices={[{ value: 'pure', label: 'Pure' }, { value: 'minor', label: 'Minor' }, { value: 'fifth', label: 'Fifth' }]} />
        <span className="sx-study-fact">Match <b>{match}%</b></span>
        <Key size="small" width="words" tone="quiet" onClick={() => setNodes(fits ? START : [...CHORDS[chord]])}>{fits ? 'Start Again' : 'Show Me'}</Key>
      </Foot>
    </>
  )
}
