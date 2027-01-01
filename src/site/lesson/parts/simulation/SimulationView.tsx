// A PhET simulation, and what to do with it. Its file is ours to serve (scripts/simulations.mjs), and it runs shut in: it
// cannot read anything of Syntax, and it tells nobody that it was opened.
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Maximize2, X } from 'lucide-react'
import { simulationAt, type SimulationFigure } from '@syntax-platform/course'
import { readSoundPreference } from '../../../settings/settingsModel'
import { Button, IconButton } from '../../../ui/action'
import { LessonWords } from '../core/LessonWords'
import './simulation.css'

/** A slow phone needs several seconds for 3 MB of program. After this it is not coming. */
const PATIENCE_MS = 30_000

function addressOf({ name, screen, set, hide }: SimulationFigure): string {
  const { version, screen: { n } } = simulationAt({ name, screen })!
  const asked = new URLSearchParams({ syntax: JSON.stringify({ set, hide }), screens: String(n), homeScreen: 'false', allowLinks: 'false', yotta: 'false', audio: readSoundPreference() ? 'enabled' : 'muted' })
  return `${import.meta.env.BASE_URL}simulations/${name}-${version}.html?${asked}&postMessageOnLoad`
}

/** How wide the name is that PhET writes at the left of its bar, in the 16 px Arial of a bar 768 wide. Its credit stands after it. */
function nameWidth(title: string, screenTitle: string): number {
  const pen = document.createElement('canvas').getContext('2d')
  if (!pen) return 300
  pen.font = '16px Arial'
  return Math.ceil(pen.measureText(title === screenTitle ? title : `${title} — ${screenTitle}`).width)
}

const Steps = ({ steps }: { steps: string[] }) => (
  <ol className="sx-simulation-steps">{steps.map((step, i) => <li key={i}><LessonWords text={step} /></li>)}</ol>
)

/** The steps stand beside it or under it, and over it when it fills the screen. */
export function SimulationView({ figure }: { figure: SimulationFigure }) {
  const { title, screen } = simulationAt(figure)!
  const [address] = useState(() => addressOf(figure))
  const [state, setState] = useState<'opening' | 'open' | 'failed'>('opening')
  const [attempt, setAttempt] = useState(0)
  const [large, setLarge] = useState(false)
  const whole = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const grow = useRef<HTMLButtonElement>(null)
  const shrink = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const heard = (event: MessageEvent) => {
      if (event.source === frame.current?.contentWindow && typeof event.data === 'string' && event.data.includes('"type":"load"')) setState('open')
    }
    const late = setTimeout(() => setState(now => (now === 'opening' ? 'failed' : now)), PATIENCE_MS)
    window.addEventListener('message', heard)
    return () => { clearTimeout(late); window.removeEventListener('message', heard) }
  }, [attempt])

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
    <>
      <figure className="sx-simulation" data-testid="simulation" data-state={state}>
        <div ref={whole} className="sx-simulation-whole" data-large={large || undefined}>
          {large && (
            <div className="sx-simulation-bar">
              <Steps steps={figure.steps} />
              <IconButton ref={shrink} aria-label="Close Full Screen" onClick={() => resize(false)}><X aria-hidden="true" /></IconButton>
            </div>
          )}
          <div className="sx-simulation-stage">
            {state === 'failed' ? (
              <div className="sx-simulation-failed" role="alert">
                <p>{navigator.onLine ? 'The simulation did not open.' : 'You are offline, so the simulation cannot open.'} You can still read on without it.</p>
                <Button onClick={() => { setState('opening'); setAttempt(attempt + 1) }}>Try Again</Button>
              </div>
            ) : (
              <iframe key={attempt} ref={frame} src={address} title={`${title}: ${screen.title}, a simulation`} sandbox="allow-scripts" />
            )}
            {state === 'open' && (
              <figcaption className="sx-simulation-credit" style={{ '--name': nameWidth(title, screen.title) } as CSSProperties}>
                <a href="https://phet.colorado.edu" target="_blank" rel="noreferrer">PhET</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>
              </figcaption>
            )}
          </div>
        </div>
        <div className="sx-simulation-foot">
          {state !== 'failed' && <button ref={grow} type="button" className="sx-simulation-grow" onClick={() => resize(true)}><Maximize2 aria-hidden="true" />Full Screen</button>}
        </div>
      </figure>
      <Steps steps={figure.steps} />
    </>
  )
}
