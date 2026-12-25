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
const POUR: Feel = [420, 30]
const TINTS = ['var(--see-0)', 'var(--see-1)', 'var(--see-2)'] as const

interface Shown { input: ChangeAndSeeInput; setting: Setting; results: Setting; locked: boolean; onSet(name: string, value: number): void }
type Of<K extends Scene['is']> = Shown & { scene: Extract<Scene, { is: K }> }
type Layer = RefObject<HTMLElement | null>

const move = (layer: Layer, x: number, y: number) => { if (layer.current) layer.current.style.transform = `translate(${x * 100}%, ${-y * 100}%)` }
const size = (layer: Layer, x: number, y: number) => { if (layer.current) layer.current.style.transform = `scale(${Math.max(0, x)}, ${Math.max(0, y)})` }
/** Between two stops the drawing is between the two as well. */
function along(table: readonly number[], part: number): number {
  const at = part * (table.length - 1)
  const i = Math.max(0, Math.min(table.length - 2, Math.floor(at)))
  return table[i]! + (table[i + 1]! - table[i]!) * (at - i)
}
const shared = (stops: readonly number[]) => Math.max(1, stops.length - 1)

function useStops(input: ChangeAndSeeInput, control: ChangeAndSeeControl, setting: Setting) {
  const stops = stopsOfControl(control) as number[]
  const all = stops.map(stop => resultsAt(input, { ...setting, [control.name]: stop }))
  return { stops, at: stops.indexOf(setting[control.name] as number), of: (name: string) => all.map(one => one[name] as number) }
}

export function SceneView({ scene, ...rest }: Shown & { scene: Scene }) {
  if (scene.is === 'lines') return <Lines scene={scene} {...rest} />
  if (scene.is === 'rectangle') return <Rectangle scene={scene} {...rest} />
  return <Jug scene={scene} {...rest} />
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

/** Numbers along an edge of the drawing. A number the goal names is a place on the same edge. */
function Edge({ side, at, top, unit, goals = [], name }: { side: 'x' | 'y'; at: readonly number[]; top: number; unit?: string; goals?: readonly number[]; name?: ReactNode }) {
  const clear = at.filter(one => !goals.some(goal => Math.abs(goal - one) < top * 0.07))
  return (
    <div className="sx-edge" data-side={side} aria-hidden="true">
      {clear.map(one => <span key={one} style={{ '--p': one / top } as CSSProperties}>{sayValue(one, unit)}</span>)}
      {goals.map(goal => <span key={`goal ${goal}`} data-goal="" style={{ '--p': goal / top } as CSSProperties}>{sayValue(goal, unit)}</span>)}
      {name ? <em>{name}</em> : null}
    </div>
  )
}

function Lines({ scene, input, setting, results, locked, onSet }: Of<'lines'>) {
  const { by, lines } = scene
  const { stops, at, of } = useStops(input, by, setting)
  const { top, at: marks } = ruler(scene.high, 5)
  const tables = lines.map(line => of(line.name).map(value => value / top))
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
  order.forEach((i, n) => { if (n) spots[i] = Math.max(spots[i]!, spots[order[n - 1]!]! + 0.1) })
  const every = by.step && by.step > 1 ? 1 : Math.ceil(stops.length / 11)
  const drawing = <>{paths.map((d, i) => <path key={i} d={d} style={{ stroke: TINTS[i] }} vectorEffect="non-scaling-stroke" />)}</>
  return (
    <div className="sx-scene sx-part" data-scene="lines">
      <div className="sx-sums">{lines.map((line, i) => <Sum key={line.name} input={input} results={results} amount={line} tint={TINTS[i]} tints={{ [by.name]: 'var(--sx-accent)' }} />)}</div>
      <div className="sx-lines">
        <Edge side="y" at={marks} top={top} unit={lines[0]!.unit} goals={scene.goals} />
        <div className="sx-plane">
          {marks.slice(1).map(one => <span key={one} className="sx-rule" style={{ '--p': one / top } as CSSProperties} />)}
          {scene.goals.map(one => <span key={`goal ${one}`} className="sx-rule" data-goal="" style={{ '--p': one / top } as CSSProperties} />)}
          {/* How far it has been taken stays, faintly. What nobody has tried yet is not drawn. */}
          <span className="sx-clip" aria-hidden="true"><span className="sx-window" data-been="" style={{ transform: `translateX(${(far / last - 1) * 100}%)` }}><svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ transform: `translateX(${(1 - far / last) * 100}%)` }}>{drawing}</svg></span></span>
          <span className="sx-clip" aria-hidden="true"><span className="sx-window" ref={seen}><svg ref={inside} viewBox="0 0 100 100" preserveAspectRatio="none">{drawing}</svg></span></span>
          <span className="sx-layer" ref={post} aria-hidden="true"><i className="sx-post" ref={rise} /></span>
          <span className="sx-ground" />
          {stops.map((stop, i) => (stops.length <= 41 ? <span key={stop} className="sx-notch" style={{ '--p': i / last } as CSSProperties} /> : null))}
          {lines.map((line, i) => (
            <span key={line.name} className="sx-layer" aria-hidden="true" ref={dot => { dots.current[i] = dot }}>
              <i className="sx-dot" style={{ '--tint': TINTS[i] } as CSSProperties} />
            </span>
          ))}
          <Hold way="x" places={stops.map((_, i) => i / last)} at={at} label={labelOf(by)} says={sayValue(stops[at]!, by.unit)} locked={locked} layer={hand} onMove={stop => onSet(by.name, stops[stop]!)} />
        </div>
        <div className="sx-edge" data-side="x" aria-hidden="true">
          {stops.map((stop, i) => (i % every === 0 ? <span key={stop} data-now={i === at || undefined} style={{ '--p': i / last } as CSSProperties}>{sayValue(stop)}</span> : null))}
          <em><Rich text={labelOf(by)} />{by.unit ? ` (${by.unit})` : ''}</em>
        </div>
      </div>
    </div>
  )
}

