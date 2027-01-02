// Change something and see what follows: how it is drawn. What follows, whether the goal can be reached and what is
// still wrong are all worked out in the course package (lesson-types/change-and-see).
import { useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { aimsOf, chanceAt, circuitOf, kindOfControl, labelOf, meets, resultsAt, sayAim, sayValue, signFor, startSetting, stopsOfControl, TRIES, type ChangeAndSeeControl, type ChangeAndSeeInput, type PageDoc, type Setting } from '@syntax-platform/course'
import type { PageContext } from '../../../course/pageTypes'
import { Cross, Tick } from '../core/Marks'
import { Question } from '../core/Question'
import { Rich } from '../core/Rich'
import { SEEN, Slider } from '../core/Slider'
import type { HoldCue } from '../core/useHold'
import { Bowl, Chance, colourOf, Fraction } from './Bowl'
import { Build, tintOf } from './Build'
import { Circuit } from './Circuit'
import { drawnOf, isAt, isLevelling, type Drawn, type Mark } from './drawn'
import { ballsOf, partsOf } from './parts'
import { SceneView } from './Scene'
import { sceneOf } from './scenes'
import { Thing } from './Thing'
import { Tries, useTries } from './Tries'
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
  /** Which hand it follows: a handle that goes from stop to stop, one that runs freely, or a switch. */
  const [by, setBy] = useState<'stops' | 'free' | 'switch'>('stops')
  const flip = (name: string) => {
    context.cue?.('select')
    setBy('switch')
    set(name, latest.current[name] !== true)
  }

  /** What the goal asks of a result, as it stands beside it. */
  const asked = (name: string): Asked[] => aimsOf(input).flatMap(aim => (aim?.name === name ? [{ says: sayAim(input, aim), met: meets(aim, results[name]!) }] : []))
  const net = circuitOf(input)
  const chance = chanceAt(input, setting)
  const tries = useTries(chance, () => context.cue?.('step'))
  const whole = useRef<HTMLDivElement>(null)
  const slide = (control: ChangeAndSeeControl, next: number) => {
    if (locked || latest.current[control.name] === next) return
    setBy(stopsOfControl(control).length > SEEN ? 'free' : 'stops')
    set(control.name, next)
  }
  /** A number that comes exactly to its line is heard to land there. */
  const slid: HoldCue = name => context.cue?.(name === 'step' && !covered && onLine(resultsAt(input, latest.current)) ? 'drop' : name)
  const scene = sceneOf(input)
  const things = net || scene ? [] : drawnOf(input, setting)
  const level = isLevelling(input, things)
  const best = useBest(input, results, covered)
  const played = things.find(one => one.name === input.play)
  const marked = (one: Drawn) => {
    const most = best(one.name)
    return most ? [most] : one.marks.map(at => ({ ...at, met: mark ? aimsOf(input).some(aim => aim?.name === one.name && aim.value === at.at && meets(aim, results[one.name]!)) : undefined }))
  }
  const balls = ballsOf(input)
  const [only] = things
  const built = things.length === 1 && (only!.look === 'coins' || only!.look === 'column') && only!.low === 0 ? only! : null
  // Switches alone are keys to press. Among sliders each is one more line, in the author's order.
  const lined = input.controls.some(control => kindOfControl(control) === 'number')
  const switches = net || lined ? [] : input.controls.filter(control => kindOfControl(control) === 'switch')
  const others = scene || net ? [] : lined ? input.controls : input.controls.filter(control => kindOfControl(control) !== 'switch')
  /** A control and what it makes have one colour. */
  const tinted = (control: ChangeAndSeeControl) => (balls ? colourOf(labelOf(control), input.controls.indexOf(control)) : { 'data-tint': tintOf(built ? input.controls.indexOf(control) : 0) })
  /** The one picture stands exactly at the line, where the learner brought it. */
  const drawnOne = built ?? (balls && played ? played : null)
  const onLine = (now: Setting) => !!drawnOne?.marks.some(at => !at.asks && isAt(at, Number(now[drawnOne.name])))
  const atStart = useRef(setting)
  const there = !covered && setting !== atStart.current && onLine(results)
  const said = input.results.map(result => `${labelOf(result)}: ${typeof results[result.name] === 'boolean' ? (results[result.name] ? 'lit' : 'dark') : `${signFor(results[result.name]) === '≈' ? 'about ' : ''}${sayValue(results[result.name]!, result.unit)}`}.`).join(' ')
  const longest = Math.max(1, ...others.map(control => labelOf(control).length))
  const rows = (switches.length ? 1.4 : 0) + others.length + (chance === null ? 0 : 1)

  return (
    <div ref={whole} className="sx-see sx-lesson-group" data-by={by} style={{ '--rows': others.length + (chance === null ? 0 : 1), '--name': longest } as CSSProperties} data-testid="page-change-and-see" data-mark={mark} data-beside={rows >= 4 ? '' : undefined} role="group" aria-labelledby={id}>
      <Question text={input.prompt} id={id} />

      {net ? <Circuit input={input} net={net} setting={setting} locked={locked} mark={mark} covered={covered} asked={asked} onFlip={flip} /> : scene ? (
        <SceneView scene={scene} input={input} setting={setting} results={results} locked={locked} mark={mark} cue={context.cue} onSet={set} />
      ) : built ? (
        <div className="sx-see-one sx-part" data-result={built.name}>
          <Build drawn={built} value={Number(results[built.name])} parts={partsOf(input, built.name, setting) ?? [{ of: 0, label: built.label, size: Number(results[built.name]), most: built.high }]} marks={marked(built)} covered={covered} there={there} />
        </div>
      ) : balls && played ? (
        <div className="sx-see-one sx-draws sx-part" data-result={played.name}>
          <Bowl balls={balls} counts={balls.count(setting)} />
          <Fraction balls={balls} counts={balls.count(setting)} value={Number(results[played.name])} says={sayValue(results[played.name]!, played.unit)} label={played.label} />
          <Chance chance={chance!} balls={balls} marks={marked(played).map(one => ({ ...one, at: played.unit === '%' ? one.at : one.at * 100 }))} rounds={tries.rounds} there={there} />
        </div>
      ) : (
        <div className="sx-see-stage sx-part" data-many={things.length > 2 ? '' : undefined} data-crowd={things.length > 4 ? '' : undefined} style={{ '--count': things.length + (chance === null ? 0 : 1.6) } as CSSProperties}>
          {things.map((drawn, i) => (
            <Thing key={drawn.name} drawn={drawn} value={results[drawn.name]!} says={covered ? '?' : sayValue(results[drawn.name]!, drawn.unit)} covered={covered} tint={i} of={things.length} level={level} best={best(drawn.name)} met={mark ? at => aimsOf(input).some(aim => aim?.name === drawn.name && aim.value === at && meets(aim, results[drawn.name]!)) : undefined}>
              {/* The question says what is asked. Once it is checked, each part says whether it is there. */}
              {mark && !drawn.marks.length ? <Goal asked={asked(drawn.name)} mark={mark} /> : null}
            </Thing>
          ))}
          {chance === null ? null : <Tries rounds={tries.rounds} />}
        </div>
      )}

      {switches.length || others.length || chance !== null ? (
        <div className="sx-see-controls sx-see-lined">
          {switches.length ? (
            <div className="sx-see-switches" data-many={switches.length > 1 ? switches.length : undefined}>
              {switches.map(control => (
                <button key={control.name} type="button" role="switch" aria-checked={setting[control.name] === true} disabled={locked} className="sx-key-tile sx-see-switch" data-control={control.name} onClick={() => flip(control.name)}>
                  <span className="sx-see-switch-name"><Rich text={labelOf(control)} />{mark ? <Goal asked={asked(control.name)} mark={mark} /> : null}</span>
                  <span className="sx-see-track" aria-hidden="true"><i /></span>
                </button>
              ))}
            </div>
          ) : null}
          {others.map(control => (kindOfControl(control) === 'switch'
            ? <Flip key={control.name} control={control} on={setting[control.name] === true} locked={locked} tint={tinted(control)} onFlip={() => flip(control.name)}>{mark ? <Goal asked={asked(control.name)} mark={mark} /> : null}</Flip>
            : kindOfControl(control) === 'choice'
            ? <Choice key={control.name} control={control} value={setting[control.name]!} locked={locked} onPick={next => { context.cue?.('select'); set(control.name, next) }} />
            : <Amount key={control.name} control={control} value={setting[control.name] as number} locked={locked} tint={tinted(control)} cue={slid} onChange={next => slide(control, next)} />))}
          {chance === null ? null : <button type="button" className="sx-key-tile sx-see-try" onClick={() => { context.cue?.('select'); tries.go(whole.current) }}>Try It {TRIES} Times</button>}
        </div>
      ) : null}
      <p className="sx-page-said" aria-live="polite">{covered ? 'Press Check to see what follows.' : evaluation === 'unsubmitted' ? said : ''}</p>
    </div>
  )
}

