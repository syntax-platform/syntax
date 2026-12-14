// The card (look-1.md 3): a course's picture standing on its colour, its name in ink under it, a progress line
// once started, and the shine of a finished course. The same element on every face: it only moves, scales and
// turns (build-1.md, 2). Built from Builder N's p1-gather card.
import { forwardRef, memo, useRef, type CSSProperties, type PointerEvent } from 'react'
import { Check, FileText } from 'lucide-react'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import { CourseArt } from '../components/CourseCover'
import { CourseObject } from '../course/pictures'
import { courseState, type ShelfCourse } from './shelfData'
import type { WorkCard } from './faces'

/** Where the card is: spread and pressable, fanned in a pocket, in the pile, or on no face. */
export type CardMode = 'wall' | 'pocket' | 'pile' | 'away'

export interface ShelfCardProps {
  course?: ShelfCourse
  work?: WorkCard
  mode: CardMode
  secondLine?: string
  width: number
  pictureHeight: number
  onOpen: (key: string) => void
}

function colours(hue: ShelfCourse['hue']): CSSProperties {
  const pair = COURSE_HUE_LINE_COLORS[hue] ?? COURSE_HUE_LINE_COLORS.blue
  return { ['--course-light' as string]: pair.light, ['--course-dark' as string]: pair.dark }
}

export const ShelfCard = memo(
  forwardRef<HTMLDivElement, ShelfCardProps>(function ShelfCard({ course, work, mode, secondLine, width, pictureHeight, onOpen }, ref) {
    const pictureRef = useRef<HTMLSpanElement>(null)
    const key = course?.id ?? work!.key
    const name = course?.name ?? work!.title
    const state = course ? courseState(course) : 'not-started'
    const finished = state === 'finished'
    const pressable = mode === 'wall'
    const percent = course && course.lessons > 0 ? course.finished / course.lessons : 0

    const onPointerMove = (event: PointerEvent<HTMLSpanElement>) => {
      if (!pressable || event.pointerType !== 'mouse') return
      const el = pictureRef.current
      if (!el) return
      const box = event.currentTarget.getBoundingClientRect()
      const nx = Math.max(-0.5, Math.min(0.5, (event.clientX - box.left) / box.width - 0.5))
      const ny = Math.max(-0.5, Math.min(0.5, (event.clientY - box.top) / box.height - 0.5))
      el.style.setProperty('--rx', `${(-ny * 8).toFixed(2)}deg`)
      el.style.setProperty('--ry', `${(nx * 8).toFixed(2)}deg`)
      el.style.setProperty('--ox', `${(nx * 20).toFixed(2)}px`)
      el.style.setProperty('--oy', `${(ny * 16).toFixed(2)}px`)
      el.style.setProperty('--fx', `${(nx * 60).toFixed(1)}%`)
    }
    const onPointerLeave = () => {
      const el = pictureRef.current
      if (!el) return
      for (const name of ['--rx', '--ry', '--ox', '--oy', '--fx']) el.style.removeProperty(name)
    }

    const label = course
      ? `${name}. ${finished ? 'Finished.' : state === 'in-progress' ? `${course.finished} of ${course.lessons} lessons.` : 'Not started.'}`
      : `${name}${work?.due ? `, ${work.due}` : ''}`

    const picture = (
      <span ref={pictureRef} className="sx-shelf-pic" style={{ height: pictureHeight }}>
        <span className={`sx-shelf-ground sx-lib-hue-${course?.hue ?? work!.hue}`} aria-hidden="true">
          {course?.object ? (
            <CourseObject courseId={course.id} className="sx-shelf-object" />
          ) : course ? (
            <CourseArt art={course.art} name={name} className="sx-shelf-art" />
          ) : (
            <FileText className="sx-shelf-work-icon" size={40} strokeWidth={1.6} />
          )}
        </span>
        {finished && (
          <span className="sx-shelf-foil" aria-hidden="true">
            <span className="sx-shelf-foil-band" />
          </span>
        )}
        {finished && (
          <span className="sx-shelf-done" aria-hidden="true">
            <Check size={14} strokeWidth={3} />
          </span>
        )}
        {state === 'in-progress' && (
          <span className="sx-shelf-bar" aria-hidden="true">
            <span className="sx-shelf-bar-fill" style={{ transform: `scaleX(${Math.max(0.06, percent)})` }} />
          </span>
        )}
      </span>
    )

    return (
      <div
        ref={ref}
        className="sx-shelf-card"
        data-mode={mode}
        data-state={state}
        data-key={key}
        aria-hidden={pressable ? undefined : true}
        style={{ ...colours(course?.hue ?? work!.hue), width }}
      >
        <a
          className="sx-shelf-card-btn"
          href={course && !course.placeholder ? `#/course/${encodeURIComponent(course.id)}` : undefined}
          role={course && !course.placeholder ? undefined : 'button'}
          tabIndex={pressable ? 0 : -1}
          aria-label={label}
          data-testid="library-course-card"
          data-course-id={course?.id}
          onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            if (pressable) onOpen(key)
          }}
          onKeyDown={event => {
            if (event.key === ' ' && pressable) {
              event.preventDefault()
              onOpen(key)
            }
          }}
          onPointerMove={onPointerMove}
          onPointerLeave={onPointerLeave}
        >
          {picture}
          <span className="sx-shelf-caption">
            <span className="sx-shelf-name">{name}</span>
            {(secondLine ?? work?.due) && <span className="sx-shelf-second">{secondLine ?? work?.due}</span>}
          </span>
        </a>
      </div>
    )
  }),
)
