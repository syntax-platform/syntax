import { useLayoutEffect, useRef } from 'react'
import { Check, ChevronLeft, ChevronRight } from 'lucide-react'
import { lessonLine } from './courseReading'
import {
  CardStop, CourseCardFace, LessonFace, LessonLink, PagesBar, PrimaryKey, Tick,
  cardLine, haloClass, moveBetweenStops, type LessonsProps,
} from './lessonParts'
import './lessonShelf.css'

export function LessonShelf(props: LessonsProps) {
  const { courseId, courseName, reading, primary, hrefOf, onOpen, onCard } = props
  const earned = reading.standing === 'finished'
  const row = useRef<HTMLDivElement>(null)
  const current = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const shelf = row.current
    const card = current.current
    if (!shelf || !card) return
    const middle = (stop: HTMLElement) => stop.offsetLeft + stop.offsetWidth / 2 - shelf.clientWidth / 2
    // Back from a finished lesson: its tick lands in the middle, then the shelf slides to the next.
    const finished = shelf.querySelector<HTMLElement>('.is-arrival-finished')
    if (!finished || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      shelf.scrollLeft = middle(card)
      return
    }
    shelf.scrollLeft = middle(finished)
    const slideOn = window.setTimeout(() => shelf.scrollTo({ left: middle(card), behavior: 'smooth' }), 480)
    return () => window.clearTimeout(slideOn)
  }, [courseId, reading.next?.lessonId, earned])

  function slide(direction: number) {
    const shelf = row.current
    if (!shelf) return
    const style = getComputedStyle(shelf)
    shelf.scrollBy({
      left: direction * (parseFloat(style.getPropertyValue('--regular')) + parseFloat(style.columnGap)),
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
  }

  const prize = (
    <CardStop className={earned ? 'sx-cp-shelf-prize' : 'sx-cp-shelf-card sx-cp-shelf-prize'} reading={reading} onCard={onCard}>
      <span data-face><CourseCardFace courseId={courseId} courseName={courseName} earned={earned} /></span>
      <span className="sx-cp-shelf-body">
        <small>At the End</small>
        <strong data-name>Your Course Card</strong>
        <small>{cardLine(reading)}</small>
      </span>
    </CardStop>
  )

  return (
    <section className="sx-cp-shelf" aria-label="Lessons" data-testid="course-journey" data-layout="shelf" onKeyDown={moveBetweenStops}>
      <div className="sx-cp-shelf-row" ref={row}>
        {reading.lessons.map(lesson => {
          const active = lesson.standing === 'current'
          const finished = lesson.standing === 'finished'
          const link = (
            <LessonLink key={lesson.id} className={active ? 'sx-cp-shelf-link' : `sx-cp-shelf-card${haloClass(lesson)}`}
              lesson={lesson} href={hrefOf(lesson.id)} onOpen={onOpen}>
              <span data-face><LessonFace lesson={lesson} /></span>
              {finished && <Tick />}
              <span className="sx-cp-shelf-body">
                <small>Lesson {lesson.number}</small>
                <strong data-name>{lesson.name}</strong>
                {active && lesson.page !== null && <PagesBar lesson={lesson} />}
                <small>{finished && <Check size={14} strokeWidth={3.2} aria-hidden="true" />}{lessonLine(lesson)}</small>
              </span>
            </LessonLink>
          )
          return active ? (
            <div key={lesson.id} ref={current} className={`sx-cp-shelf-card is-current${haloClass(lesson)}`}>
              {link}
              {primary && <PrimaryKey primary={primary} />}
            </div>
          ) : link
        })}
        {earned ? (
          <div ref={current} className="sx-cp-shelf-card is-current">
            {prize}
            {primary && <PrimaryKey primary={primary} />}
          </div>
        ) : prize}
      </div>
      <div className="sx-cp-shelf-nav">
        <button type="button" aria-label="Back" onClick={() => slide(-1)}><ChevronLeft size={20} /></button>
        <span aria-hidden="true">
          {reading.lessons.map(lesson => <i key={lesson.id} className={lesson.standing === 'current' ? 'is-current' : undefined} />)}
          <i className={earned ? 'is-current' : undefined} />
        </span>
        <button type="button" aria-label="Next" onClick={() => slide(1)}><ChevronRight size={20} /></button>
      </div>
    </section>
  )
}
