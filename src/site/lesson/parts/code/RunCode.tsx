// A small program with holes. Check runs what the learner made: the line that runs is lit, a value changes beside the
// line that sets it, and each thing printed lands on the screen. Then the learner goes through it by hand.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Check, ChevronLeft, ChevronRight, RotateCcw, X } from 'lucide-react'
import { aroundHoles, holeOptions, withHoles, type PageDoc, type RunCodeAnswer, type RunCodePut, type RunCodeInput } from '@syntax-platform/course'
import { logWarn } from '../../../core/log'
import type { PageContext } from '../../../course/pageTypes'
import { Key } from '../../../ui/key'
import { AnswerTile } from '../core/AnswerTile'
import { Question } from '../core/Question'
import { useReader } from './CodeView'
import { linesOf } from './lines'
import type { Told } from './steps'
import { isMiddle, LOOP, replayOf, type Replay } from './replay'
import { usePlayback } from './usePlayback'
import './code.css'
import './run-code.css'

interface Ran { code: string; replay: Replay; wanted: string[] }

let steps: Promise<typeof import('./steps')> | null = null
/** What tells a program's steps, fetched when it is first needed. If it did not arrive it is asked for again. */
const recorder = () => (steps ??= import('./steps').catch(error => { steps = null; throw error }))

/** How many lines of the screen stand under each other before the next ones stand beside them. */
const ROWS = 5
/** The most lines a program can print, read from it before it runs, so its screen has the room from the start. Of the
 *  ways an `if` can go only one is taken, so only the longest counts. */
