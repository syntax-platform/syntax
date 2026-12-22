import { useEffect, useRef, useState } from 'react'
import { BackArrow } from '../shell/BackArrow'
import type { Way } from '../shell/row/halves'
import { Row } from '../shell/row/Row'
import { TheS } from '../shell/TheS'
import { World } from '../shell/World'
import { Button } from '../ui/action'
import { CapsuleControl } from '../ui/tabs/CapsuleControl'
import './devBar.css'

const WAYS = [
  { value: 'strokes', label: 'Two Strokes, in Use' },
  { value: 'flight', label: 'Straight There' },
  { value: 'drawn', label: 'Drawn Again' },
] as const satisfies readonly { value: Way; label: string }[]
const LIGHTS = [
  { value: 'plate', label: 'Plate, in Use' },
  { value: 'lamp', label: 'Lamp' },
  { value: 'swell', label: 'Swell' },
] as const
const SPEEDS = [
  { value: '1', label: 'Full Speed' },
  { value: '0.25', label: 'A Quarter' },
  { value: '0.1', label: 'A Tenth' },
] as const

/** The bar on its landscape, to play with: how the S comes apart and closes, slowed down, the light, and the way back on pages further in. */
export function DevBarPage() {
  const stage = useRef<HTMLDivElement>(null)
  const [path, setPath] = useState('/')
  const [open, setOpen] = useState(true)
  const [held, setHeld] = useState<number>()
  const [way, setWay] = useState<Way>('strokes')
  const [light, setLight] = useState<(typeof LIGHTS)[number]['value']>('plate')
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]['value']>('1')
  const home = path === '/'
  const go = (to: string) => {
    setHeld(undefined)
    setOpen(true)
    setPath(to)
  }

  useEffect(() => {
    if (speed === '1') return
    let frame = 0
    const slow = () => {
      for (const animation of stage.current?.getAnimations({ subtree: true }) ?? []) if (animation.playbackRate !== Number(speed)) animation.playbackRate = Number(speed)
      frame = requestAnimationFrame(slow)
    }
    slow()
    return () => cancelAnimationFrame(frame)
  }, [speed])

  return (
    <div className="sx-dev-bar">
      <h1>The Bar</h1>
      <div ref={stage} className="sx-dev-bar-stage sx-shell" data-place={home ? 'home' : 'page'} data-ground="none" data-light-kind={light}>
        <World live={false} />
        {!home && <div className="sx-dev-bar-page" />}
        <span className="sx-dev-bar-corner" data-out={home || undefined}><span className="sx-shell-mark">{!home && <TheS />}</span></span>
        <Row path={path} open={open} held={held} way={way} onOpen={setOpen} onNavigate={go} />
      </div>
      <div className="sx-dev-bar-tools">
        <Button variant="primary" onClick={() => go(home ? '/library' : '/')}>{home ? 'To the Library' : 'To Home'}</Button>
        <CapsuleControl ariaLabel="Speed" choices={SPEEDS} value={speed} onChange={setSpeed} />
        <CapsuleControl ariaLabel="How the Halves Go" choices={WAYS} value={way} onChange={setWay} />
        <CapsuleControl ariaLabel="Light" choices={LIGHTS} value={light} onChange={setLight} />
        <label>
          <span>The House Divides</span>
          <input type="range" min={0} max={1.06} step={0.005} value={held ?? (home ? 0 : 1)} onChange={event => { if (home) setPath('/library'); setHeld(Number(event.target.value)) }} />
          <output>{(held ?? (home ? 0 : 1)).toFixed(2)}</output>
        </label>
      </div>
      <h2>The Way Back on Pages Further In</h2>
      <Back name="a. The Arrow and the Name Are One Button, in Use"><span className="sx-shell-mark"><TheS /></span><BackArrow name="Profile" onBack={() => {}} /></Back>
      <Back name="b. The S Turns into the Arrow. Press It"><Turning /></Back>
      <Back name="c. The Page Stands at the End of the Row, and Its Cross Closes It" end><span className="sx-shell-mark"><TheS /></span></Back>
    </div>
  )
}

function Back({ name, end = false, children }: { name: string; end?: boolean; children: React.ReactNode }) {
  return (
    <section className="sx-dev-back" aria-label={name}>
      <h3>{name}</h3>
      <div className="sx-shell">
        <World live={false} />
        <div className="sx-dev-back-start sx-shell-start">{children}</div>
        <div className="sx-dev-back-row">
          <span>Library</span><span>Community</span><span>Create</span>
          {end && <button type="button" className="sx-dev-back-end">Profile<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5L19 19M19 5L5 19" /></svg></button>}
        </div>
      </div>
    </section>
  )
}

/** Both halves of the S are drawn in along their own line, and out again as the arrow. */
function Turning() {
  const [arrow, setArrow] = useState(true)
  return (
    <button type="button" className="sx-dev-turning" data-arrow={arrow || undefined} onClick={() => setArrow(!arrow)}>
      <svg viewBox="13 13 38 38" aria-hidden="true">
        <path className="sx-dev-turning-hook" d="M46 17.5H25.25a7.25 7.25 0 0 0 0 14.5H32.15" pathLength={1} />
        <path className="sx-dev-turning-hook" d="M18 46.5H38.75a7.25 7.25 0 0 0 0-14.5H31.85" pathLength={1} />
        <path className="sx-dev-turning-line" d="M50 32H22" pathLength={1} />
        <path className="sx-dev-turning-line" d="M33 17L19 32L33 47" pathLength={1} />
      </svg>
      <span>Profile</span>
    </button>
  )
}
