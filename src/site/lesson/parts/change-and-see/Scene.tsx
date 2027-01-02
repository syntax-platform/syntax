// The page as one picture, with its handles on it and its numbers where they belong. The numbers are written again at
// each stop. Between stops a spring moves layers as big as the drawing, by transform alone.
import { useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { labelOf, resultsAt, sayValue, stopsOfControl, type ChangeAndSeeControl, type ChangeAndSeeInput, type Setting } from '@syntax-platform/course'
import type { PageContext } from '../../../course/pageTypes'
import { Rich } from '../core/Rich'
import { useSway, type Feel } from '../core/useSway'
import { useSheet } from '../drawing/hand'
import { Hold } from '../drawing/Hold'
import { Line, type Marked } from '../figures/line/Line'
import { Ruler } from '../figures/Ruler'
import { ruler, type Amount, type Scene } from './scenes'
import { signAfter, sumOf } from './sums'
import './scene.css'

const FOLLOW: Feel = [900, 58]
const TINTS = ['var(--draw-one)', 'var(--draw-two)', 'var(--draw-ink)'] as const

interface Shown { cue?: PageContext['cue']; input: ChangeAndSeeInput; setting: Setting; results: Setting; locked: boolean; onSet(name: string, value: number): void; mark?: string }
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
  goals.filter(goal => mark === 'right' || mark === 'shown' || new RegExp(`(?:^|[^\\d.])${String(Math.abs(goal)).replace('.', '\\.')}(?![\\d]|\\.\\d)`).test(prompt.replace(/,(?=\d{3})/g, '')))
const shared = (stops: readonly number[]) => Math.max(1, stops.length - 1)

/** The handle under a line. It stands at one of `places`, each 0 to 1 along it. */
function HoldAlong({ places, at, onHold, onMove, ...rest }: { places: readonly number[]; at: number; label: string; says: string; locked: boolean; cue: Shown['cue']; onHold(part: number | null): void; onMove(stop: number): void }) {
  const [layer, sheet] = useSheet()
  const wide = sheet?.w ?? 0
  const last = shared(places)
  /** The stops are as far from each other as their numbers are. */
  const read = ({ x }: { x: number }) => ({ stop: last * (x / (wide || 1) - places[0]!) / (places[last]! - places[0]! || 1) })
  return (
    <div className="sx-layer" ref={layer}>
      <Hold {...rest} way="x" at={{ x: places[at]! * wide, y: 0 }} stops={{ stop: { min: 0, max: last, step: 1 } }} values={{ stop: at }} read={read} onDraw={({ stop }) => onHold(stop! / last)} onRelease={() => onHold(null)} onChange={({ stop }) => onMove(stop!)} />
    </div>
  )
}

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
        {bits ? <>{bits.map((bit, i) => (bit.of ? <b key={i} style={{ color: tints[bit.of] }}>{bit.text}</b> : bit.text))} {signAfter(bits, results[amount.name])} </> : null}
        <strong>{sayValue(results[amount.name]!, amount.unit)}</strong>
      </span>
    </p>
  )
}

/** Numbers up the side. A number the goal names is a place on the same scale, and one it would touch gives way.
 *  The first may stand closer than the others, as a scale is read from it. */
function Edge({ at, top, unit, goals, share }: { at: readonly number[]; top: number; unit?: string; goals: readonly number[]; share(pixels: number, least: number): number }) {
  const clear = at.filter(one => !goals.some(goal => Math.abs(goal - one) < top * share(one === at[0] ? 13 : 16, 0.07)))
  return (
    <div className="sx-edge" data-side="y" aria-hidden="true">
      {clear.map(one => <span key={one} style={{ '--p': one / top } as CSSProperties}>{sayValue(one, unit)}</span>)}
      {goals.map(goal => <span key={`goal ${goal}`} data-goal="" style={{ '--p': goal / top } as CSSProperties}>{sayValue(goal, unit)}</span>)}
    </div>
  )
}

/** Every stop has a tick, until there are too many to tell apart. */
const tickOf = (step: number, count: number) => step * ([1, 2, 5, 10, 20].find(part => count % part === 0 && count / part <= 40) ?? 1)

