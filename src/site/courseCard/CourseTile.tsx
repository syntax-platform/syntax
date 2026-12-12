import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { bindCentered, useFinePointer, useReducedMotion } from './media'
import { CoursePicture } from './CoursePicture'
import { progressRatio, quietLine, type ShelfCourse } from './shelf'

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n))
}

export interface CourseTileProps {
  course: ShelfCourse
  onOpen: (course: ShelfCourse) => void
}

export function CourseTile({ course, onOpen }: CourseTileProps) {
  const reduced = useReducedMotion()
  const fine = useFinePointer()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const tiltRef = useRef<HTMLSpanElement>(null)
  const [hot, setHot] = useState(false)
  const [centered, setCentered] = useState(false)
  const finished = course.completedLessons >= course.totalLessons && course.totalLessons > 0
  const ratio = progressRatio(course)
  const tiltAllowed = fine && !reduced

  useEffect(() => {
    if (fine || reduced) {
      setCentered(false)
      return
    }
    return bindCentered(course.id, buttonRef.current, setCentered)
  }, [course.id, fine, reduced])

  useEffect(() => {
    const el = tiltRef.current
    if (!el) return
    if (!tiltAllowed) el.style.transform = ''
  }, [tiltAllowed])

  const motion = useRef({ x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, raf: 0 })

  const stopTilt = () => {
    const raf = motion.current.raf
    if (raf) cancelAnimationFrame(raf)
    motion.current.raf = 0
  }

  const runTilt = () => {
    if (motion.current.raf) return
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000)
      last = now
      const m = motion.current
      const stiffness = 280
      const damping = 22
      m.vx += (-stiffness * (m.x - m.tx) - damping * m.vx) * dt
      m.vy += (-stiffness * (m.y - m.ty) - damping * m.vy) * dt
      m.x += m.vx * dt
      m.y += m.vy * dt
      const node = tiltRef.current
      if (node) node.style.transform = `rotateX(${m.y.toFixed(2)}deg) rotateY(${m.x.toFixed(2)}deg)`
      const settled =
        Math.abs(m.x - m.tx) < 0.03 &&
        Math.abs(m.y - m.ty) < 0.03 &&
        Math.abs(m.vx) < 0.03 &&
        Math.abs(m.vy) < 0.03
      if (settled) {
        if (node && m.tx === 0 && m.ty === 0) node.style.transform = ''
        m.raf = 0
        return
      }
      m.raf = requestAnimationFrame(tick)
    }
    motion.current.raf = requestAnimationFrame(tick)
  }

  useEffect(() => stopTilt, [])

  const aim = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!tiltAllowed || event.pointerType !== 'mouse') return
    const rect = event.currentTarget.getBoundingClientRect()
    if (rect.width < 1 || rect.height < 1) return
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1
    const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1
    motion.current.tx = clamp(nx * 4, -4, 4)
    motion.current.ty = clamp(-ny * 4, -4, 4)
    runTilt()
  }

  const rest = () => {
    motion.current.tx = 0
    motion.current.ty = 0
    if (tiltAllowed) runTilt()
  }

  const active = !reduced && (hot || (!fine && centered))

  return (
    <button
      ref={buttonRef}
      type="button"
      className="sx-cc"
      data-testid={`shelf-card-${course.id}`}
      data-tilt={tiltAllowed ? 'mouse' : 'off'}
      onClick={() => onOpen(course)}
      onPointerEnter={event => {
        if (event.pointerType === 'mouse') setHot(true)
      }}
      onPointerMove={aim}
      onPointerLeave={event => {
        if (event.pointerType === 'mouse') setHot(false)
        rest()
      }}
      onFocus={() => setHot(true)}
      onBlur={() => {
        setHot(false)
        rest()
      }}
    >
      <span ref={tiltRef} className="sx-cc-tilt">
        <CoursePicture sceneId={course.sceneId} active={active} finished={finished} reduced={reduced} />
        <span className="sx-cc-copy">
          <span className="sx-cc-name">{course.name}</span>
          <span className="sx-cc-quiet">{quietLine(course)}</span>
          <span className={ratio === null ? 'sx-cc-progress' : 'sx-cc-progress is-on'} aria-hidden="true">
            {ratio === null ? null : (
              <span className="sx-cc-progress-fill" style={{ transform: `scaleX(${ratio})` }} />
            )}
          </span>
        </span>
      </span>
    </button>
  )
}