/** Asked for the most or the least, a line stays where the learner has got it to, like the bar of a high jump. */
function useBest(input: ChangeAndSeeInput, results: Setting, covered: boolean) {
  const got = useRef<Record<string, number>>({})
  return (name: string): Mark | undefined => {
    const aim = aimsOf(input).find(one => one?.name === name && one.best)
    if (!aim || covered) return undefined
    const now = Number(results[name])
    const before = got.current[name] ?? now
    const at = aim.best === 'most' ? Math.max(before, now) : Math.min(before, now)
    got.current[name] = at
    return at === now ? undefined : { at, says: `${aim.best === 'most' ? 'Most' : 'Least'} so far` }
  }
}

export function Goal({ asked, mark }: { asked: readonly Asked[]; mark: string | undefined }) {
  if (!asked.length) return null
  const met = asked.every(one => one.met)
  return (
    <span className="sx-see-goal" data-met={mark ? met : undefined}>
      {mark ? <i aria-hidden="true">{met ? <Tick /> : <Cross />}</i> : null}
      {asked.map(one => one.says).join(', ')}
    </span>
  )
}

type Tint = Record<`data-${string}`, string | undefined>

/** A switch among sliders: one more line, with the piece it brings in its own colour. */
function Flip({ control, on, locked, tint, onFlip, children }: { control: ChangeAndSeeControl; on: boolean; locked: boolean; tint: Tint; onFlip(): void; children: ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={on} disabled={locked} className="sx-see-flip" data-control={control.name} {...tint} onClick={onFlip}>
      <span className="sx-slider-name"><Rich text={labelOf(control)} /></span>
      <span className="sx-see-track" aria-hidden="true"><i />{children}</span>
    </button>
  )
}

