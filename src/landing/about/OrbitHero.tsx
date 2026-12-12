// Sema at the centre of a tilted orbit of subject planets. Drag to spin it (it keeps its momentum),
// point at a planet to bring it forward even from behind Sema, press one to try its question.
//
// Every frame writes only transform and opacity, straight to the elements, so React does not draw
// per frame. The turning stops when the hero is off screen or the tab is hidden.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Planet } from '../../site/ui/planet'
import { PixelSema, type PixelSemaLookPoint, type PixelSemaState } from '../../site/sema/pixel/PixelSema'
import { SemaBoundary } from '../shared/SemaBoundary'
import {
  IDLE_SPEED,
  dragToTurn,
  fitOrbit,
  planetAngle,
  poseAt,
  stepSpin,
  type OrbitFit,
} from './orbitMath'
import { SUBJECTS, type Subject } from './subjects'
import { usePrefersReducedMotion } from './useMotion'

export interface OrbitHeroProps {
  onPick: (subject: Subject) => void
  picked: Subject['category'] | null
}

const PLANET_DRAW = 72

export function OrbitHero({ onPick, picked }: OrbitHeroProps) {
  const reduced = usePrefersReducedMotion()
  const stageRef = useRef<HTMLDivElement | null>(null)
  const planetRefs = useRef<(HTMLButtonElement | null)[]>([])
  const labelRefs = useRef<(HTMLSpanElement | null)[]>([])
  const [fit, setFit] = useState<OrbitFit>(() => fitOrbit(520, 460))
  const fitRef = useRef(fit)
  fitRef.current = fit

  const spin = useRef({ turn: 0.35, speed: reduced ? 0 : IDLE_SPEED })
  const hoverRef = useRef<number | null>(null)
  const [hovered, setHovered] = useState<number | null>(null)
  const [semaState, setSemaState] = useState<PixelSemaState>('idle')
  const [look, setLook] = useState<PixelSemaLookPoint | null>(null)
  const drag = useRef<{ id: number; x: number; lastX: number; lastT: number; moved: boolean } | null>(null)
  const visible = useRef(true)
  const frame = useRef<number | null>(null)
  const lastT = useRef<number | null>(null)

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
      const pose = poseAt(planetAngle(i, count, spin.current.turn), f, hoverRef.current === i)
      const s = (f.planet / PLANET_DRAW) * pose.scale
      el.style.transform = `translate3d(${pose.x.toFixed(2)}px, ${pose.y.toFixed(2)}px, 0) scale(${s.toFixed(4)})`
      el.style.opacity = pose.opacity.toFixed(3)
      el.dataset.layer = pose.layer
      const label = labelRefs.current[i]
      if (label) label.style.transform = `translate3d(-50%, 0, 0) scale(${(1 / s).toFixed(4)})`
    }
  }, [])

  const tick = useCallback(
    (t: number) => {
      frame.current = null
      const prev = lastT.current ?? t
      lastT.current = t
      if (!drag.current) {
        const next = stepSpin(spin.current.turn, spin.current.speed, t - prev, hoverRef.current === null ? idleSpeed : 0)
        spin.current = next
      }
      place()
      const still = !drag.current && Math.abs(spin.current.speed) < 0.0005
      if (visible.current && !document.hidden && !still) {
        frame.current = requestAnimationFrame(tick)
      } else {
        lastT.current = null
      }
    },
    [idleSpeed, place],
  )

  const wake = useCallback(() => {
    if (frame.current === null && visible.current) frame.current = requestAnimationFrame(tick)
  }, [tick])

  useEffect(() => {
    place()
    wake()
  }, [fit, place, wake])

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
      wake()
    },
    [place, wake],
  )

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    drag.current = { id: e.pointerId, x: e.clientX, lastX: e.clientX, lastT: performance.now(), moved: false }
    spin.current.speed = 0
    wake()
  }

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const now = performance.now()
    const dx = e.clientX - d.lastX
    if (!d.moved && Math.abs(e.clientX - d.x) > 6) {
      d.moved = true
      stageRef.current?.setPointerCapture(e.pointerId)
      setHover(null)
    }
    if (!d.moved) return
    const dTurn = dragToTurn(dx, fitRef.current)
    spin.current.turn += dTurn
    const dt = Math.max(1, now - d.lastT)
    spin.current.speed = (dTurn / dt) * 1000
    d.lastX = e.clientX
    d.lastT = now
    place()
  }

  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    // A drag that stopped before letting go keeps no speed.
    if (performance.now() - d.lastT > 80) spin.current.speed = 0
    if (d.moved) {
      // The click that follows a drag is not a press on a planet.
      const swallow = (ev: Event) => {
        ev.stopPropagation()
        ev.preventDefault()
      }
      window.addEventListener('click', swallow, { capture: true, once: true })
      window.setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 0)
    }
    drag.current = null
    lastT.current = null
    wake()
  }

  const poke = () => {
    setSemaState('celebrate')
    window.setTimeout(() => setSemaState('idle'), 900)
  }

  return (
    <div
      className="lp-orbit"
      ref={stageRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      data-dragging={drag.current?.moved || undefined}
    >
      <svg className="lp-orbit-path" aria-hidden="true" viewBox="-100 -100 200 200" preserveAspectRatio="none" style={{ width: fit.rx * 2, height: fit.ry * 2 }}>
        <ellipse cx="0" cy="0" rx="99" ry="98" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="lp-orbit-sema" style={{ width: fit.sema, height: fit.sema }}>
        <SemaBoundary>
          <PixelSema
            size={fit.sema}
            state={semaState}
            expression={hovered !== null ? 'curious' : 'happy'}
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
              data-picked={picked === subject.category || undefined}
              aria-label={`${subject.name}: try a question`}
              onPointerEnter={e => e.pointerType === 'mouse' && setHover(i)}
              onPointerLeave={e => e.pointerType === 'mouse' && setHover(null)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              onClick={() => onPick(subject)}
            >
              <Planet
                category={subject.category}
                size={PLANET_DRAW}
                ring={subject.category === 'data'}
                highlighted={hovered === i}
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
  )
}
