// The words after a program. The program stands there as it ended, with its values and its screen, and the line the
// words speak of is lit.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { lineOfPart, type ExplainProgramInput } from '@syntax-platform/course'
import { logWarn } from '../../../core/log'
import { Rich } from '../core/Rich'
import { replayOf } from './replay'
import { Program, Screen } from './RunCode'
import type { Told } from './steps'

export function ExplainProgramPage({ input }: { input: ExplainProgramInput }) {
  const root = useRef<HTMLDivElement>(null)
  const [read, setRead] = useState(0)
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
    import('./steps').then(({ knownSteps, stepsOf }) => knownSteps(input.code) ?? stepsOf(input.code)).then(
      done => { if (!gone) setTold(done) },
      error => { logWarn('lesson', 'lesson.run_failed', String(error)); if (!gone) setFailed(true) },
    )
    return () => { gone = true }
  }, [here, input.code])

  const end = told && replayOf(input.code, told).frames.at(-1)
  return (
    <div ref={root} className="sx-run-said" data-testid="page-explain-program" style={{ '--lines': input.code.split('\n').length } as CSSProperties}>
      <div className="sx-run-still">
        <Program input={{ ...input, holes: [] }} put={[]} hole={null} mark={null} line={lineOfPart(input.code, input.parts[read]!.on)} beside={end?.beside ?? {}} quick />
        <Screen printed={end?.printed ?? []} fresh={false} wanted={null} count={end?.printed.length ?? 0} over idle={failed ? 'The program could not run. Check your connection.' : null} />
      </div>
      <div className="sx-page-text" data-testid="page-text" onKeyDown={event => {
        const by = { ArrowDown: 1, ArrowUp: -1 }[event.key]
        if (!by) return
        event.preventDefault()
        setRead(now => Math.max(0, Math.min(input.parts.length - 1, now + by)))
      }}>
        {input.parts.map((part, i) => (
          <button key={i} type="button" className="sx-run-part" aria-pressed={i === read} onClick={() => setRead(i)} onFocus={() => setRead(i)} onPointerEnter={event => { if (event.pointerType === 'mouse') setRead(i) }}>
            <Rich text={part.say} />
          </button>
        ))}
      </div>
    </div>
  )
}
