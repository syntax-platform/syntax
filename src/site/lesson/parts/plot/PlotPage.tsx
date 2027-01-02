// The graph: an open plane the learner changes by taking hold of it. Points, a handle on the curve for each slider,
// and the sliders themselves for the keyboard and exact steps. The numbers and the goal come from the course core
// (lesson-types/plot.ts); this file turns them into places on the plane and hands into numbers.
import { memo, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { flushSync } from 'react-dom'
import { drawsAnswer, GraphShown, captionAt, curvesAt, equationAt, everyEquation, everyRatio, ratiosAt, graphInWords, landingOnGraphInWords, landsOnGraph, withAnswer, movesOf, plotInput, pointsMet, dragEnds, settled, shapesAt, startValues, type Follows, type GraphAnswer, type PlotInput, type Said } from '@syntax-platform/course'
import type { AnswerLook, PageAnswer, PageContext } from '../../../course/pageTypes'
import { prefersReducedMotion } from '../../../core/theme/reducedMotion'
import { useDrag } from '../core/drag'
import { Question } from '../core/Question'
import { Slider } from '../core/Slider'
import { Handles, type Hand } from './Handles'
import { between, canHold, handlesFor, isStraight, placeOf, stopNear, stopsOf } from './grips'
import { around, firstLine, NEXT, placeLabels, plateOf, widthOf, type Blot, type Label, type Spot } from './labels'
import { Landed, type Drop } from './Landed'
import { Picks, type PointPick } from './Picks'
import { beneath, isAside, Numbers, Plane } from './Plane'
import { Degrees, Maths } from './Maths'
import { Equation } from './Equation'
import { aroundOf, blotsAlong, drawShape } from './shapes'
import { useSprings } from './springs'
import { useTyped, type Growth } from './typed'
import { useSheet } from './useSheet'
import { blotsOf, byHand, handleName, sampled } from './curves'
import { numbersOf, type AxisNumber } from './numbers'
import { leanOf, nearestOn, restAt, slantAt, stepOf, turnedAt } from './ride'
import { clamp, filledAcross, filledOut, format, isSmall, pathOf, round, ruling, smallFoot, stepsBetween, viewOf, type Even, type View } from './view'
import { useLowPhone, usePhone } from '../../../ui/useMedia'
import './plot.css'

type Values = Record<string, number>
type PlotContext = Pick<PageContext, 'answer' | 'setAnswer' | 'cue'> & Partial<Pick<PageContext, 'tried'>>

/** A question that calls a line orange keeps its orange line. */
const COLOR_WORDS = /\b(?:blue|orange|teal|violet|purple|gr[ae]y|green)\b/i
/** Names of sliders up to this many letters stand on the line of their slider. */
const SHORT_NAME = 9
const ONE_BY_ONE = ['one', 'two', 'ink'] as const

/** A figure whose lines say their own lengths, and not a graph that is read off its axes. */
const isFigure = ({ ratios, axes }: PlotInput) => !!ratios?.length || axes === false

/** Each thing has the colour its author gave it, and its value box has the same. */
const hasOwnColors = (input: PlotInput) => isFigure(input) || input.points.some(({ color }) => color)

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
  if (hasOwnColors(input) || COLOR_WORDS.test([input.prompt, input.caption, input.hint, input.why, input.goal?.say].join(' '))) return { curves: own, shapes: drawn }
  const order = [...new Set([...own, ...drawn])].filter(color => color !== 'gray').sort((a, b) => Number(b === 'blue') - Number(a === 'blue'))
  const ink = (color: string) => (color === 'gray' ? 'gray' : ONE_BY_ONE[Math.min(2, order.indexOf(color))]!)
  return { curves: own.map(ink), shapes: drawn.map(ink) }
}
/** Dashes over the ink of an axis cannot be read, so the axis is wiped out under them. */
const onAxis = ({ at }: { at: readonly (readonly [number, number])[] }) => at.every(([x]) => x === 0) || at.every(([, y]) => y === 0)
const SLIDERS = /\bslid(?:e|er|ers|ing)\b/i
/** Round a point, clear of the point itself: above and to the right first. */
const AROUND = [-45, 45, -20, 20, 0, -70, 70, -90, 90, -110, 110, -135, 135, 160, -160, 180].map(turn => [Math.cos((turn * Math.PI) / 180) * 26, Math.sin((turn * Math.PI) / 180) * 26] as const)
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

/** What stands under a graph while it is being typed. */
export interface Writing {
  soFar: Said
  /** False while it is half a formula, such as "2x +". */
  whole: boolean
  fits(): boolean
}
const NO_WRITING: Writing = { soFar: null, whole: true, fits: () => false }
/** The reply comes when the side has landed, and not in the same moment. */
const LANDED = 140

/** A graph over a question. What the learner answered is drawn into it once it is checked, and before that only where the
 *  graph is made to follow what is typed. */
