// A small program, run line by line: the line that runs is lit, a value stands beside the line that set it, and what is
// printed comes under the program. Without a hole the learner has typed what it prints, and it runs once that is right.
// With holes the answers for the open one are beside it, and Check runs what they made. Then they go through it by hand.
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as KeyPress } from 'react'
import { holeOptions, printsTheSame, withHoles, type PageDoc, type RunCodeAnswer, type RunCodeInput } from '@syntax-platform/course'
import type { Standing } from '@syntax-platform/course/parts/core/contract'
import { logWarn } from '../../../core/log'
import type { PageContext } from '../../../course/pageTypes'
import { usePhone } from '../../../ui/useMedia'
import { AnswerTile, lineOf, rowsOf, type TileLook } from '../core/AnswerTile'
import { useGlad } from '../core/glad'
import { Question } from '../core/Question'
import { Again, apart, Console, Output, Program, sized, TurnTable } from './Console'
import type { Told } from './steps'
import { isMiddle, replayOf, turnsOf, type Replay } from './replay'
import { TypedLine } from './TypedLine'
import { usePlayback } from './usePlayback'

/** What is printed stands beside the word Output on a phone, if it is no longer than this. */
const SHORT = 9
interface Ran { code: string; replay: Replay; wanted: string[] }

let steps: Promise<typeof import('./steps')> | null = null
/** What tells a program's steps, fetched when it is first needed. If it did not arrive it is asked for again. */
const recorder = () => (steps ??= import('./steps').catch(error => { steps = null; throw error }))

const printedLines = ({ printed }: { printed: string }) => (printed ? printed.replace(/\n$/, '').split('\n') : [])
/** A program that starts within this time has no need to say so. */
const SLOW = 400
const STANDING: Partial<Record<string, Standing>> = { correct: 'right', revealed: 'shown', 'incorrect-retry': 'wrong-retry' }
const OVER = '[role="menu"], [role="dialog"], input, textarea, [contenteditable="true"], [role="radio"]'

