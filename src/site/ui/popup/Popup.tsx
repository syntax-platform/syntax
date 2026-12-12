import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import type { CourseCoverHue } from '../../library/libraryModel'
import '../../components/courseCover.css'
import './popup.css'

export type PopupInput = 'mouse' | 'keyboard' | 'touch'

export interface PopupCourseRow {
  id: string
  name: string
  count: number
  hue?: CourseCoverHue
}

/** The three readouts, plus a single line for a mark that only needs words. */
export type PopupBody =
  | { kind: 'day'; when: string; total: number; courses: readonly PopupCourseRow[] }
  | { kind: 'bar'; span: string; total: number; courses: readonly PopupCourseRow[] }
  | { kind: 'slice'; name: string; total: number }
  | { kind: 'text'; text: string }

export interface PopupProps {
  open: boolean
  anchor: HTMLElement | null
  body: PopupBody | null
  /** How it was opened. A touch scroll closes it; a mouse scroll follows the mark. */
  input?: PopupInput
  testId?: string
  onClose?: () => void
}

const COURSE_ROWS = 3

export function lessonsFinishedLabel(total: number): string {
  return `${total} ${total === 1 ? 'Lesson' : 'Lessons'} Finished`
}

function courseRows(courses: readonly PopupCourseRow[]) {
  const ranked = [...courses].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
  const shown = ranked.slice(0, COURSE_ROWS)
  const more = ranked.length - shown.length
  return { shown, more, showCount: ranked.length > 1 }
}

function CourseList({ courses }: { courses: readonly PopupCourseRow[] }) {
  const { shown, more, showCount } = courseRows(courses)
  if (shown.length === 0) return null
  return (
    <>
      <ul className="sx-popup-courses">
        {shown.map(course => (
          <li key={course.id} className="sx-popup-course">
            <span
              className={`sx-popup-cover sx-lib-hue-${course.hue ?? 'neutral'}`}
              aria-hidden="true"
            />
            <span className="sx-popup-course-name">{course.name}</span>
            {showCount && <span className="sx-popup-count">{course.count}</span>}
          </li>
        ))}
      </ul>
      {more > 0 && (
        <p className="sx-popup-more">{`and ${more} more ${more === 1 ? 'course' : 'courses'}`}</p>
      )}
    </>
  )
}

export function PopupWords({ body }: { body: PopupBody }) {
  if (body.kind === 'text') {
    return <p className="sx-popup-text">{body.text}</p>
  }
  if (body.kind === 'slice') {
    return (
      <>
        <p className="sx-popup-name">{body.name}</p>
        <p className="sx-popup-total">{lessonsFinishedLabel(body.total)}</p>
      </>
    )
  }
  const kicker = body.kind === 'day' ? body.when : body.span
  return (
    <>
      <p className="sx-popup-kicker">{kicker}</p>
      <p className="sx-popup-total">{lessonsFinishedLabel(body.total)}</p>
      <CourseList courses={body.courses} />
    </>
  )
}

/**
 * One floating readout. A move from mark to mark keeps the same node and
 * glides; closing waits a short grace so a gap between marks does not blink it.
 */
export function Popup({ open, anchor, body, input = 'mouse', testId, onClose }: PopupProps) {
  const nodeRef = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(false)
  const [phase, setPhase] = useState<'closed' | 'open' | 'leave'>('closed')
  const [view, setView] = useState<PopupBody | null>(body)
  const [place, setPlace] = useState({ x: 0, y: 0, ready: false })
  const [motion, setMotion] = useState<'enter' | 'glide'>('enter')
  const placedOnce = useRef(false)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (open && body) setView(body)
  }, [open, body])

  const shownRef = useRef(false)
  useEffect(() => {
    if (open && anchor) {
      shownRef.current = true
      setShown(true)
      setPhase('open')
      return
    }
    if (!shownRef.current) return
    let leaveTimer = 0
    const graceTimer = window.setTimeout(() => {
      setPhase('leave')
      leaveTimer = window.setTimeout(() => {
        shownRef.current = false
        setShown(false)
        setPhase('closed')
        setPlace(prev => ({ ...prev, ready: false }))
        placedOnce.current = false
      }, 100)
    }, 60)
    return () => {
      window.clearTimeout(graceTimer)
      window.clearTimeout(leaveTimer)
    }
  }, [open, anchor])

  useLayoutEffect(() => {
    const node = nodeRef.current
    if (!shown || !anchor || !node || phase === 'closed') return

    const measure = () => {
      const rect = anchor.getBoundingClientRect()
      const width = node.offsetWidth
      const height = node.offsetHeight
      const margin = 8
      const gap = 10
      const viewW = window.innerWidth
      const viewH = window.innerHeight
      let x = rect.left + rect.width / 2 - width / 2
      x = Math.max(margin, Math.min(x, Math.max(margin, viewW - width - margin)))
      let y = rect.top - gap - height
      if (y < margin) y = rect.bottom + gap
      y = Math.max(margin, Math.min(y, Math.max(margin, viewH - height - margin)))
      setPlace({ x: Math.round(x), y: Math.round(y), ready: true })
    }

    measure()
    const onScroll = () => {
      if (input === 'touch') {
        onCloseRef.current?.()
        return
      }
      measure()
    }
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', measure)
    return () => {
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', measure)
    }
  }, [shown, anchor, view, phase, input])

  useLayoutEffect(() => {
    if (!shown || phase === 'closed') {
      placedOnce.current = false
      return
    }
    if (!place.ready) return
    if (!placedOnce.current) {
      placedOnce.current = true
      setMotion('enter')
      return
    }
    setMotion('glide')
  }, [place.x, place.y, place.ready, shown, phase, anchor])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current?.()
    }
    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') return
      const target = event.target
      if (anchor && target instanceof Node && anchor.contains(target)) return
      onCloseRef.current?.()
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointerDown, true)
    }
  }, [open, anchor])

  if (typeof document === 'undefined') return null

  const style = {
    '--sx-pop-x': `${place.x}px`,
    '--sx-pop-y': `${place.y}px`,
  } as CSSProperties

  return createPortal(
    <div
      ref={nodeRef}
      className="sx-popup"
      hidden={!shown}
      data-open={open ? 'true' : 'false'}
      data-phase={shown ? phase : 'closed'}
      data-motion={motion}
      data-placed={place.ready ? 'true' : 'false'}
      data-kind={view?.kind}
      data-testid={testId}
      aria-hidden="true"
      style={style}
    >
      {view ? <PopupWords body={view} /> : null}
    </div>,
    document.body,
  ) as ReactNode
}
