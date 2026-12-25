// The graph: an open plane the learner changes by taking hold of it. Points, a handle on the curve for each slider,
// and the sliders themselves for the keyboard and exact steps. The numbers and the goal come from the course core
// (kinds/plot.ts); this file turns them into places on the plane and hands into numbers.
import { memo, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { GraphShown, captionAt, curvesAt, graphInWords, landingOnGraphInWords, landsOnGraph, movesOf, plotInput, pointsMet, settled, shapesAt, startValues, type GraphAnswer, type PlotInput, type Said } from '@syntax-platform/course'
import type { AnswerLook, PageAnswer, PageContext } from '../../../course/pageTypes'
import { useDrag } from '../core/drag'
import { Question } from '../core/Question'
import { Slider } from '../core/Slider'
import { Handles, type Hand } from './Handles'
import { between, canHold, handlesFor, isStraight, placeOf, stopsOf, valueAt } from './grips'
import { around, placeLabels, type Blot, type Label } from './labels'
import { Landed, type Drop } from './Landed'
import { Picks, type PointPick } from './Picks'
import { beneath, Numbers, Plane } from './Plane'
import { blotsAlong, drawShape } from './shapes'
import { useSprings } from './springs'
import { blotsOf, byHand, nameOf, sampled, useKeyed } from './names'
import { numbersOf, type AxisNumber } from './numbers'
import { clamp, format, pathOf, round, ruling, stepsBetween, viewOf, type Sheet, type View } from './view'
import './plot.css'

type Values = Record<string, number>
type PlotContext = Pick<PageContext, 'answer' | 'setAnswer' | 'cue'> & Partial<Pick<PageContext, 'tried'>>

/** A question that calls a line orange keeps its orange line. */
const COLOR_WORDS = /\b(?:blue|orange|teal|violet|purple|gr[ae]y|green)\b/i
const ONE_BY_ONE = ['one', 'two', 'ink'] as const

/** What each curve and shape is drawn in: one colour for what is asked about, a second for what it is compared with, and
 *  after that ink. A course may have named colours of its own, which then only say what is alike. */
function colorsOf(input: PlotInput) {
  const { curves, shapes = [] } = input
  const own = curves.map((curve, i): string => {
    // The other half of a circle, written as "-top(x)" and without a name of its own, is drawn as one with it.
    const half = curve.label ? -1 : curves.findIndex(other => other !== curve && curve.formula.replace(/\s/g, '') === `-${other.name}(x)`)
    const from = half >= 0 ? half : i
    return curve.color ?? curves[from]!.color ?? ['blue', 'orange', 'teal'][from]!
  })
  const drawn = shapes.map(shape => shape.color ?? (shape.shape === 'rise' || shape.shape === 'angle' ? 'gray' : 'blue'))
  if (COLOR_WORDS.test([input.prompt, input.caption, input.hint, input.why, input.goal?.say].join(' '))) return { curves: own, shapes: drawn }
  const order = [...new Set([...own, ...drawn])].filter(color => color !== 'gray').sort((a, b) => Number(b === 'blue') - Number(a === 'blue'))
  const ink = (color: string) => (color === 'gray' ? 'gray' : ONE_BY_ONE[Math.min(2, order.indexOf(color))]!)
  return { curves: own.map(ink), shapes: drawn.map(ink) }
}
const SLIDERS = /\bslid(?:e|er|ers|ing)\b/i
/** Longer than this, an axis's name is a line of words beside the plane instead of a letter at its arrow. */
const LETTERS = 3

/** "Feb" is a word. "y = sin x" is maths, and is set as maths is. */
const isWords = (text: string) => /[a-z]{3,}/i.test(text.replace(/\b(?:sin|cos|tan|log|sqrt|abs|exp)\b/g, ''))
const words = (label?: string) => (label && label.length > LETTERS ? label : null)

/** The page's input, or null when it is not a plot the core accepts. */
function readPlot(raw: unknown): PlotInput | null {
  const parsed = plotInput.safeParse(raw)
  return parsed.success ? parsed.data : null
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
    <div className="sx-plot-page" data-beside={isBeside(input) ? '' : undefined}>
      <Question text={input.prompt} />
      <Plot input={input} context={context} large />
    </div>
  )
}