export function GraphPicture({ plot: raw, answer, said, writing = NO_WRITING, look, placed, context, taps }: {
  /** Its points can be pressed, for what is said of them. One for each, in their order. */
  taps?: PointPick[]
  plot: unknown; answer?: GraphAnswer; said: Said; writing?: Writing; look: AnswerLook; placed?: Placed; context?: Pick<PageContext, 'beforeCheck' | 'cue'>
}) {
  const plot = useMemo(() => { const read = GraphShown.safeParse(raw); return read.success ? read.data : null }, [raw])
  const live = !!plot && drawsAnswer(plot)
  const asking = look === 'asking'
  const now = asking ? writing.soFar : said
  /** A side that grows, or goes back, with the answer it stands for. */
  const [run, setRun] = useState<(Growth & { said: Said; judged(yes: boolean): void }) | null>(null)
  const going = run && (run.way === 'back' || run.said === now) ? run : null
  const shown = going ? going.said : now
  const checked = !!going || !asking
  const typed = useMemo(() => plot && withAnswer(plot, shown, checked), [plot, shown, checked])

  const beforeCheck = live ? context?.beforeCheck : undefined
  const cue = context?.cue
  const latest = useRef(writing)
  useLayoutEffect(() => { latest.current = writing })
  useEffect(() => {
    beforeCheck?.(() => {
      const { soFar, fits } = latest.current
      if (!plot || prefersReducedMotion() || !withAnswer(plot, soFar, true).follows.shapes.length) return null
      return new Promise<boolean>(judged => setRun({ way: 'out', said: soFar, fits: fits(), judged, done: () => { cue?.('drop'); setTimeout(judged, LANDED, true) } }))
    })
    return () => beforeCheck?.(null)
  }, [beforeCheck, plot, cue])
  // Another key on the way is another answer, so there is nothing to judge.
  useEffect(() => { if (run?.way === 'out' && asking && run.said !== now) { run.judged(false); setRun(null) } }, [run, now, asking])
  // The lesson waits for the side to land, also when the page goes away under it.
  const onItsWay = useRef(run)
  useLayoutEffect(() => { onItsWay.current = run })
  useEffect(() => () => onItsWay.current?.judged(false), [])
  const was = useRef({ look, said })
  useLayoutEffect(() => {
    const before = was.current
    was.current = { look, said }
    if (before.look === look) return
    // Tried again, the side goes back into its corner.
    setRun(live && look === 'asking' && before.look === 'again' && !prefersReducedMotion()
      ? { way: 'back', said: before.said, fits: false, judged: () => {}, done: () => setRun(null) } : null)
  }, [look, said, live])

  const [mine, setMine] = useState<PageAnswer>({ evaluation: 'unsubmitted' })
  const [still] = useState(look !== 'asking')
  if (!plot || !typed) return <p className="sx-page-note" role="status">This graph could not be drawn.</p>
  const landing = asking || !answer ? null : { ...answered(plot, answer, said), look, still }
  return (
    <div className="sx-plot-picture" data-picture data-testid="page-graph" data-look={look}>
      <Plot input={typed.plot} context={{ answer: mine, setAnswer: setMine }} landing={landing} placed={placed} answered={look === 'right' || look === 'shown'} follows={live ? { ...typed.follows, look, growth: going, pale: asking && !writing.whole } : undefined} fills taps={taps} />
      <span className="sx-page-said" role="status">{landing && answer ? landingOnGraphInWords(plot, answer, said) : ''}</span>
    </div>
  )
}
const answered = (plot: PlotInput, answer: GraphAnswer, said: Said) => ({ lands: landsOnGraph(plot, answer, said), says: typeof said === 'number' || typeof said === 'string' ? said : null })

/** How far an arc may go past the paper: less than what a page keeps free round a graph. */
const ARC = 20
/** Two amounts of different kinds have no shape to keep, so they take all the room there is. */
const isEven = ({ x, y, shapes }: PlotInput): Even => {
  const plain = !words(x.label) && !words(y.label)
  // An angle, or a length that is measured, is read off its look.
  if (plain && shapes?.some(one => one.shape === 'angle' || one.shape === 'circle' || (one.shape === 'segment' && one.measure))) return 'always'
  return plain || !!shapes?.length
}

/** A plane as tall as it is wide stands beside its question where there is room. */
export const isBeside = (input: PlotInput) => !!isEven(input) && (!!input.ratios?.length || !!input.equation || (input.y.max - input.y.min) / (input.x.max - input.x.min) >= 0.84)

/** The points the page speaks of by name, alone ("Drag Q") or in the name of a side or a shape ("PQ"). */
function namesSaid({ points, prompt, caption, hint, wrong }: PlotInput): Set<string> {
  const names = new Set(points.map(({ name }) => name))
  // An "A" that begins a sentence is a word: "A ball falls".
  const said = [prompt, caption, hint, wrong].join('. ').replace(/(^|[.!?:]\s+)A(?= [a-z])/g, '$1').match(/[A-Za-z][A-Za-z0-9]*/g) ?? []
  return new Set(said.flatMap(word => (names.has(word) ? [word] : /^[A-Z]+$/.test(word) && [...word].every(letter => names.has(letter)) ? [...word] : [])))
}

/** What the learner has put into a line of maths, and the colour of its place there. The side of that length takes it. */
export type Placed = readonly { says: string; color: 'orange' | 'blue' }[]

/** What a handle covers: a disc, or a capsule along the way it goes. */
function gripBlots({ x, y, way, turn }: Hand, quiet: boolean): Blot[] {
  if (way === 'both') return [{ x, y, r: quiet ? 17 : 21, weight: quiet ? 20 : 8 }]
  const along = ((turn ?? (way === 'y' ? 90 : 0)) * Math.PI) / 180
  return [-16, 0, 16].map(far => (quiet ? 0.75 : 1) * far).map(far => ({ x: x + far * Math.cos(along), y: y + far * Math.sin(along), r: quiet ? 13 : 18, weight: quiet ? 20 : 8 }))
}

