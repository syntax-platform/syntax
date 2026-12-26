// Move a shape by saying how. Nothing stirs while the moves are being filled in: on Check the shape does exactly what
// they say, one after the other, and only then is it judged. The moves and the goal come from the course core.
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { filledMoves, goalOf, holesOf, moved, moveTiles, moveInParts, rightSpaces, stopsOfShape, type Corner, type MoveShapeInput, type ShapeMove } from '@syntax-platform/course'
import type { PageContext } from '../../../course/pageTypes'
import { prefersReducedMotion } from '../../../core/theme/reducedMotion'
import { Question } from '../core/Question'
import { Tex } from '../core/Rich'
import { useTiles } from '../core/useTiles'
import { numbersOf, type AxisNumber } from './numbers'
import { Numbers, Plane } from './Plane'
import { carried, DOWN, lies, outlineOf, slabAt, THICK, type Hand } from './slab'
import { useSheet } from './useSheet'
import { viewOf, type View } from './view'
import { filling, useWindow, windowRound } from './window'
import './plot.css'
import './move-shape.css'

/** Something to act out: the moves from `from` on, or all of it back to there. */
interface Run { moves: readonly ShapeMove[]; from: number; back?: boolean; done(): void }

/** After a move the piece settles, and lies still a moment before the next one or the verdict. */
const REST = 380
const BACK = 520
/** A longer way takes longer, though not as much longer as it is. */
const timeOf = (move: ShapeMove) =>
  'slide' in move ? Math.min(1100, 600 + 70 * Math.hypot(...move.slide)) : 'turn' in move ? 660 + 3.4 * move.turn : 940

/** How many moves are done, and where the piece is in the one that is going on. */
interface Doing { now: number; hand: Hand }
function useActing(run: Run | null, all: number): Doing {
  const [at, setAt] = useState<{ run: Run; doing: Doing } | null>(null)
  useEffect(() => {
    if (!run) return
    const { moves, from, back, done } = run
    const times = moves.slice(from).map(timeOf)
    const each = back ? BACK / times.length : 0
    const doingAt = (gone: number): Doing => {
      let left = back ? BACK - gone : gone
      for (const [i, time] of times.entries()) {
        const long = back ? each : time + REST
        if (left < long || i === times.length - 1) return { now: from + i, hand: back ? carried(Math.max(0, left / each)) : carried(Math.min(1, left / time), Math.max(0, left - time)) }
        left -= long
      }
      return { now: moves.length - 1, hand: DOWN }
    }
    const whole = back ? BACK : times.reduce((sum, time) => sum + time + REST, 0)
    let start: number | undefined
    let frame = requestAnimationFrame(function step(now) {
      const gone = now - (start ??= now)
      setAt({ run, doing: doingAt(gone) })
      if (gone >= whole) done()
      else frame = requestAnimationFrame(step)
    })
    // Left half way, it still answers whoever waits for it.
    return () => { cancelAnimationFrame(frame); done() }
  }, [run])
  return run && at?.run === run ? at.doing : !run || run.back ? { now: all - 1, hand: DOWN } : { now: run.from, hand: carried(0) }
}

type Place = readonly [x: number, y: number]
const drawn = (places: readonly Place[], close = true) => places.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join('') + (close ? 'Z' : '')

/** The shape on its way, the places it left, and the way each corner went. What is written on the paper lies between. */
function Acting({ view, shape, moves, run, home, children }: { view: View; shape: readonly Corner[]; moves: readonly ShapeMove[]; run: Run | null; home: boolean; children: ReactNode }) {
  const { now, hand } = useActing(run, moves.length)
  const stops = useMemo(() => stopsOfShape(shape, moves), [shape, moves])
  const place = ([x, y]: Corner): Place => [view.sx(x), view.sy(y)]
  const slab = slabAt(view, now < 0 ? shape : stops[now]!, moves[now] ?? null, hand, home ? 1.5 : THICK)
  const trails = moves.slice(0, now + 1).map((move, i) => {
    const upTo = i === now ? hand.along : 1
    const count = 'turn' in move ? Math.max(2, Math.ceil(upTo * 48)) : 1
    return stops[i]!.map(corner => drawn(Array.from({ length: count + 1 }, (_, k) => place(moved(move, corner, (k / count) * upTo))), false)).join('')
  }).join('')
  const mirror = now >= 0 && 'mirror' in moves[now]! ? moves[now].mirror : null
  return (
    <>
      {mirror ? <path className="sx-move-mirror" style={{ opacity: Math.min(1, Math.sin(hand.along * Math.PI) * 2.4) }} d={mirror[0] === 'x' ? `M${view.sx(mirror[1])} ${view.top}V${view.bottom}` : `M${view.left} ${view.sy(mirror[1])}H${view.right}`} /> : null}
      {stops.slice(0, now + (hand.along > 0 ? 1 : 0)).map((stop, i) => <path key={i} className="sx-move-was" d={drawn(outlineOf(stop.map(place)))} />)}
      <path className="sx-move-trail" d={trails} />
      {children}
      <path className="sx-move-ring" d={slab.front} />
      <path className="sx-move-shadow" d={slab.shadow} style={{ opacity: home ? 0 : 0.45 - slab.high * 0.2 }} />
      <g className="sx-move-piece">
        <path className="sx-move-side" d={slab.back} />
        <path className="sx-move-side" d={slab.sides} />
        <path className="sx-move-face" d={slab.front} />
        <path className="sx-move-dark" d={slab.front} style={{ opacity: slab.turned * 0.3 }} />
      </g>
    </>
  )
}

