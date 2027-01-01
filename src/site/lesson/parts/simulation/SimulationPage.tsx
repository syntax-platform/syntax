// A PhET simulation that is changed until it shows what is asked. Its file is ours to serve (scripts/simulations.mjs), and
// it runs shut in: it cannot read anything of Syntax. It says when somebody takes hold of it, and on Check what stands in
// it now (inside.ts in the course package). The course core judges that, like any other answer.
import { useEffect, useRef, useState } from 'react'
import { Check, Maximize2, X } from 'lucide-react'
import { simulationAt, SimulationAnswer, type SimulationInput } from '@syntax-platform/course'
import { Button, IconButton } from '../../../ui/action'
import { Key } from '../../../ui/key'
import type { PageContext } from '../../../course/pageTypes'
import { LessonWords } from '../core/LessonWords'
import { Question } from '../core/Question'
import { addressOf } from './ahead'
import './simulation.css'

/** A slow phone needs several seconds for 3 MB of program. After this it is not coming. */
const PATIENCE_MS = 30_000
/** It answers in a few milliseconds, unless it is in the middle of something long. */
const ANSWERS_MS = 2000

/** What the frame said, or null for anything that is not a message of ours or of PhET's own start. */
function heardFrom(data: unknown): { said: 'open' | 'touched' } | { said: 'now'; now: SimulationAnswer['now'] } | null {
  if (typeof data !== 'string') return null
  let told: { type?: unknown; syntax?: unknown; now?: unknown }
  try { told = JSON.parse(data) ?? {} } catch { return null }
  if (told.type === 'load') return { said: 'open' }
  if (told.syntax === 'touched') return { said: 'touched' }
  const read = told.syntax === 'now' ? SimulationAnswer.shape.now.safeParse(told.now) : null
  return read?.success ? { said: 'now', now: read.data } : null
}

const Steps = ({ steps }: { steps: string[] }) => (
  <ol className="sx-simulation-steps">{steps.map((step, i) => <li key={i}><LessonWords text={step} /></li>)}</ol>
)