/** `large` is a graph that has a lesson page to itself, and `fills` one that has the place of a picture. */
export function Plot({ input, context, large, fills, taps, small, landing, placed, answered: solved, picks, follows }: {
  input: PlotInput; context: PlotContext; large?: boolean; fills?: boolean; taps?: PointPick[]
  /** One of several to choose from, on a small paper that it fills. */
  small?: boolean
  /** Its points are what is chosen from, in their order. */
  picks?: PointPick[]
  /** What is drawn from what the learner types under it, and how that answer stands. */
  follows?: Follows & { look: AnswerLook; growth: Growth | null; pale: boolean }
  placed?: Placed
  /** The question over it is answered, so its lines may say what they are. */
  answered?: boolean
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
  /** The slider being used, by its own track or by its handle: what it changes is measured on the plane. */
  const [using, setUsing] = useState<string | null>(null)
  /** The one of several lines under the mouse, which the others step back for. */
  const [near, setNear] = useState<string | null>(null)
  /** The place each name has, for as long as the sheet has this size: the sizes a page tries first leave nothing behind. */
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const kept = useMemo(() => new Map<string, number>(), [sheet])
  const drag = useDrag()

  // A page that speaks of its sliders keeps them, and any other is worked on the curve itself. Never both for one amount.
  const spoken = SLIDERS.test(`${input.prompt} ${input.hint ?? ''} ${input.why ?? ''}`)
  const offered = useMemo(() => (spoken ? [] : handlesFor(input, start, ruling(input.x, 340 / (input.x.max - input.x.min)).lines)), [input, start, spoken])
  const low = useLowPhone() && isFigure(input)
  /** A graph with a page to itself is as quiet as one of a problem: few numbers, grey names, and the page's own type. */
  const phone = usePhone()
  const quiet = !!large && !picks && !isFigure(input)
  const sparse = !!taps || quiet
  const counted = quiet && (!phone || !!words(input.x.label) || !!words(input.y.label) || input.points.some(point => { const { x, y } = movesOf(point); return point.drag !== 'none' && x && y }))
  const said = useMemo(() => (quiet ? namesSaid(input) : new Set<string>()), [quiet, input])
  const view = useMemo(() => {
    const starts = [...input.points.filter(point => point.drag !== 'none').map(({ name }) => ({ x: start[`${name}.x`]!, y: start[`${name}.y`]! })), ...offered.map(handle => placeOf(input, start, handle))]
    const on = (axis: 'x' | 'y', at: number) => Math.abs(at - clamp(0, input[axis].min, input[axis].max)) < (input[axis].max - input[axis].min) * 0.06
    const clear = { x: starts.some(({ y }) => on('y', y)), y: starts.some(({ x }) => on('x', x)) }
    const over = (x: PlotInput['x'], y: PlotInput['y'] = input.y): View => ({ ...viewOf(x, y, sheet, isEven(input), clear, large, low ? input.axes === false ? 6 : 28 : small ? smallFoot(y, sheet) : undefined, large && input.axes === false), figure: isFigure(input), low, small, sparse, counted })
    if (large && sheet && isFigure(input)) return input.grid ? filledOut(over(input.x), over) : over(input.x)
    return (large || small) && sheet ? filledAcross(over(input.x), x => over({ ...input.x, ...x })) : over(input.x)
  }, [input, sheet, start, offered, large, low, small, sparse, counted])
  const { sx, sy } = view
  /** A side of a figure that lies on an axis is seen in its whole thickness. */
  const rim = isFigure(input) ? 3 : 0
  const handles = useMemo(() => offered.filter(handle => canHold(input, start, handle, view.scale)), [input, start, view, offered])
  const onPlane = new Set(handles.map(handle => handle.slider))
  // A point that was right at a check stays where it is, and the rest are still in the hand.
  const checked = [...(context.tried ?? []), ...(evaluation === 'incorrect-retry' ? [values] : [])] as Values[]
  const done = new Set(checked.flatMap(one => pointsMet(input, one)))
  const over = evaluation === 'correct' || evaluation === 'revealed'
  const gripsToStart = input.points.filter(point => point.drag !== 'none').length
  const gripped = [...input.points.filter(point => point.drag !== 'none' && !done.has(point.name)).map(point => point.name), ...handles.map(handle => `on ${handle.slider}`)]
  const { drawn, lean, hold, land } = useSprings(values)
  /** Where the handles are: as everything is drawn, and leaning a little towards the finger. */
  const leaned = Object.keys(lean).length ? settled(input, { ...drawn, ...Object.fromEntries(Object.entries(lean).map(([key, by]) => [key, drawn[key]! + by])) }) : drawn
  const worked = !!input.ratios?.length
  const figure = isFigure(input)
  /** A drawing of something, without the paper of a graph. */
  const bare = input.axes === false
  const colors = useMemo(() => {
    const own = colorsOf(input)
    return { ...own, shapes: own.shapes.map((color, i) => placed?.find(({ says }) => input.shapes![i]!.shape === 'segment' && input.shapes![i]!.label === says)?.color ?? (solved ? input.shapes![i]!.then : undefined) ?? color) }
  }, [input, placed, solved])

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
  const within = (value: number, point: PlotInput['points'][number], axis: 'x' | 'y') => restAt(value, point.step, dragEnds(input, point, axis))
  const movePoint = (name: string, x: number, y: number) => {
    const point = input.points.find(item => item.name === name)
    if (!point || locked || done.has(name)) return
    const now = latest.current
    const moves = movesOf(point)
    const next = {
      ...now,
      ...(moves.x ? { [`${name}.x`]: within(x, point, 'x') } : {}),
      ...(moves.y ? { [`${name}.y`]: within(y, point, 'y') } : {}),
    }
    if (next[`${name}.x`] !== now[`${name}.x`] || next[`${name}.y`] !== now[`${name}.y`]) write(next)
  }
  /** What one press or one frame of a drag does, with a click if it came to another place. A fast hand hears a run of
      clicks and never a buzz. */
  const clicked = useRef(0)
  const clicking = (change: () => void) => {
    const before = latest.current
    change()
    const now = performance.now()
    if (latest.current === before || now - clicked.current < 35) return
    clicked.current = now
    cue?.('step')
  }
  const onPointKey = (name: string, step: number) => (event: KeyboardEvent<HTMLElement>) => {
    const move = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<string, [number, number]>)[event.key]
    if (!move) return
    event.preventDefault()
    clicking(() => movePoint(name, values[`${name}.x`]! + move[0] * step, values[`${name}.y`]! + move[1] * step))
  }

  const onHandleKey = (name: string) => (event: KeyboardEvent<HTMLElement>) => {
    const slider = input.sliders.find(item => item.name === name)!
    const all = stopsOf(slider)
    const far = Math.max(1, Math.round(all.length / 10))
    const by = ({ ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -far, PageUp: far, Home: -all.length, End: all.length } as Record<string, number>)[event.key]
    if (!by) return
    event.preventDefault()
    clicking(() => set(name, clamp(round(latest.current[name]! + by * slider.step, slider.step), slider.min, all.at(-1)!)))
  }

  const placedCurves = curvesAt(input, drawn)
  const placedShapes = shapesAt(input, drawn)
  const typed = useTyped({
    curves: Object.fromEntries((follows?.curves ?? []).map(name => [name, placedCurves[name]!])),
    shapes: (follows?.shapes ?? []).flatMap(i => (placedShapes[i] ? [placedShapes[i].at] : [])),
  }, follows && input, follows?.growth)
  const curves = follows ? { ...placedCurves, ...typed.curves } : placedCurves
  const nowShapes = follows ? placedShapes.map((shape, i) => { const at = typed.shapes[follows.shapes.indexOf(i)]; return at ? { ...shape, at: at as [number, number][] } : shape }) : placedShapes
  const ratios = useMemo(() => ratiosAt(input, values), [input, values])
  const equation = useMemo(() => equationAt(input, values), [input, values])
  const everyLine = useMemo(() => (input.equation ? everyEquation(input) : []), [input])
  const everyOne = useMemo(() => (worked ? everyRatio(input) : []), [input, worked])
  /** Where each thing to hold stands on the plane for these numbers. */
  const standing = (name: string, at: Values) => {
    const handle = handles.find(item => `on ${item.slider}` === name)
    return handle ? placeOf(input, at, handle) : { x: at[`${name}.x`]!, y: at[`${name}.y`]! }
  }
  /** The same in pixels, as it is drawn at this moment. */
  const seenAt = (name: string) => { const { x, y } = standing(name, leaned); return { x: sx(x), y: sy(y) } }
  const seenNow = useRef(seenAt)
  useLayoutEffect(() => { seenNow.current = seenAt })
  const grips: Hand[] = locked ? [] : gripped.map(name => {
    const place = standing(name, leaned)
    const handle = handles.find(item => `on ${item.slider}` === name)
    const point = input.points.find(item => item.name === name)
    const moves = point && movesOf(point)
    return {
      id: name,
      x: sx(place.x),
      y: sy(place.y),
      color: point?.color,
      way: handle ? (handle.way === 'up' ? 'y' : 'x') : point!.on ? 'x' : moves!.x && moves!.y ? 'both' : moves!.x ? 'x' : 'y',
      ...(point?.on ? { turn: slantAt(curvesAt(input, drawn)[point.on]!, place.x, view.scale) } : {}),
      ...(point ? {
        label: `Point ${point.label ?? point.name}, at ${format(values[`${name}.x`]!)}, ${format(values[`${name}.y`]!)}. Arrow keys move it.`,
        now: worked ? ratios.map(({ words }) => words).join(', ') : `${format(values[`${name}.x`]!)}, ${format(values[`${name}.y`]!)}`,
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
    // It keeps its distance from the finger, so taking hold never moves it, also while it still comes to rest.
    let off = { x: 0, y: 0 }
    const turned: Values = { ...latest.current }
    drag(event, {
      lift() {
        const now = seenNow.current(grip.id)
        off = { x: now.x - touched.x, y: now.y - touched.y }
        setHeld(grip.id)
        setNear(null)
        if (handle) setUsing(handle.slider)
        cue?.('lift')
        navigator.vibrate?.(6)
      },
      move(x, y) {
        const finger = toPlane(x, y)
        if (!finger) return
        const at = { x: view.toX(finger.x + off.x), y: view.toY(finger.y + off.y) }
        const now = latest.current
        const next = { ...now }
        if (handle) next[handle.slider] = between(input, now, handle, at, view.scale)
        else if (point?.on) next[`${grip.id}.x`] = nearestOn(curvesAt(input, now)[point.on]!, at, dragEnds(input, point, 'x'), view.scale)
        else if (point) {
          for (const axis of ['x', 'y'] as const) {
            const { min, max } = dragEnds(input, point, axis)
            if (movesOf(point)[axis]) next[`${grip.id}.${axis}`] = clamp(at[axis], min, max)
          }
        }
        const under = settled(input, next)
        const step = handle ? input.sliders.find(slider => slider.name === handle.slider)!.step : point!.step
        const keys = handle ? [handle.slider] : [`${grip.id}.x`, ...(point!.on ? [] : [`${grip.id}.y`])]
        const stepped = (key: string, rest: (value: number) => number) => stepOf(under[key]!, now[key]!, turned[key]!, step, rest)
        // The handle and the picture stay on the step their numbers say, and snap over to the next together (N228).
        flushSync(() => {
          clicking(() => {
            if (handle) set(handle.slider, stepped(handle.slider, value => stopNear(input, handle.slider, value)))
            else movePoint(grip.id, ...(['x', 'y'] as const).map(axis => stepped(`${grip.id}.${axis}`, value => within(value, point!, axis))) as [number, number])
          })
          const rest = latest.current
          for (const key of keys) turned[key] = turnedAt(under[key]!, now[key]!, rest[key]!, turned[key]!, step)
          hold(rest, Object.fromEntries(keys.map(key => [key, leanOf(under[key]!, rest[key]!, step)])))
        })
      },
      end() {
        cue?.('drop')
        land(latest.current)
        setHeld(null)
        setUsing(null)
      },
    }, 'held')
  }

  const moving = useMemo(() => {
    const learners = [...input.sliders.map(slider => slider.name), ...input.points.filter(point => point.drag !== 'none').map(point => `${point.name}\\.[xy]`)]
    return input.curves.map(({ formula }) => learners.some(name => new RegExp(`(^|[^A-Za-z_])${name}(?![A-Za-z0-9_])`).test(formula)))
  }, [input])
  /** The path a corner rides in a figure ends a little after the last place it can go. */
  const ridden = (name: string): View => {
    const rider = figure ? input.points.find(point => point.on === name) : undefined
    return rider ? { ...view, right: Math.min(view.right, sx(dragEnds(input, rider, 'x').max) + 24) } : view
  }
  const samples = input.curves.map(curve => (curve.after && !over ? [] : sampled(curves[curve.name] ?? (() => NaN), ridden(curve.name))))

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
  const arounds = aroundOf(nowShapes, figure && !!input.grid && !bare, low)
  const covered = (place: unknown) => typeof place === 'string' && gripped.includes(place) && !locked
  const shapes = [
    ...nowShapes.map((shape, i) => ({
      key: `s${i}`,
      color: colors.shapes[i] ?? 'one',
      shape,
      art: drawShape(`s${i}`, view, shape, real[i] ?? shape, covered(input.shapes?.[i]?.of[1]), arounds[i], figure ? (low ? 15 : view.width >= 480 ? 20 : 18) : view.text),
    })),
    ...(measured ? [{ key: 'step', color: 'ink', shape: measured.at, art: drawShape('step', view, measured.at, measured.real, false) }] : []),
  ]

  /** What stands still, such as the ground a ball lands on, is no part of an answer and keeps its colour. */
  const fixedShapes = useMemo(() => new Set(['step', ...(input.shapes ?? []).flatMap(({ of }, i) => (of.flat().every(place => typeof place === 'number') ? [`s${i}`] : []))]), [input])
  const shown = held ?? focused
  const inHand = shown ? grips.find(grip => grip.id === shown) : undefined
  const inHandPoint = input.points.find(point => point.name === shown)
  const fixed = picks ? [] : [
    ...input.points.filter(point => locked || point.drag === 'none' || done.has(point.name)).map(({ name, color, drag: goes }) => ({ name, color, given: goes === 'none', done: done.has(name), x: drawn[`${name}.x`]!, y: drawn[`${name}.y`]! })),
    // Judged, a handle lets go and leaves its point behind.
    ...(locked ? handles.map(handle => ({ name: `on ${handle.slider}`, color: undefined, given: false, done: false, ...standing(`on ${handle.slider}`, drawn) })) : []),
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
  const axisX = clamp(sx(0), view.left, view.right)
  const axisY = clamp(sy(0), view.top, view.bottom)
  /** The typed line has been checked, so each point it should go through says whether it does. */
  const through = follows && follows.look !== 'asking' ? follows.curves : []
  const judgedAs = follows && follows.look !== 'asking' ? follows.look : undefined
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
      // The reply to one of several graphs says the numbers, and a name would lie over its curve.
      tag: small ? [] : [{ id: 'landed', text: typeof says === 'number' ? format(says) : `(${format(x)}, ${format(y)})`, size: size * 1.15, spots: around(place.x, place.y, 30) }],
    }
  })()
  /** What a line that never moves says keeps its place, and the rest goes round it. */
  const still = (item: { key: string }) => figure && !input.shapes?.[Number(item.key.slice(1))]?.of.flat().some(place => typeof place === 'string')
  /** The letter of a point on a line stands square to the line, over it, where neither the line nor a figure under it runs. */
  const offLine = (name: string): Spot[] => {
    const line = figure ? input.points.find(point => point.name === name)?.on : undefined
    const run = line && curves[line]
    if (!run) return []
    const x = drawn[`${name}.x`]!
    const turn = Math.atan2((run(x + 0.01) - run(x - 0.01)) * view.scale[1], 0.02 * view.scale[0])
    return [38, 44].map((far, i) => ({ x: sx(x) - Math.sin(turn) * far, y: sy(run(x)) - Math.cos(turn) * far, anchor: 'middle' as const, cost: i * 2 - 40 }))
  }
  /** The name of a handle stands square to the line it goes along, on either side. */
  const offGrip = ({ x, y, turn }: Hand): Spot[] => {
    if (turn === undefined) return []
    const along = (turn * Math.PI) / 180
    return [26, 32].flatMap((far, i) => [-1, 1].map((side, k): Spot => {
      const across = -Math.sin(along) * side
      return { x: x + across * far, y: y + Math.cos(along) * side * far, anchor: Math.abs(across) < 0.4 ? 'middle' : across > 0 ? 'start' : 'end', cost: i * 3 + k - 6 }
    }))
  }
  /** What a point is called on the graph. */
  const calledOf = ({ name, label }: PlotInput['points'][number]) => label ?? (said.has(name) ? name : undefined)
  const inHandName = inHandPoint && calledOf(inHandPoint)
  /** On a quiet graph a name stands close to its point, on the side that is away from the rest of the shape. */
  const outward = (x: number, y: number) => {
    const [mx, my] = [fixed.reduce((sum, one) => sum + one.x, 0) / fixed.length, fixed.reduce((sum, one) => sum + one.y, 0) / fixed.length]
    return [[15, 0], [11, 6], [23, 8]].flatMap(([far, more]) => around(x, y, far!).map(spot => ({ ...spot, cost: (spot.cost ?? 0) + more! }))).map(spot => ({ ...spot, cost: (spot.cost ?? 0) + ((spot.x - x) * (x - mx) + (spot.y - y) * (y - my) < 0 ? 14 : 0) }))
  }
  const edge = { x1: 4, x2: view.width - 4, y1: 6, y2: figure ? view.height - 2 : view.bottom - 4 }
  const wanted: Label[] = [
    ...(drop?.tag ?? []),
    ...shapes.filter(still).flatMap(item => item.art.labels),
    ...(inHand && inHandPoint && (!figure || inHandPoint.label) ? [byHand('in hand', size, worked ? inHandPoint.label ?? inHandPoint.name : `${inHandName && inHandName.length <= 8 ? `${inHandName}${quiet && inHandName.length === 1 ? '' : ' '}` : ''}(${format(values[`${shown}.x`]!)}, ${format(values[`${shown}.y`]!)})`, inHand, offLine(inHandPoint.name))] : []),
    // What a handle changes, and how much it is now, is written where the hand is.
    ...handles.map(handle => {
      const place = standing(`on ${handle.slider}`, drawn)
      return handleName(`h ${handle.slider}`, size, input.sliders.find(slider => slider.name === handle.slider)!, values[handle.slider]!, { x: sx(place.x), y: sy(place.y) }, edge)
    }),
    ...input.points.flatMap((point): Label[] => {
      const grip = grips.find(item => item.id === point.name)
      // A letter the page never mentions comes with the first reply, which speaks of the points by it.
      if (point.name === shown || (calledOf(point) === undefined && (point.drag === 'none' || !checked.length || gripsToStart < 2))) return []
      return [{ id: `p ${point.name}`, text: calledOf(point) ?? point.name, size, ...(sparse ? { of: { x: sx(drawn[`${point.name}.x`]!), y: sy(drawn[`${point.name}.y`]!) } } : {}), spots: [...offLine(point.name), ...(grip ? [...(quiet ? offGrip(grip) : []), ...around(grip.x, grip.y, quiet ? 32 : 38)] : sparse ? outward(sx(drawn[`${point.name}.x`]!), sy(drawn[`${point.name}.y`]!)) : around(sx(drawn[`${point.name}.x`]!), sy(drawn[`${point.name}.y`]!), 24))] }]
    }),
    ...shapes.filter(item => !still(item)).flatMap(item => item.art.labels),
  ]
  const acrossName = bare || small || words(input.x.label) ? '' : input.x.label ?? (figure ? '' : 'x')
  const upName = bare || small || words(input.y.label) ? '' : input.y.label ?? (figure ? '' : 'y')
  // They step aside for a line that has come to rest, and stay where they are while one is moved over them.
  const rested = useRef<AxisNumber[] | null>(null)
  const picking = !!picks
  const numbers = useMemo(() => {
    if (input.axes === false || (figure && !input.grid)) return []
    if (held && rested.current) return rested.current
    const now = curvesAt(input, values)
    const tracks = input.curves.filter(curve => !curve.after || over).flatMap(curve => sampled(now[curve.name] ?? (() => NaN), view))
    const points = input.points.map(({ name, drag }) => ({ x: sx(values[`${name}.x`]!), y: sy(values[`${name}.y`]!), r: drag !== 'none' ? 24 : picking ? 14 : 8 }))
    // The lines and sides are in the way too, and a line goes on past both its places. What the hand swings about is not: it is somewhere else the next moment.
    const straight = shapesAt(input, values).filter(({ shape }, i) => (shape === 'line' || shape === 'segment') && (figure || fixedShapes.has(`s${i}`))).map(({ shape, at: [p, q] }) => {
      const [ax, ay, bx, by] = [sx(p![0]), sy(p![1]), sx(q![0]), sy(q![1])]
      const on = shape === 'line' ? 2000 / (Math.hypot(bx - ax, by - ay) || 1) : 0
      return [-on, 1 + on].map(part => [ax + (bx - ax) * part, ay + (by - ay) * part] as const)
    })
    rested.current = numbersOf(view, [...tracks, ...straight, ...(meeting ?? [])], points)
    return rested.current
  }, [input, figure, view, values, held, over, meeting, picking, sx, sy, fixedShapes])
  const numberBlots = numbers.flatMap(({ text, x, y, anchor }): Blot[] => {
    const wide = quiet ? widthOf(text, size) : Math.max(size, text.length * size * 0.52)
    const from = anchor === 'end' ? x - wide : anchor === 'start' ? x : x - wide / 2
    const parts = Math.ceil(wide / size)
    return Array.from({ length: parts }, (_, i) => ({ x: from + (wide * (i + 0.5)) / parts, y: y - size * 0.36, r: size * 0.5, weight: quiet ? 20 : 5, number: true }))
  })
  const axisBlots = [...blotsAlong([view.left, axisY], [view.right, axisY]), ...blotsAlong([axisX, view.top], [axisX, view.bottom])].map(blot => ({ ...blot, weight: 1.6 }))
  const inTheWay = through.length ? [...samples.flatMap(blotsOf), ...axisBlots, ...numberBlots, ...fixed.map(({ x, y }) => ({ x, y, r: 7 }))] : []
  /** A checked point carries its own small tick or cross where there is most air: off the line, the axes and their numbers. */
  const badges = through.length ? fixed.map(({ name, x, y, at }) => {
    const met = through.some(curve => Math.abs(sy(curves[curve]?.(at) ?? NaN) - y) < 3)
    const best = AROUND.map(([dx, dy]) => ({ x: x + dx, y: y + dy }))
      .filter(place => place.x > view.left + 12 && place.x < view.right - 12 && place.y > view.top + 12 && place.y < view.bottom - 12)
      .map(place => ({ place, air: Math.min(...inTheWay.map(blot => Math.hypot(blot.x - place.x, blot.y - place.y) - blot.r)) }))
      .reduce((one, other) => (other.air > one.air + 0.5 ? other : one), { place: { x: x + 18, y: y - 18 }, air: -Infinity })
    return { name, ...best.place, look: met ? (judgedAs === 'shown' ? 'shown' as const : 'right' as const) : 'wrong' as const }
  }) : evaluation === 'unsubmitted' ? [] : [
    ...(picks ?? []).flatMap(({ look }, i) => (look && look !== 'chosen' ? [{ name: `P${i}`, x: sx(input.points[i]!.x), y: sy(input.points[i]!.y), far: 26, look }] : [])),
    ...grips.map(({ id: name, x, y }) => ({ name, x, y, far: 33, look: 'wrong' as const })),
    ...fixed.filter(point => !point.given).map(({ name, x, y }) => ({ name, x, y, far: 22, look: evaluation === 'revealed' ? 'shown' as const : 'right' as const })),
  ].map(({ far, y, ...badge }) => ({ ...badge, y: y - far < 12 ? y + far : y - far }))
  const blots: Blot[] = [
    ...samples.flatMap(blotsOf),
    ...shapes.flatMap(item => item.art.blots.filter(blot => sparse || !blot.quiet)),
    ...grips.flatMap(grip => gripBlots(grip, quiet)),
    ...fixed.map(({ x, y }) => ({ x, y, r: sparse ? 4 : 7, weight: sparse ? 20 : 6 })),
    ...(picks ? input.points.map(({ x, y }) => ({ x: sx(x), y: sy(y), r: 13, weight: 10 })) : []),
    ...badges.map(({ x, y }) => ({ x, y, r: 11, weight: 12 })),
    ...(drop?.at ? [{ x: drop.at.x, y: drop.at.y, r: 11, weight: 8 }, ...(drop.miss === undefined ? [] : blotsAlong([drop.at.x, drop.at.y], [drop.at.x, drop.miss]))] : []),
    ...numberBlots,
    ...(words(input.y.label) ? [] : [{ x: axisX + (isAside(view, upName) ? 17 : -17), y: view.top - 4, r: 8, weight: 40 }]),
    ...(words(input.x.label) ? [] : [{ x: view.right + 9, y: axisY + (beneath(view) ? view.under - 5 : -18), r: 8, weight: 40 }]),
    ...(bare ? [] : axisBlots),
  ]
  const spots = placeLabels(wanted, blots, edge, kept)
  /** On a quiet graph the steps up and across are only named where both words stand clear. The working says them too. */
  const labels = taps ? wanted.filter(({ id }) => !/ (?:run|rise)$/.test(id) || wanted.every(other => other.id.split(' ')[0] !== id.split(' ')[0] || !spots[other.id]!.crowded)) : wanted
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
    const shape = shapes.find(item => label === item.key || label.startsWith(`${item.key} `))
    return shape ? { key: shape.key, color: shape.color, moves: shape.key !== 'step' } : null
  }
  const colorOf = (label: string) => {
    const point = input.points.find(({ name }) => label === `p ${name}` || (label === 'in hand' && name === shown))
    return point?.color ?? (point && point.drag !== 'none' ? 'one' : undefined)
  }
  const several = input.curves.length + shapes.length > 1
  /** One line needs no name. Several are told apart under the graph. */
  const named = input.curves.length > 1 ? input.curves.flatMap((curve, i) => (curve.label ? [{ curve, i }] : [])) : []
  /** Over live maths everything of one colour is lit together, with its number. */
  const tied = (key: string, color?: string) => ((worked || input.equation) && color ? color : key)
  const back = (key: string, color?: string) => (near !== null && near !== tied(key, color) ? '' : undefined)
  const hover = (key: string, color?: string) => (several ? { onPointerEnter: () => { if (!held) setNear(tied(key, color)) }, onPointerLeave: () => setNear(null) } : {})

  const lineOfShape = ({ key, color, art, shape }: (typeof shapes)[number]) => (
    <g key={key} className="sx-plot-line" data-shape={shape.shape} data-color={color} data-typed={(key.startsWith('s') && follows?.shapes.includes(Number(key.slice(1)))) || undefined} data-back={back(key, color)} data-dotted={art.dotted || undefined} data-dashed={('dashed' in shape && shape.dashed) || undefined} data-plain={(figure && !art.labels.length) || undefined} data-moves={fixedShapes.has(key) ? undefined : ''} {...hover(key, color)}>
      {'dashed' in shape && shape.dashed && onAxis(shape) ? <path className="sx-plot-under" d={art.line} /> : null}
      {art.circle ? <circle cx={art.circle.x} cy={art.circle.y} r={art.circle.r} /> : <path d={art.line} />}
    </g>
  )
  /** In a figure a curve is the path a corner rides, so it passes behind the sides. */
  const lines = input.curves.map((curve, i) => {
    const d = samples[i]!.map(pathOf).join('')
    return (
      <g key={curve.name} className="sx-plot-line" data-color={colors.curves[i]!} data-typed={follows?.curves.includes(curve.name) || undefined} data-back={back(`c${i}`, colors.curves[i])} data-after={curve.after || undefined} data-moves={moving[i] || curve.after || undefined} data-rail={(!figure && !moving[i] && input.points.some(point => point.on === curve.name)) || undefined} {...hover(`c${i}`, colors.curves[i])}>
        {several ? <path className="sx-plot-near" d={d} /> : null}
        <path className="sx-plot-curve" d={d} />
      </g>
    )
  })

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
    // Only where it can be let go.
    const reached = (at: number, axis: 'x' | 'y') => { const { min, max } = dragEnds(input, point, axis); return !way[axis] || (at >= min - 1e-6 && at <= max + 1e-6) }
    if (ride) return xs.map(x => ({ x, y: ride(x) })).filter(place => reached(place.x, 'x') && place.y >= input.y.min && place.y <= input.y.max)
    const ys = way.y ? stepsBetween(input.y.min, input.y.max, every(view.scale[1])) : [latest.current[`${shown}.y`]!]
    return xs.filter(x => reached(x, 'x')).flatMap(x => ys.filter(y => reached(y, 'y')).map(y => ({ x, y })))
  }, [shown, locked, handles, input, view])
  const target = inHand && standing(shown!, values)
  /** Along a line they lie over it, and on the open plane under everything. */
  const onLine = !!inHandPoint?.on
  const dots = stops.length ? (
      <g className="sx-plot-stops" aria-hidden="true">
        {stops.map((place, i) => inWords(sx(place.x), sy(place.y)) ? null : <circle key={i} cx={sx(place.x)} cy={sy(place.y)} r={onLine ? 2.5 : 2} />)}
        {target ? <circle data-target="" cx={sx(target.x)} cy={sy(target.y)} r={3.2} /> : null}
      </g>
  ) : null

  const mark = evaluation === 'correct' ? 'right' : evaluation === 'revealed' ? 'shown' : evaluation === 'incorrect-retry' ? 'wrong' : undefined
  /** What has no place on the plane keeps a slider of its own. */
  const bars = input.sliders.filter(slider => !onPlane.has(slider.name))
  const longest = Math.max(0, ...bars.map(slider => slider.label.length))

  return (
    <div className="sx-plot" data-testid="page-plot" data-quiet={sparse || undefined} style={figure ? { '--shape': (view.y.max - view.y.min) / (view.x.max - view.x.min) } as CSSProperties : undefined} data-mark={mark} data-judged={judgedAs} data-live={follows ? '' : undefined} data-pale={follows?.pale || undefined} data-figure={figure ? (bare ? 'bare' : 'graph') : undefined} data-met={(worked && [...ratios.flatMap(one => [one.over, one.under, one.result])].some(one => one.met)) || undefined}>
      <div className={large ? 'sx-plot-figure sx-lesson-view' : 'sx-plot-figure'} data-fills={fills || undefined} style={{ '--below': `${Math.ceil(bars.length / 2) * 84}px` } as CSSProperties}>
        {words(input.y.label) ? <p className="sx-plot-axis" data-axis="y">{input.y.label}</p> : null}
        <div ref={sheetRef} className="sx-plot-sheet">
        <svg ref={svgRef} className="sx-plot-canvas sx-part" data-picture data-plane={[view.x.min, view.x.max, view.y.min, view.y.max, view.sx(view.x.min), view.sx(view.x.max), view.sy(view.y.max), view.sy(view.y.min)].map(edge => Math.round(edge * 1e4) / 1e4).join(' ')} viewBox={`0 0 ${view.width} ${view.height}`} role="group" aria-label={graphInWords(over ? input : { ...input, curves: input.curves.filter(curve => !curve.after) }, values)} data-held={held ? '' : undefined}>
          <defs>
            <clipPath id={`${id}clip`}><rect x={view.left - rim} y={view.top - rim} width={view.right - view.left + 2 * rim} height={view.bottom - view.top + 2 * rim} /></clipPath>
            <clipPath id={`${id}arcs`}><rect x={view.left - ARC} y={view.top - ARC} width={view.right - view.left + 2 * ARC} height={view.bottom - view.top + 2 * ARC} /></clipPath>
          </defs>
          <g clipPath={`url(#${id}clip)`}>
            {shapes.map(({ key, color, art }) => art.fill || art.circle ? (
              <g key={key} className="sx-plot-fill" data-color={color} data-soft={art.dotted || art.circle ? '' : undefined} data-moves={fixedShapes.has(key) ? undefined : ''}>
                {art.circle ? <circle cx={art.circle.x} cy={art.circle.y} r={art.circle.r} /> : <path d={art.fill} />}
              </g>
            ) : null)}
          </g>
          {bare ? null : <Plane view={view} grid={figure ? !!input.grid : input.grid !== false} />}
          {onLine ? null : dots}
          {meeting ? <path className="sx-plot-meeting" d={meeting.map(pathOf).join('')} aria-hidden="true" /> : null}
          {/* The arc of an angle at the edge is whole. */}
          <g clipPath={`url(#${id}arcs)`}>{figure ? null : shapes.filter(({ shape }) => shape.shape === 'angle').map(lineOfShape)}</g>
          {/* A steep curve stops at the plane's edge instead of running over the numbers. */}
          <g clipPath={`url(#${id}clip)`}>
            {figure ? lines : null}
            {shapes.filter(({ shape }) => figure || shape.shape !== 'angle').map(lineOfShape)}
            {figure ? null : lines}
          </g>
          {shapes.map(({ key, art }) => (art.measure ? <path key={key} className="sx-plot-measure" d={art.measure} aria-hidden="true" /> : null))}
          {onLine ? dots : null}
          {/* A curve that crosses a number passes behind it. */}
          <Numbers view={view} numbers={numbers} across={acrossName} up={upName} />
          {fixed.map(({ name, color, given, done, at, x, y }) => {
            const met = mark && given && input.curves.some(curve => Math.abs(sy(curves[curve.name]?.(at) ?? NaN) - y) < 3)
            return (
              <g key={name} className="sx-plot-point" data-color={color} data-met={met || undefined} data-done={done || undefined} data-moves={!given || undefined} transform={`translate(${x} ${y})`}>
                {met ? <circle className="sx-plot-ring" r={12} /> : null}
                <circle className="sx-plot-dot" r={sparse ? 4.5 : 6} />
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
              // Without room beside the hand it says nothing: a word cut in half is worse than none.
              if (line?.key === 'step' && spot.over) return null
              const { lines } = spot.label
              const key = figure ? (label.id === 'in hand' ? `p ${shown}` : label.id) : `${label.id} ${spot.index}${spot.label === label ? '' : ' more'}`
              const name = (
                <text
                  key={key}
                  x={spot.x}
                  y={spot.y + firstLine(spot.label) + label.size * 0.35}
                  textAnchor={spot.anchor}
                  fontSize={label.size}
                  data-words={isWords(label.text) || undefined}
                  data-letter={/^[a-z]$/i.test(label.text) || undefined}
                  data-color={line?.color ?? colorOf(label.id)}
                  data-typed={(line && follows?.under.includes(Number(line.key.slice(1)))) || undefined}
                  data-moves={line?.moves || undefined}
                  data-point={label.id.startsWith('p ') || label.id === 'in hand' || undefined}
                  data-hand={label.id === 'in hand' || label.id.startsWith('h ') ? (label.id === 'in hand' || shown === `on ${label.id.slice(2)}` ? 'now' : '') : undefined}
                  data-landed={label.id === 'landed' ? landing!.look : undefined}
                  data-back={line ? back(line.key, line.color) : undefined}
                >
                  {lines ? lines.map((text, i) => <tspan key={i} x={spot.x} dy={i ? `${NEXT}em` : undefined}>{text}</tspan>) : figure ? <Degrees text={label.text} size={label.size} /> : label.text}
                </text>
              )
              // Two lines lie on it too, or the edge round the one would cut into the other.
              return spot.label !== label && (lines || spot.over) ? <g key={key} className="sx-plot-plated"><rect {...plateOf(spot)} />{name}</g> : name
            })}
          </g>
        </svg>
        {picks ? <Picks picks={picks} places={input.points.map(({ x, y }) => ({ x: sx(x), y: sy(y) }))} closed={locked} /> : taps?.length === input.points.length ? <Picks quiet picks={taps} places={input.points.map(({ x, y }) => ({ x: sx(x), y: sy(y) }))} closed={false} /> : <Handles hands={grips} held={shown} onTake={take} onFocus={setFocused} />}
        </div>
        <div className="sx-plot-foot">
          {words(input.x.label) ? <p className="sx-plot-axis" data-axis="x">{input.x.label}</p> : null}
          {named.length ? (
            <p className="sx-plot-key" aria-hidden="true">
              {named.map(({ curve, i }) => <span key={curve.name} data-color={colors.curves[i]!} data-moves={moving[i] || curve.after || undefined} data-later={(curve.after && !over) || undefined} data-back={back(`c${i}`)} {...hover(`c${i}`)}>{curve.label}</span>)}
            </p>
          ) : null}
        </div>
        {input.caption ? <p className="sx-plot-caption" aria-live="polite">{captionAt(input, values)}</p> : null}
      </div>
      {equation ? <Equation pieces={equation} every={everyLine} lit={near} onLight={color => { if (!held) setNear(color) }} met={evaluation === 'correct'} /> : null}
      {worked ? <Maths ratios={ratios} every={everyOne} lit={near} onLight={color => { if (!held) setNear(color) }} /> : null}
      {bars.length > 0 ? (
        <div className="sx-plot-sliders sx-part" data-short={longest <= SHORT_NAME ? '' : undefined} style={{ '--name': longest } as CSSProperties}>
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