function Amount({ control, value, locked, tint, cue, onChange }: { cue: HoldCue; control: ChangeAndSeeControl; value: number; locked: boolean; tint: Tint; onChange(value: number): void }) {
  const stops = stopsOfControl(control) as number[]
  const at = stops.indexOf(value)
  const label = labelOf(control)
  const step = (by: number) => (
    <button type="button" className="sx-see-step" data-leaves-enter="" disabled={locked || stops[at + by] === undefined} aria-label={`${label}, one step ${by < 0 ? 'down' : 'up'}`} onClick={() => { onChange(stops[at + by]!); cue('step') }}>
      <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d={by < 0 ? 'M4.5 10h11' : 'M4.5 10h11M10 4.5v11'} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
    </button>
  )
  const fine = stops.length > FINE
  return (
    <div className="sx-see-amount" data-control={control.name} {...tint}>
      {/* The slider goes from stop to stop, so its last one is always one the page can use. */}
      <Slider label={label} says={sayValue(value, control.unit)} min={0} max={stops.length - 1} step={1} value={at} disabled={locked} cue={cue} onChange={next => onChange(stops[next]!)} before={fine ? step(-1) : null} after={fine ? step(1) : null} />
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
  const longest = Math.max(...choices.map(choice => (typeof choice === 'number' ? sayValue(choice, control.unit) : choice as string).length))
  return (
    <div className="sx-see-choice" data-control={control.name}>
      <span className="sx-slider-name" id={id}><Rich text={labelOf(control)} /></span>
      <div ref={group} role="radiogroup" aria-labelledby={id} className="sx-see-options" data-four={choices.length === 4 ? (longest < 6 ? 'short' : longest < 9 ? 'mid' : '') : undefined} style={{ '--each': `${Math.min(18, Math.max(4, longest))}ch` } as CSSProperties} onKeyDown={onKeyDown}>
        {choices.map(choice => (
          <button key={String(choice)} type="button" role="radio" aria-checked={choice === value} tabIndex={choice === value ? 0 : -1} disabled={locked} className="sx-key-tile sx-see-option" data-look={choice === value ? 'picked' : undefined} onClick={() => onPick(choice)}>
            {typeof choice === 'number' ? sayValue(choice, control.unit) : <Rich text={choice} />}
          </button>
        ))}
      </div>
    </div>
  )
}
