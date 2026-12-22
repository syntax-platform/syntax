// What every study stands on: a stage of 600 by 450, handles a finger, a mouse or the arrow keys can move, and a
// drawing loop that rests while the stage is out of sight.
import { useEffect, useRef, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject } from 'react'
import { usePrefersReducedMotion } from '../../site/ui/useMedia'

export const WIDE = 600
export const TALL = 450

export interface Point { x: number; y: number }
export const clamp = (value: number, least: number, most: number) => Math.min(most, Math.max(least, value))

const pointAt = (event: { clientX: number; clientY: number }, box: DOMRect): Point => ({
  x: ((event.clientX - box.left) / box.width) * WIDE,
  y: ((event.clientY - box.top) / box.height) * TALL,
})

export function Stage({ night, label, children, stageRef }: { night?: boolean; label: string; children: ReactNode; stageRef?: RefObject<HTMLDivElement | null> }) {
  return <div ref={stageRef} className="sx-study-stage" data-night={night || undefined} role="group" aria-label={label}>{children}</div>
}

export function Drawing({ children }: { children: ReactNode }) {
  return <svg className="sx-study-drawing" viewBox={`0 0 ${WIDE} ${TALL}`} aria-hidden="true">{children}</svg>
}

interface HandleProps {
  at: Point
  label: string
  /** Where it stands, in words, for a screen reader. */
  says: string
  onMove: (to: Point) => void
  /** How far one press of an arrow key goes. */
  step?: number
  /** For a handle that goes round or in steps: one press of an arrow key, on (1) or back (-1). */
  onStep?: (by: 1 | -1) => void
  tone?: 'plain' | 'right'
  children?: ReactNode
}

export function Handle({ at, label, says, onMove, step = 12, onStep, tone = 'plain', children }: HandleProps) {
  // The stage is measured once, as the finger goes down.
  const held = useRef<{ box: DOMRect; off: Point } | null>(null)
  const down = (event: PointerEvent<HTMLDivElement>) => {
    const stage = event.currentTarget.closest('.sx-study-stage')
    if (!stage || event.button !== 0) return
    const box = stage.getBoundingClientRect()
    const from = pointAt(event, box)
    held.current = { box, off: { x: at.x - from.x, y: at.y - from.y } }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (!held.current) return
    const to = pointAt(event, held.current.box)
    onMove({ x: to.x + held.current.off.x, y: to.y + held.current.off.y })
  }
  const up = () => { held.current = null }
  const key = (event: KeyboardEvent<HTMLDivElement>) => {
    const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key]
    if (!by) return
    event.preventDefault()
    if (onStep) onStep(by[0]! > 0 || by[1]! < 0 ? 1 : -1)
    else onMove({ x: at.x + by[0]!, y: at.y + by[1]! })
  }
  return (
    <div
      className="sx-study-handle"
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuenow={Math.round(at.x)}
      aria-valuetext={says}
      data-tone={tone}
      style={{ left: `${(at.x / WIDE) * 100}%`, top: `${(at.y / TALL) * 100}%` }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onKeyDown={key}
    >
      <span>{children}</span>
    </div>
  )
}

/** Runs while the stage is on screen and `on` is true. With reduced motion, only what the visitor started runs. */
export function useFrames(stage: RefObject<HTMLElement | null>, draw: (seconds: number, now: number) => void, on: boolean, ambient = false) {
  const calm = usePrefersReducedMotion()
  const latest = useRef(draw)
  latest.current = draw
  const running = on && !(ambient && calm)
  useEffect(() => {
    const element = stage.current
    if (!running || !element || typeof IntersectionObserver === 'undefined') return
    let frame = 0
    let last = 0
    const tick = (now: number) => {
      latest.current(last ? Math.min(0.04, (now - last) / 1000) : 0.016, now / 1000)
      last = now
      frame = requestAnimationFrame(tick)
    }
    const watcher = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame)
      last = 0
      if (entry?.isIntersecting) frame = requestAnimationFrame(tick)
    })
    watcher.observe(element)
    return () => {
      watcher.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [stage, running])
}

/** What is under the stage: what to do or what happened, and the study's own controls. */
export function Foot({ say, done, children }: { say: string; done?: boolean; children?: ReactNode }) {
  return (
    <div className="sx-study-foot">
      <p role="status" data-done={done || undefined}>{say}</p>
      {children ? <div className="sx-study-controls">{children}</div> : null}
    </div>
  )
}

export function Slider({ label, value, min, max, step, onChange, says, style }: {
  label: string; value: number; min: number; max: number; step: number; onChange: (value: number) => void; says?: string; style?: CSSProperties
}) {
  return (
    <label className="sx-study-slider" style={style}>
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} aria-valuetext={says} onChange={event => onChange(Number(event.target.value))} />
      <output>{says ?? value}</output>
    </label>
  )
}
