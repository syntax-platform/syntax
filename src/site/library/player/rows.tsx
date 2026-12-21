import { memo, useLayoutEffect, useRef, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { Check, ChevronDown, Lock } from 'lucide-react'
import { lessonToFinishFirst } from '../../course/courseReading'
import { courseColorVars } from '../../home/HomeDecor'
import { LessonObject } from '../../pixelCards/LessonTile'
import { courseStatus, FOLDED_HEIGHT, HEIGHTS, type ListItem, type RowKind } from './listLayout'

/** What the list moves by hand on every frame. */
export interface RowElements {
  root: HTMLDivElement
  /** The last place written, so a frame that changes nothing writes nothing. */
  visible: boolean | null
  lastY: number
}

type ListItemHue = Parameters<typeof courseColorVars>[0]

interface RowProps {
  id: string
  register: (elements: RowElements | null) => void
  chosen: boolean
  zIndex: number
  exiting?: boolean
  onClick?: () => void
}

function Row({
  kind,
  id,
  register,
  chosen,
  zIndex,
  exiting = false,
  onClick,
  open,
  muted,
  hue,
  label,
  testId,
  children,
}: RowProps & { kind: RowKind; open?: boolean; muted?: boolean; hue?: ListItemHue; label: string; testId: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (root.current) register({ root: root.current, visible: null, lastY: Number.NaN })
    return () => register(null)
  }, [register])
  const folds = kind === 'group'
  return (
    <div
      ref={root}
      id={id}
      className="sx-cl-row"
      data-kind={kind}
      data-expanded={open || undefined}
      data-chosen={chosen || undefined}
      data-muted={muted || undefined}
      data-exiting={exiting || undefined}
      role={folds ? 'button' : 'option'}
      tabIndex={folds && !exiting ? 0 : undefined}
      aria-expanded={folds ? open : undefined}
      aria-selected={folds ? undefined : chosen}
      aria-hidden={exiting || undefined}
      aria-label={label}
      data-testid={exiting ? undefined : testId}
      style={{ ...(hue ? courseColorVars(hue) : undefined), height: `calc(${folds && !open ? FOLDED_HEIGHT : HEIGHTS[kind]} * var(--u))`, zIndex } as CSSProperties}
      onClick={onClick}
      onKeyDown={
        folds && onClick
          ? (event: KeyboardEvent) => {
              if (event.key !== 'Enter' && event.key !== ' ') return
              event.preventDefault()
              event.stopPropagation()
              onClick()
            }
          : undefined
      }
    >
      <div className="sx-cl-row-face">{children}</div>
    </div>
  )
}

export const GroupRow = memo(function GroupRow({ item, ...row }: RowProps & { item: Extract<ListItem, { kind: 'group' }> }) {
  return (
    <Row
      {...row}
      kind="group"
      open={item.expanded}
      label={`${item.title}, ${item.count} ${item.count === 1 ? 'course' : 'courses'}`}
      testId={`carousel-group-${item.state}`}
    >
      <ChevronDown className="sx-cl-row-fold" strokeWidth={2.5} aria-hidden="true" />
      <span className="sx-cl-row-section">{item.title}</span>
      <span className="sx-cl-row-count">{item.count}</span>
      {!item.expanded && (
        <span className="sx-cl-row-peek" aria-hidden="true">
          {item.lessons.slice(0, 4).map(({ course }) => (
            <span key={course.id} style={courseColorVars(course.hue)}>
              <LessonObject lesson={course} />
            </span>
          ))}
        </span>
      )}
    </Row>
  )
})

/** A longer course says how far you are in numbers instead of one mark a lesson. */
const MOST_STEPS = 6

const STANDS = { 'just-made': 'Just Made', 'last-played': 'Last Played' } as const

export const CourseRow = memo(function CourseRow({
  item,
  lastPlayedId,
  ...row
}: RowProps & { item: Extract<ListItem, { kind: 'course' }>; lastPlayedId: string | null }) {
  const { course, site, madeWithAi } = item.lesson
  const status = courseStatus(item.lesson, lastPlayedId)
  const done = Math.min(course.completedLessons, course.totalLessons)
  const finished = status === 'finished' || (course.totalLessons > 0 && done === course.totalLessons)
  const said = status === 'just-made' || status === 'last-played' ? STANDS[status] : madeWithAi ? 'Made With AI' : course.subject ?? site.author
  return (
    <Row {...row} kind="course" open={item.expanded} hue={course.hue} label={course.name} testId={`carousel-course-${course.id}`}>
      <LessonObject lesson={course} className="sx-cl-row-object" />
      <span className="sx-cl-row-words">
        <span className="sx-cl-row-name">{course.name}</span>
        <span className="sx-cl-row-line">{said}</span>
        {finished ? (
          <span className="sx-cl-row-done">
            <Check strokeWidth={3} aria-label="Finished" />
          </span>
        ) : course.totalLessons <= MOST_STEPS ? (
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
})

export const LessonRow = memo(function LessonRow({ item, ...row }: RowProps & { item: Extract<ListItem, { kind: 'lesson' }> }) {
  const { site, course } = item.lesson
  const step = site.lessons[item.lessonIndex]
  if (!step) return null
  const finished = site.progress.completedLessonIds.includes(step.id)
  const locked = Boolean(lessonToFinishFirst(site, step.id))
  const pages = step.pages?.length ?? 0
  return (
    <Row {...row} kind="lesson" muted={locked} hue={course.hue} label={step.name} testId={`carousel-lesson-${step.id}`}>
      <span className="sx-cl-row-mark" data-finished={finished || undefined}>
        {finished ? <Check strokeWidth={3} aria-label="Finished" /> : locked ? <Lock strokeWidth={2.4} aria-label="Locked" /> : item.lessonIndex + 1}
      </span>
      <span className="sx-cl-row-lesson">{step.name}</span>
      {pages > 0 && <span className="sx-cl-row-pages">{pages === 1 ? '1 Page' : `${pages} Pages`}</span>}
    </Row>
  )
})