function Rectangle({ scene, input, setting, results, locked, onSet }: Of<'rectangle'>) {
  const { across, up, area } = scene
  const x = useStops(input, across.by, setting)
  const y = useStops(input, up.by, setting)
  const one = across.by === up.by
  const { top, at: marks } = ruler(scene.reach, 5, 1)
  const wide = x.of(across.name).map(value => value / top)
  const tall = y.of(up.name).map(value => value / top)
  const parts = useRef([0, 0])
  const fill = useRef<HTMLElement>(null)
  const right = useRef<HTMLSpanElement>(null)
  const over = useRef<HTMLSpanElement>(null)
  const rightLine = useRef<HTMLElement>(null)
  const overLine = useRef<HTMLElement>(null)
  const under = useRef<HTMLElement>(null)
  const left = useRef<HTMLElement>(null)
  const pullX = useRef<HTMLDivElement>(null)
  const pullY = useRef<HTMLDivElement>(null)
  const middle = useRef<HTMLSpanElement>(null)
  const draw = () => {
    const [w, h] = [along(wide, parts.current[0]!), along(tall, parts.current[1]!)]
    size(fill, w, h)
    move(right, w, 0)
    move(over, 0, h)
    for (const line of [rightLine, left]) if (line.current) line.current.style.transform = `scaleY(${h})`
    for (const line of [overLine, under]) if (line.current) line.current.style.transform = `scaleX(${w})`
    move(pullX, w, h / 2)
    move(pullY, w / 2, h)
    move(middle, w / 2, h / 2)
  }
  useSway(x.at / shared(x.stops), FOLLOW, part => { parts.current[0] = part; if (one) parts.current[1] = part; draw() })
  useSway(y.at / shared(y.stops), FOLLOW, part => { if (!one) { parts.current[1] = part; draw() } })
  const [w, h] = [results[across.name] as number, results[up.name] as number]
  const units = top <= 30
  return (
    <div className="sx-scene sx-part" data-scene="rectangle" data-tried={one || undefined}>
      <div className="sx-pen">
        <Edge side="y" at={marks} top={top} />
        <div className="sx-plane" style={{ '--units': units ? top : marks.length - 1 } as CSSProperties}>
          <span className="sx-ground" /><span className="sx-wall" />
          <i className="sx-pen-fill" ref={fill} />
          <span className="sx-squares" />
          <span className="sx-layer" aria-hidden="true"><i className="sx-line-x" ref={under} /><i className="sx-line-y" ref={left} /></span>
          <span className="sx-layer" ref={right} aria-hidden="true"><i className="sx-line-y" ref={rightLine} /></span>
          <span className="sx-layer" ref={over} aria-hidden="true"><i className="sx-line-x" ref={overLine} /></span>
          <span className="sx-layer" ref={middle} aria-hidden="true"><b className="sx-pen-area" data-fits={Math.min(w * 0.8, h * 1.6) > top * 0.3 || undefined}>{sayValue(results[area.name]!, area.unit)}</b></span>
          <Hold way="y" places={tall} at={y.at} label={up.label} says={sayValue(h, up.unit)} locked={locked} layer={pullY} second={one} tag={sayValue(w, across.unit)} onMove={stop => onSet(up.by.name, y.stops[stop]!)} />
          <Hold way="x" places={wide} at={x.at} label={across.label} says={sayValue(w, across.unit)} locked={locked} layer={pullX} tag={sayValue(h, up.unit)} onMove={stop => onSet(across.by.name, x.stops[stop]!)} />
        </div>
        <Edge side="x" at={marks} top={top} name={across.unit} />
      </div>
      {one ? <Tried stops={x.stops} at={x.at} values={x.of(area.name)} high={scene.high} goals={scene.goals} area={area} by={across} /> : null}
      <div className="sx-sums"><p className="sx-sum">
        <span className="sx-sum-name"><Rich text={`${across.label} × ${up.label}`} /></span>
        <span className="sx-sum-says"><b>{sayValue(w, across.unit)}</b> × <b>{sayValue(h, up.unit)}</b> = <strong>{sayValue(results[area.name]!, area.unit)}</strong></span>
      </p></div>
    </div>
  )
}

