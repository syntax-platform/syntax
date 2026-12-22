import { useState } from 'react'
import { CapsuleControl } from '../../site/ui/tabs'
import { beam, GLASS, prism, type Glass } from './rules'
import { clamp, Drawing, Foot, Handle, Slider, Stage, type Point } from './Scene'

const LAMP: Point = { x: 44, y: 340 }

export function Prism() {
  const [centre, setCentre] = useState<Point>({ x: 296, y: 262 })
  const [turn, setTurn] = useState(0)
  const [aim, setAim] = useState<Point>({ x: 150, y: 298 })
  const [glass, setGlass] = useState<Glass>('glass')
  const corners = prism(centre, (turn * Math.PI) / 180)
  const { white, rays } = beam(LAMP, aim, corners, glass)
  const out = rays.filter(ray => ray.leaves).length
  const say = !rays.length ? 'Drag the prism into the beam.' : out === 0 ? 'The light meets the far side too flat, so all of it is thrown back inside.' : out < rays.length ? 'Some colours get out. The rest are thrown back inside.' : 'Each colour bends by its own amount, so the white light comes apart.'
  return (
    <>
      <Stage night label="A lamp and a prism">
        <Drawing>
          <line x1={LAMP.x} y1={LAMP.y} x2={white.x} y2={white.y} stroke="#fff6df" strokeOpacity=".2" strokeWidth="14" strokeLinecap="round" />
          <line x1={LAMP.x} y1={LAMP.y} x2={white.x} y2={white.y} stroke="#fff6df" strokeWidth="4" strokeLinecap="round" />
          <polygon points={corners.map(corner => `${corner.x},${corner.y}`).join(' ')} fill="#cfe3ff" fillOpacity=".13" stroke="#dbeaff" strokeWidth="3" strokeLinejoin="round" />
          <g strokeLinecap="round" style={{ mixBlendMode: 'plus-lighter' }}>
            {rays.map(ray => (
              <g key={ray.colour} stroke={ray.colour}>
                <line x1={white.x} y1={white.y} x2={ray.inside.x} y2={ray.inside.y} strokeWidth="3" strokeOpacity=".7" />
                <line x1={ray.inside.x} y1={ray.inside.y} x2={ray.end.x} y2={ray.end.y} strokeWidth="14" strokeOpacity=".2" />
                <line x1={ray.inside.x} y1={ray.inside.y} x2={ray.end.x} y2={ray.end.y} strokeWidth="4" />
              </g>
            ))}
          </g>
          <g transform={`translate(${LAMP.x} ${LAMP.y}) rotate(${(Math.atan2(aim.y - LAMP.y, aim.x - LAMP.x) * 180) / Math.PI})`}>
            <rect x="-26" y="-17" width="46" height="34" rx="10" fill="#f4f5f7" />
            <rect x="12" y="-8" width="8" height="16" rx="3" fill="#ffd98a" />
          </g>
        </Drawing>
        <Handle at={centre} label="Prism" says={`${Math.round(centre.x)} across, ${Math.round(centre.y)} down`} onMove={to => setCentre({ x: clamp(to.x, 210, 470), y: clamp(to.y, 100, 350) })} />
        <Handle at={aim} label="Beam" says={`Aimed ${Math.round(aim.y)} down`} step={6} onMove={to => setAim({ x: 150, y: clamp(to.y, 200, 430) })} />
      </Stage>
      <Foot say={say} done={out === rays.length && out > 0}>
        <CapsuleControl<Glass> ariaLabel="What the prism is made of" size="small" value={glass} onChange={setGlass}
          choices={[{ value: 'water', label: 'Water' }, { value: 'glass', label: 'Glass' }, { value: 'diamond', label: 'Diamond' }]} />
        <span className="sx-study-fact">Bends <b>{GLASS[glass].bend}</b></span>
        <Slider label="Turn" min={-60} max={60} step={1} value={turn} says={`${turn}°`} onChange={setTurn} />
      </Foot>
    </>
  )
}
