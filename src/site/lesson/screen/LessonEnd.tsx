import { useEffect, useState } from 'react'
import type { LessonReading } from '@syntax-platform/course'
import { Sema, SEMA_ON } from '../../semaSwitch'

export interface LessonEndProps {
  reading: LessonReading
  finishedLessons: number
  lessons: number
}

/** Counts from nothing to one over 600 ms, so the three facts arrive together. */
function useCountUp(): number {
  const [part, setPart] = useState(() =>
    typeof matchMedia === 'function' && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1)
  useEffect(() => {
    if (part === 1) return
    const from = performance.now()
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, (now - from) / 600)
      setPart(1 - (1 - t) ** 3)
      if (t < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
    // Plays once, when the end arrives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return part
}

export function LessonEnd({ reading, finishedLessons, lessons }: LessonEndProps) {
  const part = useCountUp()
  const count = (value: number) => Math.round(value * part)
  const minutes = Math.max(1, Math.round(reading.spent / 60_000))
  const asked = reading.graded.length
  return (
    <div className="sx-lesson-end" data-testid="lesson-end">
      {SEMA_ON && <span className="sx-lesson-end-sema"><Sema size={120} state="celebrate" interactive={false} decorative /></span>}
      <h1 tabIndex={-1}>{finishedLessons >= lessons ? 'Course Finished' : 'Lesson Finished'}</h1>
      <dl className="sx-lesson-facts">
        {asked ? <div><dt>right first time</dt><dd>{count(reading.firstRight.length)} of {asked}</dd></div> : null}
        <div><dt>in this lesson</dt><dd>{count(minutes)} min</dd></div>
        <div><dt>{lessons === 1 ? 'lesson finished' : 'lessons finished'}</dt><dd>{count(finishedLessons)} of {lessons}</dd></div>
      </dl>
    </div>
  )
}
