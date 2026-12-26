// A small program with holes. Check runs what the learner made: the line that runs is lit, a value changes beside the
// line that sets it, and each thing printed lands on the screen. Then the learner goes through it by hand.
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { withHoles, type PageDoc, type RunCodeAnswer, type RunCodeInput } from '@syntax-platform/course'
import { logWarn } from '../../../core/log'
import type { PageContext } from '../../../course/pageTypes'
import { Question } from '../core/Question'
import { AnswerKeys, apart, Output, Program, RunKeys } from './Console'
import type { Told } from './steps'
import { isMiddle, replayOf, type Replay } from './replay'
import { usePlayback } from './usePlayback'
import './workspace/workspace.css'
import './finish.css'

interface Ran { code: string; replay: Replay; wanted: string[] }

let steps: Promise<typeof import('./steps')> | null = null
/** What tells a program's steps, fetched when it is first needed. If it did not arrive it is asked for again. */
const recorder = () => (steps ??= import('./steps').catch(error => { steps = null; throw error }))

const printedLines = ({ printed }: { printed: string }) => (printed ? printed.replace(/\n$/, '').split('\n') : [])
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
    // Another try begins at the hole that is empty again.
    if (evaluation === 'unsubmitted' && was.current !== 'unsubmitted') setChosen(null)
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

  // The first hole is open from the start. Filling one opens the next that is empty, and the last stays open, so that its
  // answers can still be changed.
  const next = put.indexOf(null)
  const hole = chosen ?? (next < 0 ? null : next)
  const filled = useRef(false)
  // The answers of the next hole take the place of these, and the focus with them.
  useEffect(() => {
    if (filled.current && document.activeElement === document.body) root.current?.querySelector<HTMLElement>('[role=radio][tabindex="0"]')?.focus({ preventScroll: true })
    filled.current = false
  }, [put])
  const fill = (at: number, says: string | null) => {
    filled.current = true
    const now = put.map((one, i) => (i === at ? says : one))
    context.setAnswer({ value: { put: now } satisfies RunCodeAnswer, evaluation: 'unsubmitted' })
    setChosen(says === null || !now.includes(null) ? at : null)
  }

  const most = useRef<HTMLDivElement>(null)
  const lineNow = frame && !over ? frame.line : null
  // In a program longer than its window, the line that runs, what was wrong and the hole that is open are always in sight.
  useEffect(() => {
    const see = (what: string) => most.current?.querySelector(what)
    ;(see('[data-here]') ?? see('.sx-hole[data-look=again]') ?? see('.sx-hole[data-open]'))?.closest('.sx-run-line')?.scrollIntoView?.({ block: 'nearest' })
  }, [hole, judged, lineNow, playing])

  const moving = playing || starting
  /** In the runs between the first and the last the light lies still over all that is inside the loop. */
  const sweep = playing && !!seen && !over && isMiddle(seen.replay, at)
  const first = input.code.split('\n').findIndex(line => line.trim()) + 1
  const turns = seen?.replay.turns ?? 0
  const place = starting ? 'The start' : !seen ? '' : over || !frame ? (turns ? `Ran ${turns} ${turns === 1 ? 'time' : 'times'}` : 'The end') : !turns ? `Line ${frame.line}` : frame.turn ? `Run ${frame.turn} of ${turns}` : 'The start'
  const told = !seen || playing || !judged ? '' : over ? `${turns ? `${place}. ` : ''}The end. It printed ${printed.join(', ') || 'nothing'}.`
    : `${place}, line ${frame!.line}.${frame!.beside[frame!.line] ? ` ${frame!.beside[frame!.line]!.name} is ${frame!.beside[frame!.line]!.value}.` : ''}`

  const line = starting ? first : frame && !over ? frame.line : null
  return (
    <div ref={root} className="sx-work sx-finish" data-testid="page-run-code" data-judged={judged ? evaluation : undefined}>
      <div className="sx-work-left">
        <section className="sx-finish-asked sx-work-window" aria-label="Question"><Question text={input.prompt} /></section>
        <section className="sx-finish-code sx-work-window" aria-label="Code" style={{ '--count': input.code.trimEnd().split('\n').length } as CSSProperties}>
          <div ref={most} className="sx-finish-most">
            <Program input={input} put={put} hole={judged || moving ? null : hole} mark={judged ? evaluation : null} running={moving}
              line={line} band={sweep ? seen!.replay.inside : null} held={canStep && !playing && frame && !over ? frame.beside[frame.line] : undefined} onHole={judged || moving ? undefined : setChosen} />
          </div>
          <div className="sx-console-keys">
            {judged || moving
              ? <RunKeys place={place} moving={moving} fresh={!seen} back={!!seen && at > 0} on={!!seen && !over} onGo={go} onRun={again} />
              : <AnswerKeys holes={input.holes} put={put} hole={hole} onHole={setChosen} onFill={fill} />}
          </div>
        </section>
      </div>
      <section className="sx-work-window" aria-label="Output">
        <Output open printed={printed} wanted={over && !playing ? seen!.wanted : null}
          said={seen || starting ? null : !judged ? 'Press Check to run it.' : failed ? 'The program could not run. Check your connection and try again.' : 'Run it to see what it prints.'}
          onLine={canStep && !playing ? line => goTo(frames.findIndex(one => one.printed.length > line)) : undefined} />
      </section>
      {context.onFoot ? <div className="sx-foot-bar-slot" ref={context.onFoot} /> : null}
      <p className="sx-sr" role="status">{told}</p>
    </div>
  )
}
