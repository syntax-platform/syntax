// Sema at the centre of a tilted orbit of subject planets. Drag or flick to spin it: it coasts, then
// settles with one planet at the front, waits there a moment, and turns slowly again. Point at a
// planet to bring it forward even from behind Sema; press one to try its question. On a touch
// screen the first tap brings a planet to the front and offers its question, the second opens it.
//
// Every frame writes only transform and opacity, straight to the elements, so React does not draw
// per frame. The turning stops when the hero is off screen or the tab is hidden.
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { Planet, resolveCategory } from '../../site/ui/planet'
import { PixelSema, type PixelSemaLookPoint, type PixelSemaState } from '../../site/sema/pixel/PixelSema'
import { SemaBoundary } from '../shared/SemaBoundary'
import { usePrefersReducedMotion } from '../shared/useMotion'
import {
  HOLD_MS,
  IDLE_SPEED,
  SETTLE_BELOW,
  MAX_FLICK,
  dragTurn,
  fitOrbit,
  frontIndex,
  planetAngle,
  poseAt,
  settleTarget,
  smoothSpeed,
  springStep,
  stepSpin,
  turnToFront,
  type OrbitFit,
} from './orbitMath'
import { SUBJECTS, type Subject } from './subjects'

export interface OrbitHeroProps {
  onPick: (subject: Subject) => void
  picked: Subject['category'] | null
  /** Called with the planet being shown off: the one pointed at, the one chosen, or the one in front. */
  onShow?: (index: number) => void
}

/** Turning slowly, coasting after a flick, settling a planet at the front, or holding it there. */
type Motion = 'idle' | 'coast' | 'settle' | 'hold'

const PLANET_DRAW = 72

