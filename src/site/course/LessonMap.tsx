import { useId, useLayoutEffect, useRef, useState } from 'react'
import { lessonLine, type LessonReading } from './courseReading'
import {
  CardStop, CourseCardFace, LessonFace, LessonLink, PrimaryKey, Tick,
  cardLine, haloClass, moveBetweenStops, type LessonsProps,
} from './lessonParts'
import './lessonMap.css'

function measureMap(section: HTMLElement, finished: number) {
  const box = section.getBoundingClientRect()
  const centres = Array.from(section.querySelectorAll('[data-face]'), face => {
    const rect = face.getBoundingClientRect()
    return { x: rect.left - box.left + rect.width / 2, y: rect.top - box.top + rect.height / 2 }
  })
  const segments = centres.slice(1).map((b, index) => {
    const a = centres[index]
    const middle = (a.y + b.y) / 2
    return `M${a.x},${a.y} C${a.x},${middle} ${b.x},${middle} ${b.x},${b.y}`
  })
  const gaps = Array.from(section.querySelectorAll('.sx-cp-stop-words'), words => {
    const rect = words.getBoundingClientRect()
    return { x: rect.left - box.left - 6, y: rect.top - box.top - 4, width: rect.width + 12, height: rect.height + 8 }
  })
  return {
    width: box.width,
    height: box.height,
    lit: segments.slice(0, finished).join(' '),
    // The stretch the lesson just finished has earned, drawn on top while it runs on.
    newest: segments[finished - 1],
    before: segments.slice(0, finished - 1).join(' '),
    rest: segments.slice(finished).join(' '),
    gaps,
  }
}

function lessonHeading(lesson: LessonReading) {
  const saved = lesson.standing === 'current' && lesson.page !== null
  return `Lesson ${lesson.number}${saved ? ` · ${lessonLine(lesson)}` : ''}`
}

/** The Map (plan/design/in-course.md 3.2). The words can wrap, so the line follows the laid-out stops. */
export function LessonMap(props: LessonsProps) {
  const { reading, primary, hrefOf, onOpen, onCard, courseId, courseName } = props
  const current = reading.lessons.find(lesson => lesson.standing === 'current')
  const arriving = reading.lessons.some(lesson => lesson.arrival === 'finished')
  const section = useRef<HTMLElement>(null)
  const mask = useId()
  const blur = useId()
  const [line, setLine] = useState<ReturnType<typeof measureMap>>()

  useLayoutEffect(() => {
    const root = section.current!
    let active = true
    const measure = () => {
      if (active) setLine(measureMap(root, reading.finished))
    }
    measure()
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    observer?.observe(root)
    document.fonts?.ready.then(measure)
    return () => {
      active = false
      observer?.disconnect()
    }
  }, [reading])

  return (
    <section
      ref={section}
      className="sx-cp-map"
      aria-label="Lessons"
      data-testid="course-journey"
      data-layout="map"
      onKeyDown={moveBetweenStops}
    >
      <svg className="sx-cp-map-line" aria-hidden="true" width={line?.width} height={line?.height}>
        {line && (
          <>
            <defs>
              <filter id={blur} x="-20%" y="-50%" width="140%" height="200%">
                <feGaussianBlur stdDeviation="5" />
              </filter>
              <mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width={line.width} height={line.height}>
                <rect width="100%" height="100%" fill="white" />
                <g fill="black" filter={`url(#${blur})`}>
                  {line.gaps.map((gap, index) => <rect key={index} {...gap} rx="10" />)}
                </g>
              </mask>
            </defs>
            <g mask={`url(#${mask})`} fill="none" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round">
              <path className="is-rest" d={line.rest} />
              {arriving ? (
                <>
                  <path className="is-rest" d={line.newest} />
                  <path className="is-lit" d={line.before} />
                  <path className="is-lit is-newest" pathLength={1} d={line.newest} />
                </>
              ) : (
                <path className="is-lit" d={line.lit} />
              )}
            </g>
          </>
        )}
      </svg>
      <ol>
        {reading.lessons.map(lesson => (
          <li key={lesson.id}>
            <LessonLink lesson={lesson} href={hrefOf(lesson.id)} onOpen={onOpen} className="sx-cp-stop">
              <span className={`sx-cp-disc${haloClass(lesson)}`} data-face><LessonFace lesson={lesson} /></span>
              {lesson.standing === 'finished' && <Tick />}
              <span className="sx-cp-stop-words">
                <small>{lessonHeading(lesson)}</small>
                <b data-name>{lesson.name}</b>
                {lesson.standing === 'current' && lesson.page === null && <small>{lessonLine(lesson)}</small>}
              </span>
            </LessonLink>
          </li>
        ))}
        <li>
          <CardStop reading={reading} onCard={onCard} className="sx-cp-stop">
            <span data-face>
              <CourseCardFace courseId={courseId} courseName={courseName} earned={reading.standing === 'finished'} />
            </span>
            <span className="sx-cp-stop-words">
              <small>At the End</small>
              <b data-name>Your Course Card</b>
              <small>{cardLine(reading)}</small>
            </span>
          </CardStop>
        </li>
      </ol>
      {primary && (
        <div className="sx-cp-dock" data-testid="course-dock">
          <span className="sx-cp-dock-picture">
            {current ? <LessonFace lesson={current} /> : <CourseCardFace courseId={courseId} courseName={courseName} earned />}
          </span>
          <div>
            <small>{current ? lessonHeading(current) : 'Course Finished'}</small>
            <strong data-testid={current ? 'course-next-name' : undefined}>{current ? current.name : 'You Earned the Card'}</strong>
          </div>
          <PrimaryKey primary={primary} />
        </div>
      )}
    </section>
  )
}
