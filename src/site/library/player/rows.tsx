import { memo, useLayoutEffect, useRef, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { Check, ChevronDown, ChevronUp, ChevronsDown, Lock } from 'lucide-react'
import { lessonToFinishFirst } from '../../course/courseReading'
import { getNextLessonForCourse } from '../../courses'
import { CourseGround, courseColorVars } from '../../home/HomeDecor'
import { LessonObject, LessonPicture } from '../../pixelCards/LessonTile'
import { getCourseState } from '../libraryModel'
import type { YourLesson } from '../yours'
import { courseStatus, type ListItem, type RowKind } from './listLayout'

  /** What the list moves by hand on every frame. */
export interface RowElements {
  root: HTMLDivElement
  /** The last place written, so a frame that changes nothing writes nothing. */
  visible: boolean | null
  lastY: number
  lastZ: number
}

type ListItemHue = Parameters<typeof courseColorVars>[0]

interface RowProps {
  id: string
  register: (elements: RowElements | null) => void
  chosen: boolean
  exiting?: boolean
  onClick?: () => void
}

function Row({
  kind,
  height,
  id,
  register,
  chosen,
  exiting = false,
  onClick,
  open,
  muted,
  next,
  done,
  hue,
  label,
  testId,
  children,
}: RowProps & { kind: RowKind; height: number; open?: boolean; muted?: boolean; next?: boolean; done?: boolean; hue?: ListItemHue; label: string; testId: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (root.current) register({ root: root.current, visible: null, lastY: Number.NaN, lastZ: Number.NaN })
    return () => register(null)
  }, [register])
  const isButton = kind === 'group' || kind === 'more'
  return (
    <div
      ref={root}
      id={id}
      className="sx-cl-row"
      data-kind={kind}
      data-expanded={open || undefined}
      data-chosen={chosen || undefined}
      data-muted={muted || undefined}
      data-next={next || undefined}
      data-done={done || undefined}
      data-exiting={exiting || undefined}
      role={isButton ? 'button' : 'option'}
      tabIndex={isButton && !exiting ? 0 : undefined}
      aria-expanded={kind === 'group' ? open : undefined}
      aria-selected={isButton ? undefined : chosen}
      aria-hidden={exiting || undefined}
      aria-label={label}
      data-testid={exiting ? undefined : testId}
      style={{ ...(hue ? courseColorVars(hue) : undefined), height: `calc(${height} * var(--u))` } as CSSProperties}
      onClick={onClick}
      onKeyDown={
        isButton && onClick
          ? (event: KeyboardEvent) => {
              if (event.key !== 'Enter' && event.key !== ' ') return
              event.preventDefault()
              event.stopPropagation()
              onClick()
            }
          : undefined
      }
    >
      <div className="sx-cl-row-face">
        {children}
        <span className="sx-cl-row-light" aria-hidden="true" />
      </div>
    </div>
  )
}

function sameShared(a: RowProps, b: RowProps): boolean {
  return a.id === b.id && a.chosen === b.chosen && a.exiting === b.exiting && a.register === b.register && a.onClick === b.onClick
}

export const GroupRow = memo(function GroupRow({ item, ...row }: RowProps & { item: Extract<ListItem, { kind: 'group' }> }) {
  return (
    <Row
      {...row}
      kind="group"
      height={item.height}
      open={item.expanded}
      label={`${item.title}, ${item.count} ${item.count === 1 ? 'course' : 'courses'}`}
      testId={`carousel-group-${item.state}`}
    >
      <ChevronDown className="sx-cl-row-fold" strokeWidth={2.5} aria-hidden="true" />
      <span className="sx-cl-row-section">{item.title}</span>
      {!item.expanded && (
        <span className="sx-cl-row-peek" aria-hidden="true">
          {item.peek.map(lesson => (
            <LessonPicture key={lesson.course.id} lesson={lesson.course} className="sx-cl-row-peek-one" />
          ))}
        </span>
      )}
      <span className="sx-cl-row-count">
        {item.count}
        <span>{item.count === 1 ? ' Course' : ' Courses'}</span>
      </span>
    </Row>
  )
}, (a, b) =>
  sameShared(a, b) &&
  a.item.state === b.item.state &&
  a.item.title === b.item.title &&
  a.item.count === b.item.count &&
  a.item.peek.every((lesson, index) => lesson === b.item.peek[index]) &&
  a.item.expanded === b.item.expanded,
)

/** A longer course says how far you are in numbers instead of one mark a lesson. */
const MOST_STEPS = 8

