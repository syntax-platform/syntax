import { useEffect, useState, type CSSProperties } from 'react'
import type { LessonReading, PageDoc, TextInput } from '@syntax-platform/course'
import { pieces } from '@syntax-platform/course/parts/core/text'
import type { SiteCourse } from '../../courses'
import { ownArt } from '../../courses/fromDoc'
import { LessonSteps } from '../../home/HomeDecor'
import { LessonObject } from '../../pixelCards/LessonTile'
import { prefersReducedMotion } from '../../core/theme/reducedMotion'
import { Rich } from '../parts/core/Rich'
import { Sema, SEMA_ON } from '../../semaSwitch'
import './lessonEnd.css'

export interface LessonEndProps {
  reading: LessonReading
  /** What the lesson is called. */
  name: string
  pages?: readonly PageDoc[]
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

const NAMES = 3

/** The names a lesson gave to things: what stands in bold on its text pages, each once. */
export function namedIn(pages: readonly PageDoc[]): string[] {
  const names = pages.filter(page => page.kind === 'text').flatMap(page => {
    const { body, parts } = page.input as TextInput
    return [body ?? '', ...(parts ?? []).map(part => part.say)].flatMap(text => pieces(text).filter(piece => piece.kind === 'bold').map(piece => piece.body.replace(/[.,:;!?]+$/, '').trim()))
  })
  return [...new Map(names.filter(Boolean).map(name => [name.replace(/`/g, '').toLowerCase(), name])).values()].slice(0, NAMES)
}

/** Counts from nothing to one over 600 ms, so the facts arrive together. */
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

export function LessonEnd({ reading, name, pages = [], live = true, finishedLessons, lessons, course, more }: LessonEndProps) {
  const part = useCountUp(live)
  const count = (value: number) => Math.round(value * part)
  const minutes = Math.max(1, Math.round(reading.spent / 60_000))
  const asked = reading.graded.length
  const solved = reading.mastered.length
  const first = reading.firstRight.length
  const title = finishedLessons >= lessons && !more ? 'Course Finished' : asked && first === asked ? 'All Right First Time' : 'Lesson Finished'
  const names = namedIn(pages)
  return (
    <div className="sx-lesson-end" data-testid={live ? 'lesson-end' : undefined}>
      {SEMA_ON && <span className="sx-lesson-end-sema"><Sema size={120} state="celebrate" interactive={false} decorative /></span>}
      {course && ownArt(course.doc) && (
        <div className="sx-lesson-prize" aria-hidden="true">
          {SPARKS.map((spark, i) => <i key={i} style={spark} />)}
          <LessonObject lesson={{ id: course.id, hue: course.cover.hue, art: course.cover.art }} />
        </div>
      )}
      <h1 tabIndex={-1}><span>{name}</span> <small>{title}</small></h1>
      {names.length ? <ul className="sx-lesson-names" aria-label="New Words">{names.map(one => <li key={one}><Rich text={one} /></li>)}</ul> : null}
      {course && <LessonSteps total={lessons} done={finishedLessons} animate />}
      {course && <p className="sx-sr">{finishedLessons} of {lessons} lessons finished</p>}
      <dl className="sx-lesson-facts">
        {asked ? <div><dt>{solved === 1 ? 'question solved' : 'questions solved'}</dt><dd>{count(solved)}</dd></div> : null}
        {asked && first * 2 >= asked ? <div><dt>right first time</dt><dd>{count(first)}</dd></div> : null}
        <div><dt>in this lesson</dt><dd>{count(minutes)} min</dd></div>
        {/* With a course the bar above shows it. */}
        {course ? null : <div><dt>{lessons === 1 ? 'lesson finished' : 'lessons finished'}</dt><dd>{count(finishedLessons)} of {lessons}</dd></div>}
      </dl>
    </div>
  )
}
