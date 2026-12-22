import { useState } from 'react'
import { GATES, type Gate } from './rules'
import { Drawing, Foot, Stage } from './Scene'

const ORDER: Gate[] = ['AND', 'OR', 'XOR']
const next = (gate: Gate) => ORDER[(ORDER.indexOf(gate) + 1) % ORDER.length]!
const LIVE = '#f0b52e'

export function Logic() {
  const [on, setOn] = useState({ A: true, B: false, C: false })
  const [first, setFirst] = useState<Gate>('AND')
  const [second, setSecond] = useState<Gate>('XOR')
  const middle = GATES[first](on.A, on.B)
  const lit = GATES[second](middle, on.C)
  const wire = (path: string, live: boolean) => <path d={path} fill="none" stroke={live ? LIVE : 'var(--sx-tint-3)'} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
  const place = (x: number, y: number) => ({ left: `${x / 6}%`, top: `${y / 4.5}%` })
  return (
    <>
      <Stage label="Three switches, two gates and a lamp">
        <Drawing>
          {wire('M90 90H170Q190 90 190 110V120Q190 140 210 140H230', on.A)}
          {wire('M90 210H170Q190 210 190 190V180Q190 160 210 160H230', on.B)}
          {wire('M90 350H330Q350 350 350 330V265Q350 245 370 245H380', on.C)}
          {wire('M270 150H330Q350 150 350 170V205Q350 225 370 225H380', middle)}
          {wire('M430 235H500', lit)}
          <circle cx="520" cy="215" r="78" fill={LIVE} opacity={lit ? 0.18 : 0} />
          <circle cx="520" cy="215" r="44" fill={lit ? '#ffd76a' : 'var(--sx-tint-2)'} stroke={lit ? LIVE : 'var(--sx-tile-line)'} strokeWidth="5" />
          <path d="M506 212l9 14 10-14 9 14" fill="none" stroke={lit ? '#8a5a00' : 'var(--sx-tile-side)'} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M503 262h34M508 274h24" stroke="var(--sx-tile-side)" strokeWidth="7" strokeLinecap="round" />
        </Drawing>
        {(['A', 'B', 'C'] as const).map((name, i) => (
          <button key={name} type="button" className="sx-study-switch" style={place(70, [90, 210, 350][i]!)} aria-pressed={on[name]} aria-label={`Switch ${name}`} onClick={() => setOn(now => ({ ...now, [name]: !now[name] }))}>
            <b>{name}</b><i />
          </button>
        ))}
        <button type="button" className="sx-study-gate" data-live={middle || undefined} style={place(250, 150)} aria-label={`First gate, ${first}. Change it`} onClick={() => setFirst(next)}>{first}</button>
        <button type="button" className="sx-study-gate" data-live={lit || undefined} style={place(405, 235)} aria-label={`Second gate, ${second}. Change it`} onClick={() => setSecond(next)}>{second}</button>
      </Stage>
      <Foot say={lit ? 'The lamp is on.' : 'Flip a switch, or press a gate to change its rule, until the lamp comes on.'} done={lit}>
        <span className="sx-study-line">({on.A ? 1 : 0} {first} {on.B ? 1 : 0}) {second} {on.C ? 1 : 0} = <b>{lit ? 1 : 0}</b></span>
      </Foot>
    </>
  )
}