/** The one thing worth knowing about a course before it is opened: what comes next in it, or how much there is. */
function courseLine({ course, site, madeWithAi }: YourLesson, open: boolean): string {
  const count = course.totalLessons === 1 ? '1 Lesson' : `${course.totalLessons} Lessons`
  const state = getCourseState(course)
  if (state === 'finished') return `All ${count} Done`
  if (state === 'in-progress' && open) return `${course.completedLessons} of ${count} Done`
  if (state === 'in-progress') return `Next: ${getNextLessonForCourse(site).lessonTitle}`
  return `${madeWithAi ? 'Made With AI' : course.subject ?? site.author} · ${count}`
}

export const CourseRow = memo(function CourseRow({
  item,
  lastPlayed = false,
  ...row
}: RowProps & { item: Extract<ListItem, { kind: 'course' }>; lastPlayed?: boolean }) {
  const { course } = item.lesson
  const done = Math.min(course.completedLessons, course.totalLessons)
  const state = getCourseState(course)
  return (
    <Row {...row} kind="course" height={item.height} open={item.expanded} hue={course.hue} label={course.name} testId={`carousel-course-${course.id}`}>
      <CourseGround courseId={course.id} />
      <LessonObject lesson={course} className="sx-cl-row-object" />
      <span className="sx-cl-row-words">
        {courseStatus(item.lesson, lastPlayed ? course.id : null) === 'last-played' && <b className="sx-player-tag">Last Played</b>}
        <span className="sx-cl-row-name">{course.name}</span>
        <span className="sx-cl-row-line">{courseLine(item.lesson, item.expanded)}</span>
        {state !== 'in-progress' ? null : course.totalLessons <= MOST_STEPS ? (
          <span className="sx-cl-row-steps" role="img" aria-label={`${done} of ${course.totalLessons} lessons finished`}>
            {Array.from({ length: course.totalLessons }, (_, index) => (
              <i key={index} data-done={index < done || undefined} />
            ))}
          </span>
        ) : (
          <span className="sx-cl-row-count">
            {done}/{course.totalLessons}
          </span>
        )}
      </span>
    </Row>
  )
}, (a, b) =>
  sameShared(a, b) &&
  a.lastPlayed === b.lastPlayed &&
  a.item.expanded === b.item.expanded &&
  a.item.lesson === b.item.lesson,
)

export const LessonRow = memo(function LessonRow({ item, ...row }: RowProps & { item: Extract<ListItem, { kind: 'lesson' }> }) {
  const { site, course } = item.lesson
  const step = site.lessons[item.lessonIndex]
  if (!step) return null
  const finished = site.progress.completedLessonIds.includes(step.id)
  const locked = Boolean(lessonToFinishFirst(site, step.id))
  return (
    <Row {...row} kind="lesson" height={item.height} next={item.next} done={finished} muted={locked} hue={course.hue} label={step.name} testId={`carousel-lesson-${step.id}`}>
      <span className="sx-cl-row-mark" data-finished={finished || undefined}>
        {finished ? <Check strokeWidth={3} aria-label="Finished" /> : locked ? <Lock strokeWidth={2.4} aria-label="Locked" /> : item.lessonIndex + 1}
      </span>
      <span className="sx-cl-row-lesson">{step.name}</span>
      {item.next && <span className="sx-cl-row-next">Up Next</span>}
    </Row>
  )
}, (a, b) =>
  sameShared(a, b) &&
  a.item.lessonIndex === b.item.lessonIndex &&
  a.item.next === b.item.next &&
  a.item.height === b.item.height &&
  a.item.lesson === b.item.lesson,
)

export const MoreRow = memo(function MoreRow({ item, ...row }: RowProps & { item: Extract<ListItem, { kind: 'more' }> }) {
  const Icon =
    item.action === 'all'
      ? ChevronsDown
      : item.action === 'before' || item.action === 'before-all' || item.action === 'fewer'
        ? ChevronUp
        : ChevronDown
  const ariaLabel = item.meta ? `${item.label}, ${item.meta}` : item.label
  return (
    <Row
      {...row}
      kind="more"
      height={item.height}
      hue={item.hue}
      label={ariaLabel}
      testId={`carousel-more-${item.courseId}-${item.action}`}
    >
      <span className="sx-cl-row-more-icon" data-action={item.action} aria-hidden="true">
        <Icon strokeWidth={2.5} />
      </span>
      <span className="sx-cl-row-more-label">{item.label}</span>
      {item.meta && (
        <span className="sx-cl-row-more-meta" data-emphasis={item.action === 'all' || undefined}>
          {item.meta}
        </span>
      )}
    </Row>
  )
}, (a, b) =>
  sameShared(a, b) &&
  a.item.courseId === b.item.courseId &&
  a.item.action === b.item.action &&
  a.item.label === b.item.label &&
  a.item.meta === b.item.meta &&
  a.item.hue === b.item.hue,
)