export const roomFor = (code: string) => {
  const lines = code.split('\n').filter(line => line.trim())
  if (lines.some(line => LOOP.test(line) || /^\s*def\b|\\n/.test(line))) return ROWS
  const deep = (line: string) => line.length - line.trimStart().length
  const most = (part: string[]): number => {
    let [before, way] = [0, 0]
    for (let i = 0; i < part.length;) {
      let end = i + 1
      while (end < part.length && deep(part[end]!) > deep(part[i]!)) end += 1
      const here = (/\bprint\(/.test(part[i]!) ? 1 : 0) + most(part.slice(i + 1, end))
      if (/^\s*(?:elif|else)\b/.test(part[i]!)) way = Math.max(way, here)
      else [before, way] = [before + way, here]
      i = end
    }
    return before + way
  }
  return Math.min(ROWS, Math.max(1, most(lines)))
}
/** The same on a low phone. */
const LOW_ROWS = 4
const printedLines = ({ printed }: { printed: string }) => (printed ? printed.replace(/\n$/, '').split('\n') : [])
/** The first line that is not what it should be, or Infinity where all are. */
const apart = (lines: string[], wanted: string[]) => {
  const at = Array.from({ length: Math.max(lines.length, wanted.length) }).findIndex((_, i) => lines[i] !== wanted[i])
  return at < 0 ? Infinity : at
}
/** A line that can give a name a value. */
const SETS = /^\s*(?:for|while|def)\b|^[^"'#(]*[^=!<>"'#(]=(?!=)/
const OVER = '[role="menu"], [role="dialog"], input, textarea, [contenteditable="true"], [role="radio"]'

export function RunCodePage({ page, context }: { page: PageDoc; context: PageContext }) {
  const input = page.input as RunCodeInput
  const { evaluation, value } = context.answer
  const put = (value as RunCodeAnswer | undefined)?.put ?? input.holes.map(() => null)
  const right = withHoles(input, input.holes.map(hole => hole.answer))
  const code = put.includes(null) ? null : withHoles(input, put)
  const judged = evaluation !== 'unsubmitted'

  const root = useRef<HTMLDivElement>(null)
  const [ran, setRan] = useState<Ran | null>(null)
  const { at, setAt, playing, play, gone } = usePlayback()
  const [failed, setFailed] = useState(false)
  const [chosen, setChosen] = useState<number | null>(null)
  // Another answer starts over: what was printed before never stands there ahead of Check.
  if (ran && ran.code !== code) setRan(null)
  const seen = ran && ran.code === code ? ran : null
  const frames = seen?.replay.frames ?? []
  const over = !!seen && at >= frames.length
  const frame = seen ? frames[Math.min(at, frames.length - 1)] : undefined
  const printed = frame?.printed ?? []

  const busy = useRef(false)
  const [starting, setStarting] = useState(false)
  // What the right program does is found when the learner first answers, so Check has only their own to run. The place
  // they run in holds one program at a time, so theirs waits for it.
  const good = useRef<Promise<Told> | null>(null)
  const goodSteps = () => (good.current ??= recorder().then(({ stepsOf }) => stepsOf(right)).then(told => {
    if (told.stopped?.name === 'NoRunner') throw new Error(told.stopped.message)
    return told
  }).catch(error => { good.current = null; throw error }))
  const run = async (source: string) => {
    if (busy.current) return
    busy.current = true
    setStarting(true)
    try {
      // Without a runner the answer is still judged, by what stands in the holes.
      const wanted = await goodSteps()
      const mine = source === right ? wanted : await (await recorder()).stepsOf(source)
      if (mine.stopped?.name === 'NoRunner') throw new Error(mine.stopped.message)
      const next = { code: source, replay: replayOf(source, mine), wanted: printedLines(wanted) }
      setFailed(false)
      setRan(next)
      setStarting(false)
      await play(next.replay)
    } catch (error) {
      if (gone.current) return
      setFailed(true)
      logWarn('lesson', 'lesson.run_failed', String(error))
    } finally {
      busy.current = false
      setStarting(false)
    }
  }
  /** The hole whose mistake is seen first, where more than one is wrong: each mistake runs alone, with the rest right. */
  const firstSeen = async (): Promise<number | undefined> => {
    const missed = input.holes.flatMap((hole, i) => (put[i] === hole.answer ? [] : [i]))
    if (missed.length < 2) return undefined
    const wanted = printedLines(await goodSteps())
    let [first, soonest] = [missed[0]!, Infinity]
    for (const one of missed) {
      const alone = withHoles(input, input.holes.map((hole, i) => (i === one ? put[i]! : hole.answer)))
      const at = apart(printedLines(await (await recorder()).stepsOf(alone)), wanted)
      if (at < soonest) [first, soonest] = [one, at]
    }
    return first
  }
  const firstNow = useRef(firstSeen)
  firstNow.current = firstSeen
  const goodNow = useRef(goodSteps)
  goodNow.current = goodSteps
  const begun = put.some(one => one !== null)
  useEffect(() => {
    if (begun) goodNow.current().catch(() => undefined)
  }, [begun])
  const runNow = useRef(run)
  runNow.current = run

  const { beforeCheck } = context
  const answerNow = useRef(context.setAnswer)
  answerNow.current = context.setAnswer
  const putNow = useRef(put)
  putNow.current = put
  useEffect(() => {
    beforeCheck?.(() => (code === null ? null : (async () => {
      // Found while the learner's own program plays, so the reply waits for nothing.
      const [first] = await Promise.all([firstNow.current().catch(() => undefined), runNow.current(code)])
      if (first !== undefined) answerNow.current({ value: { put: putNow.current, first } satisfies RunCodeAnswer, evaluation: 'unsubmitted' })
      return true
    })()))
    return () => beforeCheck?.(null)
  }, [beforeCheck, code])

  // An answer that is shown is a program too, and it runs. A page opened again after it was answered waits to be asked.
  const was = useRef(evaluation)
  useEffect(() => {
    if (evaluation === 'revealed' && was.current !== 'revealed') void runNow.current(right)
    was.current = evaluation
  }, [evaluation, right])

  const goTo = (frame: number) => { if (seen && !playing) setAt(Math.max(0, Math.min(frames.length, frame))) }
  const go = (by: number) => goTo(at + by)
  const again = () => {
    if (code === null || playing) return
    if (seen) return void play(seen.replay)
    // The key that was pressed gives way to the step keys, so the focus goes to the one that does the same.
    void run(code).then(() => { if (document.activeElement === document.body) root.current?.querySelector<HTMLElement>('[data-testid=run-again]')?.focus({ preventScroll: true }) })
  }
  const keyNow = useRef<Record<string, () => void>>({})
  keyNow.current = { ArrowLeft: () => go(-1), ArrowRight: () => go(1), Home: () => goTo(0), End: () => goTo(frames.length) }
  const canStep = judged && !!seen
  useEffect(() => {
    if (!canStep) return
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !keyNow.current[event.key]) return
      if (root.current?.closest('[aria-hidden=true]') || document.querySelector('[role="menu"], [role="dialog"]') || (event.target instanceof Element && event.target.closest(OVER))) return
      const player = root.current?.closest('.sx-player')
      if (player && !player.contains(event.target as Node)) return
      event.preventDefault()
      keyNow.current[event.key]!()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [canStep])

  const open = chosen ?? put.indexOf(null)
  const hole = Math.max(0, open === -1 ? 0 : open)
  const options = holeOptions(input.holes[hole]!)
  const pick = (says: string) => {
    const next = put.map((one, i) => (i === hole ? says : one))
    context.setAnswer({ value: { put: next } satisfies RunCodeAnswer, evaluation: 'unsubmitted' })
    setChosen(next.includes(null) ? null : hole)
  }

  const moving = playing || starting
  /** In the runs between the first and the last the light lies still over all that is inside the loop. */
  const sweep = playing && !!seen && !over && isMiddle(seen.replay, at)
  const first = input.code.split('\n').findIndex(line => line.trim()) + 1
  const turns = seen?.replay.turns ?? 0
  const place = starting ? 'The start' : !seen ? '' : over || !frame ? (turns ? `Ran ${turns} ${turns === 1 ? 'time' : 'times'}` : 'The end') : !turns ? `Line ${frame.line}` : frame.turn ? `Run ${frame.turn} of ${turns}` : 'The start'
  const told = !seen || playing || !judged ? '' : over ? `${turns ? `${place}. ` : ''}The end. It printed ${printed.join(', ') || 'nothing'}.`
    : `${place}, line ${frame!.line}.${frame!.beside[frame!.line] ? ` ${frame!.beside[frame!.line]!.name} is ${frame!.beside[frame!.line]!.value}.` : ''}`

  return (
    <div ref={root} className="sx-run" data-testid="page-run-code" data-judged={judged ? evaluation : undefined} style={{ '--lines': input.code.split('\n').length } as CSSProperties}>
      <Question text={input.prompt} />
      <div className="sx-run-main sx-lesson-view">
        <Program input={input} put={put} hole={judged || moving ? null : hole} mark={judged ? evaluation : null}
          line={starting ? first : frame && !over ? frame.line : null} beside={frame?.beside ?? {}}
          quick={sweep} band={sweep ? seen!.replay.inside : null} onHole={judged || moving ? undefined : setChosen} />
        <Screen printed={printed} fresh={!!seen && !over && !sweep && at > 0 && printed.length > frames[at - 1]!.printed.length} wanted={seen?.wanted ?? null} count={frames.at(-1)?.printed.length ?? 0} over={over && !playing} rows={Math.max(2, roomFor(input.code))}
          onLine={canStep && !playing ? line => goTo(frames.findIndex(one => one.printed.length > line)) : undefined}
          idle={seen || starting ? null : !judged ? 'What it prints comes here' : failed ? 'The program could not run. Check your connection and try again.' : 'Run it to see what it prints'} />
      </div>
      {judged && !seen && !starting ? (
        <div className="sx-run-steps sx-part"><Key size="small" width="words" tone="quiet" data-testid="run-again" onClick={again}>Run It</Key></div>
      ) : judged || moving ? (
        <div className="sx-run-steps sx-part">
          <button type="button" className="sx-key-tool" aria-label="Line Before" data-testid="run-back" aria-disabled={moving || !seen || at === 0} onClick={() => go(-1)}>
            <span><ChevronLeft aria-hidden="true" /></span>
          </button>
          <span className="sx-run-place">{place}</span>
          <button type="button" className="sx-key-tool" aria-label="Next Line" data-testid="run-on" aria-disabled={moving || !seen || over} onClick={() => go(1)}>
            <span><ChevronRight aria-hidden="true" /></span>
          </button>
          <button type="button" className="sx-key-tool" aria-label="Run Again" data-testid="run-again" aria-disabled={moving} onClick={again}>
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
  input: Pick<RunCodeInput, 'language' | 'code' | 'holes'>
  put: RunCodePut
  /** The hole that is being filled. */
  hole: number | null
  mark: string | null
  line: number | null
  /** Lines that are spoken of, where the program stands still. */
  also?: readonly number[]
  beside: Replay['frames'][number]['beside']
  quick: boolean
  /** The lines the light lies over, where it is not one. */
  band?: [number, number] | null
  onHole?: (hole: number) => void
}

export function Program({ input, put, hole, mark, line, also, beside, quick, band, onHole }: ProgramProps) {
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
  const [from, to] = [places[(band?.[0] ?? line ?? 0) - 1], places[(band?.[1] ?? line ?? 0) - 1]]
  const lit = from && to && { top: from.top, height: to.top + to.height - from.top }

  return (
    <div className="sx-code-panel sx-run-program" role="group" aria-label="The program" style={{ '--digits': 1 } as CSSProperties}>
      <div ref={body} className="sx-code-body" data-quick={quick || undefined}>
        {lit ? <span className="sx-run-light" data-wide={!!band || undefined} aria-hidden="true" style={{ height: lit.height, transform: `translateY(${lit.top}px)` }} /> : null}
        {also?.map(number => places[number - 1] && <span key={`also-${number}`} className="sx-run-light" aria-hidden="true" style={{ height: places[number - 1]!.height, transform: `translateY(${places[number - 1]!.top}px)` }} />)}
        {lines.map(({ number, indent, runs, empty }) => {
          const held = beside[number]
          // After Check the line of a hole is marked where its number stood.
          const holes = runs.flatMap(run => (run.mark === undefined ? [] : [lookOf(input, put, run.mark, mark)]))
          const look = holes.includes('again') ? 'again' : holes[0]
          return (
            <div key={number} className="sx-code-line sx-run-line" data-loop={LOOP.test(source[number - 1]!) || undefined} data-plain={!SETS.test(source[number - 1]!) || undefined} data-lit={(!band && number === line) || also?.includes(number) || undefined} style={{ '--indent': indent } as CSSProperties}>
              <span className="sx-code-number" aria-hidden="true" data-look={look}>{look === 'again' ? <X /> : look ? <Check /> : number}</span>
              <code>
                {runs.map((run, i) => run.mark === undefined
                  ? <span key={i}>{run.bits.map((bit, j) => <span key={j} className={bit.tone && `sx-tok-${bit.tone}`}>{bit.text}</span>)}</span>
                  : <Hole key={i} at={run.mark} input={input} put={put[run.mark] ?? null} active={hole === run.mark} mark={mark} onPress={onHole} />)}
                {empty ? '\n' : null}
              </code>
              {held ? <span className="sx-run-held" aria-hidden="true"><i>{held.name}</i><Value key={held.value} says={held.value} quick={quick} /></span> : null}
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** A value comes in once. The quick turns are shorter than the way in, so there it only changes. */
function Value({ says, quick }: { says: string; quick: boolean }) {
  const [still] = useState(quick)
  return <b data-still={still || undefined}>{says}</b>
}

const lookOf = (input: ProgramProps['input'], put: RunCodePut, at: number, mark: string | null) =>
  !mark ? undefined : mark === 'revealed' ? 'shown' : put[at] === input.holes[at]!.answer ? 'right' : 'again'

function Hole({ at, input, put, active, mark, onPress }: { at: number; input: ProgramProps['input']; put: string | null; active: boolean; mark: string | null; onPress?: (hole: number) => void }) {
  const widest = Math.max(...holeOptions(input.holes[at]!).map(says => says.length))
  const look = lookOf(input, input.holes.map((_, i) => (i === at ? put : null)), at, mark)
  return (
    <button type="button" className="sx-run-hole" data-open={active || undefined} data-look={look} disabled={!onPress} data-testid={`run-hole-${at + 1}`}
      aria-label={`Hole ${at + 1}, ${put ?? 'empty'}${look === 'again' ? ', not this one' : look ? ', right' : ''}`} style={{ '--wide': widest } as CSSProperties} onClick={() => onPress?.(at)}>
      <span key={put}>{put}</span>
    </button>
  )
}

/** What the program prints. Its room is there from the start. Once it is over, what never came is an empty place, and
 *  what came too often stands out. */
export function Screen({ printed, fresh, wanted, count, over, idle, onLine, rows = ROWS, children }: { printed: string[]; fresh: boolean; wanted: string[] | null; count: number; over: boolean; idle: string | null; onLine?: (line: number) => void; rows?: number; children?: ReactNode }) {
  const all = Math.max(count, wanted?.length ?? 0)
  const box = useRef<HTMLOListElement>(null)
  useLayoutEffect(() => { if (box.current && all > ROWS * 4) box.current.scrollLeft = box.current.scrollWidth }, [all, printed.length])
  // Only the first place that is not as it should be is marked. What comes after it follows from it.
  const off = over && wanted ? apart(printed, wanted) : Infinity
  return (
    <div className="sx-run-screen" role="group" aria-label="The screen" data-idle={!!idle || undefined}>
      {idle ? <p className="sx-run-idle">{idle}</p> : null}
      <ol ref={box} style={{ '--rows': rows, '--rows-low': Math.min(LOW_ROWS, rows), '--across': Math.max(1, Math.ceil(all / rows)), '--across-low': Math.max(1, Math.ceil(all / Math.min(LOW_ROWS, rows))) } as CSSProperties}>
        {printed.map((line, i) => (
          <li key={i} data-new={(fresh && i === printed.length - 1) || undefined} data-off={i === off || undefined}>
            {onLine ? <button type="button" aria-label={`${line}. Go to where it was printed`} onClick={() => onLine(i)}>{line || ' '}</button> : line || ' '}
          </li>
        ))}
        {off === printed.length && off < all ? <li data-never><span className="sx-sr">Never printed</span></li> : null}
      </ol>
      {children}
    </div>
  )
}