/** A graph over a question. What the learner answered is drawn into it once it is checked, and never before. */
export function GraphPicture({ plot: raw, answer, said, look }: { plot: unknown; answer?: GraphAnswer; said: Said; look: AnswerLook }) {
  const plot = useMemo(() => { const read = GraphShown.safeParse(raw); return read.success ? read.data : null }, [raw])
  const [mine, setMine] = useState<PageAnswer>({ evaluation: 'unsubmitted' })
  const [still] = useState(look !== 'asking')
  if (!plot) return <p className="sx-page-note" role="status">This graph could not be drawn.</p>
  const landing = look === 'asking' || !answer ? null : { ...answered(plot, answer, said), look, still }
  return (
    <div className="sx-plot-picture" data-testid="page-graph" data-look={look}>
      <Plot input={plot} context={{ answer: mine, setAnswer: setMine }} landing={landing} fills />
      <span className="sx-page-said" role="status">{landing && answer ? landingOnGraphInWords(plot, answer, said) : ''}</span>
    </div>
  )
}
const answered = (plot: PlotInput, answer: GraphAnswer, said: Said) => ({ lands: landsOnGraph(plot, answer, said), says: typeof said === 'number' || typeof said === 'string' ? said : null })

/** Two amounts of different kinds have no shape to keep, so they take all the room there is. */
const isEven = ({ x, y, shapes }: PlotInput) => (!words(x.label) && !words(y.label)) || !!shapes?.length

/** A plane as tall as it is wide stands beside its question where there is room. */
export const isBeside = (input: PlotInput) => isEven(input) && (input.y.max - input.y.min) / (input.x.max - input.x.min) >= 0.84

/** The room the page gives the drawing, once it is known. */
function useSheet() {
  const ref = useRef<HTMLDivElement>(null)
  const [sheet, setSheet] = useState<Sheet>()
  useLayoutEffect(() => {
    const box = ref.current
    if (!box || typeof ResizeObserver === 'undefined') return
    const read = () => {
      const [width, height] = [box.clientWidth, box.clientHeight]
      const text = parseFloat(getComputedStyle(box).getPropertyValue('--draw-number')) || undefined
      if (width && height) setSheet(old => (old?.width === width && old.height === height && old.text === text ? old : { width, height, text }))
    }
    read()
    const watch = new ResizeObserver(read)
    watch.observe(box)
    return () => watch.disconnect()
  }, [])
  return [ref, sheet] as const
}

