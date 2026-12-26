// The circuit itself: the wires, with the switches and lamps standing on them. A switch is opened and closed where it is.
import { useMemo, type CSSProperties } from 'react'
import { CIRCUIT_FOOT, drawCircuit, labelOf, type ChangeAndSeeInput, type Net, type Setting } from '@syntax-platform/course'
import { Rich } from '../core/Rich'
import { Goal, type Asked } from './ChangeAndSee'
import { Lamp } from './Lamp'

export function Circuit({ input, net, setting, locked, mark, covered, asked, onFlip }: {
  input: ChangeAndSeeInput; net: Net; setting: Setting; locked: boolean; mark: string | undefined; covered: boolean
  asked(name: string): Asked[]; onFlip(name: string): void
}) {
  const { wide, tall, wires, parts, on } = useMemo(() => drawCircuit(net, setting), [net, setting])
  const wiresOf = (live: boolean) => wires.filter(wire => (wire.on && !covered) === live).map(({ x1, y1, x2, y2 }) => `M${x1} ${y1}L${x2} ${y2}`).join('')
  const label = (name: string) => labelOf([...input.controls, ...input.results].find(one => one.name === name)!)
  const spot = (x: number, y: number, w: number) => ({ left: `${(x / wide) * 100}%`, top: `calc(var(--row) * ${y})`, width: `${(w / wide) * 100}%` })
  return (
    <div className="sx-circuit" style={{ '--tall': tall } as CSSProperties} data-on={on && !covered ? '' : undefined}>
      {/* Lines only, so the drawing may be stretched to the room there is. */}
      <svg className="sx-circuit-wires" viewBox={`0 0 ${wide} ${tall}`} preserveAspectRatio="none" aria-hidden="true">
        {/* Wires with current go on top, so a dead one never crosses a live one. Each is one path: Safari wiped half of a
            lone line when the lamp beside it was drawn again. */}
        <path d={wiresOf(false)} />
        <path d={wiresOf(true)} data-on="" />
      </svg>
      {parts.map(part => (part.t === 'switch' ? (
        <button key={part.name} type="button" role="switch" aria-checked={part.on} aria-label={`${label(part.name)}, ${part.on ? 'closed' : 'open'}`} disabled={locked} className="sx-circuit-switch" style={spot(part.x, part.y, part.w)} data-control={part.name} data-on={part.on ? '' : undefined} onClick={() => onFlip(part.name)}>
          <span className="sx-circuit-name"><Rich text={label(part.name)} /></span>
          <svg viewBox="0 0 56 44" aria-hidden="true"><path className="sx-circuit-lever" d="M6 22H50" /><circle cx="6" cy="22" r="5" /><circle cx="50" cy="22" r="5" /></svg>
        </button>
      ) : (
        <div key={part.name} className="sx-circuit-lamp" style={spot(part.x, part.y, part.w)} data-result={part.name}>
          <span className="sx-circuit-name"><Rich text={label(part.name)} /></span>
          <Lamp lit={part.on} covered={covered} />
          {mark ? <Goal asked={asked(part.name)} mark={mark} /> : null}
        </div>
      )))}
      <svg className="sx-circuit-battery" style={{ top: `calc(var(--row) * ${tall - CIRCUIT_FOOT})` }} viewBox="0 0 40 44" role="img" aria-label="Battery"><path d="M2 8v28M14 15v14M26 8v28M38 15v14" /></svg>
    </div>
  )
}
