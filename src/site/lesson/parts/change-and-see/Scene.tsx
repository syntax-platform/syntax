// The page as one picture, with its handles on it and its numbers where they belong. The numbers are written again at
// each stop. Between stops a spring moves layers as big as the drawing, by transform alone.
import { useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { labelOf, resultsAt, sayValue, stopsOfControl, type ChangeAndSeeControl, type ChangeAndSeeInput, type Setting } from '@syntax-platform/course'
import { Rich } from '../core/Rich'
import { useSway, type Feel } from '../core/useSway'
import { Hold } from './Hold'
import { ruler, type Amount, type Scene } from './scenes'
import { sumOf } from './sums'
import './scene.css'

const FOLLOW: Feel = [900, 58]
const TINTS = ['var(--see-0)', 'var(--see-1)', 'var(--see-2)'] as const

interface Shown { input: ChangeAndSeeInput; setting: Setting; results: Setting; locked: boolean; onSet(name: string, value: number): void; mark?: string }
type Of<K extends Scene['is']> = Shown & { scene: Extract<Scene, { is: K }> }
type Layer = RefObject<HTMLElement | null>

const move = (layer: Layer, x: number, y: number) => { if (layer.current) layer.current.style.transform = `translate(${x * 100}%, ${-y * 100}%)` }
/** Between two stops the drawing is between the two as well. */
function along(table: readonly number[], part: number): number {
  const at = part * (table.length - 1)
  const i = Math.max(0, Math.min(table.length - 2, Math.floor(at)))
  return table[i]! + (table[i + 1]! - table[i]!) * (at - i)
}
/** A place the question names is on the scale from the start. One it leaves to be found is there once it is found. */
const toldGoals = (goals: readonly number[], prompt: string, mark?: string) =>
  goals.filter(goal => mark === 'right' || mark === 'shown' || new RegExp(`(?<![\\d.])${String(Math.abs(goal)).replace('.', '\\.')}(?![\\d]|\\.\\d)`).test(prompt.replace(/,(?=\d{3})/g, '')))
const shared = (stops: readonly number[]) => Math.max(1, stops.length - 1)

function useStops(input: ChangeAndSeeInput, control: ChangeAndSeeControl, setting: Setting) {
  const stops = stopsOfControl(control) as number[]
  const all = stops.map(stop => resultsAt(input, { ...setting, [control.name]: stop }))
  return { stops, at: stops.indexOf(setting[control.name] as number), of: (name: string) => all.map(one => one[name] as number) }
}

export function SceneView({ scene, ...rest }: Shown & { scene: Scene }) {
  return scene.is === 'lines' ? <Lines scene={scene} {...rest} /> : <Walk scene={scene} {...rest} />
}

/** The sum behind a number, with the number the learner moves standing out in it. */
function Sum({ input, results, amount, tint, tints }: { input: ChangeAndSeeInput; results: Setting; amount: Amount; tint?: string; tints: Record<string, string> }) {
  const bits = sumOf(input.results.find(({ name }) => name === amount.name)!.formula, results)
  return (
    <p className="sx-sum" style={tint ? { '--tint': tint } as CSSProperties : undefined} data-key={tint ? '' : undefined} data-result={amount.name}>
      <span className="sx-sum-name"><Rich text={amount.label} /></span>
      <span className="sx-sum-says">
        {bits ? <>{bits.map((bit, i) => (bit.of ? <b key={i} style={{ color: tints[bit.of] }}>{bit.text}</b> : bit.text))} = </> : null}
        <strong>{sayValue(results[amount.name]!, amount.unit)}</strong>
      </span>
    </p>
  )
}

/** Numbers up the side. A number the goal names is a place on the same scale. */
function Edge({ at, top, unit, goals }: { at: readonly number[]; top: number; unit?: string; goals: readonly number[] }) {
  const clear = at.filter(one => !goals.some(goal => Math.abs(goal - one) < top * 0.07))
  return (
    <div className="sx-edge" data-side="y" aria-hidden="true">
      {clear.map(one => <span key={one} style={{ '--p': one / top } as CSSProperties}>{sayValue(one, unit)}</span>)}
      {goals.map(goal => <span key={`goal ${goal}`} data-goal="" style={{ '--p': goal / top } as CSSProperties}>{sayValue(goal, unit)}</span>)}
    </div>
  )
}

/** Numbers under a line. The one it stands at is always written, and what would touch it gives way. */
function Scale({ places, now, goals = [], keep, name }: { places: readonly { value: number; p: number }[]; now: number; goals?: readonly number[]; keep?: number; name?: ReactNode }) {
  const widest = Math.max(...places.map(({ value }) => sayValue(value).length))
  const zero = Math.max(0, places.findIndex(({ value }) => value === 0))
  const must = places.flatMap(({ value }, i) => (i === now || value === keep || goals.includes(value) ? [i] : []))
  /** The numbers that fit on a line this wide, in even steps from 0. */
  const fits = (wide: number) => {
    const room = (widest * 9.5 + 10) / wide
    const every = [1, 2, 5, 10, 20, 25, 50, 100].find(one => one / (places.length - 1) >= room) ?? places.length
    return (i: number) => must.includes(i) || ((i - zero) % every === 0 && must.every(one => Math.abs(places[one]!.p - places[i]!.p) >= room))
  }
  const [narrow, wide] = [fits(290), fits(740)]
  return (
    <div className="sx-edge" data-side="x" aria-hidden="true">
      {places.map(({ value, p }, i) => (narrow(i) || wide(i)
        ? <span key={value} data-only={narrow(i) && wide(i) ? undefined : wide(i) ? 'wide' : 'narrow'} data-now={i === now || undefined} data-goal={goals.includes(value) || undefined} style={{ '--p': p } as CSSProperties}>{sayValue(value)}</span> : null))}
      {name ? <em>{name}</em> : null}
    </div>
  )
}

function Lines({ scene, input, setting, results, locked, onSet, mark }: Of<'lines'>) {
  const { by, lines } = scene
  const { stops, at, of } = useStops(input, by, setting)
  const { high: top, at: marks } = ruler(0, scene.high * 1.04, 5)
  const tables = lines.map(line => of(line.name).map(value => value / top))
  const goals = toldGoals(scene.goals, input.prompt, mark)
  const [far, setFar] = useState(at)
  if (at > far) setFar(at)
  const hand = useRef<HTMLDivElement>(null)
  const post = useRef<HTMLSpanElement>(null)
  const rise = useRef<HTMLElement>(null)
  const seen = useRef<HTMLSpanElement>(null)
  const inside = useRef<SVGSVGElement>(null)
  const dots = useRef<(HTMLSpanElement | null)[]>([])
  const last = shared(stops)
  useSway(at / last, FOLLOW, part => {
    const heights = tables.map(table => along(table, part))
    move(hand, part, 0)
    move(post, part, 0)
    if (rise.current) rise.current.style.transform = `scaleY(${Math.max(0, ...heights)})`
    if (seen.current) seen.current.style.transform = `translateX(${(part - 1) * 100}%)`
    if (inside.current) inside.current.style.transform = `translateX(${(1 - part) * 100}%)`
    heights.forEach((height, i) => { const dot = dots.current[i]; if (dot) dot.style.transform = `translate(${part * 100}%, ${-height * 100}%)` })
  })
  const paths = tables.map(table => table.map((y, i) => `${i ? 'L' : 'M'}${((i / last) * 100).toFixed(3)} ${((1 - y) * 100).toFixed(3)}`).join(''))
  // Two numbers at almost one height stand clear of each other, and at one height they are one number.
  const now = lines.map(line => results[line.name] as number)
  const order = now.map((_, i) => i).sort((a, b) => now[a]! - now[b]!)
  const spots = now.map(value => value / top)
  order.forEach((i, n) => { spots[i] = Math.max(spots[i]!, 0.055); if (n) spots[i] = Math.max(spots[i]!, spots[order[n - 1]!]! + 0.09) })
  const alone = (i: number) => now.indexOf(now[i]!) === i
  const drawing = <>{paths.map((d, i) => <path key={i} d={d} style={{ stroke: TINTS[i] }} vectorEffect="non-scaling-stroke" />)}</>
  return (
    <div className="sx-scene sx-lesson-wide" data-scene="lines">
      <div className="sx-sums">{lines.map((line, i) => <Sum key={line.name} input={input} results={results} amount={line} tint={TINTS[i]} tints={{ [by.name]: 'var(--sx-accent)' }} />)}</div>
      <div className="sx-lines">
        <Edge at={marks} top={top} unit={lines[0]!.unit} goals={goals} />
        <div className="sx-plane sx-part">
          {marks.slice(1).map(one => <span key={one} className="sx-rule" style={{ '--p': one / top } as CSSProperties} />)}
          {goals.map(one => <span key={`goal ${one}`} className="sx-rule" data-goal="" style={{ '--p': one / top } as CSSProperties} />)}
          {/* How far it has been taken stays, faintly. What nobody has tried yet is not drawn. */}
          <span className="sx-clip" aria-hidden="true"><span className="sx-window" data-been="" style={{ transform: `translateX(${(far / last - 1) * 100}%)` }}><svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ transform: `translateX(${(1 - far / last) * 100}%)` }}>{drawing}</svg></span></span>
          <span className="sx-clip" aria-hidden="true"><span className="sx-window" ref={seen}><svg ref={inside} viewBox="0 0 100 100" preserveAspectRatio="none">{drawing}</svg></span></span>
          <span className="sx-layer" ref={post} aria-hidden="true"><i className="sx-post" ref={rise} /></span>
          <span className="sx-ground" />
          {stops.map((stop, i) => (stops.length <= 41 ? <span key={stop} className="sx-tick" style={{ '--p': i / last } as CSSProperties} /> : null))}
          {lines.map((line, i) => (
            <span key={line.name} className="sx-layer" aria-hidden="true" ref={dot => { dots.current[i] = dot }}>
              <i className="sx-dot" style={{ '--tint': TINTS[i] } as CSSProperties} />
            </span>
          ))}
          {lines.map((line, i) => (
            <span key={line.name} className="sx-layer sx-dot-says" aria-hidden="true" style={{ transform: `translate(${(at / last) * 100}%, ${-spots[i]! * 100}%)` }}>
              <b data-with={alone(i) ? undefined : ''}>{sayValue(now[i]!, line.unit)}</b>
            </span>
          ))}
          <Hold way="x" places={stops.map((_, i) => i / last)} at={at} label={labelOf(by)} says={sayValue(stops[at]!, by.unit)} locked={locked} layer={hand} onMove={stop => onSet(by.name, stops[stop]!)} />
        </div>
        <Scale places={stops.map((stop, i) => ({ value: stop, p: i / last }))} now={at} name={<><Rich text={labelOf(by)} />{by.unit ? ` (${by.unit})` : ''}</>} />
      </div>
    </div>
  )
}