function Lines({ scene, input, setting, results, locked, onSet, mark, cue }: Of<'lines'>) {
  const { by, lines } = scene
  const { stops, at, of } = useStops(input, by, setting)
  const { high: top, at: marks } = ruler(0, scene.high * 1.04, 5)
  const tables = lines.map(line => of(line.name).map(value => value / top))
  const goals = toldGoals(scene.goals, input.prompt, mark)
  const [plane, sheet] = useSheet()
  /** So many pixels as a share of the height, so that numbers stand clear of each other on a low plane too. */
  const share = (pixels: number, least: number) => Math.max(least, sheet ? pixels / sheet.h : 0)
  const [far, setFar] = useState(at)
  if (at > far) setFar(at)
  const values = useRef<HTMLDivElement>(null)
  const post = useRef<HTMLSpanElement>(null)
  const rise = useRef<HTMLElement>(null)
  const seen = useRef<HTMLSpanElement>(null)
  const inside = useRef<SVGSVGElement>(null)
  const dots = useRef<(HTMLSpanElement | null)[]>([])
  const last = shared(stops)
  const follow = useSway(at / last, FOLLOW, part => {
    const heights = tables.map(table => along(table, part))
    move(post, part, 0)
    move(values, part, 0)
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
  order.forEach((i, n) => { spots[i] = Math.max(spots[i]!, share(10, 0.055)); if (n && now[i] !== now[order[n - 1]!]) spots[i] = Math.max(spots[i]!, spots[order[n - 1]!]! + share(20, 0.09)) })
  const alone = (i: number) => now.indexOf(now[i]!) === i
  const drawing = <>{paths.map((d, i) => <path key={i} d={d} style={{ stroke: TINTS[i] }} vectorEffect="non-scaling-stroke" />)}</>
  return (
    <div className="sx-scene" data-scene="lines" data-mark={mark}>
      <div className="sx-sums">{lines.map((line, i) => <Sum key={line.name} input={input} results={results} amount={line} tint={TINTS[i]} tints={{ [by.name]: 'var(--sx-accent)' }} />)}</div>
      <div className="sx-lines">
        <Edge at={marks} top={top} unit={lines[0]!.unit} goals={goals} share={share} />
        <Ruler low={stops[0]!} high={stops.at(-1)!} step={tickOf(by.step ?? 1, last)} now={stops[at]!} under={(
          <div className="sx-under">
            <HoldAlong places={stops.map((_, i) => i / last)} at={at} label={labelOf(by)} says={sayValue(stops[at]!, by.unit)} locked={locked} cue={cue} onHold={follow} onMove={stop => onSet(by.name, stops[stop]!)} />
            <p className="sx-under-name"><Rich text={labelOf(by)} />{by.unit ? ` (${by.unit})` : ''}</p>
          </div>
        )}>
        <div className="sx-plane sx-part" ref={plane}>
          {marks.slice(1).map(one => <span key={one} className="sx-rule" style={{ '--p': one / top } as CSSProperties} />)}
          {goals.map(one => <span key={`goal ${one}`} className="sx-rule" data-goal="" style={{ '--p': one / top } as CSSProperties} />)}
          {/* How far it has been taken stays, faintly. What nobody has tried yet is not drawn. */}
          <span className="sx-clip" aria-hidden="true"><span className="sx-window" data-been="" style={{ transform: `translateX(${(far / last - 1) * 100}%)` }}><svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ transform: `translateX(${(1 - far / last) * 100}%)` }}>{drawing}</svg></span></span>
          <span className="sx-clip" aria-hidden="true"><span className="sx-window" ref={seen}><svg ref={inside} viewBox="0 0 100 100" preserveAspectRatio="none">{drawing}</svg></span></span>
          <span className="sx-layer" ref={post} aria-hidden="true"><i className="sx-post" ref={rise} /></span>
          {lines.map((line, i) => (
            <span key={line.name} className="sx-layer" aria-hidden="true" ref={dot => { dots.current[i] = dot }}>
              <i className="sx-dot" style={{ '--tint': TINTS[i] } as CSSProperties} />
            </span>
          ))}
          <div className="sx-layer" ref={values} aria-hidden="true">
            {lines.map((line, i) => (
              <span key={line.name} className="sx-dot-says" style={{ transform: `translateY(${-spots[i]! * 100}%)` }}>
                <b data-with={alone(i) ? undefined : ''}>{sayValue(now[i]!, line.unit)}</b>
              </span>
            ))}
          </div>
        </div>
        </Ruler>
      </div>
    </div>
  )
}

