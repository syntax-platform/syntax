// The length of a course, dragged. The bar behind the knob is a night sky that gets deeper, fuller and faster the
// longer the course is, and stands still a moment after it is let go.
import { useEffect, useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { LENGTH, LENGTHS, QUESTIONS, type Length } from '@syntax-platform/course/first-questions'
import { prefersReducedMotion } from '../../../core/theme/reducedMotion'
import { LengthSky } from './lengthSky'

const LAST = LENGTHS.length - 1
/** Each step is shorter than the one before: far apart where most courses are, close together at the end few should reach. */
const STOPS: Record<Length, number> = { short: 0, medium: 0.32, long: 0.6, 'very-long': 0.81, extreme: 1 }
const at = (length: Length) => STOPS[length]
const nearest = (place: number) => LENGTHS.reduce((best, length) => (Math.abs(at(length) - place) < Math.abs(at(best) - place) ? length : best))
/** The knob follows the finger and leans to the nearest stop. */
function leaning(finger: number) {
  const length = nearest(finger)
  const stop = at(length)
  const next = LENGTHS[LENGTHS.indexOf(length) + (finger < stop ? -1 : 1)]
  if (!next) return stop
  const half = Math.abs(at(next) - stop) / 2
  const away = (finger - stop) / half
  return stop + Math.sign(away) * Math.abs(away) ** 1.7 * half
}

export function LengthSlider({ value, labelledBy, disabled, onPass, onSettle }: {
  value: Length
  labelledBy: string
  disabled?: boolean
  /** A stop went by under the finger. */
  onPass(length: Length): void
  /** The finger, or a key, chose one. */
  onSettle(length: Length): void
}) {
  const bar = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const knob = useRef<HTMLSpanElement>(null)
  const sky = useRef<LengthSky | null>(null)
  const held = useRef<{ id: number; left: number; run: number; grip: number; passed: Length } | null>(null)
  const first = useRef(value)

  useEffect(() => {
    const made = new LengthSky(canvas.current!, knob.current!, at(first.current), prefersReducedMotion())
    sky.current = made
    const size = new ResizeObserver(([entry]) => made.resize(entry!.contentRect.width, entry!.contentRect.height))
    size.observe(bar.current!)
    return () => { size.disconnect(); made.stop(); sky.current = null }
  }, [])
  useEffect(() => { if (!held.current) sky.current?.glideTo(at(value)) }, [value])

  const fingerAt = (x: number) => {
    const { left, run, grip } = held.current!
    return Math.min(1, Math.max(0, (x - grip - left) / run))
  }
  const follow = (x: number) => {
    const place = leaning(fingerAt(x))
    sky.current?.follow(place)
    const next = nearest(place)
    if (next === held.current!.passed) return
    held.current!.passed = next
    sky.current?.burst()
    onPass(next)
  }
  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled || !event.isPrimary || event.button !== 0) return
    const box = event.currentTarget.getBoundingClientRect()
    const wide = knob.current!.offsetWidth
    const edge = (box.height - knob.current!.offsetHeight) / 2
    const run = box.width - wide - edge * 2
    const left = box.left + edge + wide / 2
    const off = event.clientX - (left + at(value) * run)
    held.current = { id: event.pointerId, left, run, grip: Math.abs(off) <= wide / 2 ? off : 0, passed: value }
    event.currentTarget.setPointerCapture(event.pointerId)
    event.currentTarget.dataset.held = ''
    sky.current?.wake()
    follow(event.clientX)
  }
  const move = (event: PointerEvent<HTMLDivElement>) => { if (held.current?.id === event.pointerId) follow(event.clientX) }
  const up = (event: PointerEvent<HTMLDivElement>) => {
    if (held.current?.id !== event.pointerId) return
    const chosen = held.current.passed
    held.current = null
    delete event.currentTarget.dataset.held
    sky.current?.glideTo(at(chosen))
    onSettle(chosen)
  }
  const choose = (length: Length) => {
    if (disabled || length === value) return
    onSettle(length)
    sky.current?.glideTo(at(length))
    sky.current?.burst()
  }
  const key = (event: KeyboardEvent) => {
    const now = LENGTHS.indexOf(value)
    const to = { ArrowRight: now + 1, ArrowUp: now + 1, PageUp: now + 1, ArrowLeft: now - 1, ArrowDown: now - 1, PageDown: now - 1, Home: 0, End: LAST }[event.key]
    if (to === undefined || disabled) return
    event.preventDefault()
    choose(LENGTHS[Math.min(LAST, Math.max(0, to))]!)
  }

  return (<>
    <div ref={bar} className="fq-bar" role="slider" tabIndex={disabled ? -1 : 0} aria-labelledby={labelledBy} aria-disabled={disabled || undefined}
      aria-valuemin={0} aria-valuemax={LAST} aria-valuenow={LENGTHS.indexOf(value)} aria-valuetext={`${LENGTH[value].name}${value === 'extreme' ? ` (${QUESTIONS.notAdvised})` : ''}, ${LENGTH[value].minutes} minutes`}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}>
      {LENGTHS.map(length => <i key={length} style={{ '--at': at(length) } as CSSProperties} />)}
      <canvas ref={canvas} aria-hidden="true" />
      <span ref={knob} className="fq-knob" aria-hidden="true" />
    </div>
    {/* The slider says these itself to a screen reader. */}
    <div className="fq-names" aria-hidden="true">
      {LENGTHS.map(length => <span key={length} style={{ '--at': at(length) } as CSSProperties} data-on={length === value || undefined} onClick={() => choose(length)}>{LENGTH[length].name}{length === 'extreme' ? <small>({QUESTIONS.notAdvised})</small> : null}</span>)}
    </div>
  </>)
}