/** `large` is a graph that has a lesson page to itself, and `fills` one that has the place of a picture. */
export function Plot({ input, context, large, fills, landing, picks }: {
  input: PlotInput; context: PlotContext; large?: boolean; fills?: boolean
  /** Its points are what is chosen from, in their order. */
  picks?: PointPick[]
  landing?: (ReturnType<typeof answered> & { look: AnswerLook; still: boolean }) | null
}) {
  const { answer, setAnswer, cue } = context
  const { evaluation } = answer
  const start = useMemo(() => startValues(input), [input])
  const [sheetRef, sheet] = useSheet()
  // After a miss the next move is the next try, like every other question.
  const locked = evaluation === 'correct' || evaluation === 'revealed'
  const values = (answer.value as Values | undefined) ?? start
  const latest = useRef(values)
  latest.current = values
  const svgRef = useRef<SVGSVGElement>(null)
  const id = useId()
  const [held, setHeld] = useState<string | null>(null)
  const [focused, setFocused] = useState<string | null>(null)
  /** Where the finger has it, between the places where it can stand. The answer is always one of those places. */
  const free = useRef<Values | null>(null)
  /** The slider being used, by its own track or by its handle: what it changes is measured on the plane. */
  const [using, setUsing] = useState<string | null>(null)
  /** The one of several lines under the mouse, which the others step back for. */
  const [near, setNear] = useState<string | null>(null)
  const kept = useRef(new Map<string, number>())
  const drag = useDrag()

  // A page that speaks of its sliders keeps them, and any other is worked on the curve itself. Never both for one amount.
  const spoken = SLIDERS.test(`${input.prompt} ${input.hint ?? ''} ${input.why ?? ''}`)
  const offered = useMemo(() => (spoken ? [] : handlesFor(input, start, ruling(input.x, 340 / (input.x.max - input.x.min)).lines)), [input, start, spoken])
  const view = useMemo(() => {
    const starts = [...input.points.filter(point => point.drag !== 'none').map(({ name }) => ({ x: start[`${name}.x`]!, y: start[`${name}.y`]! })), ...offered.map(handle => placeOf(input, start, handle))]
    const on = (axis: 'x' | 'y', at: number) => Math.abs(at - clamp(0, input[axis].min, input[axis].max)) < (input[axis].max - input[axis].min) * 0.06
    return viewOf(input.x, input.y, sheet, isEven(input), { x: starts.some(({ y }) => on('y', y)), y: starts.some(({ x }) => on('x', x)) }, large)
  }, [input, sheet, start, offered, large])
  const { sx, sy } = view
  const handles = useMemo(() => offered.filter(handle => canHold(input, start, handle, view.scale)), [input, start, view, offered])
  const keyed = useKeyed(input, view, handles)
  const onPlane = new Set(handles.map(handle => handle.slider))
  // A point that was right at a check stays where it is, and the rest are still in the hand.
  const checked = [...(context.tried ?? []), ...(evaluation === 'incorrect-retry' ? [values] : [])] as Values[]
  const done = new Set(checked.flatMap(one => pointsMet(input, one)))
  const over = evaluation === 'correct' || evaluation === 'revealed'
  const gripsToStart = input.points.filter(point => point.drag !== 'none').length
  const gripped = [...input.points.filter(point => point.drag !== 'none' && !done.has(point.name)).map(point => point.name), ...handles.map(handle => `on ${handle.slider}`)]
  const [drawn, follow] = useSprings(free.current ?? values)
  const colors = useMemo(() => colorsOf(input), [input])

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
    if (!point || locked || done.has(name)) return
    const now = latest.current
    const moves = movesOf(point)
    const next = {
      ...now,
      ...(moves.x ? { [`${name}.x`]: clamp(round(x, point.step), input.x.min, input.x.max) } : {}),
      ...(moves.y ? { [`${name}.y`]: clamp(round(y, point.step), input.y.min, input.y.max) } : {}),
    }
    if (next[`${name}.x`] !== now[`${name}.x`] || next[`${name}.y`] !== now[`${name}.y`]) write(next)
  }
  const onPointKey = (name: string, step: number) => (event: KeyboardEvent<HTMLElement>) => {
    const move = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<string, [number, number]>)[event.key]
    if (!move) return
    event.preventDefault()
    movePoint(name, values[`${name}.x`]! + move[0] * step, values[`${name}.y`]! + move[1] * step)
  }

  const onHandleKey = (name: string) => (event: KeyboardEvent<HTMLElement>) => {
    const slider = input.sliders.find(item => item.name === name)!
    const all = stopsOf(slider)
    const far = Math.max(1, Math.round(all.length / 10))
    const by = ({ ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -far, PageUp: far, Home: -all.length, End: all.length } as Record<string, number>)[event.key]
    if (!by) return
    event.preventDefault()
    set(name, clamp(round(latest.current[name]! + by * slider.step, slider.step), slider.min, all.at(-1)!))
  }

  const curves = curvesAt(input, drawn)
  /** Where each thing to hold stands on the plane for these numbers. */
  const standing = (name: string, at: Values) => {
    const handle = handles.find(item => `on ${item.slider}` === name)
    return handle ? placeOf(input, at, handle) : { x: at[`${name}.x`]!, y: at[`${name}.y`]! }
  }
  const grips: Hand[] = locked ? [] : gripped.map(name => {
    const place = standing(name, drawn)
    const handle = handles.find(item => `on ${item.slider}` === name)
    const point = input.points.find(item => item.name === name)
    const moves = point && movesOf(point)
    return {
      id: name,
      x: sx(place.x),
      y: sy(place.y),
      way: handle ? (handle.way === 'up' ? 'y' : 'x') : point!.on ? 'x' : moves!.x && moves!.y ? 'both' : moves!.x ? 'x' : 'y',
      ...(point ? {
        label: `Point ${point.label ?? point.name}, at ${format(values[`${name}.x`]!)}, ${format(values[`${name}.y`]!)}. Arrow keys move it.`,
        now: `${format(values[`${name}.x`]!)}, ${format(values[`${name}.y`]!)}`,
        onKey: onPointKey(name, point.step),
      } : handle ? {
        label: input.sliders.find(slider => slider.name === handle.slider)!.label,
        now: format(values[handle.slider]!),
        onKey: onHandleKey(handle.slider),
      } : {}),
    }
  })

  const toPlane = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const matrix = svgRef.current?.getScreenCTM()
    return matrix ? new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse()) : null
  }
  const take = (event: PointerEvent<HTMLElement>) => {
    const touched = toPlane(event.clientX, event.clientY)
    if (!touched) return
    // Where two are close, the nearer one to the finger is taken.
    const grip = [...grips].sort((a, b) => Math.hypot(a.x - touched.x, a.y - touched.y) - Math.hypot(b.x - touched.x, b.y - touched.y))[0]
    if (!grip) return
    const handle = handles.find(item => `on ${item.slider}` === grip.id)
    const point = input.points.find(item => item.name === grip.id)
    // It keeps its distance from the finger, so taking hold never moves it.
    const off = { x: grip.x - touched.x, y: grip.y - touched.y }
    drag(event, {
      lift() {
        setHeld(grip.id)
        setNear(null)
        if (handle) setUsing(handle.slider)
        cue?.('select')
        navigator.vibrate?.(6)
      },
      move(x, y) {
        const finger = toPlane(x, y)
        if (!finger) return
        const px = clamp(finger.x + off.x, sx(input.x.min), sx(input.x.max))
        const py = clamp(finger.y + off.y, sy(input.y.max), sy(input.y.min))
        const at = { x: view.toX(px), y: view.toY(py) }
        const moves = point && movesOf(point)
        free.current = settled(input, {
          ...latest.current,
          ...(handle ? { [handle.slider]: between(input, latest.current, handle, at) } : {}),
          ...(moves?.x ? { [`${grip.id}.x`]: at.x } : {}),
          ...(moves?.y ? { [`${grip.id}.y`]: at.y } : {}),
        })
        follow(free.current)
        if (handle) set(handle.slider, valueAt(input, latest.current, handle, at))
        else movePoint(grip.id, at.x, at.y)
      },
      end() {
        free.current = null
        setHeld(null)
        setUsing(null)
      },
    })
  }

  const moving = useMemo(() => {
    const learners = [...input.sliders.map(slider => slider.name), ...input.points.filter(point => point.drag !== 'none').map(point => `${point.name}\\.[xy]`)]
    return input.curves.map(({ formula }) => learners.some(name => new RegExp(`(^|[^A-Za-z_])${name}(?![A-Za-z0-9_])`).test(formula)))
  }, [input])
  const samples = input.curves.map(curve => (curve.after && !over ? [] : sampled(curves[curve.name] ?? (() => NaN), view)))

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
      color: colors.shapes[i] ?? 'one',
      shape,
      art: drawShape(`s${i}`, view, shape, real[i] ?? shape, covered(input.shapes?.[i]?.of[1])),
    })),
    ...(measured ? [{ key: 'step', color: 'ink', shape: measured.at, art: drawShape('step', view, measured.at, measured.real, false) }] : []),
  ]

  const shown = held ?? focused
  const inHand = shown ? grips.find(grip => grip.id === shown) : undefined
  const inHandPoint = input.points.find(point => point.name === shown)
  const fixed = picks ? [] : [
    ...input.points.filter(point => locked || point.drag === 'none' || done.has(point.name)).map(({ name, drag: goes }) => ({ name, given: goes === 'none', done: done.has(name), x: drawn[`${name}.x`]!, y: drawn[`${name}.y`]! })),
    // Judged, a handle lets go and leaves its point behind.
    ...(locked ? handles.map(handle => ({ name: `on ${handle.slider}`, given: false, done: false, ...standing(`on ${handle.slider}`, drawn) })) : []),
  ].map(point => ({ ...point, at: point.x, x: sx(point.x), y: sy(point.y) }))
  /** Where lines meet at the learner's point, thin lines show how far across and how far up that is. */
  const meeting = useMemo(() => {
    const point = input.points.find(({ drag }) => drag !== 'none')
    if (!over || !point || input.points.filter(({ drag }) => drag !== 'none').length > 1) return null
    const moves = movesOf(point)
    const [x, y] = [values[`${point.name}.x`]!, values[`${point.name}.y`]!]
    const now = curvesAt(input, values)
    const through = input.curves.filter(curve => Math.abs((now[curve.name]?.(x) ?? NaN) - y) < 1e-6)
    if (!moves.x || !moves.y || through.length < 2) return null
    const [px, py] = [sx(x), sy(y)]
    return [[[px, py], [px, clamp(sy(0), view.top, view.bottom)]], [[px, py], [clamp(sx(0), view.left, view.right), py]]] as [number, number][][]
  }, [input, values, over, view, sx, sy])
  /** A checked point carries its own small tick or cross, above it, or under it at the top of the plane. */
  const badges = evaluation === 'unsubmitted' ? [] : [
    ...(picks ?? []).flatMap(({ look }, i) => (look && look !== 'chosen' ? [{ name: `P${i}`, x: sx(input.points[i]!.x), y: sy(input.points[i]!.y), far: 26, look }] : [])),
    ...grips.map(({ id: name, x, y }) => ({ name, x, y, far: 33, look: 'wrong' as const })),
    ...fixed.filter(point => !point.given).map(({ name, x, y }) => ({ name, x, y, far: 22, look: evaluation === 'revealed' ? 'shown' as const : 'right' as const })),
  ].map(({ far, y, ...badge }) => ({ ...badge, y: y - far < 12 ? y + far : y - far }))
  const size = view.text
  const drop = ((): (Drop & { tag: Label[] }) | null => {
    if (!landing?.lands) return null
    const { look, lands, says } = landing
    if ('curve' in lands) return { look, line: sampled(lands.curve, view).map(pathOf).join(''), tag: [] }
    const [x, y] = lands.point
    const place = { x: clamp(sx(x), view.left, view.right), y: clamp(sy(y), view.top, view.bottom) }
    const off = Math.hypot(sx(x) - place.x, sy(y) - place.y) > 1
    const at = { ...place, ...(off ? { past: (Math.atan2(sy(y) - place.y, sx(x) - place.x) * 180) / Math.PI } : {}) }
    const under = input.curves.map(curve => sy(curves[curve.name]?.(x) ?? NaN)).filter(py => py >= view.top && py <= view.bottom).sort((a, b) => Math.abs(a - place.y) - Math.abs(b - place.y))[0]
    return {
      look, at, ...(under !== undefined && !off && Math.abs(under - place.y) > 14 ? { miss: under } : {}),
      tag: [{ id: 'landed', text: typeof says === 'number' ? format(says) : `(${format(x)}, ${format(y)})`, size: size * 1.15, spots: around(place.x, place.y, 30) }],
    }
  })()
  const labels: Label[] = [
    ...(drop?.tag ?? []),
    ...(inHand && inHandPoint ? [byHand('in hand', size, `${inHandPoint.label && inHandPoint.label.length <= 8 ? `${inHandPoint.label} ` : ''}(${format(values[`${shown}.x`]!)}, ${format(values[`${shown}.y`]!)})`, inHand)] : []),
    // What a handle changes, and how much it is now, is written where the hand is.
    ...handles.map(handle => {
      const place = standing(`on ${handle.slider}`, drawn)
      return byHand(`h ${handle.slider}`, size, `${input.sliders.find(slider => slider.name === handle.slider)!.label} = ${format(values[handle.slider]!)}`, { x: sx(place.x), y: sy(place.y) })
    }),
    ...input.points.flatMap((point): Label[] => {
      const grip = grips.find(item => item.id === point.name)
      // A letter the page never mentions comes with the first reply, which speaks of the points by it.
      if (point.name === shown || (point.label === undefined && (point.drag === 'none' || !checked.length || gripsToStart < 2))) return []
      return [{ id: `p ${point.name}`, text: point.label ?? point.name, size, spots: grip ? around(grip.x, grip.y, 38) : around(sx(drawn[`${point.name}.x`]!), sy(drawn[`${point.name}.y`]!), 24) }]
    }),
    ...shapes.flatMap(item => item.art.labels),
    ...input.curves.flatMap((curve, i) => (keyed.has(curve.name) ? [] : nameOf(curve, samples[i]!, view))),
  ]
  const acrossName = words(input.x.label) ? '' : input.x.label ?? 'x'
  const upName = words(input.y.label) ? '' : input.y.label ?? 'y'
  // They step aside for a line that has come to rest, and stay where they are while one is moved over them.
  const rested = useRef<AxisNumber[] | null>(null)
  const numbers = useMemo(() => {
    if (held && rested.current) return rested.current
    const now = curvesAt(input, values)
    const tracks = input.curves.filter(curve => !curve.after || over).flatMap(curve => sampled(now[curve.name] ?? (() => NaN), view))
    const points = input.points.map(({ name }) => ({ x: sx(values[`${name}.x`]!), y: sy(values[`${name}.y`]!) }))
    rested.current = numbersOf(view, [...tracks, ...(meeting ?? [])], points)
    return rested.current
  }, [input, view, values, held, over, meeting, sx, sy])
  const [behind, clear] = useMemo(() => [numbers.filter(one => one.behind), numbers.filter(one => !one.behind)], [numbers])
  const axisX = clamp(sx(0), view.left, view.right)
  const axisY = clamp(sy(0), view.top, view.bottom)
  const blots: Blot[] = [
    ...samples.flatMap(blotsOf),
    ...shapes.flatMap(item => item.art.blots),
    ...grips.map(grip => ({ x: grip.x, y: grip.y, r: 21, weight: 8 })),
    ...fixed.map(({ x, y }) => ({ x, y, r: 7, weight: 6 })),
    ...(picks ? input.points.map(({ x, y }) => ({ x: sx(x), y: sy(y), r: 13, weight: 10 })) : []),
    ...badges.map(({ x, y }) => ({ x, y, r: 11, weight: 12 })),
    ...(drop?.at ? [{ x: drop.at.x, y: drop.at.y, r: 11, weight: 8 }, ...(drop.miss === undefined ? [] : blotsAlong([drop.at.x, drop.at.y], [drop.at.x, drop.miss]))] : []),
    ...numbers.map(({ x, y, anchor }) => ({ x: anchor === 'end' ? x - size * 0.5 : anchor === 'start' ? x + size * 0.5 : x, y: y - size * 0.36, r: size * 0.5, weight: 5 })),
    ...(words(input.y.label) ? [] : [{ x: axisX - 17, y: view.top - 4, r: 8, weight: 40 }]),
    ...(words(input.x.label) ? [] : [{ x: view.right + 9, y: axisY + (beneath(view) ? view.under - 5 : -18), r: 8, weight: 40 }]),
    ...[...blotsAlong([view.left, axisY], [view.right, axisY]), ...blotsAlong([axisX, view.top], [axisX, view.bottom])].map(blot => ({ ...blot, weight: 1.6 })),
  ]
  const spots = placeLabels(labels, blots, { x1: 4, x2: view.width - 4, y1: 6, y2: view.bottom - 4 }, kept.current)
  /** A dot under the place in the hand would read as part of it. */
  const told = spots['in hand']
  const wide = (labels.find(({ id }) => id === 'in hand')?.text.length ?? 0) * size * 0.56
  const inWords = (x: number, y: number) => {
    if (!told) return false
    const from = told.x - (told.anchor === 'start' ? 0 : told.anchor === 'end' ? wide : wide / 2)
    return x > from - 4 && x < from + wide + 4 && Math.abs(y - told.y) < size * 0.8
  }
  /** What a label names says its colour, and whether it steps back for the line under the mouse. */
  const lineOf = (label: string) => {
    const curve = input.curves.findIndex(item => label === `c ${item.name}`)
    if (curve >= 0) return { key: `c${curve}`, color: colors.curves[curve]!, moves: moving[curve]! }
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
  /** What has no place on the plane keeps a slider of its own. */
  const bars = input.sliders.filter(slider => !onPlane.has(slider.name))

  return (
    <div className="sx-plot" data-testid="page-plot" data-mark={mark}>
      <div className={large ? 'sx-plot-figure sx-lesson-view' : 'sx-plot-figure'} data-fills={fills || undefined} style={{ '--below': `${Math.ceil(bars.length / 2) * 84}px` } as CSSProperties}>
        {words(input.y.label) || keyed.size ? (
          <div className="sx-plot-over">
            {words(input.y.label) ? <p className="sx-plot-axis" data-axis="y">{input.y.label}</p> : null}
            {keyed.size ? <p className="sx-plot-key" aria-hidden="true">{input.curves.map((curve, i) => (keyed.has(curve.name) ? <span key={curve.name} data-color={colors.curves[i]!}>{curve.label}</span> : null))}</p> : null}
          </div>
        ) : null}
        <div ref={sheetRef} className="sx-plot-sheet">
        <svg ref={svgRef} className="sx-plot-canvas sx-part" viewBox={`0 0 ${view.width} ${view.height}`} role="group" aria-label={graphInWords(over ? input : { ...input, curves: input.curves.filter(curve => !curve.after) }, values)} data-held={held ? '' : undefined}>
          <defs>
            <clipPath id={`${id}clip`}><rect x={view.left} y={view.top} width={view.right - view.left} height={view.bottom - view.top} /></clipPath>
          </defs>
          <g clipPath={`url(#${id}clip)`}>
            {shapes.map(({ key, color, art }) => art.fill || art.circle ? (
              <g key={key} className="sx-plot-fill" data-color={color} data-soft={art.dotted || art.circle ? '' : undefined} data-moves={key === 'step' ? undefined : ''}>
                {art.circle ? <circle cx={art.circle.x} cy={art.circle.y} r={art.circle.r} /> : <path d={art.fill} />}
              </g>
            ) : null)}
          </g>
          <Plane view={view} grid={input.grid !== false} />
          <Numbers view={view} numbers={behind} />
          {stops.length ? (
            <g className="sx-plot-stops" aria-hidden="true">
              {stops.map((place, i) => inWords(sx(place.x), sy(place.y)) ? null : <circle key={i} cx={sx(place.x)} cy={sy(place.y)} r={2} />)}
              {target ? <circle data-target="" cx={sx(target.x)} cy={sy(target.y)} r={3.2} /> : null}
            </g>
          ) : null}
          {meeting ? <path className="sx-plot-meeting" d={meeting.map(pathOf).join('')} aria-hidden="true" /> : null}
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
                <g key={curve.name} className="sx-plot-line" data-color={colors.curves[i]!} data-back={back(`c${i}`)} data-after={curve.after || undefined} data-moves={moving[i] || curve.after || undefined} {...hover(`c${i}`)}>
                  {several ? <path className="sx-plot-near" d={d} /> : null}
                  <path className="sx-plot-curve" d={d} />
                </g>
              )
            })}
          </g>
          {/* A curve that crosses a number passes behind it. */}
          <Numbers view={view} numbers={clear} across={acrossName} up={upName} />
          {fixed.map(({ name, given, done, at, x, y }) => {
            const met = mark && given && input.curves.some(curve => Math.abs(sy(curves[curve.name]?.(at) ?? NaN) - y) < 3)
            return (
              <g key={name} className="sx-plot-point" data-met={met || undefined} data-done={done || undefined} data-moves={!given || undefined} transform={`translate(${x} ${y})`}>
                {met ? <circle className="sx-plot-ring" r={12} /> : null}
                <circle className="sx-plot-dot" r={6} />
              </g>
            )
          })}
          {badges.map(({ name, x, y, look }) => (
            <g key={name} transform={`translate(${x} ${y})`} aria-hidden="true">
              <g className="sx-plot-badge" data-look={look}>
                <rect x={-9} y={-9} width={18} height={18} rx={5} />
                <path d={look === 'wrong' ? 'M-3.5 -3.5l7 7M3.5 -3.5l-7 7' : 'M-4.2 0.3l2.8 2.9L4.2 -3'} />
              </g>
            </g>
          ))}
          {drop ? <Landed drop={drop} still={landing!.still} clip={`url(#${id}clip)`} key={`${drop.look} ${String(landing!.says)}`} /> : null}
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
                  data-words={isWords(label.text) || undefined}
                  data-color={line?.color}
                  data-moves={line?.moves || undefined}
                  data-hand={label.id === 'in hand' || label.id.startsWith('h ') ? (label.id === 'in hand' || shown === `on ${label.id.slice(2)}` ? 'now' : '') : undefined}
                  data-landed={label.id === 'landed' ? landing!.look : undefined}
                  data-back={line ? back(line.key) : undefined}
                  data-away={held && line?.moves && label.id.startsWith('c ') ? '' : undefined}
                >
                  {label.text}
                </text>
              )
            })}
          </g>
        </svg>
        {picks ? <Picks picks={picks} places={input.points.map(({ x, y }) => ({ x: sx(x), y: sy(y) }))} closed={locked} /> : <Handles hands={grips} held={shown} onTake={take} onFocus={setFocused} />}
        </div>
        {words(input.x.label) ? <p className="sx-plot-axis" data-axis="x">{input.x.label}</p> : null}
        {input.caption ? <p className="sx-plot-caption" aria-live="polite">{captionAt(input, values)}</p> : null}
      </div>
      {bars.length > 0 ? (
        <div className="sx-plot-sliders sx-part">
          {bars.map(slider => (
            <Slide key={slider.name} slider={slider} value={values[slider.name]!} using={using === slider.name} locked={locked} onSet={onSet} onUse={setUsing} />
          ))}
        </div>
      ) : null}
    </div>
  )
}

/** Drawn again only when its own number changes: React writes an input's name and type anew each time it draws one. */
const Slide = memo(function Slide({ slider, value, using, locked, onSet, onUse }: {
  slider: PlotInput['sliders'][number]
  value: number
  using: boolean
  locked: boolean
  onSet: (name: string, value: number) => void
  onUse: (name: string | null) => void
}) {
  return (
    <Slider
      label={slider.label}
      says={format(value)}
      min={slider.min}
      max={slider.max}
      step={slider.step}
      value={value}
      disabled={locked}
      using={using}
      onChange={next => onSet(slider.name, round(next, slider.step))}
      onUse={on => onUse(on ? slider.name : null)}
    />
  )
})
