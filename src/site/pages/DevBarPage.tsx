import { useEffect, useRef, useState } from 'react'
import { Row } from '../shell/row/Row'
import { World } from '../shell/World'
import { CapsuleControl } from '../ui/tabs/CapsuleControl'
import './devBar.css'

const LIGHTS = [
  { value: 'plate', label: 'Plate' },
  { value: 'lamp', label: 'Lamp' },
  { value: 'swell', label: 'Swell' },
] as const
const SPEEDS = [
  { value: '1', label: 'Full Speed' },
  { value: '0.25', label: 'A Quarter' },
  { value: '0.1', label: 'A Tenth' },
] as const

/** The row of places on its landscape, to play with: its house pulled off by hand, slowed down, and lit in three ways. */
export function DevBarPage() {
  const stage = useRef<HTMLDivElement>(null)
  const [path, setPath] = useState('/library')
  const [open, setOpen] = useState(true)
  const [held, setHeld] = useState<number>()
  const [light, setLight] = useState<(typeof LIGHTS)[number]['value']>('plate')
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]['value']>('1')
  const home = path === '/'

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
        <Row
          path={path}
          open={open}
          held={held}
          onOpen={next => {
            setHeld(undefined)
            setOpen(next)
          }}
          onNavigate={to => {
            setHeld(undefined)
            setOpen(true)
            setPath(to)
          }}
        />
      </div>
      <div className="sx-dev-bar-tools">
        <label>
          <span>The House Divides</span>
          <input type="range" min={0} max={1.06} step={0.005} value={held ?? (home ? 0 : 1)} onChange={event => { setPath(path === '/' ? '/library' : path); setHeld(Number(event.target.value)) }} />
          <output>{(held ?? (home ? 0 : 1)).toFixed(2)}</output>
        </label>
        <CapsuleControl ariaLabel="Speed" choices={SPEEDS} value={speed} onChange={setSpeed} />
        <CapsuleControl ariaLabel="Light" choices={LIGHTS} value={light} onChange={setLight} />
      </div>
    </div>
  )
}
