import type { KeyboardEvent } from 'react'
import { lessonLine, type LessonReading } from './courseReading'

/**
 * The journey's slot. The owner is choosing the journey's layout (2026-12-12), so until then this
 * is a plain list of the lessons: one link each, with its number, name and standing, so every
 * lesson can still be opened in one press. The chosen layout replaces what is inside the list and
 * keeps its contract: the list is named "Lessons", each lesson is one link, up and down arrows move.
 */
export interface JourneyProps {
  lessons: readonly LessonReading[]
  /** Where each lesson opens. */
  hrefOf: (lessonId: string) => string
  onOpen: (lessonId: string) => void
}

export function Journey({ lessons, hrefOf, onOpen }: JourneyProps) {
  const onKeyDown = (event: KeyboardEvent<HTMLOListElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    const links = [...event.currentTarget.querySelectorAll<HTMLElement>('[data-stop]')]
    const at = links.indexOf(document.activeElement as HTMLElement)
    if (at < 0) return
    const next = links[at + (event.key === 'ArrowDown' ? 1 : -1)]
    if (!next) return
    event.preventDefault()
    next.focus()
  }

  return (
    <section className="sx-cp-journey" data-testid="course-journey-slot">
      <ol className="sx-cp-lessons" aria-label="Lessons" data-testid="course-journey" onKeyDown={onKeyDown}>
        {lessons.map(lesson => {
          const line = lessonLine(lesson)
          return (
            <li key={lesson.id}>
              <a
                href={hrefOf(lesson.id)}
                className={`sx-cp-lesson is-${lesson.standing}`}
                aria-label={`Lesson ${lesson.number}, ${lesson.name}, ${line.toLowerCase()}`}
                aria-current={lesson.standing === 'current' ? 'step' : undefined}
                data-stop={lesson.id}
                data-testid={`course-lesson-${lesson.id}`}
                data-standing={lesson.standing}
                onClick={event => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                  event.preventDefault()
                  onOpen(lesson.id)
                }}
              >
                <span className="sx-cp-lesson-number" aria-hidden="true">
                  {lesson.number}
                </span>
                <span className="sx-cp-lesson-words">
                  <strong>{lesson.name}</strong>
                  <small>{line}</small>
                </span>
              </a>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