/** Every stop that was tried leaves its result behind, so what the idea is shows by itself. */
function Tried({ stops, at, values, high, goals, area, by }: { stops: readonly number[]; at: number; values: readonly number[]; high: number; goals: readonly number[]; area: Amount; by: Amount }) {
  const { top, at: marks } = ruler(high, 4, 1.1)
  const [tried, setTried] = useState<ReadonlySet<number>>(() => new Set([at]))
  const before = useRef(at)
  if (!tried.has(at)) {
    // A quick pull passes stops that it never rests on.
    const next = new Set(tried)
    for (let i = Math.min(before.current, at); i <= Math.max(before.current, at); i++) next.add(i)
    setTried(next)
  }
  before.current = at
  const reach = Math.max(...stops)
  const across = ruler(reach, 4, 1)
  return (
    <div className="sx-tried" aria-hidden="true">
      <Edge side="y" at={marks} top={top} goals={goals} />
      <div className="sx-plane">
        {marks.slice(1).map(one => <span key={one} className="sx-rule" style={{ '--p': one / top } as CSSProperties} />)}
        <span className="sx-ground" />
        {stops.map((stop, i) => (tried.has(i) ? <i key={stop} className="sx-try" data-now={i === at || undefined} style={{ left: `${(stop / across.top) * 100}%`, bottom: `${(values[i]! / top) * 100}%` }} /> : null))}
      </div>
      <Edge side="x" at={across.at} top={across.top} name={<Rich text={by.label} />} />
      <span className="sx-tried-name"><Rich text={area.label} />{area.unit ? ` (${area.unit})` : ''}</span>
    </div>
  )
}