export function OrbitHero({ onPick, picked, onShow }: OrbitHeroProps) {
  const reduced = usePrefersReducedMotion()
  const stageRef = useRef<HTMLDivElement | null>(null)
  const planetRefs = useRef<(HTMLButtonElement | null)[]>([])
  const labelRefs = useRef<(HTMLSpanElement | null)[]>([])
  const [fit, setFit] = useState<OrbitFit>(() => fitOrbit(520, 460))
  const fitRef = useRef(fit)
  fitRef.current = fit

  const spin = useRef({ turn: 0.35, speed: reduced ? 0 : IDLE_SPEED })
  const motion = useRef<{ mode: Motion; target: number; until: number }>({ mode: 'idle', target: 0, until: 0 })
  const hoverRef = useRef<number | null>(null)
  const [hovered, setHovered] = useState<number | null>(null)
  const chosenRef = useRef<number | null>(null)
  const [chosen, setChosen] = useState<number | null>(null)
  const [semaState, setSemaState] = useState<PixelSemaState>('idle')
  const [look, setLook] = useState<PixelSemaLookPoint | null>(null)
  const drag = useRef<{
    id: number
    x: number
    y: number
    last: { x: number; y: number }
    lastT: number
    moved: boolean
    speed: number
  } | null>(null)
  const pointer = useRef('mouse')
  const visible = useRef(true)
  const frame = useRef<number | null>(null)
  const lastT = useRef<number | null>(null)
  const shownRef = useRef(-1)
  const onShowRef = useRef(onShow)
  onShowRef.current = onShow

  const idleSpeed = reduced ? 0 : IDLE_SPEED

  // Measure the stage, so the orbit is always the biggest that fits whole.
  useLayoutEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const measure = () => {
      const r = stage.getBoundingClientRect()
      if (r.width > 0 && r.height > 0) setFit(fitOrbit(r.width, r.height))
    }
    measure()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    ro?.observe(stage)
    return () => ro?.disconnect()
  }, [])

  const place = useCallback(() => {
    const f = fitRef.current
    const count = SUBJECTS.length
    for (let i = 0; i < count; i += 1) {
      const el = planetRefs.current[i]
      if (!el) continue
      const lifted = hoverRef.current === i || chosenRef.current === i
      const pose = poseAt(planetAngle(i, count, spin.current.turn), f, lifted)
      const s = (f.planet / PLANET_DRAW) * pose.scale
      el.style.transform = `translate3d(${pose.x.toFixed(2)}px, ${pose.y.toFixed(2)}px, 0) scale(${s.toFixed(4)})`
      el.style.opacity = pose.opacity.toFixed(3)
      el.dataset.layer = pose.layer
      const label = labelRefs.current[i]
      if (label) label.style.transform = `translate3d(-50%, 0, 0) scale(${(1 / s).toFixed(4)})`
    }
  }, [])

  // Tell the page which planet to show off.
  const report = useCallback(() => {
    const index = hoverRef.current ?? chosenRef.current ?? frontIndex(SUBJECTS.length, spin.current.turn)
    if (index !== shownRef.current) {
      shownRef.current = index
      onShowRef.current?.(index)
    }
  }, [])

  const tick = useCallback(
    (t: number) => {
      frame.current = null
      const prev = lastT.current ?? t
      lastT.current = t
      const dt = t - prev
      const m = motion.current
      if (!drag.current) {
        if (m.mode === 'coast') {
          spin.current = stepSpin(spin.current.turn, spin.current.speed, dt, 0)
          if (Math.abs(spin.current.speed) < SETTLE_BELOW) {
            m.mode = 'settle'
            m.target = settleTarget(SUBJECTS.length, spin.current.turn, spin.current.speed)
          }
        } else if (m.mode === 'settle') {
          spin.current = springStep(spin.current.turn, spin.current.speed, m.target, dt)
          if (Math.abs(spin.current.turn - m.target) < 0.0008 && Math.abs(spin.current.speed) < 0.005) {
            spin.current = { turn: m.target, speed: 0 }
            m.mode = 'hold'
            m.until = t + HOLD_MS
          }
        } else if (m.mode === 'hold') {
          // A chosen planet, or one being pointed at, keeps the orbit still.
          if (m.until === 0 || chosenRef.current !== null || hoverRef.current !== null) m.until = t + HOLD_MS
          if (t >= m.until) m.mode = 'idle'
        } else {
          spin.current = stepSpin(spin.current.turn, spin.current.speed, dt, hoverRef.current === null ? idleSpeed : 0)
        }
      }
      place()
      report()
      const resting = m.mode === 'idle' && Math.abs(spin.current.speed) < 0.0005
      const holding = m.mode === 'hold' && (reduced || chosenRef.current !== null)
      if (visible.current && !document.hidden && !drag.current && (resting || holding)) {
        lastT.current = null
      } else if (visible.current && !document.hidden) {
        frame.current = requestAnimationFrame(tick)
      } else {
        lastT.current = null
      }
    },
    [idleSpeed, place, report, reduced],
  )

  const wake = useCallback(() => {
    if (frame.current === null && visible.current) frame.current = requestAnimationFrame(tick)
  }, [tick])

  useEffect(() => {
    place()
    report()
    wake()
  }, [fit, place, report, wake])

  useEffect(() => {
    spin.current.speed = idleSpeed
    wake()
  }, [idleSpeed, wake])

  // Nothing turns off screen or in a hidden tab.
  useEffect(() => {
    const stage = stageRef.current
    const onVisibility = () => {
      if (!document.hidden) wake()
    }
    document.addEventListener('visibilitychange', onVisibility)
    let io: IntersectionObserver | null = null
    if (stage && typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(entries => {
        visible.current = entries.some(e => e.isIntersecting)
        if (visible.current) wake()
      })
      io.observe(stage)
    }
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      io?.disconnect()
      if (frame.current !== null) cancelAnimationFrame(frame.current)
      frame.current = null
    }
  }, [wake])

  const setHover = useCallback(
    (index: number | null) => {
      hoverRef.current = index
      setHovered(index)
      if (index === null) {
        setLook(null)
      } else {
        const f = fitRef.current
        const pose = poseAt(planetAngle(index, SUBJECTS.length, spin.current.turn), f)
        setLook({ x: f.rx ? pose.x / f.rx : 0, y: f.ry ? pose.y / (f.ry * 2) : 0 })
      }
      place()
      report()
      wake()
    },
    [place, report, wake],
  )

  /** Bring a planet to the front and keep it there, or let go of the one chosen. */
  const choose = useCallback(
    (index: number | null) => {
      chosenRef.current = index
      setChosen(index)
      if (index !== null) {
        const target = turnToFront(index, SUBJECTS.length, spin.current.turn)
        if (reduced) {
          spin.current = { turn: target, speed: 0 }
          motion.current = { mode: 'hold', target, until: 0 }
        } else {
          motion.current = { mode: 'settle', target, until: 0 }
        }
      } else if (motion.current.mode === 'hold') {
        motion.current.until = 0
      }
      place()
      report()
      wake()
    },
    [place, report, reduced, wake],
  )

  /** The pointer measured from the centre of the stage, where Sema sits. */
  const fromCentre = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = stageRef.current?.getBoundingClientRect()
    return r ? { x: e.clientX - (r.left + r.width / 2), y: e.clientY - (r.top + r.height / 2) } : { x: 0, y: 0 }
  }

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    pointer.current = e.pointerType
    if (e.button !== 0) return
    const at = fromCentre(e)
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, last: at, lastT: performance.now(), moved: false, speed: 0 }
    wake()
  }

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const now = performance.now()
    const at = fromCentre(e)
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) {
      d.moved = true
      stageRef.current?.setPointerCapture(e.pointerId)
      setHover(null)
      if (chosenRef.current !== null) choose(null)
      motion.current.mode = 'coast'
      spin.current.speed = 0
    }
    if (!d.moved) {
      d.last = at
      return
    }
    const dTurn = dragTurn(d.last, at, fitRef.current)
    spin.current.turn += dTurn
    const dt = Math.max(1, now - d.lastT)
    d.speed = Math.max(-MAX_FLICK, Math.min(MAX_FLICK, smoothSpeed(d.speed, (dTurn / dt) * 1000, dt)))
    spin.current.speed = d.speed
    d.last = at
    d.lastT = now
    place()
    report()
  }

  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    if (d.moved) {
      // A drag that stopped before letting go keeps no speed, and settles where it is.
      if (performance.now() - d.lastT > 60) spin.current.speed = 0
      if (reduced) {
        const target = settleTarget(SUBJECTS.length, spin.current.turn, 0)
        spin.current = { turn: target, speed: 0 }
        motion.current = { mode: 'hold', target, until: 0 }
      } else {
        motion.current.mode = 'coast'
      }
      // The click that follows a drag is not a press on a planet.
      const swallow = (ev: Event) => {
        ev.stopPropagation()
        ev.preventDefault()
      }
      window.addEventListener('click', swallow, { capture: true, once: true })
      window.setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 0)
    } else if (chosenRef.current !== null && !(e.target as Element).closest?.('button')) {
      // A tap on the empty sky lets go of the chosen planet.
      choose(null)
    }
    drag.current = null
    lastT.current = null
    wake()
  }

  const poke = () => {
    setSemaState('celebrate')
    window.setTimeout(() => setSemaState('idle'), 900)
  }

  const chosenSubject = chosen === null ? null : SUBJECTS[chosen]!

  return (
    <div className="lp-orbit-wrap">
      <div
        className="lp-orbit"
        ref={stageRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        data-dragging={drag.current?.moved || undefined}
      >
        <svg
          className="lp-orbit-path"
          aria-hidden="true"
          viewBox="-100 -100 200 200"
          preserveAspectRatio="none"
          style={{ width: fit.rx * 2, height: fit.ry * 2 }}
        >
          <ellipse cx="0" cy="0" rx="99" ry="98" vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="lp-orbit-sema" style={{ width: fit.sema, height: fit.sema }}>
          <SemaBoundary>
            <PixelSema
              size={fit.sema}
              state={semaState}
              expression={hovered !== null || chosen !== null ? 'curious' : 'happy'}
              interactive={true}
              followCursor={hovered === null}
              lookAt={look}
              onPoke={poke}
              ariaLabel="Sema, the Syntax mascot. Press to say hello."
              showTail={true}
            />
          </SemaBoundary>
        </div>
        <ul className="lp-orbit-planets" aria-label="Subjects">
          {SUBJECTS.map((subject, i) => (
            <li key={subject.category}>
              <button
                type="button"
                ref={el => {
                  planetRefs.current[i] = el
                }}
                className="lp-orbit-planet"
                style={{ '--lp-glow': resolveCategory(subject.category).colors.mid } as CSSProperties}
                data-picked={picked === subject.category || undefined}
                data-chosen={chosen === i || undefined}
                aria-label={`${subject.name}: try a question`}
                onPointerEnter={e => e.pointerType === 'mouse' && setHover(i)}
                onPointerLeave={e => e.pointerType === 'mouse' && setHover(null)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                onClick={e => {
                  // On a touch screen the first tap brings the planet forward; the second opens it.
                  if (e.detail > 0 && pointer.current !== 'mouse' && chosenRef.current !== i) {
                    choose(i)
                    return
                  }
                  onPick(subject)
                }}
              >
                <Planet
                  category={subject.category}
                  size={PLANET_DRAW}
                  ring={subject.category === 'data'}
                  highlighted={hovered === i || chosen === i}
                  initials="highlight"
                  ariaLabel=""
                />
                <span
                  className="lp-orbit-label"
                  ref={el => {
                    labelRefs.current[i] = el
                  }}
                  aria-hidden="true"
                >
                  {subject.name}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      {chosenSubject && (
        <button type="button" className="lp-orbit-go" key={chosenSubject.category} onClick={() => onPick(chosenSubject)}>
          Try a {chosenSubject.word} question
        </button>
      )}
    </div>
  )
}
