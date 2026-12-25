// The graph: an open plane the learner changes by taking hold of it. Points, a handle on the curve for each slider,
// and the sliders themselves for the keyboard and exact steps. The numbers and the goal come from the course core
// (kinds/plot.ts); this file turns them into places on the plane and hands into numbers.
import { memo, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { captionAt, curvesAt, movesOf, plotInput, settled, shapesAt, startValues, type PlotInput } from '@syntax-platform/course'
import type { PageContext } from '../../../course/pageTypes'
import { useDrag } from '../core/drag'
import { Rich } from '../core/Rich'
import { Handles, type Grip } from './Handles'
import { handlesFor, isStraight, placeOf, stopsOf, valueAt } from './grips'
import { around, placeLabels, type Blot, type Label } from './labels'
import { Plane } from './Plane'
import { blotsAlong, drawShape } from './shapes'
import { PRESSED, useSprings } from './springs'
import { clamp, format, pathOf, round, ruling, stepsBetween, viewOf, WIDTH } from './view'
import './plot.css'

type Values = Record<string, number>
type PlotContext = Pick<PageContext, 'answer' | 'setAnswer' | 'cue'>

const COLORS = ['blue', 'orange', 'teal'] as const

/** A curve's colour. The other half of a circle, written as "-top(x)" and without a name of its own, is drawn as one with it. */
function colorOf(curves: readonly { name: string; formula: string; label?: string; color?: string }[], i: number): string {
  const curve = curves[i]!
  const half = curve.label ? -1 : curves.findIndex(other => other !== curve && curve.formula.replace(/\s/g, '') === `-${other.name}(x)`)
  return curve.color ?? (half >= 0 ? curves[half]!.color ?? COLORS[half]! : COLORS[i]!)
}
/** How far a held handle leans towards the finger between two stops. */
const LEAN = 0.22
const MOST_LEAN = 6
/** Longer than this, an axis's name is a line of words beside the plane instead of a letter at its arrow. */
const LETTERS = 3

const words = (label?: string) => (label && label.length > LETTERS ? label : null)

/** The page's input, or null when it is not a plot the core accepts. */
function readPlot(raw: unknown): PlotInput | null {
  const parsed = plotInput.safeParse(raw)
  return parsed.success ? parsed.data : null
}

/** The last stretch of a curve that stops between two samples (half a circle), out to where it stops, in the order it is drawn. */
function endOf(drawn: (x: number) => boolean, inside: number, outside: number): number[] {
  let on = inside, off = outside
  for (let i = 0; i < 40; i += 1) {
    const middle = (on + off) / 2
    if (drawn(middle)) on = middle
    else off = middle
  }
  // A curve can stop very steeply, so the samples crowd towards the end.
  const steps = [0.64, 0.36, 0.16, 0.04, 0].map(part => on + (inside - on) * part)
  return outside < inside ? steps.reverse() : steps
}

export function PlotPage({ raw, context }: { raw: unknown; context: PageContext }) {
  const input = useMemo(() => readPlot(raw), [raw])
  if (!input) {
    return (
      <p className="sx-page-note" role="status">
        This plot could not be drawn. Continue to the next page.
      </p>
    )
  }
  return (
    <div className="sx-plot-page">
      <p className="sx-page-prompt"><Rich text={input.prompt} /></p>
      <Plot input={input} context={context} />
    </div>
  )
}

export function Plot({ input, context }: { input: PlotInput; context: PlotContext }) {
  const { answer, setAnswer, cue } = context
  const { evaluation } = answer
  const start = useMemo(() => startValues(input), [input])
  const view = useMemo(() => viewOf(input.x, input.y), [input])
  const { sx, sy } = view
  // After a miss the next move is the next try, like every other question.
  const locked = evaluation === 'correct' || evaluation === 'revealed'
  const values = (answer.value as Values | undefined) ?? start
  const latest = useRef(values)
  latest.current = values
  const svgRef = useRef<SVGSVGElement>(null)
  const id = useId()
  const [held, setHeld] = useState<string | null>(null)
  const [focused, setFocused] = useState<string | null>(null)
  const lean = useRef({ x: 0, y: 0 })
  /** The slider being used, by its own track or by its handle: what it changes is measured on the plane. */
  const [using, setUsing] = useState<string | null>(null)
  /** The one of several lines under the mouse, which the others step back for. */
  const [near, setNear] = useState<string | null>(null)
  const kept = useRef(new Map<string, number>())
  const drag = useDrag()

  const handles = useMemo(() => handlesFor(input, start, ruling(view.x, view.scale[0]).lines), [input, start, view])
  const gripped = [...input.points.filter(point => point.drag !== 'none').map(point => point.name), ...handles.map(handle => `on ${handle.slider}`)]
  const free = input.points.filter(point => { const moves = movesOf(point); return moves.x && moves.y })
  const [drawn, nudge] = useSprings(
    { ...values, ...Object.fromEntries(gripped.flatMap(name => [[`${PRESSED}${name}`, held === name ? 1 : 0], [`${name} dx`, held === name ? lean.current.x : 0], [`${name} dy`, held === name ? lean.current.y : 0]])) },
    at => free.some((a, i) => free.slice(i + 1).some(b => Math.hypot(sx(at[`${a.name}.x`]!) - sx(at[`${b.name}.x`]!), sy(at[`${a.name}.y`]!) - sy(at[`${b.name}.y`]!)) < 22)),
  )

  const write = (next: Values) => {
    const all = settled(input, next)
    latest.current = all
    setAnswer({ value: all, evaluation: 'unsubmitted' })
  }
  const set = (key: string, value: number) => {
    if (!locked && latest.current[key] !== value) write({ ...latest.current, [key]: value })
  }
  const setNow = useRef(set)
  useLayoutEffect(() => { setNow.current = set })
  const [onSet] = useState(() => (key: string, value: number) => setNow.current(key, value))
  const movePoint = (name: string, x: number, y: number) => {
    const point = input.points.find(item => item.name === name)
    if (!point || locked) return
    const now = latest.current
    const moves = movesOf(point)
    const next = {
      ...now,
      ...(moves.x ? { [`${name}.x`]: clamp(round(x, point.step), input.x.min, input.x.max) } : {}),
      ...(moves.y ? { [`${name}.y`]: clamp(round(y, point.step), input.y.min, input.y.max) } : {}),
    }
    if (next[`${name}.x`] !== now[`${name}.x`] || next[`${name}.y`] !== now[`${name}.y`]) write(next)
  }
  const onPointKey = (name: string, step: number) => (event: KeyboardEvent<SVGGElement>) => {
    const move = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<string, [number, number]>)[event.key]
    if (!move) return
    event.preventDefault()
    movePoint(name, values[`${name}.x`]! + move[0] * step, values[`${name}.y`]! + move[1] * step)
  }

  const curves = curvesAt(input, drawn)
  /** Where each thing to hold stands on the plane for these numbers. */
  const standing = (name: string, at: Values) => {
    const handle = handles.find(item => `on ${item.slider}` === name)
    return handle ? placeOf(input, at, handle) : { x: at[`${name}.x`]!, y: at[`${name}.y`]! }
  }
  const grips: Grip[] = locked ? [] : gripped.map(name => {
    const place = standing(name, drawn)
    const handle = handles.find(item => `on ${item.slider}` === name)
    const point = input.points.find(item => item.name === name)
    const moves = point && movesOf(point)
    const slope = point?.on ? (curves[point.on]!(place.x + 1e-3) - curves[point.on]!(place.x - 1e-3)) / 2e-3 : 0
    return {
      id: name,
      x: sx(place.x) + drawn[`${name} dx`]!,
      y: sy(place.y) + drawn[`${name} dy`]!,
      press: drawn[`${PRESSED}${name}`]!,
      way: handle ? (handle.way === 'up' ? 90 : 0)
        : point!.on ? (Math.atan2(slope * view.scale[1], view.scale[0]) * 180) / Math.PI
          : moves!.x && moves!.y ? 'any' : moves!.x ? 0 : 90,
      ...(point ? {
        label: `Point ${point.label ?? point.name}, at ${format(values[`${name}.x`]!)}, ${format(values[`${name}.y`]!)}. Arrow keys move it.`,
        now: `${format(values[`${name}.x`]!)}, ${format(values[`${name}.y`]!)}`,
        onKey: onPointKey(name, point.step),
      } : {}),
    }
  })

  const toPlane = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const matrix = svgRef.current?.getScreenCTM()
    return matrix ? new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse()) : null
  }
  const take = (event: PointerEvent<SVGElement>) => {
    const touched = toPlane(event.clientX, event.clientY)
    if (!touched) return
    // Where two are close, the nearer one to the finger is taken.
    const grip = [...grips].sort((a, b) => Math.hypot(a.x - touched.x, a.y - touched.y) - Math.hypot(b.x - touched.x, b.y - touched.y))[0]
    if (!grip) return
    const handle = handles.find(item => `on ${item.slider}` === grip.id)
    // It keeps its distance from the finger, so taking hold never moves it.
    const off = { x: grip.x - touched.x, y: grip.y - touched.y }
    drag(event, {
      lift() {
        lean.current = { x: 0, y: 0 }
        setHeld(grip.id)
        setNear(null)
        if (handle) setUsing(handle.slider)
        cue?.('select')
        navigator.vibrate?.(6)
      },
      move(x, y) {
        const finger = toPlane(x, y)
        if (!finger) return
        const px = clamp(finger.x + off.x, view.left, view.right)
        const py = clamp(finger.y + off.y, view.top, view.bottom)
        if (handle) set(handle.slider, valueAt(input, latest.current, handle, { x: view.toX(px), y: view.toY(py) }))
        else movePoint(grip.id, view.toX(px), view.toY(py))
        const place = standing(grip.id, latest.current)
        const turn = grip.way === 'any' ? null : (grip.way * Math.PI) / 180
        let dx = (px - sx(place.x)) * LEAN
        let dy = (py - sy(place.y)) * LEAN
        if (turn !== null) {
          const along = dx * Math.cos(turn) - dy * Math.sin(turn)
          dx = along * Math.cos(turn)
          dy = -along * Math.sin(turn)
        }
        const most = Math.min(1, MOST_LEAN / (Math.hypot(dx, dy) || 1))
        lean.current = { x: dx * most, y: dy * most }
        nudge({ [`${grip.id} dx`]: lean.current.x, [`${grip.id} dy`]: lean.current.y })
      },
      end() {
        setHeld(null)
        setUsing(null)
      },
    })
  }

  const moving = useMemo(() => {
    const learners = [...input.sliders.map(slider => slider.name), ...input.points.filter(point => point.drag !== 'none').map(point => `${point.name}\\.[xy]`)]
    return input.curves.map(({ formula }) => learners.some(name => new RegExp(`(^|[^A-Za-z_])${name}(?![A-Za-z0-9_])`).test(formula)))
  }, [input])
  const samples = input.curves.map(curve => {
    const fn = curves[curve.name] ?? (() => NaN)
    const span = input.y.max - input.y.min
    const runs: [number, number][][] = []
    // A jump bigger than the plane (1/x near 0) lifts the pen instead of drawing a wall.
    const breaks = (y: number) => !Number.isFinite(y) || Math.abs(y) > span * 50
    let last = NaN
    const draw = (x: number, y = fn(x)) => {
      const here = !breaks(y)
      if (here && (!runs.length || !Number.isFinite(last) || Math.abs(y - last) > span * 2)) runs.push([])
      if (here) runs.at(-1)!.push([sx(x), sy(y)])
      last = here ? y : NaN
    }
    const at = (i: number) => input.x.min + ((input.x.max - input.x.min) * i) / 220
    for (let i = 0; i <= 220; i += 1) {
      const x = at(i), y = fn(x), here = !breaks(y)
      if (i > 0 && here !== Number.isFinite(last)) endOf(value => !breaks(fn(value)), here ? x : at(i - 1), here ? at(i - 1) : x).forEach(value => draw(value))
      draw(x, y)
    }
    return runs
  })

  // Rise and run, drawn while a straight line's slope is in the learner's hand.
  const measured = (() => {
    const handle = handles.find(item => item.slider === using && item.way === 'up')
    if (!handle || locked || !isStraight(curvesAt(input, start)[handle.curve]!, input.x.min, input.x.max)) return null
    const slider = input.sliders.find(item => item.name === using)!
    const tilt = (value: number) => { const line = curvesAt(input, { ...start, [slider.name]: value })[handle.curve]!; return line(1) - line(0) }
    if (Math.abs(tilt(slider.min) - tilt(slider.max)) < 1e-9) return null
    const from = handles.find(item => item !== handle && item.curve === handle.curve)?.x ?? handle.home
    const steps = (at: Values) => {
      const line = curvesAt(input, at)[handle.curve]!
      const to = placeOf(input, at, handle).x
      return { shape: 'rise' as const, at: [[from, line(from)], [to, line(to)]] as [number, number][] }
    }
    return { at: steps(drawn), real: steps(values) }
  })()

  const real = shapesAt(input, values)
  const covered = (place: unknown) => typeof place === 'string' && gripped.includes(place) && !locked
  const shapes = [
    ...shapesAt(input, drawn).map((shape, i) => ({
      key: `s${i}`,
      color: shape.color ?? (shape.shape === 'rise' || shape.shape === 'angle' ? 'teal' : 'blue'),
      shape,
      art: drawShape(`s${i}`, view, shape, real[i] ?? shape, covered(input.shapes?.[i]?.of[1])),
    })),
    ...(measured ? [{ key: 'step', color: 'teal', shape: measured.at, art: drawShape('step', view, measured.at, measured.real, false) }] : []),
  ]

  const shown = held ?? focused
  const inHand = shown ? grips.find(grip => grip.id === shown) : undefined
  const inHandPoint = input.points.find(point => point.name === shown)
  const fixed = input.points.filter(point => locked || point.drag === 'none').map(point => ({ point, x: sx(drawn[`${point.name}.x`]!), y: sy(drawn[`${point.name}.y`]!) }))
  const labels: Label[] = [
    ...(inHand ? [{
      id: 'in hand',
      text: inHandPoint
        ? `${inHandPoint.label && inHandPoint.label.length <= 8 ? `${inHandPoint.label} ` : ''}(${format(values[`${shown}.x`]!)}, ${format(values[`${shown}.y`]!)})`
        : `${shown!.slice(3)} = ${format(values[shown!.slice(3)]!)}`,
      size: 14,
      spots: [{ x: inHand.x, y: inHand.y - 36, anchor: 'middle' as const, cost: -12 }, { x: inHand.x + 14, y: inHand.y - 32, anchor: 'start' as const, cost: -9 }, { x: inHand.x - 14, y: inHand.y - 32, anchor: 'end' as const, cost: -8 }, { x: inHand.x, y: inHand.y + 38, anchor: 'middle' as const }, { x: inHand.x + 32, y: inHand.y, anchor: 'start' as const }, { x: inHand.x - 32, y: inHand.y, anchor: 'end' as const }],
    }] : []),
    ...input.points.flatMap((point): Label[] => {
      const grip = grips.find(item => item.id === point.name)
      if (point.name === shown || (point.label === undefined && point.drag === 'none')) return []
      return [{ id: `p ${point.name}`, text: point.label ?? point.name, size: 14, spots: grip ? around(grip.x, grip.y, 29) : around(sx(drawn[`${point.name}.x`]!), sy(drawn[`${point.name}.y`]!), 15) }]
    }),
    ...shapes.flatMap(item => item.art.labels),
    ...input.curves.flatMap((curve, i): Label[] => {
      const run = samples[i]!.flat().filter(([, y]) => y > view.top && y < view.bottom)
      if (!curve.label || run.length < 8) return []
      return [{
        id: `c ${curve.name}`,
        text: curve.label,
        size: 14,
        // Best at the end of its line, set against the plane's own edge, then along it, then a little further off.
        spots: [...[1, -1].flatMap(side => {
          const [[ex, ey], [fx, fy]] = [run.at(-1)!, run.at(-Math.min(run.length, 60))!]
          return Math.abs(ey - fy) < (ex - fx) * 0.5 ? [{ x: Math.min(ex, view.right) - 4, y: (side > 0 ? Math.min(ey, fy) : Math.max(ey, fy)) - 15 * side, anchor: 'end' as const, cost: -2 }] : []
        }), ...[15, 27].flatMap((off, further) => [0.9, 0.1, 0.8, 0.2, 0.7, 0.3, 0.6, 0.4, 0.5].flatMap((part, order) => {
          const at = Math.round(part * (run.length - 5)) + 2
          const [x, y] = run[at]!
          const [ax, ay] = run[at - 2]!
          const [bx, by] = run[at + 2]!
          const far = Math.hypot(bx - ax, by - ay) || 1
          return [1, -1].map(side => {
            const nx = ((by - ay) / far) * side
            const ny = (-(bx - ax) / far) * side
            return { x: x + nx * off, y: y + ny * off, anchor: Math.abs(nx) < 0.4 ? 'middle' as const : nx > 0 ? 'start' as const : 'end' as const, cost: order * 1.5 + further * 5 }
          })
        }))],
      }]
    }),
  ]
  const axisX = clamp(sx(0), view.left, view.right)
  const axisY = clamp(sy(0), view.top, view.bottom)
  const blots: Blot[] = [
    ...samples.flat(2).filter((_, i) => i % 3 === 0).map(([x, y]) => ({ x, y, r: 1 })),
    ...shapes.flatMap(item => item.art.blots),
    ...grips.map(grip => ({ x: grip.x, y: grip.y, r: grip.way === 'any' ? 20 : 23, weight: 8 })),
    ...fixed.map(({ x, y }) => ({ x, y, r: 6, weight: 6 })),
    ...[...blotsAlong([view.left, axisY], [view.right, axisY]), ...blotsAlong([axisX, view.top], [axisX, view.bottom])].map(blot => ({ ...blot, weight: 0.8 })),
  ]
  const spots = placeLabels(labels, blots, { x1: 4, x2: view.right, y1: 6, y2: view.bottom - 4 }, kept.current)
  /** What a label names says its colour, and whether it steps back for the line under the mouse. */
  const lineOf = (label: string) => {
    const curve = input.curves.findIndex(item => label === `c ${item.name}`)
    if (curve >= 0) return { key: `c${curve}`, color: colorOf(input.curves, curve), moves: moving[curve]! }
    const shape = shapes.find(item => label === item.key || label.startsWith(`${item.key} `))
    return shape ? { key: shape.key, color: shape.color, moves: shape.key !== 'step' } : null
  }
  const several = input.curves.length + shapes.length > 1
  const back = (key: string) => (near !== null && near !== key ? '' : undefined)
  const hover = (key: string) => (several ? { onPointerEnter: () => { if (!held) setNear(key) }, onPointerLeave: () => setNear(null) } : {})

  // The places the held thing can stop, shown while it is held.
  const stops = useMemo(() => {
    if (!shown || locked) return []
    const handle = handles.find(item => `on ${item.slider}` === shown)
    const thin = <T,>(all: T[], most: number) => all.filter((_, i) => i % Math.ceil(all.length / most) === 0)
    if (handle) {
      const slider = input.sliders.find(item => item.name === handle.slider)!
      return thin(stopsOf(slider), 48).map(value => placeOf(input, { ...latest.current, [slider.name]: value }, handle)).filter(place => handle.way === 'across' || place.x === handle.x)
    }
    const point = input.points.find(item => item.name === shown)
    if (!point) return []
    const way = movesOf(point)
    const every = (scale: number) => { let step = point.step; while (step * scale < 15) step *= 2; return step }
    const xs = way.x ? stepsBetween(input.x.min, input.x.max, every(view.scale[0])) : [latest.current[`${shown}.x`]!]
    const ride = point.on ? curvesAt(input, latest.current)[point.on] : undefined
    if (ride) return xs.map(x => ({ x, y: ride(x) })).filter(place => place.y >= input.y.min && place.y <= input.y.max)
    const ys = way.y ? stepsBetween(input.y.min, input.y.max, every(view.scale[1])) : [latest.current[`${shown}.y`]!]
    return xs.flatMap(x => ys.map(y => ({ x, y })))
  }, [shown, locked, handles, input, view])
  const target = inHand && standing(shown!, values)

  const mark = evaluation === 'correct' ? 'right' : evaluation === 'revealed' ? 'shown' : evaluation === 'incorrect-retry' ? 'wrong' : undefined
  const says = [
    words(input.x.label) && `Across: ${input.x.label}.`,
    words(input.y.label) && `Up: ${input.y.label}.`,
    ...input.curves.map(curve => `${curve.label ?? curve.formula}.`),
    ...input.points.filter(point => point.drag === 'none' && point.label).map(point => `Point ${point.label}.`),
  ].filter(Boolean).join(' ')

  return (
    <div className="sx-plot" data-testid="page-plot" data-mark={mark} style={{ '--shape': WIDTH / view.height } as CSSProperties}>
      <div className="sx-plot-figure">
        {words(input.y.label) ? <p className="sx-plot-axis" data-axis="y">{input.y.label}</p> : null}
        <svg ref={svgRef} className="sx-plot-canvas" viewBox={`0 0 ${WIDTH} ${view.height}`} role="group" aria-label={`Graph. ${says}`} data-held={held ? '' : undefined}>
          <defs>
            <clipPath id={`${id}clip`}><rect x={view.left} y={view.top} width={view.right - view.left} height={view.bottom - view.top} /></clipPath>
            <radialGradient id={`${id}shade`}>
              <stop offset="0" stopColor="#000" stopOpacity="0.22" />
              <stop offset="0.55" stopColor="#000" stopOpacity="0.1" />
              <stop offset="1" stopColor="#000" stopOpacity="0" />
            </radialGradient>
          </defs>
          <g clipPath={`url(#${id}clip)`}>
            {shapes.map(({ key, color, art }) => art.fill || art.circle ? (
              <g key={key} className="sx-plot-fill" data-color={color} data-soft={art.dotted || art.circle ? '' : undefined} data-moves={key === 'step' ? undefined : ''}>
                {art.circle ? <circle cx={art.circle.x} cy={art.circle.y} r={art.circle.r} /> : <path d={art.fill} />}
              </g>
            ) : null)}
          </g>
          <Plane view={view} grid={input.grid !== false} across={words(input.x.label) ? '' : input.x.label ?? 'x'} up={words(input.y.label) ? '' : input.y.label ?? 'y'} />
          {stops.length ? (
            <g className="sx-plot-stops" aria-hidden="true">
              {stops.map((place, i) => <circle key={i} cx={sx(place.x)} cy={sy(place.y)} r={2} />)}
              {target ? <circle data-target="" cx={sx(target.x)} cy={sy(target.y)} r={3.2} /> : null}
            </g>
          ) : null}
          {/* A steep curve stops at the plane's edge instead of running over the numbers. */}
          <g clipPath={`url(#${id}clip)`}>
            {shapes.map(({ key, color, art, shape }) => (
              <g key={key} className="sx-plot-line" data-color={color} data-back={back(key)} data-dotted={art.dotted || undefined} data-dashed={('dashed' in shape && shape.dashed) || undefined} data-moves={key === 'step' ? undefined : ''} {...hover(key)}>
                {art.circle ? <circle cx={art.circle.x} cy={art.circle.y} r={art.circle.r} /> : <path d={art.line} />}
              </g>
            ))}
            {input.curves.map((curve, i) => {
              const d = samples[i]!.map(pathOf).join('')
              return (
                <g key={curve.name} className="sx-plot-line" data-color={colorOf(input.curves, i)} data-back={back(`c${i}`)} data-moves={moving[i] || undefined} {...hover(`c${i}`)}>
                  {several ? <path className="sx-plot-near" d={d} /> : null}
                  <path className="sx-plot-curve" d={d} />
                </g>
              )
            })}
          </g>
          {fixed.map(({ point, x, y }) => {
            const met = mark && point.drag === 'none' && input.curves.some(curve => Math.abs(sy(curves[curve.name]?.(drawn[`${point.name}.x`]!) ?? NaN) - y) < 3)
            return (
              <g key={point.name} className="sx-plot-point" data-met={met || undefined} data-moves={point.drag !== 'none' || undefined} transform={`translate(${x} ${y})`}>
                {met ? <circle className="sx-plot-ring" r={10} /> : null}
                <circle className="sx-plot-dot" r={5.4} />
              </g>
            )
          })}
          <Handles grips={grips} held={shown} shade={`${id}shade`} onTake={take} onFocus={setFocused} />
          <g className="sx-plot-labels" aria-hidden="true">
            {labels.map(label => {
              const spot = spots[label.id]!
              const line = lineOf(label.id)
              return (
                <text
                  key={`${label.id} ${label.spots.indexOf(spot)}`}
                  x={spot.x}
                  y={spot.y + label.size * 0.35}
                  textAnchor={spot.anchor}
                  fontSize={label.size}
                  data-color={line?.color}
                  data-moves={line?.moves || undefined}
                  data-in-hand={label.id === 'in hand' ? '' : undefined}
                  data-back={line ? back(line.key) : undefined}
                  data-away={held && line?.moves && label.id.startsWith('c ') ? '' : undefined}
                >
                  {label.text}
                </text>
              )
            })}
          </g>
        </svg>
        {words(input.x.label) ? <p className="sx-plot-axis" data-axis="x">{input.x.label}</p> : null}
        {input.caption ? <p className="sx-plot-caption" aria-live="polite">{captionAt(input, values)}</p> : null}
      </div>
      {input.sliders.length > 0 ? (
        <div className="sx-plot-sliders">
          {input.sliders.map(slider => (
            <Slider key={slider.name} slider={slider} value={values[slider.name]!} using={using === slider.name} locked={locked} onSet={onSet} onUse={setUsing} />
          ))}
        </div>
      ) : null}
    </div>
  )
}

/** Drawn again only when its own number changes: React writes an input's name and type anew each time it draws one. */
const Slider = memo(function Slider({ slider, value, using, locked, onSet, onUse }: {
  slider: PlotInput['sliders'][number]
  value: number
  using: boolean
  locked: boolean
  onSet: (name: string, value: number) => void
  onUse: (name: string | null) => void
}) {
  return (
    <label className="sx-plot-slider" data-using={using || undefined}>
      <span className="sx-plot-slider-name">{slider.label}</span>
      <output className="sx-plot-slider-value">{format(value)}</output>
      <input
        type="range"
        min={slider.min}
        max={slider.max}
        step={slider.step}
        value={value}
        disabled={locked}
        style={{ '--at': (value - slider.min) / (slider.max - slider.min) } as CSSProperties}
        onChange={event => onSet(slider.name, round(Number(event.target.value), slider.step))}
        onFocus={() => onUse(slider.name)}
        onPointerDown={() => onUse(slider.name)}
        onBlur={() => onUse(null)}
      />
    </label>
  )
})
