// The card (look-1.md 3): a tall card, its picture in a window on the top half and its words on the bottom half.
// Until the course is finished it is sealed, its picture in grey with a lock; finished, it is earned, in colour with
// its shine. The same element on every face: it only moves, scales and turns (build-1.md, 2). Built from Builder N's
// p1-gather card.
import { forwardRef, memo, useRef, type CSSProperties, type PointerEvent } from 'react'
import { Check, FileText, Lock } from 'lucide-react'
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
  height: number
  pictureHeight: number
  onOpen: (key: string) => void
}

/** A course's colour for its card, and for the pile's blank backs. */
export function cardColours(hue: ShelfCourse['hue'] | undefined): CSSProperties {
  const pair = (hue && COURSE_HUE_LINE_COLORS[hue]) || COURSE_HUE_LINE_COLORS.blue
  return { ['--course-light' as string]: pair.light, ['--course-dark' as string]: pair.dark }
}

export const ShelfCard = memo(
  forwardRef<HTMLDivElement, ShelfCardProps>(function ShelfCard({ course, work, mode, secondLine, width, height, pictureHeight, onOpen }, ref) {
    const faceRef = useRef<HTMLSpanElement>(null)
    const key = course?.id ?? work!.key
    const name = course?.name ?? work!.title
    const state = course ? courseState(course) : 'not-started'
    const finished = state === 'finished'
    const pressable = mode === 'wall'

    const onPointerMove = (event: PointerEvent<HTMLSpanElement>) => {
      if (!pressable || event.pointerType !== 'mouse') return
      const el = faceRef.current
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
      const el = faceRef.current
      if (!el) return
      for (const name of ['--rx', '--ry', '--ox', '--oy', '--fx']) el.style.removeProperty(name)
    }

    const label = course
      ? `${name}. ${course.notYours ? 'Not in your Library yet.' : finished ? 'Finished.' : state === 'in-progress' ? `${course.finished} of ${course.lessons} lessons.` : 'Not started.'}`
      : `${name}${work?.due ? `, ${work.due}` : ''}`

    const sealed = Boolean(course) && !finished
    const about = secondLine ?? (course ? course.about : work?.due)
    const howFar = !course
      ? null
      : finished
        ? 'Finished'
        : state === 'in-progress'
          ? `${course.finished} of ${course.lessons} ${course.lessons === 1 ? 'Lesson' : 'Lessons'}`
          : `${course.lessons} ${course.lessons === 1 ? 'Lesson' : 'Lessons'}`

    return (
      <div
        ref={ref}
        className="sx-shelf-card"
        data-mode={mode}
        data-state={state}
        data-sealed={sealed || undefined}
        data-key={key}
        aria-hidden={pressable ? undefined : true}
        style={{ ...cardColours(course?.hue ?? work!.hue), width, height }}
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
          <span ref={faceRef} className="sx-shelf-face">
            <span className="sx-shelf-pic" style={{ height: pictureHeight }}>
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
                <span className="sx-shelf-done" aria-hidden="true">
                  <Check size={14} strokeWidth={3} />
                </span>
              )}
              {sealed && course?.notYours && (
                <span className="sx-shelf-add" aria-hidden="true">
                  Add
                </span>
              )}
              {sealed && !course?.notYours && <Lock className="sx-shelf-lock" size={16} strokeWidth={2} aria-hidden="true" />}
            </span>
            <span className="sx-shelf-words">
              <span className="sx-shelf-text">
                <span className="sx-shelf-name">{name}</span>
                {about && (
                  <>
                    <br />
                    <span className="sx-shelf-about">{about}</span>
                  </>
                )}
              </span>
              {howFar && (
                <span className="sx-shelf-how">
                  {finished && <Check size={14} strokeWidth={2.6} aria-hidden="true" />}
                  {howFar}
                </span>
              )}
            </span>
            {finished && (
              <span className="sx-shelf-foil" aria-hidden="true">
                <span className="sx-shelf-foil-band" />
              </span>
            )}
          </span>
        </a>
      </div>
    )
  }),
)