function Jug({ scene, input, setting, results, locked, onSet }: Of<'jug'>) {
  const { parts, whole, share } = scene
  const { top, at: marks } = ruler(scene.high, 6, 1)
  const levels = useRef<number[]>([])
  const fills = useRef<(HTMLElement | null)[]>([])
  const hands = useRef<(HTMLElement | null)[]>([])
  const scale = useRef<HTMLSpanElement>(null)
  const ticks = useRef<(HTMLElement | null)[]>([])
  const goals = share?.goals ?? []
  const tens = [...new Set([0, 50, 100].filter(one => !goals.some(goal => Math.abs(goal - one) < 25 && one !== 0 && one !== 100)).concat(goals))]
  const draw = () => {
    let level = 0
    parts.forEach((_, i) => {
      level += levels.current[i] ?? 0
      const fill = fills.current[i]
      const hand = hands.current[i]
      if (fill) fill.style.transform = `translateY(${(1 - level) * 100}%)`
      if (hand) hand.style.transform = `translate(0, ${-level * 100}%)`
    })
    if (scale.current) scale.current.style.transform = `scaleY(${level})`
    ticks.current.forEach((tick, i) => { if (tick) tick.style.transform = `translateY(${-level * tens[i]!}%)` })
  }
  // What is measured is the one that stands out.
  const tints = share ? [TINTS[1], TINTS[0], TINTS[2]] : TINTS
  const sizes = parts.map(part => setting[part.name] as number)
  const total = sizes.reduce((sum, one) => sum + one, 0) / top
  return (
    <div className="sx-scene sx-part" data-scene="jug" data-share={share ? '' : undefined}>
      <div className="sx-jug">
        {share ? (
          <div className="sx-share" aria-hidden="true">
            <span className="sx-layer"><i className="sx-share-line" ref={scale as RefObject<HTMLElement>} /></span>
            {tens.map((ten, i) => <span key={ten} className="sx-layer" ref={tick => { ticks.current[i] = tick }}><i className="sx-share-tick" data-goal={goals.includes(ten) || undefined} data-small={(total < 0.2 && ten === 50) || undefined}>{ten}%</i></span>)}
          </div>
        ) : null}
        <div className="sx-plane">
          <span className="sx-glass" aria-hidden="true">
            {parts.map((_, i) => i).reverse().map(i => <i key={parts[i]!.name} ref={fill => { fills.current[i] = fill }} style={{ background: tints[i], zIndex: parts.length - i }} data-top={i > 0 || undefined} />)}
          </span>
          <span className="sx-glass-marks" aria-hidden="true">{marks.slice(1).map(one => <span key={one} style={{ '--p': one / top } as CSSProperties}>{sayValue(one)}</span>)}</span>
          <span className="sx-glass-line" aria-hidden="true" />
          {parts.map((part, i) => <Part key={part.name} part={part} under={sizes.slice(0, i).reduce((sum, one) => sum + one, 0)} top={top} value={sizes[i]!} tint={tints[i]!} locked={locked} onSet={onSet} layer={hand => { hands.current[i] = hand }} onDraw={size => { levels.current[i] = size; draw() }} />)}
        </div>
      </div>
      <div className="sx-sums">
        {[...(share ? [share.result] : []), whole].map(one => <Sum key={one.name} input={input} results={results} amount={one} tints={Object.fromEntries(parts.map((part, i) => [part.name, tints[i]!]))} />)}
      </div>
    </div>
  )
}

function Part({ part, under, top, value, tint, locked, onSet, layer, onDraw }: { part: ChangeAndSeeControl; under: number; top: number; value: number; tint: string; locked: boolean; onSet(name: string, value: number): void; layer(hand: HTMLDivElement | null): void; onDraw(size: number): void }) {
  const stops = stopsOfControl(part) as number[]
  useSway(value / top, POUR, onDraw)
  return (
    <div className="sx-pour" style={{ '--tint': tint } as CSSProperties}>
      <Hold way="y" places={stops.map(stop => (under + stop) / top)} at={stops.indexOf(value)} label={labelOf(part)} says={sayValue(value, part.unit)} locked={locked} tint={tint} layer={layer} tag={<><Rich text={labelOf(part)} /> <b>{sayValue(value, part.unit)}</b></>} onMove={stop => onSet(part.name, stops[stop]!)} />
    </div>
  )
}
