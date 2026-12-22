// What the four layouts of a course's lessons share (plan/design/in-course.md 3.2): the props each
// layout is given, the one button, a lesson's face, its tick and pages bar, and the course card that
// is always the last stop. A layout arranges these; it never decides what a lesson's standing is.
import type { KeyboardEvent, ReactNode } from 'react'
import { Check, Lock } from 'lucide-react'
import { Key } from '../ui/key'
import { useShownTheme } from '../core/theme/colorMode'
import type { CourseCoverCourse } from '../components/CourseCover'
import { sceneForLesson } from '../pixelCards/courseSceneMap'
import { PixelSceneCanvas } from '../pixelCards/PixelSceneCanvas'
import { lessonLine, type CourseReading, type LessonReading } from './courseReading'
import './lessonParts.css'

/** The page's one button: its word, where it goes when it opens a lesson, and what a press does. */
export interface PrimaryAction {
  word: string
  /** A real link when the button opens a lesson, so a new tab works. Null otherwise. */
  href: string | null
  /** What a screen reader says: the word and the lesson, "Continue, Where Does the Energy Go?". */
  label: string
  onPress: () => void
}

/** Everything a layout is given. The same for all four. */
export interface LessonsProps {
  /** Whose lessons: its name, and its colour and picture for the card at the end. */
  course: CardCourse
  reading: CourseReading
  /** Null when this layout's place for the button is empty (no lessons, turned off). */
  primary: PrimaryAction | null
  hrefOf: (lessonId: string) => string
  onOpen: (lessonId: string) => void
  /** A press on the course card at the end: earned shows it, locked says what earns it. */
  onCard: () => void
}

const plainClick = (event: { metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean }) =>
  !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)

/** The one button, a raised key in the course's colour. There is exactly one on the page. */
export function PrimaryKey({ primary, className = '' }: { primary: PrimaryAction; className?: string }) {
  const classes = `sx-cp-key ${className}`.trim()
  if (primary.href) {
    return (
      <Key
        tone="course"
        width="full"
        href={primary.href}
        className={classes}
        data-testid="course-primary-action"
        data-lead-word={primary.word}
        aria-label={primary.label}
        onClick={event => {
          if (!plainClick(event)) return
          event.preventDefault()
          primary.onPress()
        }}
      >
        {primary.word}
      </Key>
    )
  }
  return (
    <Key
      tone="course"
      width="full"
      className={classes}
      data-testid="course-primary-action"
      data-lead-word={primary.word}
      aria-label={primary.label === primary.word ? undefined : primary.label}
      onClick={primary.onPress}
    >
      {primary.word}
    </Key>
  )
}

/** What a lesson link says to a screen reader: "Lesson 2, Where Does the Energy Go?, page 3 of 9". */
export function lessonLabel(lesson: LessonReading): string {
  const locked = lesson.standing === 'locked' ? ', opens when the lesson before it is finished' : ''
  return `Lesson ${lesson.number}, ${lesson.name}, ${lessonLine(lesson).toLowerCase()}${locked}`
}

/**
 * One lesson stop. Open lessons are real links; locked lessons render as disabled buttons with no
 * href so Cmd+Click or middle-click cannot bypass the lock, while plain clicks still explain which
 * lesson to finish first.
 */
export function LessonLink({
  lesson,
  href,
  onOpen,
  className,
  children,
}: {
  lesson: LessonReading
  href: string
  onOpen: (lessonId: string) => void
  className: string
  children: ReactNode
}) {
  if (lesson.standing === 'locked') {
    return (
      <button
        type="button"
        className={`${className} is-locked`}
        aria-label={lessonLabel(lesson)}
        aria-disabled="true"
        data-stop={lesson.id}
        data-standing="locked"
        data-testid={`course-lesson-${lesson.id}`}
        onClick={event => {
          if (!plainClick(event)) return
          onOpen(lesson.id)
        }}
      >
        {children}
      </button>
    )
  }
  return (
    <a
      href={href}
      className={`${className} is-${lesson.standing}`}
      aria-label={lessonLabel(lesson)}
      aria-current={lesson.standing === 'current' ? 'step' : undefined}
      data-stop={lesson.id}
      data-standing={lesson.standing}
      data-testid={`course-lesson-${lesson.id}`}
      onClick={event => {
        if (!plainClick(event)) return
        event.preventDefault()
        onOpen(lesson.id)
      }}
    >
      {children}
    </a>
  )
}

