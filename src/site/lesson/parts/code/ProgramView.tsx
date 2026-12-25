// A program as it stands once it has run, with its values and its screen. The line that is spoken of is lit.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { linesOfPart, type PartName, type ProgramFigure } from '@syntax-platform/course'
import { logWarn } from '../../../core/log'
import { replayOf } from './replay'
import { Program, Screen } from './RunCode'
import type { Told } from './steps'

const NONE: number[] = []

export function ProgramView({ figure, lit }: { figure: ProgramFigure; lit?: PartName | null }) {
  const root = useRef<HTMLDivElement>(null)
  const [told, setTold] = useState<Told | null>(null)
  const [failed, setFailed] = useState(false)
  const [here, setHere] = useState(false)

  // A page made ready behind another runs nothing until it is the one on screen.
  useLayoutEffect(() => {
    const stage = root.current?.closest('.sx-lesson-stage')
    const look = () => setHere(stage?.getAttribute('aria-hidden') !== 'true')
    look()
    if (!stage) return
    const watch = new MutationObserver(look)
    watch.observe(stage, { attributes: true, attributeFilter: ['aria-hidden'] })
    return () => watch.disconnect()
  }, [])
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
      <Screen printed={end?.printed ?? []} fresh={false} wanted={null} count={end?.printed.length ?? 0} over idle={failed ? 'The program could not run. Check your connection.' : null} />
    </div>
  )
}
