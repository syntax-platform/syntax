// Change something and see what follows: how it is drawn. What follows, whether the goal can be reached and what is
// still wrong are all worked out in the course package (kinds/change-and-see).
import { useId, useRef, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { aimsOf, chanceAt, circuitOf, kindOfControl, labelOf, meets, resultsAt, sayAim, sayValue, spanOf, startSetting, stopsOfControl, type ChangeAndSeeControl, type ChangeAndSeeInput, type PageDoc, type Setting } from '@syntax-platform/course'
import type { PageContext } from '../../../course/pageTypes'
import { Cross, Tick } from '../core/Marks'
import { Rich } from '../core/Rich'
import { Slider } from '../core/Slider'
import { Circuit } from './Circuit'
import { Lamp } from './Lamp'
import { Tries } from './Tries'
import './change-and-see.css'

/** With more stops than this a thumb cannot be sure of one, so there are buttons for one step as well. */
const FINE = 24

export interface Asked { says: string; met: boolean }

export function ChangeAndSeePage({ page, context }: { page: PageDoc; context: PageContext }) {
  const input = page.input as ChangeAndSeeInput
  const { evaluation, value } = context.answer
  const setting = (value as Setting | undefined) ?? startSetting(input)
  const latest = useRef(setting)
  latest.current = setting
  const locked = evaluation === 'correct' || evaluation === 'revealed'
  const mark = evaluation === 'correct' ? 'right' : evaluation === 'revealed' ? 'shown' : evaluation === 'incorrect-retry' ? 'wrong' : undefined
  const results = resultsAt(input, setting)
  /** Worked out first, seen after: nothing on the page may say what follows until Check. */
  const covered = input.cover === true && evaluation === 'unsubmitted'
  const id = useId()

  const set = (name: string, next: Setting[string]) => {
    if (locked || latest.current[name] === next) return
    latest.current = { ...latest.current, [name]: next }
    context.setAnswer({ value: latest.current, evaluation: 'unsubmitted' })
  }
  const flip = (name: string) => {
    context.cue?.('select')
    set(name, latest.current[name] !== true)
  }

  /** What the goal asks of a result, as it stands beside it. */
  const asked = (name: string): Asked[] => aimsOf(input).flatMap(aim => (aim?.name === name ? [{ says: sayAim(input, aim), met: meets(aim, results[name]!) }] : []))
  const net = circuitOf(input)
  const chance = chanceAt(input, setting)
  const lamps = net ? [] : input.results.filter(({ name }) => typeof results[name] === 'boolean')
  const rows = input.results.filter(({ name }) => typeof results[name] !== 'boolean')
  const switches = net ? [] : input.controls.filter(control => kindOfControl(control) === 'switch')
  const others = input.controls.filter(control => kindOfControl(control) !== 'switch')
  const said = input.results.map(result => `${labelOf(result)}: ${typeof results[result.name] === 'boolean' ? (results[result.name] ? 'lit' : 'dark') : sayValue(results[result.name]!, result.unit)}.`).join(' ')

  return (
    <div className="sx-see" data-testid="page-change-and-see" data-mark={mark} role="group" aria-labelledby={id}>
      <p className="sx-page-prompt" id={id}><Rich text={input.prompt} /></p>

      <div className="sx-see-results" data-circuit={net ? '' : undefined}>
        {net ? <Circuit input={input} net={net} setting={setting} locked={locked} mark={mark} covered={covered} asked={asked} onFlip={flip} /> : null}
        {lamps.length ? (
          <div className="sx-see-lamps">
            {lamps.map(result => (
              <div key={result.name} className="sx-see-lamp" data-result={result.name}>
                <Lamp lit={!covered && results[result.name] === true} />
                <span className="sx-see-name"><Rich text={labelOf(result)} /></span>
                <Goal asked={asked(result.name)} mark={mark} />
              </div>
            ))}
          </div>
        ) : null}
        {rows.map(result => (
          <Row key={result.name} small={rows.length > 3 && !asked(result.name).length} label={labelOf(result)} name={result.name} says={covered ? '?' : sayValue(results[result.name]!, result.unit)} goal={<Goal asked={asked(result.name)} mark={mark} />}>
            {typeof results[result.name] === 'number' ? <Bar input={input} name={result.name} value={covered ? 0 : results[result.name] as number} /> : null}
          </Row>
        ))}
        {input.cover ? <p className="sx-see-cover" data-off={covered ? undefined : ''}>Work it out, then press Check to see.</p> : null}
        {/* Another chance is another game, so its count starts again. */}
        {chance === null ? null : <Tries key={chance} chance={chance} onTry={() => context.cue?.('select')} />}
      </div>

      {switches.length || others.length ? (
        <div className="sx-see-controls">
          {switches.length ? (
            <div className="sx-see-switches" data-many={switches.length > 2 ? '' : undefined}>
              {switches.map(control => (
                <button key={control.name} type="button" role="switch" aria-checked={setting[control.name] === true} disabled={locked} className="sx-key-tile sx-see-switch" data-control={control.name} onClick={() => flip(control.name)}>
                  <span className="sx-see-switch-name"><Rich text={labelOf(control)} /><Goal asked={asked(control.name)} mark={mark} /></span>
                  <span className="sx-see-track" aria-hidden="true"><i /></span>
                </button>
              ))}
            </div>
          ) : null}
          {others.map(control => (kindOfControl(control) === 'choice'
            ? <Choice key={control.name} control={control} value={setting[control.name]!} locked={locked} onPick={next => { context.cue?.('select'); set(control.name, next) }} />
            : <Amount key={control.name} control={control} value={setting[control.name] as number} locked={locked} onChange={next => set(control.name, next)} />))}
        </div>
      ) : null}
      <p className="sx-page-said" aria-live="polite">{evaluation === 'unsubmitted' && !covered ? said : ''}</p>
    </div>
  )
}

export function Goal({ asked, mark }: { asked: readonly Asked[]; mark: string | undefined }) {
  if (!asked.length) return null
  const met = asked.every(one => one.met)
  return (
    <span className="sx-see-goal" data-met={mark ? met : undefined}>
      {mark ? <i aria-hidden="true">{met ? <Tick /> : <Cross />}</i> : null}
      Goal: {asked.map(one => one.says).join(', ')}
    </span>
  )
}

function Row({ small, label, name, says, goal, children }: { small: boolean; label: string; name: string; says: string; goal: ReactNode; children: ReactNode }) {
  return (
    <div className="sx-see-row" data-small={small ? '' : undefined} data-result={name}>
      <span className="sx-see-name"><Rich text={label} /></span>
      <span className="sx-see-value">{says}</span>
      {small ? null : children}
      {goal}
    </div>
  )
}

/** A bar only where its length means something: it starts at zero, and the learner can change most of it. */
function Bar({ input, name, value }: { input: ChangeAndSeeInput; name: string; value: number }) {
  // Asked for the most, a bar that fills up would answer for the learner.
  if (aimsOf(input).some(aim => aim?.name === name && aim.best)) return null
  const [low, high] = spanOf(input, name) ?? [0, 0]
  if (low < 0 || high <= 0 || low / high > 0.7) return null
  const aims = aimsOf(input).filter(aim => aim?.name === name && typeof aim.value === 'number' && aim.op !== '!=' && aim.value <= high && aim.value >= 0)
  // A mark at the very start of the bar says nothing.
  if (aims.some(aim => (aim!.value as number) < high / 20)) return null
  return (
    <span className="sx-see-bar" aria-hidden="true">
      <span className="sx-see-fill"><i style={{ transform: `translateX(${(value / high - 1) * 100}%)` }} /></span>
      {aims.map((aim, i) => <b key={i} style={{ left: `${((aim!.value as number) / high) * 100}%` }} />)}
    </span>
  )
}

function Amount({ control, value, locked, onChange }: { control: ChangeAndSeeControl; value: number; locked: boolean; onChange(value: number): void }) {
  const stops = stopsOfControl(control) as number[]
  const at = stops.indexOf(value)
  const label = labelOf(control)
  const step = (by: number) => (
    <button type="button" className="sx-see-step" disabled={locked || stops[at + by] === undefined} aria-label={`${label}, one step ${by < 0 ? 'down' : 'up'}`} onClick={() => onChange(stops[at + by]!)}>
      <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d={by < 0 ? 'M4.5 10h11' : 'M4.5 10h11M10 4.5v11'} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
    </button>
  )
  return (
    <div className="sx-see-amount" data-control={control.name} data-fine={stops.length > FINE ? '' : undefined}>
      {/* The slider goes from stop to stop, so its last one is always one the page can use. */}
      <Slider label={label} says={sayValue(value, control.unit)} min={0} max={stops.length - 1} step={1} value={at} disabled={locked} onChange={next => onChange(stops[next]!)} />
      {stops.length > FINE ? <>{step(-1)}{step(1)}</> : null}
    </div>
  )
}

function Choice({ control, value, locked, onPick }: { control: ChangeAndSeeControl; value: Setting[string]; locked: boolean; onPick(value: Setting[string]): void }) {
  const id = useId()
  const group = useRef<HTMLDivElement>(null)
  const choices = control.choices!
  const onKeyDown = (event: KeyboardEvent) => {
    const step = ({ ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 } as Record<string, number>)[event.key]
    if (!step || locked) return
    event.preventDefault()
    const next = (choices.indexOf(value as string) + step + choices.length) % choices.length
    onPick(choices[next]!)
    group.current?.querySelectorAll<HTMLElement>('[role=radio]')[next]?.focus()
  }
  const longest = Math.max(...choices.map(choice => String(choice).length))
  return (
    <div className="sx-see-choice" data-control={control.name}>
      <span className="sx-slider-name" id={id}><Rich text={labelOf(control)} /></span>
      <div ref={group} role="radiogroup" aria-labelledby={id} className="sx-see-options" data-four={choices.length === 4 ? (longest < 6 ? 'short' : longest < 9 ? '' : undefined) : undefined} style={{ '--each': `${Math.min(18, Math.max(4, longest))}ch` } as CSSProperties} onKeyDown={onKeyDown}>
        {choices.map(choice => (
          <button key={String(choice)} type="button" role="radio" aria-checked={choice === value} tabIndex={choice === value ? 0 : -1} disabled={locked} className="sx-key-tile sx-see-option" data-look={choice === value ? 'picked' : undefined} onClick={() => onPick(choice)}>
            {typeof choice === 'number' ? sayValue(choice, control.unit) : <Rich text={choice} />}
          </button>
        ))}
      </div>
    </div>
  )
}
