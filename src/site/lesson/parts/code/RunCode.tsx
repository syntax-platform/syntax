// A small program with holes. Check runs what the learner made: the line that runs is lit, a value changes beside the
// line that sets it, and each thing printed lands on the screen. Then the learner goes through it by hand.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react'
import { aroundHoles, holeOptions, withHoles, type PageDoc, type RunCodeAnswer, type RunCodeInput } from '@syntax-platform/course'
import type { PageContext } from '../../../course/pageTypes'
import { AnswerTile } from '../core/AnswerTile'
import { Question } from '../core/Question'
import { useReader } from './CodeView'
import { linesOf } from './lines'
import { beatsOf, LOOP, replayOf, type Replay } from './replay'
import './code.css'
import './run-code.css'

interface Ran { code: string; replay: Replay; wanted: string[] }

let steps: Promise<typeof import('./steps')> | null = null
/** What tells a program's steps, fetched when it is first needed. If it did not arrive it is asked for again. */
const recorder = () => (steps ??= import('./steps').catch(error => { steps = null; throw error }))

/** How many lines of the screen stand under each other before the next ones stand beside them. */
const ROWS = 5
const OVER = '[role="menu"], [role="dialog"], input, textarea, [contenteditable="true"], [role="radio"]'

export function RunCodePage({ page, context }: { page: PageDoc; context: PageContext }) {
  const input = page.input as RunCodeInput
  const { evaluation, value } = context.answer
  const put = (value as RunCodeAnswer | undefined) ?? input.holes.map(() => null)
  const right = withHoles(input, input.holes.map(hole => hole.answer))
  const code = put.includes(null) ? null : withHoles(input, put)
  const judged = evaluation !== 'unsubmitted'

  const root = useRef<HTMLDivElement>(null)
  const [ran, setRan] = useState<Ran | null>(null)
  /** The frame that is seen: the line that has just run. At the number of frames all is over and no line is lit. */
  const [at, setAt] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [chosen, setChosen] = useState<number | null>(null)
  const seen = ran && ran.code === code ? ran : null
  const frames = seen?.replay.frames ?? []
  const over = !!seen && at >= frames.length
  const frame = seen ? frames[Math.min(at, frames.length - 1)] : undefined
  const printed = frame?.printed ?? []

  const clock = useRef(0)
  const stopped = useRef<(() => void) | null>(null)
  const stop = () => { cancelAnimationFrame(clock.current); stopped.current?.(); stopped.current = null }
  useEffect(() => stop, [])

  const play = (replay: Replay) => new Promise<void>(done => {
    stop()
    const beats = beatsOf(replay)
    const last = replay.frames.length
    if (!last) { setAt(last); done(); return }
    stopped.current = done
    setAt(0)
    setPlaying(true)
    const began = performance.now()
    let shown = 0
    const step = () => {
      const now = performance.now() - began
      while (shown < last && beats[shown + 1]! <= now) shown += 1
      setAt(shown)
      if (shown < last) { clock.current = requestAnimationFrame(step); return }
      setPlaying(false)
      stopped.current = null
      done()
    }
    clock.current = requestAnimationFrame(step)
  })

  const run = async (source: string) => {
    const { stepsOf } = await recorder()
    // One after the other: the place they run in holds one program at a time.
    const mine = await stepsOf(source)
    // Without a runner the answer is still judged, by what stands in the holes.
    if (mine.stopped?.name === 'NoRunner') return
    const good = source === right ? mine : await stepsOf(right)
    const next = { code: source, replay: replayOf(source, mine), wanted: good.printed ? good.printed.replace(/\n$/, '').split('\n') : [] }
    setRan(next)
    await play(next.replay)
  }
  // Python itself is brought when the learner first answers, so Check has nothing to wait for.
  const begun = put.some(one => one !== null)
  useEffect(() => {
    if (begun) void recorder().then(steps => steps.ready(), () => undefined)
  }, [begun])
  const runNow = useRef(run)
  runNow.current = run

  const { beforeCheck } = context
  useEffect(() => {
    beforeCheck?.(() => (code === null ? null : runNow.current(code).then(() => true)))
    return () => beforeCheck?.(null)
  }, [beforeCheck, code])

  // An answer that is shown is a program too, and it runs. A page opened again after it was answered waits to be asked.
  const was = useRef(evaluation)
  useEffect(() => {
    if (evaluation === 'revealed' && was.current !== 'revealed') void runNow.current(right).catch(() => undefined)
    was.current = evaluation
  }, [evaluation, right])

  const go = (by: number) => {
    if (!seen || playing) return
    setAt(Math.max(0, Math.min(frames.length, at + by)))
  }
  const again = () => { if (code !== null && !playing) void (seen ? play(seen.replay) : run(code)) }
  const goNow = useRef(go)
  goNow.current = go
  const canStep = judged && !!seen
  useEffect(() => {
    if (!canStep) return
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !/^Arrow(Left|Right)$/.test(event.key)) return
      if (root.current?.closest('[aria-hidden=true]') || document.querySelector('[role="menu"], [role="dialog"]') || (event.target instanceof Element && event.target.closest(OVER))) return
      const player = root.current?.closest('.sx-player')
      if (player && !player.contains(event.target as Node)) return
      event.preventDefault()
      goNow.current(event.key === 'ArrowRight' ? 1 : -1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [canStep])

  const open = chosen ?? put.indexOf(null)
  const hole = Math.max(0, open === -1 ? 0 : open)
  const options = holeOptions(input.holes[hole]!)
  const pick = (says: string) => {
    const next = put.map((one, i) => (i === hole ? says : one))
    context.setAnswer({ value: next, evaluation: 'unsubmitted' })
    setChosen(next.includes(null) ? null : hole)
  }

  const turns = seen?.replay.turns ?? 0
  const place = !seen ? '' : over || !frame ? 'The end' : !turns ? `Line ${frame.line}` : frame.turn ? `Turn ${frame.turn} of ${turns}` : 'The start'
  const told = !seen || playing || !judged ? '' : over ? `The end. It printed ${printed.join(', ') || 'nothing'}.`
    : `${place}, line ${frame!.line}.${frame!.beside[frame!.line] ? ` ${frame!.beside[frame!.line]!.name} is ${frame!.beside[frame!.line]!.value}.` : ''}`

  return (
    <div ref={root} className="sx-run" data-testid="page-run-code" data-judged={judged ? evaluation : undefined}>
      <Question text={input.prompt} />
      <div className="sx-run-main sx-lesson-view">
        <Program input={input} put={put} hole={judged || playing ? null : hole} mark={judged ? evaluation : null}
          line={frame && !over ? frame.line : null} beside={frame?.beside ?? {}} turn={frame?.turn ?? 0} loop={seen?.replay.loop ?? null}
          quick={playing && frames.length > 6} onHole={judged || playing ? undefined : setChosen} />
        <Screen printed={printed} fresh={!!seen && !over && at > 0 && printed.length > frames[at - 1]!.printed.length} wanted={seen?.wanted ?? null} count={frames.at(-1)?.printed.length ?? 0} over={over && !playing} idle={!seen} />
      </div>
      {judged || playing ? (
        <div className="sx-run-steps sx-part">
          <button type="button" className="sx-key-tool" aria-label="Line Before" data-testid="run-back" aria-disabled={playing || !seen || at === 0} onClick={() => go(-1)}>
            <span><ChevronLeft aria-hidden="true" /></span>
          </button>
          <span className="sx-run-place">{place}</span>
          <button type="button" className="sx-key-tool" aria-label="Next Line" data-testid="run-on" aria-disabled={playing || !seen || over} onClick={() => go(1)}>
            <span><ChevronRight aria-hidden="true" /></span>
          </button>
          <button type="button" className="sx-key-tool" aria-label="Run Again" data-testid="run-again" aria-disabled={playing} onClick={again}>
            <span><RotateCcw aria-hidden="true" /></span>
          </button>
        </div>
      ) : (
        <Options key={hole} options={options} picked={put[hole] ?? null} name={input.holes.length > 1 ? `Hole ${hole + 1}` : 'What goes in the hole'} onPick={pick} />
      )}
      <p className="sx-sr" role="status">{told}</p>
    </div>
  )
}

function Options({ options, picked, name, onPick }: { options: string[]; picked: string | null; name: string; onPick: (says: string) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const stop = Math.max(0, options.indexOf(picked ?? ''))
  return (
    <div ref={box} className="sx-run-options sx-page-choices sx-part" role="radiogroup" aria-label={name} style={{ '--count': options.length } as CSSProperties}
      onKeyDown={event => {
        const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
        if (!by) return
        event.preventDefault()
        const all = [...box.current!.querySelectorAll<HTMLElement>('[role=radio]')]
        const next = (all.indexOf(document.activeElement as HTMLElement) + by + all.length) % all.length
        all[next]!.focus()
        onPick(options[next]!)
      }}>
      {options.map((says, i) => (
        <AnswerTile key={says} role="radio" look={says === picked ? 'picked' : undefined} checked={says === picked} tabIndex={i === stop ? 0 : -1}
          testId={`run-option-${i + 1}`} onPress={() => onPick(says)} label={`\`${says}\``} />
      ))}
    </div>
  )
}

interface ProgramProps {
  input: RunCodeInput
  put: RunCodeAnswer
  /** The hole that is being filled. */
  hole: number | null
  mark: string | null
  line: number | null
  beside: Replay['frames'][number]['beside']
  turn: number
  loop: number | null
  quick: boolean
  onHole?: (hole: number) => void
}

function Program({ input, put, hole, mark, line, beside, turn, loop, quick, onHole }: ProgramProps) {
  const read = useReader(input.language)
  const source = input.code.split('\n')
  const lines = useMemo(() => {
    let code = ''
    const marks = aroundHoles(input.code).flatMap((piece, index) => {
      const from = code.length + piece.length
      code += piece + (input.holes[index]?.answer ?? '')
      return index < input.holes.length ? [{ index, from, to: code.length }] : []
    })
    return linesOf(code, read?.(code) ?? [], marks)
  }, [input, read])

  // The light goes from line to line. Where the lines stand is measured once, before anything runs.
  const body = useRef<HTMLDivElement>(null)
  const [places, setPlaces] = useState<{ top: number; height: number }[]>([])
  useLayoutEffect(() => {
    const el = body.current
    if (!el) return
    const measure = () => setPlaces([...el.querySelectorAll<HTMLElement>('.sx-run-line')].map(one => ({ top: one.offsetTop, height: one.offsetHeight })))
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    return () => watch.disconnect()
  }, [lines])
  const lit = line === null ? undefined : places[line - 1]

  return (
    <div className="sx-code-panel sx-run-program" role="group" aria-label="The program" style={{ '--digits': 1 } as CSSProperties}>
      <div ref={body} className="sx-code-body" data-quick={quick || undefined}>
        {lit ? <span className="sx-run-light" aria-hidden="true" style={{ height: lit.height, transform: `translateY(${lit.top}px)` }} /> : null}
        {lines.map(({ number, indent, runs, empty }) => {
          const held = beside[number]
          return (
            <div key={number} className="sx-code-line sx-run-line" data-loop={LOOP.test(source[number - 1]!) || undefined} data-lit={number === line || undefined} style={{ '--indent': indent } as CSSProperties}>
              <span className="sx-code-number" aria-hidden="true">{number}</span>
              <code>
                {runs.map((run, i) => run.mark === undefined
                  ? <span key={i}>{run.bits.map((bit, j) => <span key={j} className={bit.tone && `sx-tok-${bit.tone}`}>{bit.text}</span>)}</span>
                  : <Hole key={i} at={run.mark} input={input} put={put[run.mark] ?? null} active={hole === run.mark} mark={mark} onPress={onHole} />)}
                {empty ? '\n' : null}
              </code>
              {held ? <span className="sx-run-held" aria-hidden="true"><i>{held.name}</i><b key={held.value}>{held.value}</b></span>
                : number === loop && turn ? <span className="sx-run-held" data-turn aria-hidden="true"><i>turn</i><b key={turn}>{turn}</b></span> : null}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function Hole({ at, input, put, active, mark, onPress }: { at: number; input: RunCodeInput; put: string | null; active: boolean; mark: string | null; onPress?: (hole: number) => void }) {
  const { answer } = input.holes[at]!
  const widest = Math.max(...holeOptions(input.holes[at]!).map(says => says.length))
  const look = !mark ? undefined : mark === 'revealed' ? 'shown' : put === answer ? 'right' : 'again'
  return (
    <button type="button" className="sx-run-hole" data-open={active || undefined} data-look={look} disabled={!onPress} data-testid={`run-hole-${at + 1}`}
      aria-label={`Hole ${at + 1}, ${put ?? 'empty'}${look === 'again' ? ', not this one' : look ? ', right' : ''}`} style={{ '--wide': widest } as CSSProperties} onClick={() => onPress?.(at)}>
      <span key={put}>{put}</span>
    </button>
  )
}

/** What the program prints. Its room is there from the start. Once it is over, what never came is an empty place, and
 *  what came too often stands out. */
function Screen({ printed, fresh, wanted, count, over, idle }: { printed: string[]; fresh: boolean; wanted: string[] | null; count: number; over: boolean; idle: boolean }) {
  const all = Math.max(count, wanted?.length ?? 0)
  const box = useRef<HTMLOListElement>(null)
  useLayoutEffect(() => { if (box.current && all > ROWS * 4) box.current.scrollLeft = box.current.scrollWidth }, [all, printed.length])
  const missing = over && wanted ? Math.max(0, wanted.length - printed.length) : 0
  return (
    <div className="sx-run-screen" role="group" aria-label="The screen">
      {idle ? <p className="sx-run-idle">What it prints comes here</p> : null}
      <ol ref={box} style={{ '--rows': ROWS, '--across': Math.max(1, Math.ceil(all / ROWS)) } as CSSProperties}>
        {printed.map((line, i) => (
          <li key={i} data-new={(fresh && i === printed.length - 1) || undefined} data-off={(over && !!wanted && line !== wanted[i]) || undefined}>{line || ' '}</li>
        ))}
        {Array.from({ length: missing }, (_, i) => <li key={`never-${i}`} data-never><span className="sx-sr">Never printed</span></li>)}
      </ol>
    </div>
  )
}
