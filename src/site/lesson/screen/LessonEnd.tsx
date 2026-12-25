import { useEffect, useState, type CSSProperties } from 'react'
import type { LessonReading } from '@syntax-platform/course'
import type { SiteCourse } from '../../courses'
import { LessonSteps } from '../../home/HomeDecor'
import { LessonObject } from '../../pixelCards/LessonTile'
import { prefersReducedMotion } from '../../core/theme/reducedMotion'
import { Sema, SEMA_ON } from '../../semaSwitch'
import './lessonEnd.css'

export interface LessonEndProps {
  reading: LessonReading
  /** False while it waits under the last page. */
  live?: boolean
  finishedLessons: number
  lessons: number
  /** The end stands on this course's colour, as the door that opened the lesson did. Without it, on the page. */
  course?: SiteCourse
  /** A lesson comes after this one, as when an earlier lesson of a finished course is done again. */
  more?: boolean
}

const SPARKS = Array.from({ length: 18 }, (_, i) => ({ '--turn': `${i * 14 - 122 + (i % 3) * 4}deg`, '--far': `${112 + (i * 37) % 64}px`, '--big': `${[10, 6, 8][i % 3]}px` }) as CSSProperties)

/** Counts from nothing to one over 600 ms, so the three facts arrive together. */
function useCountUp(live: boolean): number {
  const [part, setPart] = useState(() => prefersReducedMotion() ? 1 : 0)
  useEffect(() => {
    if (!live || part === 1) return
    const from = performance.now()
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, (now - from) / 600)
      setPart(1 - (1 - t) ** 3)
      if (t < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
    // Plays once, when the end arrives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live])
  return part
}

export function LessonEnd({ reading, live = true, finishedLessons, lessons, course, more }: LessonEndProps) {
  const part = useCountUp(live)
  const count = (value: number) => Math.round(value * part)
  const minutes = Math.max(1, Math.round(reading.spent / 60_000))
  const asked = reading.graded.length
  const title = finishedLessons >= lessons && !more ? 'Course Finished' : asked && reading.firstRight.length === asked ? 'All Right First Time' : 'Lesson Finished'
  return (
    <div className="sx-lesson-end" data-testid={live ? 'lesson-end' : undefined}>
      {SEMA_ON && <span className="sx-lesson-end-sema"><Sema size={120} state="celebrate" interactive={false} decorative /></span>}
      {course && (
        <div className="sx-lesson-prize" aria-hidden="true">
          {SPARKS.map((spark, i) => <i key={i} style={spark} />)}
          <LessonObject lesson={{ id: course.id, hue: course.cover.hue, art: course.cover.art }} />
        </div>
      )}
      <h1 tabIndex={-1}>{title}</h1>
      {course && <LessonSteps total={lessons} done={finishedLessons} animate />}
      <dl className="sx-lesson-facts">
        {asked ? <div><dt>right first time</dt><dd>{count(reading.firstRight.length)} of {asked}</dd></div> : null}
        <div><dt>in this lesson</dt><dd>{count(minutes)} min</dd></div>
        <div><dt>{lessons === 1 ? 'lesson finished' : 'lessons finished'}</dt><dd>{count(finishedLessons)} of {lessons}</dd></div>
      </dl>
    </div>
  )
}