/** So far from a place, along a line: the step is an arrow, and the handle hangs under where it ends. */
function Walk({ scene, input, setting, results, locked, onSet, mark }: Of<'walk'>) {
  const { by, from, way, to } = scene
  const { stops, at, of } = useStops(input, by, setting)
  const step = by.step ?? 1
  const { low, high, at: marks } = ruler(scene.low, scene.high, 40)
  // Each stop has a place of its own on the line, as long as there is room to tell them apart.
  const fine = (high - low) / step <= 40 ? Array.from({ length: Math.round((high - low) / step) + 1 }, (_, i) => Number((low + i * step).toPrecision(12))) : marks
  const place = (value: number) => (value - low) / (high - low)
  const ends = of(to.name).map(place)
  const start = place(from)
  const goals = toldGoals(scene.goals, input.prompt, mark)
  const hand = useRef<HTMLDivElement>(null)
  const end = useRef<HTMLSpanElement>(null)
  const head = useRef<HTMLElement>(null)
  const line = useRef<HTMLElement>(null)
  const middle = useRef<HTMLSpanElement>(null)
  useSway(at / shared(stops), FOLLOW, part => {
    const now = along(ends, part)
    move(hand, now, 0)
    move(end, now, 0)
    move(middle, (now + start) / 2, 0)
    if (line.current) line.current.style.transform = `scaleX(${now - start})`
    // The head turns round where the step does, and is not there while there is no step.
    if (head.current) head.current.style.transform = `scale(${Math.max(-1, Math.min(1, (now - start) * 24))}, 1)`
  })
  const value = results[to.name] as number
  const by_ = setting[by.name] as number
  const gone = way * by_
  const bits = sumOf(input.results[0]!.formula, results)
  const places = fine.map(one => ({ value: one, p: place(one) }))
  return (
    <div className="sx-scene sx-lesson-wide" data-scene="walk">
      <p className="sx-walk-sum" data-result={to.name}>
        <span><Rich text={to.label} /></span>
        {bits ? <>{bits.map((bit, i) => (bit.of ? <b key={i}>{bit.text}</b> : bit.text))} = </> : null}<strong>{sayValue(value, to.unit)}</strong>
      </p>
      <div className="sx-walk">
        <div className="sx-plane sx-part">
          <span className="sx-ground" data-ends="" />
          {places.map(one => <span key={one.value} className="sx-tick" data-zero={one.value === 0 || undefined} style={{ '--p': one.p } as CSSProperties} />)}
          {goals.map(goal => <span key={goal} className="sx-walk-goal" data-met={(mark === 'right' || undefined)} style={{ '--p': place(goal) } as CSSProperties} />)}
          <span className="sx-from" aria-hidden="true" style={{ '--p': start } as CSSProperties} />
          <span className="sx-walk-step" aria-hidden="true" style={{ '--p': start } as CSSProperties}><i ref={line} /></span>
          <span className="sx-layer" ref={end} aria-hidden="true"><i className="sx-leg" /><i className="sx-head" ref={head}><svg viewBox="0 0 16 20"><path d="M15 10L2 2v16Z" /></svg></i><i className="sx-dot" /></span>
          <span className="sx-layer" ref={middle} aria-hidden="true"><b className="sx-gone" data-none={gone === 0 || undefined}>{gone > 0 ? '+' : ''}{sayValue(gone, to.unit)}</b></span>
          <Hold way="x" places={ends} at={at} label={labelOf(by)} says={`${sayValue(by_, by.unit)}, ${labelOf(to)} ${sayValue(value, to.unit)}`} locked={locked} layer={hand} onMove={stop => onSet(by.name, stops[stop]!)} />
        </div>
        <Scale places={places} now={places.findIndex(one => Math.abs(one.value - value) < 1e-9)} goals={goals} keep={from} />
      </div>
    </div>
  )
}