/** The question and the steps stand beside it or around it, and over it when it fills the screen. */
export function SimulationPage({ input, context }: { input: SimulationInput; context: PageContext }) {
  const { title, screen } = simulationAt(input)!
  const { answer: { evaluation, value }, beforeCheck, setAnswer, showAnswer, press } = context
  const over = evaluation === 'correct' || evaluation === 'revealed'
  const touched = (value as SimulationAnswer | undefined)?.touched === true
  // Shown the answer, or read again later, it opens at the goal. Got right, it stays the way the learner left it.
  const [atGoal, setAtGoal] = useState(over)
  if (evaluation === 'revealed' && !atGoal) setAtGoal(true)
  const [attempt, setAttempt] = useState(0)
  const opening = `${attempt}${atGoal ? ' at the goal' : ''}`
  const [standing, setStanding] = useState<{ opening: string; is: 'open' | 'failed' } | null>(null)
  const state = standing?.opening === opening ? standing.is : 'opening'
  const [address, setAddress] = useState('')
  const wanted = addressOf(input, atGoal)
  // Turning the sound on or off later does not open it again.
  if (address.split('#')[1] !== wanted.split('#')[1]) setAddress(wanted)

  const [large, setLarge] = useState(false)
  const whole = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const grow = useRef<HTMLButtonElement>(null)
  const shrink = useRef<HTMLButtonElement>(null)
  const waiting = useRef<((now: SimulationAnswer['now']) => void) | null>(null)

  // To move it again under a wrong answer is trying again.
  const settled = over || (touched && evaluation !== 'incorrect-retry')
  const latest = useRef({ over, settled, touched, setAnswer })
  useEffect(() => { latest.current = { over, settled, touched, setAnswer } })
  useEffect(() => {
    const heard = ({ source, data }: MessageEvent) => {
      if (!source || source !== frame.current?.contentWindow) return
      const said = heardFrom(data)
      if (!said) return
      const now = latest.current
      const answer = (next: SimulationAnswer) => now.setAnswer({ value: next, evaluation: 'unsubmitted' })
      if (said.said === 'now') waiting.current?.(said.now)
      else if (said.said === 'touched') { if (!now.settled) answer({ now: {}, touched: true }) }
      else {
        setStanding({ opening, is: 'open' })
        // It starts again, so what was done to it before is gone.
        if (!now.over && now.touched) answer({ now: {}, touched: false })
      }
    }
    const late = setTimeout(() => setStanding(now => (now?.opening === opening ? now : { opening, is: 'failed' })), PATIENCE_MS)
    window.addEventListener('message', heard)
    return () => { clearTimeout(late); window.removeEventListener('message', heard) }
  }, [opening])

  useEffect(() => {
    beforeCheck?.(() => new Promise<boolean>(done => {
      const answered = (now: SimulationAnswer['now']) => {
        clearTimeout(late)
        waiting.current = null
        latest.current.setAnswer({ value: { now, touched: true }, evaluation: 'unsubmitted' })
        done(true)
      }
      const late = setTimeout(() => answered({}), ANSWERS_MS)
      waiting.current = answered
      // It is shut in, so it has no address of its own to name here.
      frame.current?.contentWindow?.postMessage('{"syntax":"look"}', '*')
    }))
    return () => beforeCheck?.(null)
  }, [beforeCheck])

  // It stays where it is in the page, because a frame that is moved starts again. The top layer lifts it over everything.
  const resize = (to: boolean) => {
    const box = whole.current
    if (!box) return
    if (to) { box.popover = 'manual'; box.showPopover?.() }
    else { box.hidePopover?.(); box.removeAttribute('popover') }
    setLarge(to)
  }
  const was = useRef(false)
  useEffect(() => {
    if (large !== was.current) (large ? shrink : grow).current?.focus()
    was.current = large
  }, [large])
  useEffect(() => {
    if (!large) return
    const leave = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      resize(false)
    }
    window.addEventListener('keydown', leave, true)
    return () => window.removeEventListener('keydown', leave, true)
  }, [large])

  return (
    <div className="sx-lesson-group sx-simulation-page" data-testid="page-simulation">
      <Question text={input.prompt} />
      <figure className="sx-simulation" data-testid="simulation" data-state={state}>
        <div ref={whole} className="sx-simulation-whole" data-large={large || undefined}>
          {large && (
            <div className="sx-simulation-bar">
              <div className="sx-simulation-asked"><LessonWords text={input.prompt} /></div>
              <div className="sx-simulation-acts">
                {!over && press && (
                  <Key tone="white" size="small" width="words" waiting={!touched} aria-label="Check" className="sx-simulation-check" onClick={() => { if (touched) { resize(false); press() } }}>
                    <Check aria-hidden="true" /><span className="sx-simulation-check-word">Check</span>
                  </Key>
                )}
                <IconButton ref={shrink} aria-label="Close Full Screen" onClick={() => resize(false)}><X aria-hidden="true" /></IconButton>
              </div>
              <Steps steps={input.steps} />
            </div>
          )}
          <div className="sx-simulation-stage">
            {state === 'failed' ? (
              <div className="sx-simulation-failed" role="alert">
                <p>{navigator.onLine ? 'The simulation did not open.' : 'You are offline, so the simulation cannot open.'} {over ? 'You can go on without it.' : 'Try again, or see the answer and go on.'}</p>
                <div>
                  <Button onClick={() => setAttempt(attempt + 1)}>Try Again</Button>
                  {!over && <Button variant="outline" onClick={() => showAnswer?.()}>Show Answer</Button>}
                </div>
              </div>
            ) : (
              <iframe key={opening} ref={frame} src={address} title={`${title}: ${screen.title}, a simulation`} sandbox="allow-scripts" />
            )}
            {state === 'open' && (
              <figcaption className="sx-simulation-credit">
                <a href="https://phet.colorado.edu" target="_blank" rel="noreferrer">PhET</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>
              </figcaption>
            )}
          </div>
        </div>
        <div className="sx-simulation-foot">
          {state !== 'failed' && <button ref={grow} type="button" className="sx-simulation-grow" onClick={() => resize(true)}><Maximize2 aria-hidden="true" />Full Screen</button>}
        </div>
      </figure>
      <Steps steps={input.steps} />
    </div>
  )
}
