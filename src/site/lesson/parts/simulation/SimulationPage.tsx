// A PhET simulation that is changed until it shows what is asked. Its file is ours to serve (scripts/simulations.mjs), and
// it runs shut in: it cannot read anything of Syntax. It says when somebody takes hold of it, and on Check what stands in
// it now (inside.ts in the course package). The course core judges that, like any other answer.
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown, ChevronUp, Maximize2, X } from 'lucide-react'
import { COLOURS, controlsOn, lineOn, simulationAt, SimulationAnswer, type Colours, type Control, type SimulationInput, type SimulationLine } from '@syntax-platform/course'
import { Button, IconButton } from '../../../ui/action'
import { Key } from '../../../ui/key'
import { CapsuleControl } from '../../../ui/tabs'
import { useShownTheme } from '../../../core/theme/colorMode'
import type { PageContext } from '../../../course/pageTypes'
import { bringIn } from '../code/bringIn'
import { LessonWords } from '../core/LessonWords'
import { Question } from '../core/Question'
import { addressOf } from './ahead'
import './simulation.css'

/** A slow phone needs several seconds for 3 MB of program. After this it is not coming. */
const PATIENCE_MS = 30_000
/** No browser keeps its program for a time without a network. */
const OFFLINE_MS = 3000
/** It answers in a few milliseconds, unless it is in the middle of something long. */
const ANSWERS_MS = 2000

/** What the frame said, or null for anything that is not a message of ours or of PhET's own start. */
function heardFrom(data: unknown): { said: 'open' | 'stands' | 'touched' } | { said: 'at'; at: SimulationAnswer['now'] } | { said: 'now'; now: SimulationAnswer['now'] } | null {
  if (typeof data !== 'string') return null
  let told: { type?: unknown; syntax?: unknown; now?: unknown; at?: unknown }
  try { told = JSON.parse(data) ?? {} } catch { return null }
  if (told.type === 'load') return { said: 'open' }
  if (told.syntax === 'touched') return { said: 'touched' }
  if (told.syntax === 'stands') return { said: 'stands' }
  if (told.syntax !== 'at' && told.syntax !== 'now') return null
  const read = SimulationAnswer.shape.now.safeParse(told[told.syntax])
  return !read.success ? null : told.syntax === 'at' ? { said: 'at', at: read.data } : { said: 'now', now: read.data }
}

const Steps = ({ steps }: { steps: string[] }) => (
  <ol className="sx-simulation-steps">{steps.map((step, i) => <li key={i}><LessonWords text={step} /></li>)}</ol>
)

/** A decimal is hard to stop on with a hand, so it can be typed. The box says what the hand does, and the other way round. */
function TypeIt({ label, unit, from, to, at, put, shut }: { label: string; unit: string; from: number; to: number; at: number | null; put: (to: number) => void; shut: boolean }) {
  const id = useId()
  const [writing, setWriting] = useState<string | null>(null)
  const number = Number(writing?.trim().replace(',', '.').replace('\u2212', '-') || NaN)
  const wrong = writing !== null && writing.trim() !== '' && !(number >= from && number <= to)
  return (
    <div className="sx-simulation-type">
      <label htmlFor={id}>{label}</label>
      <span data-wrong={wrong || undefined} data-unit={unit}>
        <input id={id} inputMode="decimal" autoComplete="off" readOnly={shut} aria-invalid={wrong || undefined} aria-describedby={wrong ? `${id}-range` : undefined}
          value={writing ?? (at === null ? '' : String(Number(at.toFixed(Math.abs(at) < 1 ? 3 : 1))))}
          onFocus={event => event.currentTarget.select()}
          onChange={({ target: { value } }) => {
            setWriting(value)
            const next = Number(value.trim().replace(',', '.').replace('\u2212', '-') || NaN)
            if (next >= from && next <= to) put(next)
          }}
          onBlur={() => setWriting(null)} />
        {unit}
      </span>
      {wrong && <small id={`${id}-range`} role="status">From {from} to {to}</small>}
    </div>
  )
}

const titled = (word: string) => word.replace(/(^|[- ])(.)/g, (_, gap: string, letter: string) => (gap === '-' ? ' ' : gap) + letter.toUpperCase())
function Controls({ controls, at, put, shut }: { controls: Control[]; at: SimulationAnswer['now']; put: (name: string, to: number | string) => void; shut: boolean }) {
  return controls.map(control => {
    const { name, label } = control, now = at[name]
    return 'of' in control
      ? <CapsuleControl key={name} className="sx-simulation-choose" ariaLabel={label} disabled={shut} value={String(now ?? '')} choices={control.of.map(value => ({ value, label: titled(value) }))} onChange={to => put(name, to)} />
      : <TypeIt key={name} {...control} at={typeof now === 'number' ? now : null} put={to => put(name, to)} shut={shut} />
  })
}

/** "CO2" with its 2 below the line. */
const Formula = ({ of }: { of: string }) => <span className="sx-simulation-formula">{of.split(/(\d+)/).map((part, i) => (i % 2 ? <sub key={i}>{part}</sub> : part))}</span>

