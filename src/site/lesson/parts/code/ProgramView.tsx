// A program that is shown, with its values and its screen. Beside words it stands as it does once it has run, and the
// line that is spoken of is lit. Above a question it waits, and Check runs it.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { RotateCcw } from 'lucide-react'
import { linesOfPart, type PartName, type ProgramFigure } from '@syntax-platform/course'
import { logWarn } from '../../../core/log'
import type { PageContext } from '../../../course/pageTypes'
import { isMiddle, replayOf, type Replay } from './replay'
import { Program, roomFor, Screen } from './RunCode'
import type { Told } from './steps'
import { usePlayback } from './usePlayback'

const NONE: number[] = []

/** Whether the page is the one on screen. A page made ready behind another runs nothing until it is. */
function useHere(root: RefObject<HTMLElement | null>) {
  const [here, setHere] = useState(false)
  useLayoutEffect(() => {
    const stage = root.current?.closest('.sx-lesson-stage')
    const look = () => setHere(stage?.getAttribute('aria-hidden') !== 'true')
    look()
    if (!stage) return
    const watch = new MutationObserver(look)
    watch.observe(stage, { attributes: true, attributeFilter: ['aria-hidden'] })
    return () => watch.disconnect()
  }, [root])
  return here
}

export function ProgramView({ figure, lit }: { figure: ProgramFigure; lit?: PartName | null }) {
  const root = useRef<HTMLDivElement>(null)
  const [told, setTold] = useState<Told | null>(null)
  const [failed, setFailed] = useState(false)
  const here = useHere(root)
  useEffect(() => {
    if (!here) return
    let gone = false
    import('./steps').then(({ stepsOf }) => stepsOf(figure.code)).then(
      done => { if (!gone) setTold(done) },
      error => { if (gone) return; logWarn('lesson', 'lesson.run_failed', String(error)); setFailed(true) },
    )
    return () => { gone = true }
  }, [here, figure.code])

  const input = useMemo(() => ({ language: figure.language, code: figure.code, holes: [] }), [figure.language, figure.code])
  const end = told && replayOf(figure.code, told).frames.at(-1)
  return (
    <div ref={root} className="sx-run-still" data-testid="program" style={{ '--lines': figure.code.split('\n').length } as CSSProperties}>
      <Program input={input} put={[]} hole={null} mark={null} line={null} also={lit ? linesOfPart(figure.code, lit) : NONE} beside={end?.beside ?? {}} quick />
      <Screen printed={end?.printed ?? []} fresh={false} wanted={null} count={end?.printed.length ?? 0} over rows={Math.max(2, roomFor(figure.code))} idle={failed ? 'The program could not run. Check your connection.' : null} />
    </div>
  )
}

/** How long Check waits for a program that is still on its way. After that the answer is judged, and it runs when it comes. */
const LATEST = 1500

/** Above a question: nothing is given away until Check, and then the program answers it. */
export function AskedProgram({ figure, context }: { figure: ProgramFigure; context: PageContext }) {
  const { beforeCheck, answer: { evaluation } } = context
  const { code, language } = figure
  const judged = evaluation !== 'unsubmitted'
  const root = useRef<HTMLDivElement>(null)
  const here = useHere(root)
  const { at, playing, play, gone } = usePlayback()
  const [replay, setReplay] = useState<Replay | null>(null)
  const [failed, setFailed] = useState(false)
  // A page opened again after it was answered shows how it ended.
  const [ran, setRan] = useState(judged)
  const [was, setWas] = useState(evaluation)
  if (was !== evaluation) {
    setWas(evaluation)
    if (!judged) setRan(false)
  }

  const coming = useRef<Promise<Replay | null> | null>(null)
  /** What the program does, or null where it could not run. That is asked again the next time. */
  const load = useCallback(() => (coming.current ??= import('./steps').then(({ stepsOf }) => stepsOf(code)).then(told => {
    const next = replayOf(code, told)
    setReplay(next)
    setFailed(false)
    return next
  }).catch(error => {
    coming.current = null
    if (gone.current) return null
    setFailed(true)
    logWarn('lesson', 'lesson.run_failed', String(error))
    return null
  })), [code, gone])
  useEffect(() => { if (here) void load() }, [here, load])

  const run = useCallback(async (next: Replay | null) => {
    if (!next || gone.current) return
    setRan(true)
    await play(next)
  }, [gone, play])
  useEffect(() => {
    beforeCheck?.(async () => {
      await run(await Promise.race([load(), new Promise<null>(late => { setTimeout(late, LATEST, null) })]))
      return true
    })
    return () => beforeCheck?.(null)
  }, [beforeCheck, load, run])
  useEffect(() => {
    if (!judged || ran) return
    let left = false
    void load().then(next => { if (!left) void run(next) })
    return () => { left = true }
  }, [judged, ran, load, run])

  const input = useMemo(() => ({ language, code, holes: [] }), [language, code])
  const frames = replay?.frames ?? []
  const shown = ran && replay ? replay : null
  const over = !!shown && (!playing || at >= frames.length)
  const frame = shown ? (over ? frames.at(-1) : frames[at]) : undefined
  const printed = frame?.printed ?? []
  const sweep = !!shown && !over && isMiddle(shown, at)
  return (
    <div ref={root} className="sx-run-asked" data-testid="program" style={{ '--lines': code.split('\n').length } as CSSProperties}>
      <Program input={input} put={[]} hole={null} mark={null} line={frame && !over ? frame.line : null} beside={frame?.beside ?? {}} quick={sweep} band={sweep ? shown.inside : null} />
      <Screen printed={printed} fresh={!over && !sweep && at > 0 && printed.length > frames[at - 1]!.printed.length} wanted={null} count={shown ? frames.at(-1)?.printed.length ?? 0 : 0} over={over} rows={roomFor(code)}
        idle={shown ? null : failed && judged ? 'The program could not run. Check your connection.' : 'What it prints comes here'}>
        {over && judged ? (
          <button type="button" className="sx-run-replay" aria-label="Run Again" data-testid="run-again" onClick={() => void run(replay)}><RotateCcw aria-hidden="true" /></button>
        ) : null}
      </Screen>
      <p className="sx-sr" role="status">{over && judged ? `The program printed ${printed.join(', ') || 'nothing'}.` : ''}</p>
    </div>
  )
}