export function RunCodePage({ page, context }: { page: PageDoc; context: PageContext }) {
  const input = page.input as RunCodeInput
  const { evaluation, value } = context.answer
  const answer = value as RunCodeAnswer | undefined
  const put = answer?.put ?? input.holes.map(() => null)
  /** No hole: what it prints is typed, and a wrong answer runs nothing, because the run would say the right one. */
  const reads = !input.holes.length, typed = answer?.typed ?? ''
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
  const run = async (source: string, ended = false) => {
    if (busy.current) return
    busy.current = true
    const late = setTimeout(setStarting, SLOW, true)
    try {
      // Without a runner the answer is still judged, by what stands in the holes.
      const wanted = await goodSteps()
      const mine = source === right ? wanted : await (await recorder()).stepsOf(source)
      if (mine.stopped?.name === 'NoRunner') throw new Error(mine.stopped.message)
      const next = { code: source, replay: replayOf(source, mine), wanted: printedLines(wanted) }
      if (gone.current) return
      clearTimeout(late)
      setFailed(false)
      setRan(next)
      setStarting(false)
      if (ended) setAt(next.replay.frames.length)
      else await play(next.replay)
    } catch (error) {
      if (gone.current) return
      setFailed(true)
      logWarn('lesson', 'lesson.run_failed', String(error))
    } finally {
      clearTimeout(late)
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
  const begun = reads ? !!typed : put.some(one => one !== null)
  useEffect(() => {
    if (begun) goodNow.current().catch(() => undefined)
  }, [begun])
  const runNow = useRef(run)
  runNow.current = run

  const { beforeCheck } = context
  const held = reads && !printsTheSame(typed, input.worked!.prints)
  const answerNow = useRef(context.setAnswer)
  answerNow.current = context.setAnswer
  const putNow = useRef(put)
  putNow.current = put
  useEffect(() => {
    beforeCheck?.(() => (code === null || held ? null : (async () => {
      // Found while the learner's own program plays, so the reply waits for nothing.
      const [first] = await Promise.all([firstNow.current().catch(() => undefined), runNow.current(code)])
      if (first !== undefined) answerNow.current({ value: { put: putNow.current, first } satisfies RunCodeAnswer, evaluation: 'unsubmitted' })
      return true
    })()))
    return () => beforeCheck?.(null)
  }, [beforeCheck, code, held])

  // An answer that is shown is a program too, and it runs. A page opened again after it was answered shows how it ended.
  const was = useRef(evaluation)
  useEffect(() => { if (judged && code !== null && !held) void runNow.current(code, true) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (evaluation === 'revealed' && was.current !== 'revealed') void runNow.current(right)
    // Another try begins at the hole that is empty again.
    if (evaluation === 'unsubmitted' && was.current !== 'unsubmitted') {
      setChosen(null)
      if (reads) setRan(null)
    }
    was.current = evaluation
  }, [evaluation, right, reads])

  const goTo = (frame: number) => { if (seen && !playing) setAt(Math.max(0, Math.min(frames.length, frame))) }
  const go = (by: number) => goTo(at + by)
  const again = () => {
    if (code === null || playing) return
    void (seen ? play(seen.replay) : run(code))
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
  // answers can still be changed. Once it is checked, the answers are those of the first mistake.
  const next = put.indexOf(null)
  const missed = input.holes.findIndex((one, i) => put[i] !== one.answer)
  const hole = (judged ? null : chosen) ?? (next >= 0 ? next : missed >= 0 ? missed : input.holes.length - 1)
  const filled = useRef(false)
  // The answers of the next hole take the place of these, and the focus with them.
  useEffect(() => {
    if (filled.current && document.activeElement === document.body) root.current?.querySelector<HTMLElement>('[role=radio][tabindex="0"]')?.focus({ preventScroll: true })
    filled.current = false
  }, [put])
  const fill = (says: string) => {
    filled.current = true
    const now = put.map((one, i) => (i === hole ? says : one))
    context.setAnswer({ value: { put: now } satisfies RunCodeAnswer, evaluation: 'unsubmitted' })
    setChosen(now.includes(null) ? null : hole)
  }

  const moving = playing || starting
  const open = !!seen || starting || (judged && failed)
  const lineNow = frame && !over ? frame.line : null
  // On a page that scrolls, the line that runs and then the output are always in sight.
  useEffect(() => {
    if (!open) return
    root.current?.querySelector(playing ? '[data-here]' : '.sx-output')?.scrollIntoView?.({ block: 'nearest' })
  }, [open, lineNow, playing])

  /** In the runs between the first and the last the light lies still over all that is inside the loop. */
  const sweep = playing && !!seen && !over && isMiddle(seen.replay, at)
  const turns = seen?.replay.turns ?? 0
  const place = !seen ? '' : over || !frame ? (turns ? `Ran ${turns} ${turns === 1 ? 'time' : 'times'}` : '') : !turns ? `Line ${frame.line}` : frame.turn ? `Run ${frame.turn} of ${turns}` : 'The start'
  const told = !seen || playing || !judged ? '' : over ? `${turns ? `${place}. ` : ''}The end. It printed ${printed.join(', ') || 'nothing'}.`
    : `${place}, line ${frame!.line}.${frame!.beside[frame!.line] ? ` ${frame!.beside[frame!.line]!.name} is ${frame!.beside[frame!.line]!.value}.` : ''}`
  const wanted = over && !playing ? seen!.wanted : null
  const all = frames.at(-1)?.printed ?? []

  const turnByTurn = useMemo(() => (seen ? turnsOf(seen.replay) : null), [seen])
  const beside = !seen || !frame ? undefined : reads ? frame.beside : canStep && !playing && !over && frame.beside[frame.line] ? { [frame.line]: frame.beside[frame.line]! } : undefined

  const phone = usePhone()
  const id = useId()
  const glad = useGlad(evaluation === 'correct')
  const options = reads ? [] : holeOptions(input.holes[hole]!)
  const picked = put[hole] ?? null
  const choices = options.map(says => ({ label: `\`${says}\`` }))
  const lookOf = (says: string): TileLook | undefined => {
    const right = says === input.holes[hole]!.answer
    if (!judged) return says === picked ? 'picked' : undefined
    if (evaluation === 'incorrect-retry') return says !== picked ? undefined : right ? 'right' : 'again'
    return right ? (evaluation === 'correct' ? 'right' : 'shown') : 'quiet'
  }
  const onKey = (event: KeyPress<HTMLDivElement>) => {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
    if (!by || event.altKey || event.ctrlKey || event.metaKey) return
    event.preventDefault()
    const tiles = [...event.currentTarget.querySelectorAll<HTMLElement>('[role=radio]')]
    tiles[(tiles.indexOf(document.activeElement as HTMLElement) + by + tiles.length) % tiles.length]!.focus()
  }
  const stop = Math.max(0, options.indexOf(picked ?? ''))
  return (
    <div ref={root} className="sx-page-choose sx-lesson-group sx-one" data-testid="page-run-code" data-judged={judged ? evaluation : undefined} data-ran={open || undefined}>
      <Question id={id} text={input.prompt} />
      <div className="sx-page-figure">
        <div className="sx-run" style={sized(input.code)}>
          <Console output={open ? (
            <Output printed={printed} wanted={wanted} rows={Math.max(1, all.length + (wanted && apart(all, wanted) === all.length && all.length < wanted.length ? 1 : 0))}
              said={seen ? null : starting ? 'Starting Python' : 'The program could not run. Check your connection and try again.'}
              level={!!turnByTurn && all.length === 1 && all[0]!.length <= SHORT}
              turns={turnByTurn && <TurnTable turns={turnByTurn} at={at} onGo={canStep && !playing ? goTo : undefined} />}
              onLine={canStep && !playing ? line => goTo(frames.findIndex(one => one.printed.length > line)) : undefined}>
              {judged || seen ? <Again off={moving} onRun={again} {...(seen && { place, back: at > 0, on: !over, onGo: go })} /> : null}
            </Output>
          ) : null}>
            <Program input={input} put={put} hole={judged || moving ? null : hole} mark={judged ? evaluation : null} running={moving} line={lineNow} band={sweep ? seen!.replay.inside : null}
              beside={beside} tells={reads} onHole={judged || moving ? undefined : setChosen} />
          </Console>
        </div>
      </div>
      {reads ? (
        <div className="sx-part">
          <TypedLine prints={input.worked!.prints} typed={typed} missed={answer?.missed} standing={moving ? 'checking' : STANDING[evaluation] ?? 'working'}
            onType={says => context.setAnswer({ value: { put: [], typed: says, missed: evaluation === 'incorrect-retry' ? typed : answer?.missed } satisfies RunCodeAnswer, evaluation: 'unsubmitted' })} />
        </div>
      ) : <div key={hole} className="sx-page-choices" {...rowsOf(choices, phone, phone)} style={{ ...glad, '--longest': Math.max(...choices.map(choice => lineOf(choice.label))) } as CSSProperties} role="radiogroup" aria-label={input.holes.length > 1 ? `Hole ${hole + 1}` : undefined} aria-labelledby={input.holes.length > 1 ? undefined : id} onKeyDown={onKey}>
        {options.map((says, i) => {
          const look = lookOf(says)
          return <AnswerTile key={says} role="radio" look={look} checked={says === picked} closed={moving || (look !== undefined && look !== 'picked')} tabIndex={i === stop ? 0 : -1} testId={`run-option-${i + 1}`} onPress={() => { context.cue?.('select'); fill(says) }} label={choices[i]!.label} />
        })}
      </div>}
      <p className="sx-sr" role="status">{told}</p>
    </div>
  )
}