/** An equation whose numbers are set in it, each part under what it is about in the picture. */
function LineOf({ line, at, put, shut, judged }: { line: SimulationLine; at: SimulationAnswer['now']; put: (name: string, to: number) => void; shut: boolean; judged: boolean }) {
  const whole = useRef<HTMLDivElement>(null)
  // The reply is about it, so it stays in view above the reply.
  useEffect(() => { if (judged) requestAnimationFrame(() => bringIn(whole.current)) }, [judged])
  return (
    <div ref={whole} className="sx-simulation-line" role="group" aria-label="The equation" style={{ gridTemplateColumns: line.map(({ wide }) => `minmax(0, ${wide}fr)`).join(' ') }}>
      {line.map(part => {
        if ('sign' in part) return <b key={part.sign} className="sx-simulation-sign">{part.sign}</b>
        const { name, formula, to, joined } = part, now = Number(at[name] ?? 1)
        const by = (step: number) => () => put(name, Math.min(to, Math.max(0, now + step)))
        return (
          <div key={name} className="sx-simulation-part" data-joined={joined || undefined}>
            <button type="button" tabIndex={-1} aria-label={`More ${formula}`} disabled={shut || now >= to} onClick={by(1)}><ChevronUp aria-hidden="true" /></button>
            <span>
              <input type="text" inputMode="numeric" role="spinbutton" autoComplete="off" aria-label={`Number of ${formula}`} aria-valuenow={now} aria-valuemin={0} aria-valuemax={to} readOnly={shut} value={now}
                onFocus={event => event.currentTarget.select()}
                onChange={({ target: { value } }) => { const typed = Number(value.slice(-1)); if (/\d$/.test(value) && typed <= to) put(name, typed) }}
                onKeyDown={event => {
                  const step = { ArrowUp: 1, ArrowDown: -1 }[event.key]
                  if (!step || shut) return
                  event.preventDefault()
                  by(step)()
                }} />
              <Formula of={formula} />
            </span>
            <button type="button" tabIndex={-1} aria-label={`Fewer ${formula}`} disabled={shut || now <= 0} onClick={by(-1)}><ChevronDown aria-hidden="true" /></button>
          </div>
        )
      })}
    </div>
  )
}

/** The colours of the page where the picture stands, for a drawing that wears them. */
function coloursAt(stage: Element): Colours {
  const worn = getComputedStyle(stage)
  return Object.fromEntries(COLOURS.map(name => [name, worn.getPropertyValue(`--wear-${name}`).trim()])) as Colours
}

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

  const alone = !!screen.stage
  const controls = controlsOn(input), line = lineOn(input)
  const [at, setAt] = useState<SimulationAnswer['now']>({})
  const tell = (said: object) => frame.current?.contentWindow?.postMessage(JSON.stringify(said), '*')
  const put = (name: string, to: number | string) => tell({ syntax: 'put', name, to })
  const theme = useShownTheme()
  const wear = useCallback(() => { if (alone && frame.current) tell({ syntax: 'wear', colours: coloursAt(frame.current) }) }, [alone])
  useEffect(wear, [wear, theme])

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
      else if (said.said === 'at') setAt(said.at)
      else if (said.said === 'touched') { if (!now.settled) answer({ now: {}, touched: true }) }
      // A drawing that stands alone is shown once it wears our colours, and not while PhET's own screen is still around it.
      else if (alone === (said.said === 'stands')) {
        wear()
        setStanding({ opening, is: 'open' })
        // It starts again, so what was done to it before is gone.
        if (!now.over && now.touched) answer({ now: {}, touched: false })
      }
    }
    const late = setTimeout(() => setStanding(now => (now?.opening === opening ? now : { opening, is: 'failed' })), navigator.onLine ? PATIENCE_MS : OFFLINE_MS)
    window.addEventListener('message', heard)
    return () => { clearTimeout(late); window.removeEventListener('message', heard) }
  }, [opening, alone, wear])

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

  const credit = (
    <figcaption className="sx-simulation-credit" data-at={screen.stage?.credit}>
      <a href="https://phet.colorado.edu" target="_blank" rel="noreferrer">PhET</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer" aria-label="CC BY 4.0">CC</a>
    </figcaption>
  )
  return (
    <div className="sx-lesson-group sx-simulation-page" data-testid="page-simulation">
      <Question text={input.prompt} />
      <figure className="sx-simulation" data-picture data-testid="simulation" data-state={state} data-alone={alone || undefined} data-line={line ? true : undefined}>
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
              <Controls controls={controls} at={at} put={put} shut={over} />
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
            {state === 'open' && credit}
          </div>
        </div>
        {line && <LineOf line={line} at={at} put={put} shut={over || state !== 'open'} judged={evaluation !== 'unsubmitted'} />}
        <div className="sx-simulation-foot">
          {!alone && state !== 'failed' && <button ref={grow} type="button" className="sx-simulation-grow" onClick={() => resize(true)}><Maximize2 aria-hidden="true" />Full Screen</button>}
        </div>
      </figure>
      <div className="sx-simulation-do" data-alone={alone || undefined}>
        <Steps steps={input.steps} />
        <Controls controls={controls} at={at} put={put} shut={over} />
      </div>
    </div>
  )
}
