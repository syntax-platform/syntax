import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { LessonReading } from '@syntax-platform/course'
import { Sema } from '../../sema/Sema'
import { Sema3D, type Sema3DHandle } from '../../sema/three/Sema3D'

export interface LessonEndProps {
  reading: LessonReading
  finishedLessons: number
  lessons: number
}

/** Counts from nothing to one over 600 ms, so the three facts arrive together. */
function useCountUp(start: boolean): number {
  const [part, setPart] = useState(() =>
    typeof matchMedia === 'function' && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1)
  useEffect(() => {
    if (!start || part === 1) return
    const from = performance.now()
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, (now - from) / 600)
      setPart(1 - (1 - t) ** 3)
      if (t < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
    // Plays once when the count starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start])
  return part
}

/** Safety fallback so Course Finished always reveals even if the 3D cue does not fire. */
const REVEAL_SAFETY_MS = 2200

function CourseFinishBurst({ onReveal }: { onReveal: () => void }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const semaRef = useRef<Sema3DHandle | null>(null)
  const [width, setWidth] = useState(320)
  const firedRef = useRef(false)

  useLayoutEffect(() => {
    const el = hostRef.current
    if (!el) return
    const measure = () => {
      const w = Math.round(el.getBoundingClientRect().width)
      if (w > 0) setWidth(w)
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(entries => {
      const w = entries[0]?.contentRect.width
      if (w && w > 0) setWidth(Math.round(w))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    if (firedRef.current) return
    firedRef.current = true
    semaRef.current?.finish()
    const safety = window.setTimeout(onReveal, REVEAL_SAFETY_MS)
    return () => window.clearTimeout(safety)
  }, [onReveal])

  const onCue = useCallback(
    (move: string, cue: string) => {
      if (move === 'finish' && cue === 'reveal') onReveal()
    },
    [onReveal],
  )

  const onMode = useCallback(
    (mode: '3d' | '2d-no-webgl' | '2d-reduced-motion' | '2d-failed') => {
      if (mode !== '3d') onReveal()
    },
    [onReveal],
  )

  const height = width < 420 ? 250 : 310
  const semaHeight = width < 420 ? 116 : 144

  return (
    <div ref={hostRef} className="sx-lesson-end-burst" data-testid="lesson-course-finish-burst">
      <Sema3D
        ref={semaRef}
        width={width}
        height={height}
        semaHeight={semaHeight}
        ground={0.18}
        light="left"
        onCue={onCue}
        onMode={onMode}
        className="sx-lesson-end-3d"
      />
    </div>
  )
}

export function LessonEnd({ reading, finishedLessons, lessons }: LessonEndProps) {
  const courseFinished = lessons > 0 && finishedLessons >= lessons
  const [revealed, setRevealed] = useState(!courseFinished)
  const handleReveal = useCallback(() => setRevealed(true), [])
  const part = useCountUp(revealed)
  const count = (value: number) => Math.round(value * part)
  const minutes = Math.max(1, Math.round(reading.spent / 60_000))
  const asked = reading.graded.length

  return (
    <div
      className={courseFinished ? 'sx-lesson-end is-course-complete' : 'sx-lesson-end'}
      data-testid="lesson-end"
      data-course-finished={courseFinished ? 'true' : 'false'}
      data-revealed={revealed ? 'true' : 'false'}
    >
      {courseFinished ? (
        <CourseFinishBurst onReveal={handleReveal} />
      ) : (
        <span className="sx-lesson-end-sema">
          <Sema size={120} state="celebrate" interactive={false} decorative />
        </span>
      )}
      <h1 tabIndex={-1} className="sx-lesson-end-title">
        {courseFinished ? 'Course Finished' : 'Lesson Finished'}
      </h1>
      <dl className="sx-lesson-facts">
        {asked ? <div><dt>right first time</dt><dd>{count(reading.firstRight.length)} of {asked}</dd></div> : null}
        <div><dt>in this lesson</dt><dd>{count(minutes)} min</dd></div>
        <div><dt>{lessons === 1 ? 'lesson finished' : 'lessons finished'}</dt><dd>{count(finishedLessons)} of {lessons}</dd></div>
      </dl>
    </div>
  )
}
