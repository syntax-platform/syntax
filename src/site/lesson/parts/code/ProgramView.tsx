// A program that is shown. Beside words it is only read, and the lines that are spoken of are lit. Above a question it
// waits, and Check runs it.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { RotateCcw } from 'lucide-react'
import { linesOfPart, type PartName, type ProgramFigure } from '@syntax-platform/course'
import { logWarn } from '../../../core/log'
import type { PageContext } from '../../../course/pageTypes'
import { isMiddle, replayOf, type Replay } from './replay'
import { Console, Output, Program } from './Console'
import { usePlayback } from './usePlayback'

const NONE: never[] = []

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

/** Beside words: only read, with the lines that are spoken of in a lighter band. */
export function ProgramView({ figure, lit }: { figure: ProgramFigure; lit?: PartName | null }) {
  const input = useMemo(() => ({ language: figure.language, code: figure.code, holes: [] }), [figure.language, figure.code])
  return (
    <div className="sx-run-still" data-testid="program">
      <Console><Program input={input} put={NONE} about={lit ? linesOfPart(figure.code, lit) : NONE} /></Console>
    </div>
  )
}

/** The empty screen has one height for every program, so it gives nothing away and nothing moves when it fills. */
const SCREEN = 3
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
    <div ref={root} className="sx-run-asked" data-testid="program">
      <Console output={
        <Output open printed={printed} rows={SCREEN} said={shown ? null : !judged ? 'Press Check to run it' : failed ? 'The program could not run. Check your connection.' : null}
          action={over && judged ? <button type="button" className="sx-output-again" aria-label="Run Again" data-testid="run-again" onClick={() => void run(replay)}><RotateCcw aria-hidden="true" /></button> : null} />
      }>
        <Program input={input} put={NONE} running={!!shown && !over} line={frame && !over ? frame.line : null} band={sweep ? shown.inside : null} />
      </Console>
      <p className="sx-sr" role="status">{over && judged ? `The program printed ${printed.join(', ') || 'nothing'}.` : ''}</p>
    </div>
  )
}