/**
 * A lesson's picture. The pictures are placeholders until the pixel art, so today it is the number,
 * or a lock while the lesson is closed.
 */
export function LessonFace({ lesson }: { lesson: LessonReading }) {
  return (
    <span className="sx-cp-num" aria-hidden="true">
      {lesson.standing === 'locked' ? <Lock strokeWidth={2.4} /> : lesson.number}
    </span>
  )
}

/** The round tick at a finished lesson's top right. */
export function Tick() {
  return (
    <span className="sx-cp-tick" aria-hidden="true">
      <Check strokeWidth={3.2} />
    </span>
  )
}

/** The current lesson's pages as a bar, one segment per page. */
export function PagesBar({ lesson }: { lesson: LessonReading }) {
  if (lesson.pages <= 0) return null
  return (
    <span className="sx-cp-pages" aria-hidden="true">
      {Array.from({ length: lesson.pages }, (_, index) => (
        <i key={index} className={index < lesson.pagesDone ? 'is-on' : undefined} />
      ))}
    </span>
  )
}

/** The words under the course card. */
export function cardLine(reading: CourseReading): string {
  if (reading.standing === 'finished') return 'Earned. Press to turn it over'
  const n = reading.facts.lessons
  return n === 1 ? 'Finish the lesson to earn it' : `Finish all ${n} lessons to earn it`
}

type CardCourse = Pick<CourseCoverCourse, 'id' | 'name' | 'hue' | 'art'>

/** The course card's face: its striped back with a lock until earned, then the course's pixel picture, tall. */
export function CourseCardFace({ course, earned }: { course: CardCourse; earned: boolean }) {
  const dark = useShownTheme() === 'dark'
  if (!earned) {
    return (
      <span className="sx-cp-card is-locked" aria-hidden="true">
        <span className="sx-cp-card-lock">
          <Lock strokeWidth={2.4} />
        </span>
      </span>
    )
  }
  return (
    <span className="sx-cp-card is-earned" aria-hidden="true">
      <PixelSceneCanvas scene={sceneForLesson(course.id, course.art)} hue={course.hue} dark={dark} portrait still />
    </span>
  )
}

/**
 * The course card as the last stop: one button with its words. A layout gives its class and
 * places `face` and `words` as its look needs.
 */
export function CardStop({
  reading,
  onCard,
  className,
  children,
}: {
  reading: CourseReading
  onCard: () => void
  className: string
  children: ReactNode
}) {
  const earned = reading.standing === 'finished'
  return (
    <button
      type="button"
      className={`${className} is-card${earned ? ' is-earned' : ''}`}
      aria-label={`Your Course Card, ${cardLine(reading).toLowerCase()}`}
      data-stop="card"
      data-earned={earned ? 'true' : 'false'}
      data-testid="course-card"
      onClick={onCard}
    >
      {children}
    </button>
  )
}

/** Arrow keys move between the stops of a layout ([data-stop]), as Tab does. */
export function moveBetweenStops(event: KeyboardEvent<HTMLElement>) {
  const forward = event.key === 'ArrowDown' || event.key === 'ArrowRight'
  const backward = event.key === 'ArrowUp' || event.key === 'ArrowLeft'
  if (!forward && !backward) return
  const stops = [...event.currentTarget.querySelectorAll<HTMLElement>('[data-stop]')]
  const at = stops.indexOf(document.activeElement as HTMLElement)
  if (at < 0) return
  const next = stops[at + (forward ? 1 : -1)]
  if (!next) return
  event.preventDefault()
  next.focus()
}
