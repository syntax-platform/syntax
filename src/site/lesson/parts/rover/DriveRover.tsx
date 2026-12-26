// Drive the rover: a map on a small planet, a program with holes, and a rover that does what the program says. Nothing
// stirs while it is being filled in. The drive and its verdict come from the course core; this only shows them.
import { type CSSProperties, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { FACES, programPieces, roadMapOf, roverHoles, roverRun, roverTiles, type DriveRoverInput, type RoverStep } from '@syntax-platform/course'
import type { PageContext } from '../../../course/pageTypes'
import { prefersReducedMotion } from '../../../core/theme/reducedMotion'
import type { Sky } from '../stage3d/skies'
import { useStage } from '../stage3d/useStage'
import { useReader } from '../code/CodeView'
import { linesOf } from '../code/lines'
import { Question } from '../core/Question'
import { useTiles } from '../core/useTiles'
import { useSheet } from '../plot/useSheet'
import { FlatMap } from './FlatMap'
import { Piece, Program } from './Program'
import { rideOf, shownIn, stillAt, type Ride } from './ride'
import { worldOf } from './worlds'
import './rover.css'

/** A run and how it is driven. */
interface Way { ride: Ride; steps: RoverStep[] }
interface Drive { way: Way; back?: boolean; done(): void }

const Star = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 16.8l-5.6 3.1 1.2-6.3L3 9.2l6.3-.8z" /></svg>
/** How long the planet takes to fade in over the flat map, as rover.css has it, and a little more. */
const FADE = 500
/** The planet is drawn by a large helper, so it comes only with this page. */
const planet = (sky: Sky) => Promise.all([import('./stage/stage'), import('./stage/life'), import('../stage3d/sky').then(({ skyArt }) => skyArt(sky)), import('../stage3d/room').then(room => room.roomArt())])
let ahead = false
/** Fetches the planet and makes it ready while the page before it is worked on. Returns the way to call it off. */
export function readyPlanet(): () => void {
  let gone = ahead
  if (!gone) import('./stage/ahead').then(({ madeAhead }) => (gone ? false : madeAhead(() => gone))).then(done => { ahead ||= done }, () => undefined)
  return () => { gone = true }
}

export function DriveRoverPage({ input, context }: { input: DriveRoverInput; context: PageContext }) {
  const { answer: { evaluation, value }, beforeCheck } = context
  const id = useId()
  const map = useMemo(() => roadMapOf(input), [input])
  const { earlier } = context
  const look = useMemo(() => worldOf(map, earlier?.flatMap(page => (page.kind === 'drive-rover' ? [roadMapOf(page.input as DriveRoverInput)] : []))), [map, earlier])
  const tiles = useMemo(() => roverTiles(input), [input])
  const start = useMemo(() => ({ x: input.start.at[0], y: input.start.at[1], faces: FACES.indexOf(input.start.faces) }), [input])
  const revealed = evaluation === 'revealed'
  const spaces = revealed ? input.answers : (value as (string | null)[] | undefined) ?? input.answers.map(() => null)
  const key = spaces.join('\n')
  const way = useMemo((): Way | null => {
    const run = spaces.includes(null) ? null : roverRun(input, spaces)
    return run && { ride: rideOf(run, start), steps: run.steps }
  }, [input, key, start]) // eslint-disable-line react-hooks/exhaustive-deps
  const [driving, setDriving] = useState<Drive | null>(null)

  useEffect(() => {
    beforeCheck?.(() => (way && !prefersReducedMotion() ? new Promise<boolean>(done => setDriving({ way, done: () => done(true) })) : null))
    return () => beforeCheck?.(null)
  }, [beforeCheck, way])
  const was = useRef(evaluation)
  const last = useRef(way)
  useLayoutEffect(() => {
    const before = was.current
    was.current = evaluation
    if (before === evaluation) return
    const back = evaluation === 'unsubmitted' && before === 'incorrect-retry'
    // Shown, the right program is driven too. Tried again, the rover drives back to its start.
    const next = revealed ? way : back ? last.current : null
    if (!next || prefersReducedMotion()) return setDriving(null)
    const drive: Drive = { way: next, back, done: () => setDriving(now => (now === drive ? null : now)) }
    setDriving(drive)
  }, [evaluation, revealed, way])
  useEffect(() => { if (evaluation === 'incorrect-retry') last.current = way }, [evaluation, way])

  // ---- The picture -------------------------------------------------------------------------

  const [sheetRef, sheet] = useSheet()
  const still = useMemo(() => stillAt(start.x, start.y, start.faces), [start])
  const [home, setHome] = useState(0)
  const goals = input.goals
  /** What the flat map shows. */
  const [seen, setSeen] = useState({ pose: still, reached: [] as boolean[] })
  const { holds, shown: planet3d } = useStage(sheet, useCallback(async (on, size) => {
    const [{ stageOf }, { lifeOf }, art, room] = await planet(look.sky)
    return lifeOf(await stageOf(on, { map, goals, world: look, art, room, ...size }), prefersReducedMotion(), setHome)
  }, [map, goals, look]))
  // The flat map stands there from the first moment. The planet takes its place once it is ready, but never in the middle of
  // a drive: one that began on the flat map ends on it. A planet the phone took back is gone at once.
  const [life, setLife] = useState(planet3d)
  const [covered, setCovered] = useState(false)
  const [now, setNow] = useState({ line: 0, left: input.goals.length, asked: '' })
  if (life !== planet3d && (!planet3d || !driving)) { setLife(planet3d); setCovered(false); setHome(goals.length - now.left) }
  useEffect(() => {
    if (!life) return
    const timer = window.setTimeout(() => setCovered(true), FADE)
    return () => window.clearTimeout(timer)
  }, [life])

  const over = evaluation !== 'unsubmitted'
  useLayoutEffect(() => {
    const show = (which: Way | null, ms: number, lit: boolean) => {
      const pose = which?.ride.at(ms)
      const reached = goals.map(goal => { const when = which?.ride.reaches(...goal) ?? Infinity; return when < Infinity && when <= ms && !driving?.back })
      const mood = driving ? 'calm' : evaluation === 'incorrect-retry' ? 'sorry' : over ? 'glad' : 'calm'
      life?.set({ pose: pose ?? still, ride: which?.ride ?? null, ms, driving: !!driving, back: !!driving?.back, mood, reached })
      if (!life) setSeen({ pose: pose ?? still, reached })
      const line = pose && lit ? pose.line : 0
      const asked = which && pose && lit ? answersOf(which.steps, pose.begun) : ''
      const left = lit || over ? reached.filter(one => !one).length : goals.length
      setNow(old => (old.line === line && old.left === left && old.asked === asked ? old : { line, left, asked }))
    }
    if (!driving) return show(over ? way : null, Infinity, over && evaluation !== 'correct')
    const { way: along, back, done } = driving
    const shown = shownIn(along.ride.long)
    const long = back ? along.ride.back.long : shown.long
    let begun: number | undefined
    const at = (gone: number) => (back ? Math.min(gone, long) : shown.at(gone))
    show(along, at(0), !back)
    let frame = requestAnimationFrame(function step(time) {
      const gone = time - (begun ??= time)
      show(along, at(gone), !back)
      if (gone >= long) done()
      else frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [driving, life, over, evaluation, revealed, way, goals, still]) // eslint-disable-line react-hooks/exhaustive-deps

  // The page may be scrolled down to its program. The drive is there to be seen, and with motion off, where it ended.
  const world = useRef<HTMLDivElement>(null)
  const showing = driving ? !driving.back : over && prefersReducedMotion()
  useEffect(() => {
    if (showing) world.current?.scrollIntoView({ block: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }, [showing])
  // Left half way, it still answers whoever waits for it.
  useEffect(() => () => driving?.done(), [driving])

  // A star counts once it has flown into the count.
  const left = life ? goals.length - home : now.left

  // ---- The program -------------------------------------------------------------------------

  // A program with both commands and conditions missing opens one hole at a time, with what fits in it.
  const holes = useMemo(() => roverHoles(input), [input])
  const mixed = new Set(holes).size > 1
  const named = (tile: string, at: number) => (mixed ? `${at + 1}:${tile}` : tile)
  const says = (tile: string | null) => (tile && mixed ? tile.slice(tile.indexOf(':') + 1) : tile ?? '')
  const mark = evaluation === 'correct' ? 'right' : revealed ? 'answer' : evaluation === 'incorrect-retry' ? 'wrong' : 'none'
  const { root, space, tray, carrying } = useTiles({
    spaces: spaces.map((tile, at) => tile && named(tile, at)),
    tiles: mixed ? holes.flatMap((is, at) => tiles.filter(tile => tile.is === is).map(tile => named(tile.id, at))) : tiles.map(tile => tile.id),
    onlyFor: mixed ? tile => parseInt(tile, 10) - 1 : undefined, once: false, locked: over || (!!driving && !driving.back), judged: over,
    word: says, face: tile => <Piece says={says(tile)} is={tiles.find(one => one.id === says(tile))?.is ?? 'command'} />, grows: true,
    act: call => { context.act?.('tile' in call ? { ...call, tile: says(call.tile as string) } : call); context.cue?.('select'); life?.nod() },
  })
  const read = useReader('python')
  const lines = useMemo(() => {
    let code = ''
    const marks = programPieces(input.code).flatMap((piece, index) => {
      const from = code.length + piece.length
      code += piece + (input.answers[index] ?? '')
      return index < input.answers.length ? [{ index, from, to: code.length }] : []
    })
    return linesOf(code, read?.(code) ?? [], marks)
  }, [input, read])
  const hole = (at: number, whole: boolean) => {
    const { button, live, shade } = space(at)
    return <button key={`hole-${at}`} {...button} data-is={holes[at]} data-whole={whole ? '' : undefined}>{live}{shade}</button>
  }
  const said = new Map(now.asked.split(' ').filter(Boolean).map(one => { const [line, yes] = one.split(':'); return [Number(line), yes === 'yes'] }))

  return (
    <div className="sx-rover sx-prog-page" data-testid="page-drive-rover" data-scrolls="" style={{ '--lines': lines.length, '--long': Math.max(...tiles.map(tile => (tile.is === 'condition' ? tile.says.length : 0))) } as CSSProperties}>
      <Question id={id} text={input.prompt} />
      <div ref={root} className="sx-tiles" data-mark={mark} data-driving={driving && !driving.back ? '' : undefined} data-carrying={carrying} role="group" aria-labelledby={id}>
        <p className="sx-page-said">{inWords(input)}</p>
        <div ref={world} className="sx-rover-world">
          <div ref={sheetRef} className="sx-rover-sheet sx-lesson-view" data-ready={life ? '' : undefined} aria-hidden="true">
            {life && covered ? null : <FlatMap map={map} goals={goals} world={look} {...seen} />}
            <div ref={holds} />
          </div>
          <p key={left} className="sx-rover-bar" data-done={left ? undefined : ''}><Star />{left ? `${left} left` : 'Reached'}</p>
        </div>
        <Program lines={lines} at={now.line} said={said} hole={hole} />
        {tray}
      </div>
    </div>
  )
}

/** What each condition said the last time it was asked, as "2:yes 3:no". */
const answersOf = (steps: readonly RoverStep[], begun: number) =>
  [...new Map(steps.slice(0, begun).flatMap(step => (step.does === 'ask' ? [[step.line, step.yes ? 'yes' : 'no'] as const] : [])))].map(one => one.join(':')).join(' ')
const spot = ([x, y]: readonly [number, number]) => `(${x}, ${y})`
const inWords = (q: DriveRoverInput) => [
  `A map of roads on a planet. The rover stands at ${spot(q.start.at)} and faces ${q.start.faces}.`,
  `${q.goals.length > 1 ? 'The goals are' : 'The goal is'} at ${q.goals.map(spot).join(' and ')}.`,
  `Roads go through ${q.roads.map(road => road.map(spot).join(' to ')).join('; ')}.`,
  q.closed?.length ? `Closed: ${q.closed.map(([a, b]) => `${spot(a)} to ${spot(b)}`).join('; ')}.` : '',
  'Press a tile to put it in the open space. On Check the rover drives as the program says.',
].filter(Boolean).join(' ')