/** So far from a place, along a line. The step is a solid piece that is pulled longer or shorter, and what is asked for is a gap. */
function Walk({ scene, input, setting, results, locked, onSet, mark, cue }: Of<'walk'>) {
  const { by, from, way, to } = scene
  const { stops, at, of } = useStops(input, by, setting)
  const step = by.step ?? 1
  const { low, high, at: marks } = ruler(scene.low, scene.high, 20)
  const count = Math.round((high - low) / step)
  const place = (value: number) => (value - low) / (high - low)
  const ends = of(to.name).map(place)
  const start = place(from)
  const goals = toldGoals(scene.goals, input.prompt, mark)
  const right = useRef<HTMLElement>(null)
  const left = useRef<HTMLElement>(null)
  const middle = useRef<HTMLSpanElement>(null)
  const follow = useSway(at / shared(stops), FOLLOW, part => {
    const now = along(ends, part)
    move(middle, (now + start) / 2, 0)
    // Two pieces lie ready under the place it starts from, one to each side, and one of them is pulled out.
    if (right.current) right.current.style.transform = `translateX(${(Math.max(0, now - start) / (1 - start || 1) - 1) * 100}%)`
    if (left.current) left.current.style.transform = `translateX(${(1 - Math.max(0, start - now) / (start || 1)) * 100}%)`
  })
  const value = results[to.name] as number
  const change = setting[by.name] as number
  const gone = way * change
  const says = `${gone > 0 ? '+' : ''}${sayValue(gone, to.unit)}`
  const bits = sumOf(input.results[0]!.formula, results)
  return (
    <div className="sx-scene" data-scene="walk" data-mark={mark}>
      <p className="sx-walk-sum" data-result={to.name}>
        <span><Rich text={to.label} /></span>
        {bits ? <>{bits.map((bit, i) => (bit.of ? <b key={i}>{bit.text}</b> : bit.text))} {signAfter(bits, value)} </> : null}<strong>{sayValue(value, to.unit)}</strong>
      </p>
      <Line low={low} high={high} step={count <= 40 ? step : marks[1]! - marks[0]!} marks={[...new Set([from, ...goals])].filter(one => one !== value).map((one): Marked => ({ at: one })).concat({ at: value, look: mark === 'right' ? 'right' : mark === 'wrong' ? 'again' : 'asked', bare: true })} under={(
        <div className="sx-under">
          <HoldAlong places={ends} at={at} label={labelOf(by)} says={`${sayValue(change, by.unit)}, ${labelOf(to)} ${sayValue(value, to.unit)}`} locked={locked} cue={cue} onHold={follow} onMove={stop => onSet(by.name, stops[stop]!)} />
        </div>
      )}>
        <div className="sx-walk-room sx-part">
          {goals.map(goal => <span key={goal} className="sx-walk-gap" style={{ '--p': Math.min(start, place(goal)), '--w': Math.abs(place(goal) - start) } as CSSProperties} />)}
          <span className="sx-walk-way" data-to="left" style={{ '--p': 0, '--w': start } as CSSProperties}><i ref={left} /></span>
          <span className="sx-walk-way" data-to="right" style={{ '--p': start, '--w': 1 - start } as CSSProperties}><i ref={right} /></span>
          <span className="sx-layer" ref={middle}><b className="sx-walk-says" data-out={Math.abs(place(value) - start) * 300 < says.length * 17 + 8 || undefined}>{gone ? says : ''}</b></span>
        </div>
      </Line>
    </div>
  )
}