/** A hollow in the paper, as deep as the piece is thick. */
function Hollow({ view, goal, id }: { view: View; goal: readonly Corner[]; id: string }) {
  const outline = drawn(outlineOf(goal.map(([x, y]) => [view.sx(x), view.sy(y)] as const)))
  return (
    <g className="sx-move-hollow">
      <clipPath id={`${id}hollow`}><path d={outline} /></clipPath>
      <path className="sx-move-wall" d={outline} />
      <g clipPath={`url(#${id}hollow)`}><path className="sx-move-floor" d={outline} transform={`translate(0 ${THICK - 1})`} /></g>
      <path className="sx-move-goal" d={outline} />
    </g>
  )
}

export function MoveShapePage({ input, context }: { input: MoveShapeInput; context: PageContext }) {
  const { answer: { evaluation, value }, beforeCheck } = context
  const id = useId()
  const holes = useMemo(() => holesOf(input), [input])
  const tiles = useMemo(() => moveTiles(input), [input])
  const right = useMemo(() => filledMoves(input, rightSpaces(input))!, [input])
  const spaces = (value as (string | null)[] | undefined) ?? holes.map(() => null)
  const key = spaces.join(' ')
  const filled = useMemo(() => filledMoves(input, spaces), [input, key]) // eslint-disable-line react-hooks/exhaustive-deps
  /** Moves that are given before the first hole have happened already. */
  const from = input.moves.findIndex(move => !move.given)
  const given = useMemo(() => input.moves.slice(0, from), [input, from])
  const [run, setRun] = useState<Run | null>(null)

  useEffect(() => {
    beforeCheck?.(() => (filled && !prefersReducedMotion() ? new Promise<boolean>(done => setRun({ moves: filled, from, done: () => done(true) })) : null))
    return () => beforeCheck?.(null)
  }, [beforeCheck, filled, from])
  const was = useRef(evaluation)
  useLayoutEffect(() => {
    if (was.current === evaluation) return
    const after = was.current
    was.current = evaluation
    if (prefersReducedMotion()) return
    // Shown, the right moves are acted out too. Tried again, the shape goes back the way it came.
    if (evaluation === 'revealed') setRun({ moves: right, from, done: () => {} })
    else if (evaluation === 'unsubmitted' && after === 'incorrect-retry' && landed.current) {
      const home: Run = { moves: landed.current, from, back: true, done: () => setRun(now => (now === home ? null : now)) }
      setRun(home)
    } else setRun(null)
  }, [evaluation, right, from])
  const landed = useRef(filled)
  useEffect(() => { if (evaluation === 'incorrect-retry') landed.current = filled }, [evaluation, filled])

  const moves = run?.moves ?? (evaluation === 'revealed' ? right : evaluation === 'unsubmitted' ? given : filled ?? given)
  const mark = evaluation === 'correct' ? 'right' : evaluation === 'revealed' ? 'answer' : evaluation === 'incorrect-retry' ? 'wrong' : 'none'
  const says = (tile: string | null) => tiles.find(one => one.id === tile)?.says ?? ''
  const { root, space, tray, carrying } = useTiles({
    spaces, tiles: tiles.map(tile => tile.id), onlyFor: tile => tiles.find(one => one.id === tile)?.only, once: true,
    locked: evaluation !== 'unsubmitted' || (!!run && !run.back), judged: evaluation !== 'unsubmitted',
    word: says, face: tile => <Face says={says(tile)} live />,
    act: call => { context.act?.(call); context.cue?.('select') },
  })

  const [sheetRef, sheet] = useSheet()
  const goal = useMemo(() => goalOf(input), [input])
  // Round the way that is right. A move that goes further takes the paper with it, and home again it is as near as before.
  const wanted = useMemo(() => filling(windowRound([goal, ...stopsOfShape(input.shape, right), ...stopsOfShape(input.shape, moves)], [...right, ...moves]), sheet), [goal, input, right, moves, sheet])
  const { x, y } = useWindow(wanted, sheet)
  const view = useMemo(() => viewOf(x, y, sheet, true, {}, true), [x, y, sheet])
  /** Every second number is enough to count by, and leaves the paper to the shape. */
  const still = run ? null : stopsOfShape(input.shape, moves).at(-1)!
  const numbers = useMemo(() => {
    const onPaper = (shape: readonly Corner[]) => outlineOf(shape.map(([x, y]) => [view.sx(x), view.sy(y)] as const))
    const size = view.text
    const under = ({ text, x, y, anchor }: AxisNumber, shapes: readonly (readonly Place[])[]) => {
      const wide = text.length * size * 0.66 + 4
      const middle = anchor === 'end' ? x - wide / 2 + 2 : anchor === 'start' ? x + wide / 2 - 2 : x
      return shapes.some(shape => [-0.5, 0, 0.5].some(across => [-0.25, 0.36, 0.85].some(up => [0, THICK / 2, THICK + 2].some(side => lies([middle + across * wide, y - size * up - side], shape)))))
    }
    const every = numbersOf(view)
    const byOne = every.some(({ key }) => Math.abs(Number(key.slice(1))) === 1)
    const all = every.filter(({ key }) => !byOne || view.x.max - view.x.min < 8 || Number(key.slice(1)) % 2 === 0)
    // The numbers across stand in one row, over the axis where the shapes leave them more room there. They stay in it.
    const settled = [goal, stopsOfShape(input.shape, given).at(-1)!].map(onPaper)
    const over = (one: AxisNumber) => (one.key[0] === 'x' ? { ...one, y: view.sy(0) - 13 } : one)
    const count = (row: readonly AxisNumber[]) => row.filter(one => under(one, settled)).length
    const row = count(all.map(over)) < count(all) ? all.map(over) : all
    const pieces = [settled[0]!, ...(still ? [onPaper(still)] : [])]
    const beside = (one: AxisNumber): AxisNumber => (one.key[0] === 'y' && under(one, settled) ? { ...one, x: view.sx(0) + view.beside, anchor: 'start' } : one)
    return row.map(beside).filter(one => !under(one, pieces))
  }, [view, goal, input, given, String(still)]) // eslint-disable-line react-hooks/exhaustive-deps
  const hole = (at: number) => {
    const { button, live } = space(at)
    return (
      <button key={`hole-${at}`} {...button}>
        <span className="sx-space-room" aria-hidden="true">{tiles.filter(tile => tile.only === at).map(tile => <Face key={tile.id} says={tile.says} />)}</span>
        {live}
      </button>
    )
  }

  return (
    <div className="sx-plot-page sx-move" data-testid="page-move-shape">
      <Question id={id} text={input.prompt} />
      <div ref={root} className="sx-tiles sx-tiles-maths sx-part" data-mark={mark} data-carrying={carrying} role="group" aria-labelledby={id} style={{ '--moves': input.moves.length } as CSSProperties}>
        <p className="sx-page-said">{`${inWords(input.shape, 'starts')} ${inWords(goal, 'has to reach')} Press a tile to put it in the open space. On Check the shape moves as you said.`}</p>
        <div className="sx-move-card">
          <div className="sx-plot">
            <div className="sx-plot-figure sx-lesson-view">
              <div ref={sheetRef} className="sx-plot-sheet">
                <svg className="sx-plot-canvas" viewBox={`0 0 ${view.width} ${view.height}`} aria-hidden="true">
                  <Plane view={view} grid />
                  <Hollow view={view} goal={goal} id={id} />
                  <Acting view={view} shape={input.shape} moves={moves} run={run} home={(evaluation === 'correct' || evaluation === 'revealed') && !(run && evaluation === 'revealed')}>
                    <Numbers view={view} numbers={numbers} across="x" up="y" />
                  </Acting>
                  {run || evaluation !== 'unsubmitted' ? null : <path className="sx-move-goal" d={drawn(outlineOf(goal.map(([x, y]) => [view.sx(x), view.sy(y)] as const)))} />}
                </svg>
              </div>
            </div>
          </div>
          <ol className="sx-move-list">
            {input.moves.map((move, i) => {
              const { name, words, holds } = moveInParts(move)
              const first = holes.findIndex(one => one.move === i)
              return (
                <li key={i}>
                  <span className="sx-move-line">
                    <b>{name}</b>
                    {words.map((word, k) => (
                      <span className="sx-move-part" key={k}>
                        {word === '=' ? <Tex latex="=" /> : word}
                        {k >= holds.length ? null : move.given ? <span className="sx-move-given"><Tex latex={maths(tileWords(move, holds[k]!))} /></span> : hole(first + k)}
                      </span>
                    ))}
                  </span>
                </li>
              )
            })}
          </ol>
        </div>
        {tray}
      </div>
    </div>
  )
}

const maths = (says: string) => says.replace('\u2212', '-').replace('°', '^\\circ')
const tileWords = (move: ShapeMove, value: number | string) => `${value}${'turn' in move ? '°' : ''}`
const Face = ({ says, live }: { says: string; live?: boolean }) => <span className="sx-tile-face" data-live={live ? '' : undefined}><Tex latex={maths(says)} /></span>
const inWords = (corners: readonly Corner[], does: string) => `The ${corners.length === 1 ? 'point' : 'shape'} ${does} at ${corners.map(corner => `(${corner.join(', ')})`).join(', ')}.`
